<?php
/**
 * Pinnakle Media website lead endpoint.
 *
 * Receives the qualifier form, the free-audit form and the newsletter sign-up
 * from /assets/lead/lead.js, then:
 *   1. checks it is a real person (honeypot, minimum fill time, rate limit),
 *   2. saves the lead as one JSON line in a folder outside public_html,
 *   3. emails it to the team,
 *   4. optionally forwards it to Slack and/or any webhook (Make, Zapier,
 *      Apps Script, Instantly...) if config.php sets the URLs.
 *
 * Optional settings live in a file that is NOT in git. Create it on the server:
 *   ~/pm-leads/config.php   (next to public_html, not inside it)
 *   <?php
 *   $LEAD_EMAIL_TO   = 'pinnaklemedia@gmail.com';
 *   $SLACK_WEBHOOK   = 'https://hooks.slack.com/services/...';
 *   $FORWARD_WEBHOOK = 'https://...';
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function out($code, $data) { http_response_code($code); echo json_encode($data); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false, 'error' => 'method']);

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && !preg_match('~^https?://(www\.)?pinnaklemedia\.com$|^http://(localhost|127\.0\.0\.1)(:\d+)?$~', $origin)) {
  out(403, ['ok' => false, 'error' => 'origin']);
}

$raw = file_get_contents('php://input', false, null, 0, 16384);
$in = json_decode($raw, true);
if (!is_array($in)) out(400, ['ok' => false, 'error' => 'json']);

/* ---- storage folder: outside public_html so it survives deploys and is never served ---- */
$dir = dirname(__DIR__, 2) . '/pm-leads';
if (!is_dir($dir) && !@mkdir($dir, 0750, true)) {
  $dir = __DIR__ . '/data';           // fallback, protected by api/data/.htaccess
  if (!is_dir($dir)) @mkdir($dir, 0750, true);
}

$LEAD_EMAIL_TO = 'pinnaklemedia@gmail.com';
$SLACK_WEBHOOK = '';
$FORWARD_WEBHOOK = '';
if (is_file($dir . '/config.php')) include $dir . '/config.php';

/* ---- bot checks ---- */
if (!empty($in['company_site'])) out(200, ['ok' => true, 'qualified' => false]);   // honeypot: pretend success
$elapsed = (int)($in['elapsed_ms'] ?? 0);
if ($elapsed > 0 && $elapsed < 2500) out(200, ['ok' => true, 'qualified' => false]); // filled faster than a human

$ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '';
$ip = trim(explode(',', $ip)[0]);
$ipHash = substr(hash('sha256', $ip . 'pm-salt-2026'), 0, 16);
$rlFile = $dir . '/ratelimit.json';
$rl = is_file($rlFile) ? (json_decode(@file_get_contents($rlFile), true) ?: []) : [];
$now = time();
foreach ($rl as $k => $ts) { $rl[$k] = array_values(array_filter($ts, fn($t) => $t > $now - 3600)); if (!$rl[$k]) unset($rl[$k]); }
if (count($rl[$ipHash] ?? []) >= 8) out(429, ['ok' => false, 'error' => 'slow down']);
$rl[$ipHash][] = $now;
@file_put_contents($rlFile, json_encode($rl), LOCK_EX);

/* ---- clean input ---- */
function s($v, $max = 300) { $v = is_string($v) ? $v : ''; $v = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v)); return mb_substr($v, 0, $max); }

$allowedTypes = ['qualify', 'audit', 'newsletter'];
$allowedBudgets = ['', 'under-500', '500-1000', '1000-3000', '3000-plus'];
$allowedStart = ['', 'this-week', 'this-month', 'exploring'];

$lead = [
  'type'       => in_array($in['type'] ?? '', $allowedTypes, true) ? $in['type'] : 'qualify',
  'name'       => s($in['name'] ?? '', 120),
  'email'      => strtolower(s($in['email'] ?? '', 160)),
  'service'    => s($in['service'] ?? '', 80),
  'link'       => s($in['link'] ?? '', 300),
  'budget'     => in_array($in['budget'] ?? '', $allowedBudgets, true) ? $in['budget'] : '',
  'start'      => in_array($in['start'] ?? '', $allowedStart, true) ? $in['start'] : '',
  'note'       => s($in['note'] ?? '', 1000),
  'newsletter' => !empty($in['newsletter']),
  'page'       => s($in['page'] ?? '', 300),
  'referrer'   => s($in['referrer'] ?? '', 300),
  'utm'        => s($in['utm'] ?? '', 300),
  'timezone'   => s($in['timezone'] ?? '', 60),
  'country'    => s($_SERVER['HTTP_CF_IPCOUNTRY'] ?? '', 4),
  'ip_hash'    => $ipHash,
  'time_utc'   => gmdate('Y-m-d H:i:s'),
];

if (!filter_var($lead['email'], FILTER_VALIDATE_EMAIL)) out(422, ['ok' => false, 'error' => 'email']);
if ($lead['type'] === 'qualify' && $lead['budget'] === '') out(422, ['ok' => false, 'error' => 'budget']);

$lead['qualified'] = $lead['type'] === 'qualify' && in_array($lead['budget'], ['1000-3000', '3000-plus'], true);

/* ---- save ---- */
@file_put_contents($dir . '/leads.jsonl', json_encode($lead, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

/* ---- email ---- */
$budgetLabel = ['under-500' => 'Under $500/mo', '500-1000' => '$500–1,000/mo', '1000-3000' => '$1,000–3,000/mo', '3000-plus' => '$3,000+/mo'][$lead['budget']] ?? '-';
$startLabel = ['this-week' => 'This week', 'this-month' => 'This month', 'exploring' => 'Just exploring'][$lead['start']] ?? '-';

if ($lead['type'] === 'qualify') $tag = $lead['qualified'] ? 'QUALIFIED LEAD' : 'New lead (below budget)';
elseif ($lead['type'] === 'audit') $tag = 'Free audit request';
else $tag = 'Newsletter sign-up';

$who = $lead['name'] ?: $lead['email'];
$subject = "[Website] $tag: $who" . ($lead['service'] ? " - {$lead['service']}" : '');

$lines = [
  "Type:        $tag",
  "Name:        " . ($lead['name'] ?: '-'),
  "Email:       {$lead['email']}",
  "Needs:       " . ($lead['service'] ?: '-'),
  "Link:        " . ($lead['link'] ?: '-'),
  "Budget:      $budgetLabel",
  "Start:       $startLabel",
  "Newsletter:  " . ($lead['newsletter'] ? 'Yes, opted in' : 'No'),
  "Note:        " . ($lead['note'] ?: '-'),
  "",
  "Page:        {$lead['page']}",
  "Came from:   " . ($lead['referrer'] ?: 'direct') . ($lead['utm'] ? "  ({$lead['utm']})" : ''),
  "Time zone:   " . ($lead['timezone'] ?: '-'),
  "Time (UTC):  {$lead['time_utc']}",
];
if ($lead['type'] === 'audit') $lines[] = "\nTo do: record a 5-minute Loom audit and reply within 48 hours.";
if ($lead['qualified']) $lines[] = "\nThey were shown the booking calendar. Check TidyCal for their slot.";

$body = implode("\n", $lines);
$headers = [
  'From: Pinnakle Website <leads@pinnaklemedia.com>',
  'Reply-To: ' . ($lead['name'] ? '"' . str_replace('"', '', $lead['name']) . '" ' : '') . '<' . $lead['email'] . '>',
  'Content-Type: text/plain; charset=UTF-8',
  'X-Mailer: pinnaklemedia.com',
];
$mailed = @mail($LEAD_EMAIL_TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\r\n", $headers), '-fleads@pinnaklemedia.com');

/* ---- optional forwards ---- */
function post_json($url, $payload) {
  if (!$url || !function_exists('curl_init')) return false;
  $ch = curl_init($url);
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($payload), CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6]);
  $r = curl_exec($ch); curl_close($ch); return $r !== false;
}
if ($SLACK_WEBHOOK) {
  $emoji = $lead['qualified'] ? ':fire:' : ($lead['type'] === 'audit' ? ':mag:' : ':envelope:');
  post_json($SLACK_WEBHOOK, ['text' => "$emoji *$tag* from pinnaklemedia.com\n```" . $body . "```"]);
}
if ($FORWARD_WEBHOOK) post_json($FORWARD_WEBHOOK, $lead);

out(200, ['ok' => true, 'qualified' => $lead['qualified'], 'mailed' => (bool)$mailed]);
