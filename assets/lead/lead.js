/* Pinnakle Media — lead capture and qualification
 * - Every "Book a call" link (tidycal.com/pinnaklemedia) opens a 3-step qualifier first.
 *   Budget $1,000+/mo -> calendar. Below that -> free audit + newsletter, with a small "book anyway" link.
 * - [data-lead-audit] blocks become a free-audit form (channel/profile link + email).
 * - Exit-intent / deep-scroll pop-up offers the free audit (max once a week, never after a sign-up).
 * - Visitors from ChatGPT, Perplexity, Gemini, Claude or Copilot get a short welcome bar.
 * - GA4 events: lead_form_open, generate_lead, book_call_click, newsletter_signup.
 * - Visit any page with ?pm_internal=1 to mark this browser as team traffic (?pm_internal=0 to undo).
 */
(() => {
  'use strict';
  const CAL = 'https://tidycal.com/pinnaklemedia/15-minute-meeting';
  const API = '/api/lead.php';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const ga = (name, params) => { try { if (typeof gtag === 'function') gtag('event', name, params || {}); } catch (e) {} };
  const path = location.pathname.replace(/\/+$/, '/') || '/';
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
  const inEurope = /^Europe\//.test(tz);

  /* ---------- what this page is about ---------- */
  const PAGES = {
    '/youtube-video-editing/':        { service: 'YouTube editing',            audit: 'yt' },
    '/hire-a-youtube-video-editor/':  { service: 'YouTube editing',            audit: 'yt' },
    '/youtube-channel-management/':    { service: 'Full channel management',    audit: 'yt' },
    '/short-form-video-editing/':      { service: 'Shorts and Reels',           audit: 'yt' },
    '/personal-branding-agency/':      { service: 'LinkedIn and personal brand', audit: 'li' },
    '/linkedin-personal-branding/':    { service: 'LinkedIn and personal brand', audit: 'li' },
    '/social-media-marketing-agency/': { service: 'Shorts and Reels',           audit: 'social' },
    '/ai-automation-agency/':          { service: 'AI automation or CRM',       audit: 'ai' },
    '/flow/':                          { service: 'AI automation or CRM',       audit: 'ai' }
  };
  const ctx = PAGES[path] || { service: '', audit: 'yt' };
  const AUDITS = {
    yt:     { title: 'Get a free YouTube channel audit', sub: 'Send your channel. Within 48 hours we send you a 5-minute video showing what to fix first: hooks, titles, thumbnails and what to post next.', label: 'Your YouTube channel link', ph: 'youtube.com/@yourchannel', cta: 'Send me my free audit' },
    li:     { title: 'Get a free LinkedIn profile teardown', sub: 'Send your profile. Within 48 hours we send you a 5-minute video on your headline, banner, posts and what to write next.', label: 'Your LinkedIn profile link', ph: 'linkedin.com/in/yourname', cta: 'Send me my free teardown' },
    social: { title: 'Get a free content audit', sub: 'Send your Instagram, YouTube or TikTok. Within 48 hours we send you a 5-minute video on what is working, what is not and what to post next.', label: 'Your main profile link', ph: 'instagram.com/yourname', cta: 'Send me my free audit' },
    ai:     { title: 'Get a free lead follow-up audit', sub: 'Send your website. Within 48 hours we send you a 5-minute video showing where leads slip through and what we would automate first.', label: 'Your website link', ph: 'yourbusiness.com', cta: 'Send me my free audit' }
  };
  const SERVICES = ['YouTube editing', 'Shorts and Reels', 'LinkedIn and personal brand', 'Full channel management', 'AI automation or CRM', 'Not sure yet'];
  const BUDGETS = [['under-500', 'Under $500'], ['500-1000', '$500 – $1,000'], ['1000-3000', '$1,000 – $3,000'], ['3000-plus', '$3,000+']];
  const STARTS = [['this-week', 'This week'], ['this-month', 'This month'], ['exploring', 'Just exploring']];

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const utm = (() => { const p = new URLSearchParams(location.search); const keys = ['utm_source', 'utm_medium', 'utm_campaign']; const v = keys.map(k => p.get(k) ? k.replace('utm_', '') + '=' + p.get(k) : '').filter(Boolean).join('&'); if (v) store.set('pm_utm', v); return v || store.get('pm_utm') || ''; })();
  const firstRef = (() => { const r = document.referrer && !/pinnaklemedia\.com/.test(document.referrer) ? document.referrer : ''; if (r) store.set('pm_ref', r.slice(0, 300)); return r || store.get('pm_ref') || ''; })();
  const meta = () => ({ page: location.href.slice(0, 300), referrer: firstRef, utm, timezone: tz });

  async function send(payload) {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign(payload, meta())) });
    let data = {}; try { data = await res.json(); } catch (e) {}
    if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const markDone = () => store.set('pm_lead_done', String(Date.now()));

  /* ---------- modal shell ---------- */
  let modal, lastFocus;
  function openModal(inner, label) {
    closeModal(true);
    lastFocus = document.activeElement;
    modal = h(`<div class="pml-overlay" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="pml-card"><button type="button" class="pml-x" aria-label="Close">×</button><div class="pml-body"></div></div></div>`);
    modal.querySelector('.pml-body').appendChild(inner);
    document.body.appendChild(modal);
    document.documentElement.classList.add('pml-lock');
    requestAnimationFrame(() => modal.classList.add('on'));
    modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.pml-x')) closeModal(); });
    const f = modal.querySelector('input,button.pml-opt,select,textarea'); if (f) setTimeout(() => f.focus(), 60);
  }
  function closeModal(instant) {
    if (!modal) return;
    const m = modal; modal = null;
    document.documentElement.classList.remove('pml-lock');
    if (instant) m.remove(); else { m.classList.remove('on'); setTimeout(() => m.remove(), 250); }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener('keydown', e => {
    if (!modal) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') { const f = [...modal.querySelectorAll('a[href],button,input,select,textarea')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });

  /* ---------- 1. qualifier ---------- */
  function qualifier(source) {
    const st = { service: ctx.service || '', link: '', budget: '', start: '', name: '', email: '', note: '', newsletter: !inEurope, t0: Date.now() };
    const el = h(`<form class="pml-q" novalidate><input type="text" name="company_site" tabindex="-1" autocomplete="off" class="pml-hp" aria-hidden="true"><div class="pml-steps" aria-hidden="true"><i class="on"></i><i></i><i></i></div><div class="pml-step"></div><p class="pml-err" role="alert"></p></form>`);
    const box = el.querySelector('.pml-step'), err = el.querySelector('.pml-err'), dots = el.querySelectorAll('.pml-steps i');
    let step = 0;
    const opts = (name, list, cur) => list.map(([v, l]) => `<button type="button" class="pml-opt${cur === v ? ' on' : ''}" data-k="${name}" data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('');
    const render = () => {
      err.textContent = '';
      dots.forEach((d, i) => d.classList.toggle('on', i <= step));
      if (step === 0) box.innerHTML = `<p class="pml-eyebrow">Free 15-minute call · 3 quick questions</p><h3>What do you want help with?</h3><div class="pml-opts">${opts('service', SERVICES.map(s => [s, s]), st.service)}</div><div class="pml-nav"><span></span><button type="button" class="btn btn-brand pml-next">Next <span class="arrow">→</span></button></div>`;
      if (step === 1) box.innerHTML = `<p class="pml-eyebrow">Step 2 of 3</p><h3>Tell us a bit more</h3><label class="pml-f"><span>Your channel, profile or website <em>(optional)</em></span><input name="link" type="text" inputmode="url" placeholder="youtube.com/@you or linkedin.com/in/you" value="${esc(st.link)}"></label><p class="pml-lbl">Monthly budget for this</p><div class="pml-opts pml-opts-4">${opts('budget', BUDGETS, st.budget)}</div><p class="pml-lbl">When do you want to start?</p><div class="pml-opts pml-opts-3">${opts('start', STARTS, st.start)}</div><div class="pml-nav"><button type="button" class="pml-back">← Back</button><button type="button" class="btn btn-brand pml-next">Next <span class="arrow">→</span></button></div>`;
      if (step === 2) box.innerHTML = `<p class="pml-eyebrow">Last step</p><h3>Where should we send the details?</h3><label class="pml-f"><span>Your name</span><input name="name" type="text" autocomplete="name" value="${esc(st.name)}" required></label><label class="pml-f"><span>Email</span><input name="email" type="email" autocomplete="email" value="${esc(st.email)}" required></label><label class="pml-f"><span>Anything we should know? <em>(optional)</em></span><textarea name="note" rows="2" placeholder="e.g. I post 2 videos a week and want Shorts from them">${esc(st.note)}</textarea></label><label class="pml-check"><input type="checkbox" name="newsletter" ${st.newsletter ? 'checked' : ''}> Send me the weekly email: what is working in content right now. Unsubscribe any time.</label><div class="pml-nav"><button type="button" class="pml-back">← Back</button><button type="submit" class="btn btn-brand pml-submit">See available times <span class="arrow">→</span></button></div><p class="pml-fine">We only use this to reply to you. <a href="/privacy-policy/" target="_blank">Privacy policy</a></p>`;
      const f = box.querySelector('input:not([type=checkbox]),button.pml-opt'); if (f && step) f.focus();
    };
    const pull = () => box.querySelectorAll('input,textarea').forEach(i => { st[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
    el.addEventListener('click', e => {
      const o = e.target.closest('.pml-opt');
      if (o) { st[o.dataset.k] = o.dataset.v; box.querySelectorAll(`.pml-opt[data-k="${o.dataset.k}"]`).forEach(b => { b.classList.toggle('on', b === o); b.setAttribute('aria-pressed', b === o); }); if (step === 0) { step = 1; pull(); render(); } return; }
      if (e.target.closest('.pml-back')) { pull(); step--; render(); return; }
      if (e.target.closest('.pml-next')) {
        pull();
        if (step === 0 && !st.service) { err.textContent = 'Pick one to continue.'; return; }
        if (step === 1 && !st.budget) { err.textContent = 'Pick a budget range. It helps us suggest the right plan.'; return; }
        if (step === 1 && !st.start) { err.textContent = 'Pick when you want to start.'; return; }
        step++; render();
      }
    });
    el.addEventListener('submit', async e => {
      e.preventDefault(); pull();
      if (!st.name) { err.textContent = 'Please add your name.'; return; }
      if (!emailOk(st.email)) { err.textContent = 'Please check your email address.'; return; }
      const btn = el.querySelector('.pml-submit'); btn.disabled = true; btn.textContent = 'Sending…';
      try {
        const r = await send({ type: 'qualify', service: st.service, link: st.link, budget: st.budget, start: st.start, name: st.name, email: st.email, note: st.note, newsletter: st.newsletter, company_site: el.company_site.value, elapsed_ms: Date.now() - st.t0 });
        markDone();
        ga('generate_lead', { lead_type: 'qualify', qualified: r.qualified ? 'yes' : 'no', budget: st.budget, service: st.service, source });
        if (st.newsletter) ga('newsletter_signup', { method: 'qualifier' });
        result(r.qualified, st);
      } catch (x) {
        btn.disabled = false; btn.innerHTML = 'See available times <span class="arrow">→</span>';
        err.innerHTML = `Something went wrong. You can <a href="${CAL}" target="_blank" rel="noopener" data-pml-skip>book the call directly</a> or email <a href="mailto:pinnaklemedia@gmail.com">pinnaklemedia@gmail.com</a>.`;
      }
    });
    render();
    return el;
  }

  function result(qualified, st) {
    const first = esc((st.name || '').split(' ')[0] || 'there');
    const calUrl = CAL + '?name=' + encodeURIComponent(st.name) + '&email=' + encodeURIComponent(st.email);
    const body = qualified
      ? h(`<div class="pml-done"><div class="pml-badge">✓ Good fit</div><h3>Thanks ${first}, let's talk.</h3><p>Pick a 15-minute slot that suits you. Prateek will look at your ${st.link ? 'channel' : 'content'} before the call and bring three ideas you can use right away.</p><a class="btn btn-brand btn-call big pml-cal" href="${esc(calUrl)}" target="_blank" rel="noopener" data-pml-skip><span class="dot"></span>Pick a time <span class="arrow">→</span></a><p class="pml-fine">Opens our calendar in a new tab. Slots are usually free within 48 hours.</p></div>`)
      : h(`<div class="pml-done"><div class="pml-badge pml-badge-soft">✓ Got it</div><h3>Thanks ${first}. Here is the best way to start.</h3><p>At this budget, the most useful first step is a <b>free audit</b>. Within 48 hours we will email you a 5-minute video with what to fix first${st.link ? ' on ' + esc(st.link) : ''}. No call needed.</p>${st.link ? '' : '<p class="pml-small">Reply to our email with your channel or profile link so we know what to look at.</p>'}<p class="pml-small">Still want to talk? <a href="${esc(calUrl)}" target="_blank" rel="noopener" class="pml-cal" data-pml-skip>Book a call anyway</a>.</p></div>`);
    const embed = document.getElementById('bookModal');   // /flow/ has its own embedded calendar
    body.querySelectorAll('.pml-cal').forEach(a => {
      if (embed) a.setAttribute('data-book', '');
      a.addEventListener('click', () => { ga('book_call_click', { qualified: qualified ? 'yes' : 'no', from: 'qualifier' }); if (embed) closeModal(true); });
    });
    const holder = modal && modal.querySelector('.pml-body');
    if (holder) { holder.innerHTML = ''; holder.appendChild(body); const b = body.querySelector('a,button'); if (b) b.focus(); }
  }

  function openQualifier(source) { ga('lead_form_open', { form: 'qualify', source }); openModal(qualifier(source), 'Book a call'); }

  // intercept every booking link (but not ones we render ourselves)
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="tidycal.com/pinnaklemedia"]');
    if (!a || a.hasAttribute('data-pml-skip') || a.closest('#bookModal') || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    const where = a.closest('header,.nav') ? 'nav' : a.closest('.cta,#connect') ? 'footer_cta' : a.closest('.pml-bar') ? 'ai_bar' : a.closest('details,.faq') ? 'faq' : 'page';
    openQualifier(where);
  }, true);

  /* ---------- 2. free audit form ---------- */
  function auditForm(kind, source, compact) {
    const a = AUDITS[kind] || AUDITS.yt;
    const t0 = Date.now();
    const el = h(`<form class="pml-audit${compact ? ' pml-audit-c' : ''}" novalidate><input type="text" name="company_site" tabindex="-1" autocomplete="off" class="pml-hp" aria-hidden="true"><div class="pml-audit-copy"><p class="pml-eyebrow">Free · no call needed</p><h3>${esc(a.title)}</h3><p>${esc(a.sub)}</p></div><div class="pml-audit-fields"><label class="pml-f"><span>${esc(a.label)}</span><input name="link" type="text" inputmode="url" placeholder="${esc(a.ph)}" required></label><label class="pml-f"><span>Your email</span><input name="email" type="email" autocomplete="email" placeholder="you@company.com" required></label><label class="pml-check"><input type="checkbox" name="newsletter" ${inEurope ? '' : 'checked'}> Also send me the weekly email on what is working in content. Unsubscribe any time.</label><button type="submit" class="btn btn-brand pml-submit">${esc(a.cta)} <span class="arrow">→</span></button><p class="pml-err" role="alert"></p><p class="pml-fine">We reply within 48 hours (Mon–Sat). <a href="/privacy-policy/" target="_blank">Privacy policy</a></p></div></form>`);
    el.addEventListener('focusin', () => { if (!el.dataset.started) { el.dataset.started = 1; ga('lead_form_open', { form: 'audit', source }); } });
    el.addEventListener('submit', async e => {
      e.preventDefault();
      const err = el.querySelector('.pml-err'), btn = el.querySelector('.pml-submit');
      const link = el.link.value.trim(), email = el.email.value.trim(), nl = el.newsletter.checked;
      err.textContent = '';
      if (link.length < 4) { err.textContent = 'Add your link so we know what to look at.'; return; }
      if (!emailOk(email)) { err.textContent = 'Please check your email address.'; return; }
      btn.disabled = true; btn.textContent = 'Sending…';
      try {
        await send({ type: 'audit', service: (ctx.service || a.title), link, email, newsletter: nl, company_site: el.company_site.value, elapsed_ms: Date.now() - t0 });
        markDone();
        ga('generate_lead', { lead_type: 'audit', qualified: 'unknown', service: ctx.service || kind, source });
        if (nl) ga('newsletter_signup', { method: 'audit' });
        el.innerHTML = `<div class="pml-done"><div class="pml-badge">✓ Request received</div><h3>Your audit is on its way.</h3><p>We will email <b>${esc(email)}</b> within 48 hours with a short video for <b>${esc(link)}</b>. Want to talk sooner? <a href="${CAL}" target="_blank" rel="noopener">Book a 15-minute call</a>.</p></div>`;
      } catch (x) {
        btn.disabled = false; btn.innerHTML = esc(a.cta) + ' <span class="arrow">→</span>';
        err.innerHTML = 'Something went wrong. Please email <a href="mailto:pinnaklemedia@gmail.com">pinnaklemedia@gmail.com</a> with your link.';
      }
    });
    return el;
  }
  document.querySelectorAll('[data-lead-audit]').forEach(slot => {
    const kind = slot.getAttribute('data-lead-audit') || ctx.audit;
    slot.classList.add('pml-audit-slot');
    slot.appendChild(auditForm(kind, 'inline', false));
  });

  /* ---------- 3. exit / deep-scroll pop-up ---------- */
  const recentlyShown = () => { const t = +store.get('pm_pop_at') || 0; return Date.now() - t < 7 * 864e5; };
  const already = () => !!store.get('pm_lead_done');
  let popped = false;
  function popup(trigger) {
    if (popped || modal || already() || recentlyShown()) return;
    popped = true; store.set('pm_pop_at', String(Date.now()));
    ga('lead_popup_view', { trigger });
    openModal(auditForm(ctx.audit, 'popup_' + trigger, true), 'Free audit');
  }
  const armAt = Date.now() + 12000;  // never in the first 12 seconds
  document.addEventListener('mouseout', e => { if (!e.relatedTarget && e.clientY <= 0 && Date.now() > armAt) popup('exit'); });
  let maxDepth = 0;
  addEventListener('scroll', () => {
    const d = (scrollY + innerHeight) / Math.max(1, document.documentElement.scrollHeight);
    maxDepth = Math.max(maxDepth, d);
    if (maxDepth > 0.6 && Date.now() > armAt + 18000) popup('scroll');
  }, { passive: true });

  /* ---------- 4. welcome bar for AI-assistant visitors ---------- */
  const aiSrc = (() => { const s = (firstRef + ' ' + utm).toLowerCase(); const m = s.match(/chatgpt|openai|perplexity|gemini\.google|claude\.ai|copilot/); return m ? { chatgpt: 'ChatGPT', openai: 'ChatGPT', perplexity: 'Perplexity', 'gemini.google': 'Gemini', 'claude.ai': 'Claude', copilot: 'Copilot' }[m[0]] : ''; })();
  if (aiSrc && !already() && store.get('pm_bar_closed') !== '1') {
    const bar = h(`<div class="pml-bar" role="region" aria-label="Welcome"><span>👋 Found us through ${esc(aiSrc)}? Get a <b>free 5-minute audit</b> of your channel or profile, no call needed.</span><button type="button" class="pml-bar-go">Get my free audit</button><button type="button" class="pml-bar-x" aria-label="Close">×</button></div>`);
    document.body.appendChild(bar);
    requestAnimationFrame(() => bar.classList.add('on'));
    ga('ai_welcome_view', { assistant: aiSrc });
    bar.querySelector('.pml-bar-go').addEventListener('click', () => { popped = true; openModal(auditForm(ctx.audit, 'ai_bar', true), 'Free audit'); bar.remove(); });
    bar.querySelector('.pml-bar-x').addEventListener('click', () => { store.set('pm_bar_closed', '1'); bar.remove(); });
  }

  // expose for buttons that want to open things directly
  window.PMLead = { book: openQualifier, audit: k => openModal(auditForm(k || ctx.audit, 'button', true), 'Free audit') };
})();
