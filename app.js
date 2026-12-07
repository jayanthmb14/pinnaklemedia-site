/* Pinnakle Media — case-study site v3 · motion + rendering
   Renders from window.PM (data.js). Motion: GSAP 3 + ScrollTrigger + MotionPath
   with graceful fallback when GSAP is unavailable. */
(() => {
  const D = window.PM;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const cleanUrl = () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); };
  cleanUrl(); scrollTo(0, 0);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  if (D) $$('[data-ssr]').forEach(n => n.remove()); /* static copies from scripts/prerender.mjs */
  const G = window.gsap; const ST = window.ScrollTrigger; const MP = window.MotionPathPlugin;
  if (G && ST) { G.registerPlugin(ST); if (MP) G.registerPlugin(MP); }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const client = slug => (slug && D.C[slug]) || null;
  const initials = name => name.replace(/·.*$/, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const avatar = (slug, cls = '') => {
    const c = client(slug);
    if (!c) return `<span class="ini ${cls}">PM</span>`;
    if (!c.photo) return `<span class="ini ${cls}">${initials(c.name)}</span>`;
    return `<img class="${cls}" src="${c.photo}" alt="${esc(c.short)} profile picture" loading="lazy" data-ini="${initials(c.name)}" onerror="PMimgFail(this)">`;
  };
  window.PMimgFail = img => { const s = document.createElement('span'); s.className = img.className + ' ini'; s.textContent = img.dataset.ini || 'PM'; img.replaceWith(s); };
  const curve = (arr, w, h, x0 = 0, pad = 4) => {
    const mx = Math.max(...arr), mn = Math.min(...arr); const n = arr.length - 1;
    const pts = arr.map((v, i) => [x0 + i / n * w, h - pad - (v - mn) / (mx - mn || 1) * (h - pad * 2)]);
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i]; const cx = (a + c) / 2; d += ` C${cx.toFixed(1)},${b.toFixed(1)} ${cx.toFixed(1)},${e.toFixed(1)} ${c.toFixed(1)},${e.toFixed(1)}`; }
    return { d, pts };
  };
  const ytThumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const PLAY = '<div class="play"><svg viewBox="0 0 24 24" fill="#0f0f0f"><path d="M8 5v14l11-7z"/></svg></div>';
  /* our mark over every player we can't burn it into (YouTube), and no download/PiP on our own files */
  const WM = '<img class="wm" src="assets/brand/logo-light.svg" alt="" aria-hidden="true">';
  const NODL = 'controlslist="nodownload noplaybackrate" disablepictureinpicture oncontextmenu="return false"';
  const srcKey = s => { s = (s || '').toLowerCase(); if (s.includes('slack')) return 'slack'; if (s.includes('mail')) return 'email'; if (s.includes('whatsapp') || s.includes('telegram')) return 'whatsapp'; if (s.includes('call') || s.includes('review') || s.includes('tidycal') || s.includes('notes')) return 'call'; if (s.includes('deck')) return 'deck'; return 'other'; };

  /* ---------------- per-case charts (each case gets its own shape) ---------------- */
  const VIZ = D.viz || {};
  const vizSvg = slug => {
    const v = VIZ[slug]; if (!v) return ''; const W = 120, H = 48; let inner = '';
    if (v.t === 'bars') {
      const n = v.d.length, gap = 3, bw = (W - gap * (n - 1)) / n, mx = Math.max(...v.d);
      inner = v.d.map((x, i) => { const h = Math.max(2, x / mx * (H - 4)); const hi = v.hi ? v.hi.includes(i) : i >= n - 3; return `<rect class="bar ${hi ? 'hi' : ''}" x="${(i * (bw + gap)).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>`; }).join('');
    } else if (v.t === 'spike' || v.t === 'area') {
      const { d, pts } = curve(v.d, W, H); const mx = Math.max(...v.d);
      const spikes = v.t === 'spike' ? v.d.map((x, i) => x > mx * .5 ? `<circle class="dot hi" cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="3.5"/>` : '').join('') : `<circle class="dot hi" cx="${pts[pts.length - 1][0].toFixed(1)}" cy="${pts[pts.length - 1][1].toFixed(1)}" r="3.5"/>`;
      inner = `<path class="ar" d="${d} L${W},${H} L0,${H} Z"/><path class="ln" d="${d}"/>${spikes}`;
    } else if (v.t === 'step') {
      const n = v.d.length, mx = Math.max(...v.d); const pts = v.d.map((x, i) => [i / (n - 1) * W, H - 4 - x / mx * (H - 12)]);
      let d = `M${pts[0][0]},${pts[0][1].toFixed(1)}`; for (let i = 1; i < n; i++) d += ` H${pts[i][0].toFixed(1)} V${pts[i][1].toFixed(1)}`;
      const m = v.marker; inner = `<path class="ln" d="${d}"/>${m != null ? `<circle class="dot hi" cx="${pts[m][0].toFixed(1)}" cy="${pts[m][1].toFixed(1)}" r="4"/><text class="mk" x="${(pts[m][0] + 7).toFixed(1)}" y="${(pts[m][1] + 3).toFixed(1)}">$</text>` : ''}`;
    } else if (v.t === 'ratio') {
      const n = v.n, k = v.k, gap = 4, pw = (W - gap * (n - 1)) / n;
      inner = Array.from({ length: n }, (_, i) => `<rect class="pill ${i < k ? 'hi' : ''}" x="${(i * (pw + gap)).toFixed(1)}" y="${i < k ? 4 : 14}" width="${pw.toFixed(1)}" height="${i < k ? H - 4 : H - 14}" rx="3"/>`).join('');
    } else if (v.t === 'beforeafter') {
      const all = [...v.a.map(x => [x, 0]), ...v.b.map(x => [x, 1])], n = all.length, gap = 3, bw = (W - gap * (n - 1) - 8) / n, mx = Math.max(...v.b);
      inner = all.map(([x, hi], i) => { const h = Math.max(2, x / mx * (H - 4)); return `<rect class="bar ${hi ? 'hi' : ''}" x="${(i * (bw + gap) + (hi ? 8 : 0)).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>`; }).join('');
      const sx = (v.a.length * (bw + gap) + 2).toFixed(1); inner += `<line class="stem" x1="${sx}" x2="${sx}" y1="2" y2="${H}" stroke-dasharray="2 3"/>`;
    } else if (v.t === 'dots') {
      const n = v.d.length, mx = Math.max(...v.d), mn = Math.min(...v.d);
      inner = v.d.map((x, i) => { const cx = (i / (n - 1) * (W - 8) + 4).toFixed(1), cy = (H - 4 - (x - mn) / (mx - mn || 1) * (H - 12)).toFixed(1); return `<line class="stem" x1="${cx}" x2="${cx}" y1="${cy}" y2="${H}"/><circle class="sc" cx="${cx}" cy="${cy}" r="${x === mx ? 4.5 : 3.2}"/>`; }).join('');
    } else if (v.t === 'dual') {
      const all = [...v.a, ...v.b], mx = Math.max(...all), mn = Math.min(...all);
      const path = (arr, x0, x1) => { const n = arr.length - 1; const pts = arr.map((x, i) => [x0 + i / n * (x1 - x0), H - 10 - (x - mn) / (mx - mn || 1) * (H - 16)]); let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i]; const cx = (a + c) / 2; d += ` C${cx.toFixed(1)},${b.toFixed(1)} ${cx.toFixed(1)},${e.toFixed(1)} ${c.toFixed(1)},${e.toFixed(1)}`; } return d; };
      inner = `<path class="ln grey" d="${path(v.a, 0, W * .45)}"/><path class="ln" d="${path(v.b, W * .55, W)}"/><text class="lbl" x="0" y="${H}">before</text><text class="lbl" x="${W * .55}" y="${H}">after</text>`;
    } else if (v.t === 'grid') {
      const r = v.rows, c = v.cols, cw = W / c, ch = H / r;
      inner = Array.from({ length: r * c }, (_, i) => `<circle class="cell hi" cx="${((i % c) * cw + cw / 2).toFixed(1)}" cy="${(Math.floor(i / c) * ch + ch / 2).toFixed(1)}" r="${(Math.min(cw, ch) * .3).toFixed(1)}"/>`).join('');
    }
    return `<div class="viz ${v.c || ''}"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true" data-viz="${v.t}">${inner}</svg></div>`;
  };

  /* ---------------- render: ticker ---------------- */
  const ticker = $('#ticker');
  if (ticker) {
    const items = D.marquee.map(s => { const c = client(s); return `<div class="tchip" data-client="${s}">${avatar(s)}<div><b>${esc(c.short)}</b><span>${esc(c.subs || c.niche)}</span></div></div>`; }).join('');
    ticker.innerHTML = items + items;
  }

  /* ---------------- render: brands row + receipts ---------------- */
  const brands = $('#brands');
  if (brands) { const items = (D.brands || []).map(([s, line]) => { const c = client(s); return c ? `<div class="bchip" data-client="${s}">${avatar(s)}<div><b>${esc(c.short)}</b><span>${esc(line)}</span></div></div>` : ''; }).join(''); brands.innerHTML = items + items; }
  const receiptsFor = slug => { const rs = (D.receipts || []).filter(r => r.c === slug); return rs.length ? `<h5>Receipts</h5><div class="rgal">${rs.map(r => `<figure><img src="${r.img}" alt="${esc(r.src)} screenshot: ${esc(r.title)}" loading="lazy"><figcaption><span class="rs">${esc(r.src)}</span>${esc(r.title)} · ${esc(r.text)}</figcaption></figure>`).join('')}</div>` : ''; };
  const hasReceipt = slug => (D.receipts || []).some(r => r.c === slug);

  /* ---------------- render: hero avatars (rotating stack) ---------------- */
  const hv = $('#heroAvatars');
  if (hv) {
    const pool = D.marquee.filter(s => client(s));
    const N = innerWidth > 760 ? 9 : 6;
    hv.innerHTML = pool.slice(0, N).map(s => `<span class="av" title="${esc(client(s).short)}">${avatar(s)}</span>`).join('');
    if (G && !reduce) { let idx = N; setInterval(() => { const slot = $$('.av', hv)[idx % N]; const s = pool[idx % pool.length]; idx++; if (!slot || document.hidden) return; G.to(slot, { scale: 0, rotation: -40, duration: .28, ease: 'power2.in', onComplete: () => { slot.innerHTML = avatar(s); slot.title = client(s).short; G.to(slot, { scale: 1, rotation: 0, duration: .55, ease: 'back.out(2)' }); } }); }, 2400); }
  }

  /* ---------------- render: cases ---------------- */
  const bento = $('#bento');
  if (bento) {
    bento.innerHTML = D.cases.map((k, i) => {
      const c = client(k.slug);
      const chips = k.chips.map(([t, kind]) => `<span class="chip ${kind}">${esc(t)}</span>`).join('') + (hasReceipt(k.slug) && !k.proof ? '<span class="chip proof">Dashboard screenshot</span>' : '');
      const meta = `<div class="case-meta"><span class="tag">${esc(k.tag)}</span><span class="plat">${esc(c.platform)}</span></div>`;
      const who = `<div class="who">${avatar(k.slug)}<div><b>${esc(c.short)}</b><span>${esc(c.niche)}</span></div></div>`;
      const big = `<div class="bigrow"><div class="case-big"><span class="n">${esc(k.big)}</span><span class="u">${esc(k.unit)}</span></div>${vizSvg(k.slug)}</div>`;
      if (k.theme === 'proof') {
        return `<article class="case wide proof rv" data-case="${k.slug}" data-d="${i % 3}">
          <div class="proof-grid"><div class="proof-txt">${meta}${who}${big}<div class="case-title">${esc(k.title)}</div><p class="case-desc">${esc(k.desc)}</p><div class="chips">${chips}</div><span class="case-more">Open case study <span class="arrow">→</span></span></div>
          <div class="proof-img" data-label="${esc(k.proofLabel || 'YouTube Studio · 28 days')}"><img src="${k.proof}" alt="${esc(k.proofAlt || `YouTube Studio analytics for ${c.short}`)}" loading="lazy"></div></div></article>`;
      }
      const money = k.theme === 'money' ? `<div class="money-fx" aria-hidden="true">${Array.from({ length: 14 }, (_, j) => `<i style="left:${(j * 7 + 3) % 96}%;animation-delay:${(j * .37) % 2.4}s;font-size:${16 + (j % 3) * 6}px">$</i>`).join('')}</div>` : '';
      return `<article class="case ${k.theme} ${k.size || ''} rv" data-case="${k.slug}" data-d="${i % 3}">
        <div class="case-corner"></div>${money}${meta}${who}${big}
        <div class="case-title">${esc(k.title)}</div><p class="case-desc">${esc(k.desc)}</p>
        <div class="chips">${chips}</div><span class="case-more">Open case study <span class="arrow">→</span></span></article>`;
    }).join('');
  }
  const winCat = k => (k.startsWith('$') || /lead|payout/i.test(k)) ? 'money' : /[%×→KM]|\/mo/.test(k) ? 'growth' : 'volume';
  const wins = $('#wins');
  if (wins) wins.insertAdjacentHTML('beforeend', D.wins.map(([k, slug, t, short, year], i) => {
    const c = client(slug); const letters = [...k].map((ch, j) => `<i style="--i:${j}">${esc(ch)}</i>`).join('');
    return `<div class="wrow ${winCat(k)} rv" data-client="${slug}" data-d="${i % 3}"><span class="wk">${letters}</span><span class="wc">${avatar(slug)}<span>${esc(c ? c.short : '')}</span></span><span class="wt">${esc(short || '')}</span><span class="wy">${esc(year || '')}</span></div>`;
  }).join(''));

  /* numbers: "how we know" graphics */
  $$('.how .dots').forEach(d => d.innerHTML = Array.from({ length: 100 }, (_, i) => `<i style="--i:${i}"></i>`).join(''));
  $$('.how .strip').forEach(d => d.innerHTML = Array.from({ length: 30 }, (_, i) => `<i style="--i:${i};--h:${((i * 37) % 100) / 100}"></i>`).join(''));
  if (!fine) $$('.num').forEach(n => n.addEventListener('click', () => { const o = n.classList.contains('open'); $$('.num.open').forEach(x => x.classList.remove('open')); if (!o) n.classList.add('open'); }));
  /* LinkedIn cadence grid */
  $$('.cad').forEach(d => d.innerHTML = Array.from({ length: 30 }, (_, i) => `<i style="--i:${i};--o:${(0.35 + ((i * 53) % 65) / 100).toFixed(2)}"></i>`).join(''));

  /* ---------------- vehicles: the ride upgrades every year ---------------- */
  const MARK = (x, y, s) => `<use href="#pm-mark" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
  const WHEEL = (cx, cy, r, spokes = true) => `<g class="wheel"><circle cx="${cx}" cy="${cy}" r="${r}"/>${spokes ? `<path d="M${cx} ${cy - r + 2}V${cy + r - 2}M${cx - r + 2} ${cy}H${cx + r - 2}"/>` : ''}</g>`;
  const VEH = [
    /* 2022 · hand cart */
    `<g class="veh"><path class="bd" d="M16 20h34v15H16z"/>${MARK(28, 23, 10)}<path class="st" d="M50 24l18-11M50 35h4"/>${WHEEL(28, 38, 5.5)}${WHEEL(44, 38, 5.5)}</g>`,
    /* 2023 · bicycle */
    `<g class="veh"><path class="st" d="M20 34l12-16h16l10 16M32 18l7 16H20M39 34l9-16M48 18l4-6M28 14h9M30 14l2 4M52 12l6 1"/>${MARK(34, 22, 9)}${WHEEL(20, 34, 9)}${WHEEL(58, 34, 9)}</g>`,
    /* 2024 · car */
    `<g class="veh"><path class="bd" d="M8 34v-8q0-4 4-4h10l8-10h22l8 10h10q4 0 4 4v8z"/><path class="gl" d="M32 14h18l6 8H26z"/>${MARK(36, 24, 9)}<circle class="lamp" cx="70" cy="27" r="2"/>${WHEEL(22, 35, 6)}${WHEEL(60, 35, 6)}</g>`,
    /* 2025 · metro */
    `<g class="veh"><path class="st" d="M30 10l4-6h10"/><path class="bd" d="M6 30V16q0-6 6-6h50q14 0 14 14v6q0 4-4 4H10q-4 0-4-4z"/><rect class="gl" x="12" y="15" width="12" height="9" rx="2"/><rect class="gl" x="28" y="15" width="12" height="9" rx="2"/><rect class="gl" x="44" y="15" width="10" height="9" rx="2"/>${MARK(58, 15, 9)}<circle class="lamp" cx="71" cy="27" r="2.2"/>${WHEEL(18, 37, 4, false)}${WHEEL(30, 37, 4, false)}${WHEEL(52, 37, 4, false)}${WHEEL(64, 37, 4, false)}</g>`,
    /* 2026 · rocket */
    `<g class="veh"><ellipse class="glow" cx="40" cy="41" rx="22" ry="3"/><path class="flame" d="M16 22L1 15l6 7-6 7z"/><path class="bd" d="M20 13L10 5v12zM20 31l-10 8V27z"/><path class="bd" d="M18 13h34q14 4 20 9-6 5-20 9H18q-3 0-3-3V16q0-3 3-3z"/><path class="gl" d="M52 13q14 4 20 9-6 5-20 9z"/><circle class="bd" cx="38" cy="22" r="6.5"/>${MARK(32.5, 16.5, 11)}</g>`,
  ];
  const pylon = (i, h) => {
    if (i === 0) return `<path class="py" d="M0 0V${h}M-9 16H9"/>`;
    if (i === 1) return `<path class="py" d="M0 0V${h}"/><path class="py f" d="M0 18H18V30H0z"/>`;
    if (i === 2) return `<path class="py" d="M0 0V${h}M0 30Q0 18 14 18"/><circle class="lamp" cx="16" cy="18" r="4.5"/>`;
    if (i === 3) { let ties = ''; for (let y = 24; y < h; y += 34) ties += `M-7 ${y}H7`; return `<path class="py" d="M-7 0V${h}M7 0V${h}${ties}"/><path class="py f" d="M-18 ${h - 6}H18V${h}H-18z"/>`; }
    let z = 'M-9 0', y = 0, s = 1; while (y < h - 16) { y += 16; z += `L${9 * s} ${y}`; s = -s; }
    return `<path class="py" d="M-9 0V${h}M9 0V${h}"/><path class="py" d="${z}" opacity=".7"/><circle class="lamp" cx="0" cy="-16" r="3.5"/>`;
  };

  /* ---------------- render: ascent (timeline) ---------------- */
  const ST_X = [100, 340, 600, 860, 1100], ST_Y = [420, 360, 290, 210, 140], GROUND = 500;
  const cablePath = 'M100,420 C220,420 230,360 340,360 S490,290 600,290 S750,210 860,210 S990,140 1100,140';
  const svgA = $('#ascentSvg'), stage = $('#ascentStage');
  const statsHtml = t => `<div class="ystats">${(t.stats || []).map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
  const facesHtml = (t, n = 6) => t.clients.slice(0, n).map(s => { const c = client(s); return c ? `<img src="${c.photo}" alt="${esc(c.short)} profile picture" title="${esc(c.short)}" loading="lazy" data-ini="${initials(c.name)}" onerror="PMimgFail(this)">` : ''; }).join('') + (t.clients.length > n ? `<span class="more">+${t.clients.length - n} more</span>` : '');
  if (svgA && stage) {
    const stations = D.timeline.map((t, i) => `<g class="station" data-i="${i}" transform="translate(${ST_X[i]},${ST_Y[i]})">${pylon(i, GROUND - ST_Y[i])}<circle class="node" r="9"/><text y="62" text-anchor="middle">${t.year}</text><text class="sub" y="84" text-anchor="middle">${esc(t.label)}</text></g>`).join('');
    svgA.innerHTML = `<path class="cable" d="${cablePath}"/><path class="cable-done" id="cableDone" d="${cablePath}"/>${stations}
      <g class="gondola" id="gondola">${VEH.map((v, i) => `<g class="vwrap" transform="translate(-40,-44)"><g class="vslot" data-v="${i}">${v}</g></g>`).join('')}</g>`;
    stage.insertAdjacentHTML('beforeend', D.timeline.map((t, i) => {
      const above = i <= 2; const left = ST_X[i] / 1200 * 100, top = ST_Y[i] / 520 * 100;
      return `<div class="yearcard" data-i="${i}" data-year-i="${i}" style="left:${left}%;top:${top}%;transform-origin:center;${above ? 'translate:-50% calc(-100% - 70px)' : 'translate:-50% 104px'}"><div class="yhead"><h4>${esc(t.hl || t.title)}</h4><svg class="yveh" viewBox="0 0 80 44" aria-hidden="true">${VEH[i]}</svg></div>${statsHtml(t)}<div class="faces">${facesHtml(t)}</div><span class="ycta">Read the full ${t.year} story →</span></div>`;
    }).join(''));
  }
  const mob = $('#ascentMobile'), stripSvg = $('#stripSvg');
  if (mob) mob.insertAdjacentHTML('beforeend', D.timeline.map((t, i) => `<div class="mstop" data-i="${i}" data-year-i="${i}"><div class="mhd"><div><div class="y">${t.year}</div><div class="l">${esc(t.label)}</div></div><svg class="mveh" viewBox="0 0 80 44" aria-hidden="true">${VEH[i]}</svg></div><h4>${esc(t.title)}</h4><p>${esc(t.text)}</p>${statsHtml(t)}<div class="faces">${facesHtml(t)}</div><div class="chips">${t.chips.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div><span class="ycta">Read the full ${t.year} story →</span></div>`).join(''));
  const MX = [28, 112, 196, 280, 364], MY = [118, 99, 79, 59, 38], MGROUND = 136;
  const stripPath = 'M28,118 C60,118 70,99 112,99 S160,79 196,79 S240,59 280,59 S325,38 364,38';
  if (stripSvg) stripSvg.innerHTML = `<path class="cable" d="${stripPath}"/><path class="cable-done" id="stripDone" d="${stripPath}"/>` +
    D.timeline.map((t, i) => `<g class="sst" data-i="${i}" transform="translate(${MX[i]},${MY[i]})"><path class="py" d="M0 0V${MGROUND - MY[i]}"/><circle r="5"/><text y="${MGROUND - MY[i] + 12}" text-anchor="middle">${t.year}</text></g>`).join('') +
    `<text class="odo-s" id="odoStrip" x="384" y="14" text-anchor="end"><tspan id="odoStripM">Nov</tspan> 2022</text><g id="gondolaM">${VEH.map((v, i) => `<g class="vwrap" transform="translate(-26,-28) scale(.65)"><g class="vslot" data-v="${i}">${v}</g></g>`).join('')}</g>`;

  const SRC_ICON = {
    slack: '<svg viewBox="0 0 24 24"><path d="M6 15a2 2 0 1 1-2-2h2zm1 0a2 2 0 0 1 4 0v5a2 2 0 0 1-4 0zM9 6a2 2 0 1 1 2-2v2zm0 1a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4zm9 2a2 2 0 1 1 2 2h-2zm-1 0a2 2 0 0 1-4 0V4a2 2 0 0 1 4 0zm-2 9a2 2 0 1 1-2 2v-2zm0-1a2 2 0 0 1 0-4h5a2 2 0 0 1 0 4z"/></svg>',
    email: '<svg viewBox="0 0 24 24"><path d="M2 5.5A1.5 1.5 0 0 1 3.5 4h17A1.5 1.5 0 0 1 22 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5v-13zm2 .7v.6l8 5 8-5v-.6l-8 5-8-5zm0 2.9V18h16V9.1l-8 5-8-5z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 12 12 0 0 0 4.6 4c1.7.7 2.1.6 2.8.5a2.4 2.4 0 0 0 1.6-1.1 2 2 0 0 0 .1-1.1c0-.1-.2-.2-.5-.3z"/></svg>',
    call: '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1z"/></svg>',
    deck: '<svg viewBox="0 0 24 24"><path d="M3 4h18v2h-1v10H4V6H3V4zm3 4v6h12V8H6zm5 10h2v1.6l2.5 2.4-1.4 1.4L12 19.3l-2.1 2.1-1.4-1.4L11 17.6V18z"/></svg>',
    review: '<svg viewBox="0 0 24 24"><path d="M3 17.3V21h3.7L17.8 9.9l-3.7-3.7L3 17.3zm17.7-10.2a1 1 0 0 0 0-1.4l-2.4-2.4a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7 1.9-1.7z"/></svg>',
  };
  /* ---------------- playbooks: LinkedIn → Instagram → YouTube ---------------- */
  const PB_LOGO = { tiktok: 'M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.3 7.3 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6z', reddit: 'M22 12.1a2.2 2.2 0 0 0-3.7-1.6 10.7 10.7 0 0 0-5.8-1.8l1-4.6 3.2.7a1.5 1.5 0 1 0 .2-1l-3.6-.8a.5.5 0 0 0-.6.4l-1.1 5.3a10.8 10.8 0 0 0-5.9 1.8 2.2 2.2 0 1 0-2.4 3.6 4.3 4.3 0 0 0 0 .7c0 3.4 3.9 6.1 8.7 6.1s8.7-2.7 8.7-6.1a4.3 4.3 0 0 0 0-.7 2.2 2.2 0 0 0 1.3-2zM7 13.6a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0zm8.6 4.1a5.6 5.6 0 0 1-3.6 1.1 5.6 5.6 0 0 1-3.6-1.1.4.4 0 0 1 .6-.6 4.8 4.8 0 0 0 3 .9 4.8 4.8 0 0 0 3-.9.4.4 0 0 1 .6.6zm-.3-2.6a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z', x: 'M17.8 3h3l-6.7 7.7L22 21h-6.2l-4.8-6.3L5.4 21h-3l7.2-8.2L2 3h6.3l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z', linkedin: 'M20.4 2H3.6A1.6 1.6 0 0 0 2 3.6v16.8A1.6 1.6 0 0 0 3.6 22h16.8a1.6 1.6 0 0 0 1.6-1.6V3.6A1.6 1.6 0 0 0 20.4 2zM8 19H5V9h3v10zM6.5 7.7a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4zM19 19h-3v-4.9c0-1.2 0-2.7-1.6-2.7s-1.9 1.3-1.9 2.6V19h-3V9h2.9v1.4a3.2 3.2 0 0 1 2.8-1.6c3 0 3.6 2 3.6 4.6V19z', instagram: 'M12 2.2c3.2 0 3.6 0 4.8.1 3.2.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8C2.4 3.9 4 2.4 7.2 2.3c1.2-.1 1.6-.1 4.8-.1zm0 4.7a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2zm0 8.4a3.3 3.3 0 1 1 0-6.6 3.3 3.3 0 0 1 0 6.6zm5.3-9.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z', youtube: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .6 12a31 31 0 0 0 .4 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .4-4.8 31 31 0 0 0-.4-4.8zM9.7 15.1V8.9l6 3.1-6 3.1z' };
  const AV_SVG = '<svg viewBox="0 0 40 40"><defs><linearGradient id="avg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBE100"/><stop offset="1" stop-color="#F6951B"/></linearGradient></defs><circle cx="20" cy="20" r="20" fill="url(#avg)"/><path d="M8 40c1-8 6-12 12-12s11 4 12 12z" fill="#1F2A44"/><path d="M14.5 27.5h11" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="16" r="7.5" fill="#F3C9A5"/><path d="M12.4 15.2c.4-5.2 3.7-7.6 7.6-7.6s7.2 2.4 7.6 7.6c-1.6-1.9-3.9-2.6-7.6-2.6s-6 .7-7.6 2.6z" fill="#2B1B12"/><path d="M14.8 17.2h3.4M21.8 17.2h3.4" stroke="#1F2A44" stroke-width="1.4" stroke-linecap="round"/></svg>';
  const pbEl = $('#playbook'); let pbState = -1, pbBusy = false, pbPending = -1;
  const setDial = i => { const d = $('#pbDial'); if (!d) return; $$('.dl', d).forEach((x, k) => x.classList.toggle('on', k === i)); const cur = $('.dl-cursor', d); if (cur) { const y = i * (pbEl.classList.contains('compact') ? 42 : 50); if (G && !reduce) G.to(cur, { y, duration: .55, ease: 'power3.inOut' }); else cur.style.transform = `translateY(${y}px)`; } };
  const pbPhone = pb => `<div class="li-head"><span class="li-av" aria-hidden="true">${AV_SVG}</span><div><b>${esc(pb.phone.who)}</b><span>${esc(pb.phone.sub)}</span></div></div>
      <div class="li-stat"><span>${esc(pb.phone.label)}</span><b><span data-count="${pb.phone.n}" data-suffix="${esc(pb.phone.suffix)}">0</span></b><em>${esc(pb.phone.up)}</em></div>
      <div class="li-posts" aria-hidden="true"><i></i><i></i><i></i></div><div class="li-react">${pb.phone.react.map(([n, l]) => `<span><b data-count="${n}">0</b> ${esc(l)}</span>`).join('')}</div>
      <div class="li-bars">${pb.phone.bars.map(h => `<i style="--h:${h}"></i>`).join('')}</div>
      <div class="li-cad"><span>${esc(pb.phone.cad)}</span><div class="cad">${Array.from({ length: 30 }, (_, i) => `<i style="--i:${i};--o:${(.25 + ((i * 7) % 10) / 12).toFixed(2)}"></i>`).join('')}</div></div><div class="li-src"><span><i></i>Source: ${esc(pb.source)}</span><span>Updated Sep 2026</span></div>`;
  const pbSideHtml = pb => `<div class="eyebrow" style="margin-bottom:8px">${esc(pb.eyebrow)}</div><h3 class="h3">${pb.title}</h3><p class="small muted" style="max-width:46ch;margin:10px 0 18px">${esc(pb.intro)}</p><ol class="pb-steps">${pb.steps.map(([b, t], i) => `<li style="--i:${i}"><b>${esc(b)}</b>${esc(t)}</li>`).join('')}</ol>${pb.clients && pb.clients.length ? `<div class="pb-proof"><span class="faces">${pb.clients.map(sl => avatar(sl)).join('')}</span><span>Run for <b>${pb.clients.map(sl => client(sl) ? client(sl).short : '').filter(Boolean).join(', ')}</b> · every number traces to a dashboard, report or payment.</span></div>` : `<div class="pb-proof"><span>${esc(pb.source)}. We publish results only once a client dashboard shows them.</span></div>`}`;
  const pbResHtml = pb => pb.results.map(([k, t]) => `<div><span class="k">${esc(k)}</span><span>${esc(t)}</span></div>`).join('');
  const setPlaybook = (i, instant) => {
    if (!pbEl || !D.playbooks || i === pbState) return;
    if (pbBusy) { pbPending = i; return; }
    const pb = D.playbooks[i]; pbState = i;
    $$('#pbTabs button').forEach((b, k) => b.classList.toggle('on', k === i));
    const apply = () => {
      pbEl.style.setProperty('--pb', pb.color); pbEl.style.setProperty('--pb2', pb.color2); document.body.style.setProperty('--pb', pb.color); document.body.style.setProperty('--pb2', pb.color2);
      const lg = $('#pbLogo path'); if (lg) lg.setAttribute('d', PB_LOGO[pb.key] || '');
      setDial(i);
      $('#pbCard').innerHTML = pbPhone(pb); $('#pbSide').innerHTML = pbSideHtml(pb); $('#pbResults').innerHTML = pbResHtml(pb);
      $$('#pbCard [data-count]').forEach(countEl);
    };
    if (instant || !G || reduce) { apply(); return; }
    pbBusy = true; pbEl.classList.add('sw');
    const ph = $('.phone');
    G.timeline({ onComplete: () => { pbBusy = false; if (pbPending >= 0 && pbPending !== pbState) { const n = pbPending; pbPending = -1; setPlaybook(n); } else pbPending = -1; } })
      .to(ph, { rotateY: 90, duration: .22, ease: 'power2.in' })
      .add(() => { apply(); pbEl.classList.remove('sw'); })
      .to(ph, { rotateY: 0, duration: .36, ease: 'power2.out' });
  };
  if (pbEl && D.playbooks) {
    $('#pbTabs').innerHTML = D.playbooks.map((pb, i) => `<button type="button" role="tab" style="--c:${pb.color}"><i></i>${esc(pb.name)}</button>`).join('');
    const dial = $('#pbDial'); if (dial) dial.insertAdjacentHTML('beforeend', D.playbooks.map((pb, i) => `<span class="dl" data-key="${pb.key}"><svg viewBox="0 0 24 24"><path d="${PB_LOGO[pb.key] || ''}"/></svg><span class="dl-lbl">${esc(pb.name)} · ${String(i + 1).padStart(2, '0')}/${String(D.playbooks.length).padStart(2, '0')}</span></span>`).join(''));
    $$('#pbTabs button').forEach((b, i) => b.addEventListener('click', () => { pbManual = true; setPlaybook(i); }));
  }
  let pbManual = false;
  setTimeout(() => setPlaybook(0, true), 0);
  /* ---------------- render: testimonials ---------------- */
  { const vc = $('#vtCount'); if (vc) { const n = new Set((D.videoTestimonials || []).map(v => v.client || v.yt || v.mp4)).size; const W = ['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty']; vc.textContent = W[n] || String(n); } }
  const vgrid = $('#vgrid');
  if (vgrid) vgrid.innerHTML = D.videoTestimonials.map((v, i) => {
    const c = client(v.client); const poster = v.poster || (v.yt ? ytThumb(v.yt) : '');
    return `<div class="vcard rv" data-video="${v.yt ? 'yt:' + v.yt : 'mp4:' + v.mp4}" data-orient="${v.orient}" ${v.client ? `data-client="${v.client}"` : ''} data-d="${i % 4}"><div class="thumb" style="background-image:url('${poster}')">${PLAY}<div class="cap">${esc(c ? c.short : 'Client message')}</div></div><div class="vmeta"><b>${esc(v.title)}</b><span>${esc(v.meta)}</span></div></div>`;
  }).join('');
  const tgrid = $('#tgrid');
  if (tgrid) {
    const groups = new Map();
    D.quotes.forEach(q => { if (!groups.has(q.c)) groups.set(q.c, []); groups.get(q.c).push(q); });
    const order = [...groups.entries()].sort((a, b) => (b[1].some(q => q.star) ? 1 : 0) - (a[1].some(q => q.star) ? 1 : 0) || b[1].length - a[1].length);
    tgrid.innerHTML = order.map(([slug, qs], i) => {
      const sorted = [...qs].sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0));
      const main = sorted[0], rest = sorted.slice(1, 3); const c = client(slug);
      const short = c ? c.short : ''; let role = main.role || '';
      if (short && role === short) role = ''; else if (short && role.startsWith(short + ' · ')) role = role.slice(short.length + 3);
      const sub = [(short && short !== main.who) ? short : '', role].filter(Boolean).join(' · ');
      const lines = rest.map(q => `<div class="ql"><span>“${esc(q.q)}”</span><small>${esc(q.src)} · ${esc(q.date)}</small></div>`).join('');
      return `<div class="tcard rv ${main.star ? 'star' : ''} ${i >= 9 ? 'extra' : ''}" data-client="${slug}" data-src="${srcKey(main.src)}" data-d="${i % 3}" style="--i:${Math.max(0, i - 9)}"><span class="src">${SRC_ICON[srcKey(main.src)] || ''}${esc(main.src)} · ${esc(main.date)}</span><div class="q">${esc(main.q)}</div>${lines}<div class="who">${avatar(slug)}<div><b>${esc(main.who)}</b><span>${esc(sub)}</span></div></div></div>`;
    }).join('');
    const btn = $('#moreQuotes'); if (btn) btn.textContent = `Show all ${order.length} clients`;
  }

  /* ---------------- render: work ---------------- */
  const shorts = $('#shorts');
  const shortCard = (s, i) => {
    const c = client(s.client); const brand = c ? `<span class="brand">${avatar(s.client)}${esc(c.short)}</span>` : `<span class="brand">${s.sample ? 'Sample edit' : 'Pinnakle Media'}</span>`;
    const poster = s.poster || ytThumb(s.yt);
    return `<div class="short rv" data-video="${s.mp4 ? 'mp4:' + s.mp4 : 'yt:' + s.yt}" ${s.client ? `data-client="${s.client}"` : ''} data-orient="portrait" data-d="${i % 5}" style="background-image:url('${poster}')">${s.loop ? `<video muted loop playsinline preload="none" src="${s.loop}"></video>` : ''}${brand}${PLAY}<div class="cap">${esc(s.title)}${s.views ? ` · <span style="opacity:.8">${esc(s.views)}</span>` : ''}</div></div>`;
  };
  /* the reel wall: two rows of every self-hosted reel drifting in opposite directions; hover pauses a row, tap opens the reel */
  const wall = $('#reelwall');
  if (wall) {
    const pool = D.samples.shorts.filter(s => s.mp4);
    const tile = s => `<button class="rw-tile" data-video="mp4:${s.mp4}" data-orient="portrait" ${s.client ? `data-client="${s.client}"` : ''} style="background-image:url('${s.poster}')" aria-label="${esc(s.title)}"></button>`;
    const row = (list, rev) => `<div class="rw-row${rev ? ' rev' : ''}"><div class="rw-track">${list.map(tile).join('')}${list.map(tile).join('')}</div></div>`;
    const half = Math.ceil(pool.length / 2);
    wall.innerHTML = row(pool.slice(0, half)) + row(pool.slice(half), true) + `<div class="rw-badge"><b>${D.samples.shorts.length + D.samples.longs.length}</b> edits on this page · every one cut by our team</div>`;
  }
  if (shorts && D.samples.styles) {
    /* By edit style: a chip bar to jump between styles, then one block per style (how it's made + the best examples) */
    const byKey = Object.fromEntries(D.samples.shorts.map(s => [s.mp4 ? s.mp4.split('/').pop().replace('.mp4', '') : s.yt, s]));
    shorts.className = 'estyles';
    shorts.innerHTML = `<div class="estyle-nav">${D.samples.styles.map(st => `<a href="#style-${st.key}" data-style="${st.key}"><b>${st.n}</b>${esc(st.name)}</a>`).join('')}</div>` +
      D.samples.styles.map(st => `<div class="estyle rv" id="style-${st.key}">
        <div class="estyle-info"><div class="estyle-n">${st.n}</div><span class="tag">${esc(st.tag)}</span><h3>${esc(st.name)}</h3><p class="estyle-trend">${esc(st.trend)}</p>
          <ol class="estyle-how">${st.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol><p class="estyle-best"><span>Best for</span>${esc(st.best)}</p></div>
        <div class="estyle-reels">${st.pick.map((k, i) => byKey[k] ? shortCard(byKey[k], i) : '').join('')}</div></div>`).join('');
    shorts.addEventListener('click', e => { const a = e.target.closest('.estyle-nav a'); if (!a) return; e.preventDefault(); const t = document.getElementById('style-' + a.dataset.style); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 110, behavior: 'smooth' }); });
  } else if (shorts) shorts.innerHTML = D.samples.shorts.map(shortCard).join('');
  const carousels = $('#carousels');
  if (carousels && D.samples.carousels) carousels.innerHTML = D.samples.carousels.map((k, i) => `<div class="carousel rv" data-d="${i % 3}"><div class="car-strip" tabindex="0" aria-label="${esc(k.brand)} carousel: ${esc(k.title)}">${k.slides.map((src, j) => `<img src="${src}" alt="${esc(k.brand)} carousel, slide ${j + 1} of ${k.slides.length}" loading="lazy">`).join('')}</div><div class="car-meta"><span class="tag">${esc(k.brand)} · ${k.slides.length} slides</span><b>${esc(k.title)}</b><span>${esc(k.note)}</span><span class="car-hint">Swipe →</span></div></div>`).join('');
  const longs = $('#longs');
  if (longs) longs.innerHTML = D.samples.longs.map((s, i) => `<div class="long rv" data-video="yt:${s.yt}" data-orient="landscape" data-d="${i % 3}" style="background-image:url('${ytThumb(s.yt)}')">${WM}${PLAY}<div class="cap">${esc(s.title)}</div></div>`).join('');
  const thumbs = $('#thumbs');
  if (thumbs) thumbs.innerHTML = D.samples.thumbs.map(([src, cap], i) => `<figure class="rv" data-d="${i % 3}"><img src="${src}" alt="${esc(cap)} thumbnail" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>`).join('');
  const covers = $('#covers');
  if (covers) covers.innerHTML = D.samples.covers.map((src, i) => `<img class="rv" data-d="${i % 4}" src="${src}" alt="Pinnakle Media Instagram reel cover design" loading="lazy">`).join('');
  const beyond = $('#beyond');
  if (beyond) beyond.innerHTML = D.beyond.map((b, i) => `<div class="bcard rv" data-d="${i % 3}"><div class="media">${b.video ? `<video src="${b.video}" poster="${b.poster}" muted playsinline loop preload="none" data-hoverplay></video>` : `<img src="${b.img}" alt="${esc(b.title)}" loading="lazy">`}</div><div class="body"><span class="tag">${esc(b.tag)}</span><h4>${esc(b.title)}</h4><p>${esc(b.text)}</p>${b.link ? `<a class="more" href="${b.link}" target="_blank" rel="noopener">Visit ↗</a>` : ''}</div></div>`).join('');

  /* ---------------- render: team ---------------- */
  const founders = $('#founders');
  if (founders) founders.innerHTML = D.team.founders.map((f, i) => `<div class="fcard rv"><span class="fnum">${i === 0 ? 'Founder · since Dec 2022' : 'Co-founder · since Dec 2022'}</span><img src="${f.photo}" alt="${esc(f.name)}, ${esc(f.role.split(' · ')[0])} of Pinnakle Media" data-ini="${initials(f.name)}" onerror="PMimgFail(this)"><div><h4>${esc(f.name)}</h4><div class="role">${esc(f.role)}</div><p>${esc(f.text)}</p><div class="fx">${(f.chips || []).map(c => `<span>${esc(c)}</span>`).join('')}</div>${f.li ? `<a class="li" href="${f.li}" target="_blank" rel="noopener">LinkedIn ↗</a>` : ''}</div></div>`).join('');

  const svc = $('#svc');
  if (svc && D.services) {
    svc.innerHTML = D.services.core.map(([n, w, p, col, ic], i) => `<div class="cs rv" data-d="${i % 4}" style="--hc:${col}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="ic"><svg viewBox="0 0 24 24">${ic}</svg></span><span class="wm"><svg viewBox="0 0 24 24">${ic}</svg></span><h4>${esc(n)}</h4><p>${esc(w)}</p><span class="pr">${esc(p)}</span></div>`).join('');
    const bub = $('#svcBubble'); if (bub) { const say = t => { bub.classList.add('sw'); setTimeout(() => { bub.textContent = t; bub.classList.remove('sw'); }, 220); }; $$('.cs', svc).forEach((card, i) => { const [n, , p] = D.services.core[i]; const on = () => say(`${n}: ${p}.`); card.addEventListener('mouseenter', on); card.addEventListener('click', on); }); }
    const mo = $('#svcMore'); if (mo) mo.innerHTML = `<span class="al">Also inside a retainer</span>` + D.services.more.map((x, i) => `<span style="--c:${D.services.core[i % 8][3]}">${esc(x)}</span>`).join('');
  }
  const dc = $('#driveCard'); if (dc && D.library) { dc.href = D.library.url; const n = $('#driveNote'); if (n) n.textContent = D.library.note; const ch = $('#driveChips'); if (ch && D.library.niches) ch.innerHTML = D.library.niches.map((x, i) => `<span style="--i:${i}">${esc(x)}</span>`).join(''); }

  /* ---------------- hover identity card (desktop) ---------------- */
  const idc = document.createElement('div'); idc.className = 'idcard'; document.body.appendChild(idc);
  if (fine) {
    let cur = null;
    const show = (slug, x, y) => { const c = client(slug); if (!c) return hide(); if (cur !== slug) { idc.innerHTML = `${avatar(slug)}<div><b>${esc(c.name)}</b><span>${esc(c.niche)} · ${esc(c.platform)}</span>${c.subs ? `<span>${esc(c.subs)}</span>` : ''}<span class="tag2">Verified client${c.since ? ' · since ' + esc(c.since) : ''}</span></div>`; cur = slug; } place(x, y); idc.classList.add('on'); };
    const place = (x, y) => { const w = 270, h = 92; let l = x + 18, t = y + 18; if (l + w > innerWidth - 12) l = x - w - 18; if (t + h > innerHeight - 12) t = y - h - 18; idc.style.left = l + 'px'; idc.style.top = t + 'px'; };
    const hide = () => { idc.classList.remove('on'); cur = null; };
    document.addEventListener('mousemove', e => { const el = e.target.closest('.vcard, .wrow[data-client], .tchip, .bchip'); if (el && el.dataset.client && !e.target.closest('.modal')) show(el.dataset.client, e.clientX, e.clientY); else hide(); }, { passive: true });
  }

  /* ---------------- modal ---------------- */
  const modal = $('#modal'), mbox = $('#modalBox');
  const openModal = html => { mbox.innerHTML = `<button class="close" aria-label="Close">×</button>${html}`; modal.classList.add('open'); requestAnimationFrame(() => modal.classList.add('in')); document.body.style.overflow = 'hidden'; $('.close', mbox).focus(); };
  const closeModal = () => { modal.classList.remove('in'); setTimeout(() => { modal.classList.remove('open'); mbox.innerHTML = ''; document.body.style.overflow = ''; }, 350); };
  modal.addEventListener('click', e => { if (e.target.classList.contains('bg') || e.target.classList.contains('close')) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
  const videoHtml = (v, orient) => {
    if (v.startsWith('yt:')) { const id = v.slice(3); return `<div class="mvideo ${orient === 'portrait' ? 'portrait' : ''}"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen title="Video"></iframe>${WM}</div>`; }
    return `<div class="mvideo ${orient === 'portrait' ? 'portrait' : ''}"><video src="${v.slice(4)}" controls autoplay playsinline ${NODL}></video></div>`;
  };
  /* a client's own video testimonial(s), playable inside their story */
  const onCamera = slug => { const vs = (D.videoTestimonials || []).filter(v => v.client === slug); if (!vs.length) return '';
    return `<h5>On camera</h5>${vs.map(v => v.yt
      ? `<div class="mvideo ${v.orient === 'portrait' ? 'portrait' : ''}"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${v.yt}?rel=0&modestbranding=1&playsinline=1" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen title="${esc(v.title)}"></iframe>${WM}</div>`
      : `<div class="mvideo ${v.orient === 'portrait' ? 'portrait' : ''}"><video src="${v.mp4}" poster="${v.poster || ''}" controls playsinline preload="none" ${NODL} aria-label="${esc(v.title)}"></video></div>`).join('')}<p class="small muted" style="margin-top:6px">${esc(vs[0].title)} · ${esc(vs[0].meta || '')}</p>`; };
  const clientHead = (slug, extra = '') => { const c = client(slug); if (!c) return `<div class="mhead"><span class="ini">PM</span><div><h3>Pinnakle Media client</h3><div class="meta">${extra}</div></div></div>`; return `<div class="mhead">${avatar(slug)}<div><h3>${esc(c.name)}</h3><div class="meta">${esc(c.niche)} · ${esc(c.platform)}${c.since ? ` · client ${esc(c.since)}${c.until ? ' → ' + esc(c.until) : ''}` : ''}${extra}</div></div></div>`; };
  const clientLinks = slug => { const c = client(slug); if (!c || !(c.channel || c.site)) return ''; return `<div class="mlinks">${c.channel ? `<a class="btn btn-ghost" href="${c.channel}" target="_blank" rel="noopener">Visit ${esc(c.short)} ↗</a>` : ''}${c.site ? `<a class="btn btn-ghost" href="${c.site}" target="_blank" rel="noopener">${esc(c.site.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))} ↗</a>` : ''}</div>`; };
  const quoteBlock = q => `<div class="mq" data-src="${srcKey(q.src)}">“${esc(q.q)}”<small>${esc(q.who)} · ${esc(q.src)}, ${esc(q.date)}</small></div>`;
  const openCase = slug => {
    const k = D.cases.find(x => x.slug === slug); if (!k) return;
    const quotes = D.quotes.filter(q => q.c === slug).slice(0, 3);
    openModal(`${clientHead(slug)}<div class="mbody"><div class="case-big"><span>${esc(k.big)}</span><span class="u">${esc(k.unit)}</span></div><div class="case-title">${esc(k.title)}</div><p style="color:var(--ink-2);font-size:15px;margin-top:8px">${esc(k.desc)}</p>
      ${onCamera(slug)}
      ${k.testimonial && !(D.videoTestimonials || []).some(v => v.client === slug) ? `<h5>On camera</h5>${videoHtml(k.testimonial === 'bkbq' ? 'mp4:assets/video/bkbq-testimonial.mp4' : 'yt:' + k.testimonial, k.testimonial === 'bkbq' || k.testimonial === '805KmIDmzNo' || k.testimonial === 'EfHn0koliq0' ? 'portrait' : 'landscape')}` : k.video ? `<h5>Sample</h5>${videoHtml('yt:' + k.video, 'portrait')}` : ''}
      ${quotes.length ? `<h5>In their words</h5>${quotes.map(quoteBlock).join('')}` : ''}
      <h5>What we did</h5><ul>${(k.did || []).map(d => `<li>${esc(d)}</li>`).join('')}</ul>
      <h5>Results</h5><div class="chips">${k.chips.map(([t, kind]) => `<span class="chip ${kind}">${esc(t)}</span>`).join('')}</div>
      ${k.proof ? `<h5>Proof</h5><img src="${k.proof}" alt="YouTube Studio analytics for ${esc((client(slug) || {}).short || 'this client')}" style="border-radius:12px;box-shadow:var(--sh)">${k.proof2 ? `<img src="${k.proof2}" alt="Video analytics for ${esc((client(slug) || {}).short || 'this client')}" style="border-radius:12px;box-shadow:var(--sh);margin-top:10px">` : ''}` : ''}
      ${receiptsFor(slug)}
      ${k.link ? `<div class="mlinks"><a class="btn btn-ghost" href="${k.link}" target="_blank" rel="noopener">Watch the 44K-view Reel ↗</a></div>` : ''}${clientLinks(slug)}</div>`);
  };
  const openClient = slug => {
    const k = D.cases.find(x => x.slug === slug); if (k) return openCase(slug);
    const c = client(slug); const quotes = D.quotes.filter(q => q.c === slug); const win = D.wins.filter(w => w[1] === slug);
    openModal(`${clientHead(slug)}<div class="mbody">${c && c.subs ? `<div class="case-big"><span>${esc(c.subs)}</span></div>` : ''}${onCamera(slug)}${quotes.length ? `<h5>In their words</h5>${quotes.map(quoteBlock).join('')}` : ''}${c && c.work ? `<h5>The work</h5><p style="color:var(--ink-2);font-size:15px">${esc(c.work)}</p>` : ''}${win.length ? `${c && c.work ? '' : '<h5>The work</h5>'}<ul>${win.map(w => `<li>${w[2]}</li>`).join('')}</ul>` : ''}${receiptsFor(slug)}${clientLinks(slug)}</div>`);
  };
  const openVideo = (v, orient, slug) => openModal(`${slug ? clientHead(slug) : ''}<div class="mbody">${videoHtml(v, orient)}${slug ? clientLinks(slug) : ''}</div>`);
  const openYear = i => {
    const t = D.timeline[i]; if (!t) return;
    openModal(`<div class="mhead"><svg class="yveh" viewBox="0 0 80 44" style="width:84px;height:46px;flex:none" aria-hidden="true">${VEH[i]}</svg><div><div class="eyebrow" style="margin-bottom:6px">${t.year} · ${esc(t.label)}</div><h3>${esc(t.hl || t.title)}</h3></div></div>
      <div class="mbody ymodal"><div class="story">${(t.story || [t.text]).map(p => `<p>${esc(p)}</p>`).join('')}</div>${statsHtml(t)}<h5>Milestones</h5><div class="chips">${t.chips.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div><h5>Clients who joined</h5><div class="ycl">${t.clients.map(s => { const c = client(s); return c ? `<span data-client="${s}">${avatar(s)}${esc(c.short)}</span>` : ''; }).join('')}</div></div>`);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a'); if (a && a.closest('.modal')) return;
    const yr = e.target.closest('[data-year-i]'); if (yr && !e.target.closest('.modal')) return openYear(+yr.dataset.yearI);
    const cs = e.target.closest('[data-case]'); if (cs) return openCase(cs.dataset.case);
    const vd = e.target.closest('[data-video]'); if (vd) return openVideo(vd.dataset.video, vd.dataset.orient, vd.dataset.client);
    const cl = e.target.closest('[data-client]'); if (cl && (!cl.closest('.modal') || cl.closest('.ycl'))) return openClient(cl.dataset.client);
  });

  /* ---------------- tabs, show-more ---------------- */
  $$('.tab[data-tab]').forEach(t => t.addEventListener('click', () => { $$('.tab[data-tab]').forEach(x => x.classList.toggle('active', x === t)); $$('[data-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.panel !== t.dataset.tab)); ST && ST.refresh(); }));
  const more = $('#moreQuotes'); if (more) more.addEventListener('click', () => { $('#tgrid').classList.add('all'); $$('.tcard.extra').forEach(c => { c.classList.remove('extra'); c.classList.add('in'); }); more.remove(); ST && ST.refresh(); });
  const moreW = $('#moreWins'); if (moreW) moreW.addEventListener('click', () => { $('#wins').classList.add('all'); moreW.remove(); ST && ST.refresh(); });

  /* ---------------- hover-play loops ---------------- */
  $$('.short video, [data-hoverplay]').forEach(v => {
    const box = v.closest('.short') || v.closest('.media');
    const play = () => { v.play().then(() => box.classList.add('playing')).catch(() => {}); };
    const stop = () => { v.pause(); box.classList.remove('playing'); };
    if (fine) { box.addEventListener('mouseenter', play); box.addEventListener('mouseleave', stop); }
    else if ('IntersectionObserver' in window) { new IntersectionObserver(es => es.forEach(x => x.isIntersecting ? play() : stop()), { threshold: .6 }).observe(box); }
  });

  /* ---------------- nav ---------------- */
  const nav = $('.nav'), toggle = $('.nav-toggle'), progress = $('.progress');
  const onScroll = () => { nav.classList.toggle('scrolled', scrollY > 12); const h = document.documentElement; progress.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100).toFixed(2) + '%'; };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  toggle.addEventListener('click', () => { nav.classList.toggle('open'); document.body.style.overflow = nav.classList.contains('open') ? 'hidden' : ''; });
  $$('.nav-links a').forEach(a => a.addEventListener('click', e => {
    nav.classList.remove('open'); document.body.style.overflow = '';
    const id = a.getAttribute('href'); if (!id.startsWith('#')) return;
    const sec = $(id); if (!sec) return; e.preventDefault();
    sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); cleanUrl();
    setTimeout(() => sectionFlourish(id), reduce ? 0 : 650);
  }));
  const logoLink = $('#logoLink'); if (logoLink) logoLink.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); cleanUrl(); });
  document.addEventListener('click', e => { const a = e.target.closest('main a[href^="#"], footer a[href^="#"]'); if (!a) return; const sec = $(a.getAttribute('href')); if (!sec) return; e.preventDefault(); sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); cleanUrl(); });
  const sectionFlourish = id => {
    if (!G) return;
    if (id === '#results') { replayNumbers(); }
    if (id === '#cases') { G.fromTo('#bento .case', { scale: .97, opacity: .6 }, { scale: 1, opacity: 1, duration: .6, ease: 'power3.out', stagger: .05, clearProps: 'transform,opacity' }); }
    if (id === '#timeline') { G.fromTo('.station circle.node', { attr: { r: 9 } }, { attr: { r: 14 }, duration: .35, yoyo: true, repeat: 1, stagger: .12, ease: 'power2.inOut' }); }
    if (id === '#testimonials') { G.fromTo('#vgrid .vcard', { y: 16, opacity: .5 }, { y: 0, opacity: 1, duration: .6, stagger: .06, ease: 'power3.out', clearProps: 'all' }); }
    if (id === '#work') { G.fromTo('#shorts .short', { rotate: -2, scale: .96 }, { rotate: 0, scale: 1, duration: .5, stagger: .04, ease: 'back.out(1.6)', clearProps: 'transform' }); }
    if (id === '#team') { G.fromTo('#founders .fcard img', { filter: 'grayscale(1)' }, { filter: 'grayscale(0)', duration: .8, yoyo: true, repeat: 1 }); }
  };

  /* ---------------- reveal ---------------- */
  const revealAll = () => $$('.rv').forEach(el => el.classList.add('in'));
  if (reduce || !('IntersectionObserver' in window)) revealAll();
  else { const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); if (innerWidth <= 700 && x.target.classList.contains('case')) $$('#bento .case').forEach(c => { c.classList.add('in'); io.unobserve(c); }); if (x.target.classList.contains('playbook')) $$('[data-count]', x.target).forEach(countEl);  io.unobserve(x.target); } }), { threshold: 0, rootMargin: '0px 0px 12% 0px' }); $$('.rv').forEach(el => io.observe(el)); }

  /* ---------------- counters + bars ---------------- */
  const fmt = (n, dec) => { const s = n.toFixed(dec); const [a, b] = s.split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : ''); };
  const countEl = el => {
    const t = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduce || !G) { el.textContent = pre + fmt(t, dec) + suf; return; }
    const o = { v: 0 }; G.to(o, { v: t, duration: 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = pre + fmt(o.v, dec) + suf; } });
  };
  if (G && !reduce) $$('.num [data-count], .kpi .k[data-count]').forEach(el => { el.textContent = '0'; });
  const growBars = tile => { const bars = $$('.bars i', tile); if (!G) { bars.forEach(b => b.style.transform = 'scaleY(1)'); return; } bars.forEach((b, i) => G.fromTo(b, { scaleY: .08 }, { scaleY: .35 + i * .16, duration: .9, delay: i * .08, ease: 'power3.out' })); };
  const replayNumbers = () => $$('.num').forEach(t => { $$('[data-count]', t).forEach(countEl); growBars(t); });
  if ('IntersectionObserver' in window) { const cio = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { $$('[data-count]', x.target).forEach(countEl); growBars(x.target); cio.unobserve(x.target); } }), { threshold: .5 }); $$('.num').forEach(t => cio.observe(t)); } else replayNumbers();

  /* money canvas (green dollars drifting up in the revenue tile) */
  const mc = $('#moneyCanvas');
  if (mc && !reduce) {
    const ctx = mc.getContext('2d'); let W, H, ps = []; const N = 26;
    const size = () => { const r = mc.getBoundingClientRect(); W = mc.width = r.width * devicePixelRatio; H = mc.height = r.height * devicePixelRatio; ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); };
    size(); addEventListener('resize', size);
    const mk = () => ({ x: Math.random() * (W / devicePixelRatio), y: (H / devicePixelRatio) + 20 + Math.random() * 80, s: 10 + Math.random() * 12, v: .25 + Math.random() * .6, a: Math.random() * 6.28, o: .25 + Math.random() * .5 });
    for (let i = 0; i < N; i++) { const p = mk(); p.y = Math.random() * (H / devicePixelRatio); ps.push(p); }
    let running = false;
    const draw = () => { if (!running) return; ctx.clearRect(0, 0, W, H); ps.forEach(p => { p.y -= p.v; p.a += .02; if (p.y < -20) Object.assign(p, mk()); ctx.globalAlpha = p.o; ctx.fillStyle = '#4ADE80'; ctx.font = `800 ${p.s}px "Bricolage Grotesque",sans-serif`; ctx.fillText('$', p.x + Math.sin(p.a) * 6, p.y); }); ctx.globalAlpha = 1; requestAnimationFrame(draw); };
    new IntersectionObserver(es => es.forEach(x => { running = x.isIntersecting; if (running) draw(); })).observe(mc);
  }

  /* ---------------- hero: chart + chips + lines ---------------- */
  const heroIntro = (afterIntro = false) => {
    $$('.hero .rv').forEach(el => el.classList.add('in'));
    const lineP = $('#lineP'), area = $('#areaP'), dot = $('#dotP');
    if (!lineP) return;
    const len = lineP.getTotalLength(); lineP.style.strokeDasharray = len; lineP.style.strokeDashoffset = afterIntro ? 0 : len;
    if (G && !reduce) {
      if (afterIntro) { G.set(area, { opacity: 1 }); G.set(dot, { scale: 1, transformOrigin: 'center' }); }
      else { G.to(lineP, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut', delay: .1 }); G.fromTo(area, { opacity: 0 }, { opacity: 1, duration: .9, delay: .8 }); G.fromTo(dot, { scale: 0, transformOrigin: 'center' }, { scale: 1, duration: .45, delay: 1.5, ease: 'back.out(3)' }); }
      if (!afterIntro) G.to('.fchip', { opacity: 1, y: 0, scale: 1, duration: .8, ease: 'elastic.out(1,.6)', stagger: .12, delay: .6 });
      G.to('.board', { y: -6, duration: 3.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: afterIntro ? 1.3 : 0 });
      $$('.fchip').forEach((c, i) => G.to(c, { y: i % 2 ? 8 : -8, duration: 2.6 + i * .4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2 + i * .2 }));
      $$('.kpi .k[data-count]').forEach(countEl);
    } else { lineP.style.strokeDashoffset = 0; $$('.fchip').forEach(c => { c.style.opacity = 1; c.style.transform = 'none'; }); $$('.kpi .k[data-count]').forEach(countEl); }
  };
  const chart = $('#chart');
  if (chart) {
    const vals = [8, 11, 10, 14, 19, 17, 24, 31, 29, 40, 52, 66, 82];
    const W = 520, H = 200, pad = 14; const n = vals.length - 1, mx = 90;
    const pts = vals.map((v, i) => [pad + i / n * (W - pad * 2), H - pad - v / mx * (H - pad * 2)]);
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const cx = (x0 + x1) / 2; d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`; }
    $('#lineP').setAttribute('d', d); $('#areaP').setAttribute('d', `${d} L${pts[n][0]},${H - pad} L${pts[0][0]},${H - pad} Z`);
    const [lx, ly] = pts[n]; $('#dotP').setAttribute('cx', lx); $('#dotP').setAttribute('cy', ly);
    const ilp = $('#ilPath'); if (ilp) { ilp.setAttribute('d', d); const ild = $('#ilDot'); if (ild) { ild.setAttribute('cx', lx); ild.setAttribute('cy', ly); } }
  }

  /* ---------------- opening: the proof, scattered, then swept up into place ---------------- */
  const intro = $('#intro'), cloud = $('#introCloud');
  const buildIntro = () => {
    let seed = 11; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const items = [];
    D.marquee.slice(0, 12).forEach(s => { const c = client(s); if (c) items.push(`<div class="ichip">${avatar(s)}<span>${esc(c.short)}</span></div>`); });
    D.wins.slice(0, 6).forEach(([k]) => items.push(`<div class="ichip metric ${k.startsWith('$') || /lead/.test(k) ? 'money' : ''}"><div><b>${esc(k)}</b></div></div>`));
    D.cases.filter(k => !['sold-by-seller', 'truthseekah', 'crypto-giant', 'dudley'].includes(k.slug)).slice(0, 7).forEach(k => items.push(`<div class="ichip metric ${k.theme === 'money' ? 'money' : ''}"><div><b>${esc(k.big)}</b><span>${esc(k.unit)}</span></div></div>`));
    D.quotes.filter(q => q.star).slice(0, 6).forEach(q => items.push(`<div class="ichip quote">${esc(q.q.split(' ').slice(0, 7).join(' '))}…</div>`));
    [['YouTube', '#FF0000'], ['Instagram', '#E1306C'], ['TikTok', '#0F0F0F'], ['LinkedIn', '#0A66C2'], ['Facebook', '#1877F2']].forEach(([n, c]) => items.push(`<div class="ichip plat"><i style="--pc:${c}"></i>${n}</div>`));
    for (let i = 0; i < 4; i++) items.push('<div class="ichip coin">$</div>');
    items.push('<div class="ichip metric"><div><b>11M+</b><span>views on client channels</span></div></div>', '<div class="ichip metric"><div><b>3,000+</b><span>videos delivered</span></div></div>', '<div class="ichip metric"><div><b>100+</b><span>creators &amp; brands</span></div></div>');
    cloud.innerHTML = items.map(h => h.replace('class="ichip', `style="left:${(5 + r() * 90).toFixed(1)}%;top:${(6 + r() * 86).toFixed(1)}%;transform:translate(-50%,-50%) rotate(${(r() * 24 - 12).toFixed(1)}deg) scale(${(.84 + r() * .26).toFixed(2)})" class="ichip`)).join('');
    /* the hero's own stat cards start scattered too: identical clones, so they land as themselves */
    $$('.fchip[data-fly]').forEach(t => { const cl = t.cloneNode(true); cl.className = 'fchip fly'; cl.dataset.fly = t.dataset.fly; cl.style.cssText = `left:${(8 + r() * 84).toFixed(1)}%;top:${(8 + r() * 80).toFixed(1)}%;transform:translate(-50%,-50%) rotate(${(r() * 20 - 10).toFixed(1)}deg)`; cloud.appendChild(cl); });
    if (G) G.to($$('.ichip, .fchip.fly', cloud), { y: '+=7', duration: 1.3, yoyo: true, repeat: -1, ease: 'sine.inOut', force3D: true, stagger: { each: .015, from: 'random' } });
  };
  const runIntro = () => {
    /* 1. the proof sits cluttered on screen  2. the growth line draws through it and pushes every chip outward as it passes
       3. the hero's own stat cards fly into their slots  4. the cover fades and the hero (already in its final layout) fades up */
    const rest = $$('.ichip', cloud); const flyers = $$('.fchip.fly', cloud);
    G.killTweensOf([...rest, ...flyers]);
    const vw = innerWidth, vh = innerHeight, narrow = vw < 700;
    const finish = () => { if (intro.isConnected) intro.remove(); $('.hero').classList.add('rdy'); };
    const tl = G.timeline({ onComplete: finish });
    const DRAW = narrow ? .75 : .9;
    const ang = Math.atan2((12 - 57) / 100 * vh, (78 - 64) / 100 * vw) * 180 / Math.PI;
    G.set('.intro-head', { rotation: ang, scale: 0, transformOrigin: '28% 50%' });
    tl.to('.intro-arrow .ia', { strokeDashoffset: 0, duration: DRAW, ease: 'power2.inOut' }, .12)
      .to('.intro-head', { opacity: 1, scale: 1, rotation: ang, duration: .2, ease: 'back.out(2.5)' }, .12 + DRAW - .14);
    /* each chip is pushed when the line passes its x position, away from the line (up-left of it goes further up-left, below-right goes down-right) */
    rest.forEach(el => {
      const lx = parseFloat(el.style.left), ly = parseFloat(el.style.top);
      const lineY = 97 - lx * .95;                       /* the arrow rises roughly corner to corner */
      const side = ly < lineY ? -1 : 1;                  /* above the line moves up, below moves down */
      const away = 40 + Math.random() * 30;
      tl.to(el, { x: (lx - 50) * vw / 100 * .35 + side * -away * .4, y: side * (vh * .22 + away), rotation: side * (6 + Math.random() * 8), scale: .86, opacity: 0, duration: .62, ease: 'power2.in' }, .12 + (lx / 100) * DRAW * .85);
    });
    flyers.forEach((el, i) => {
      const t = $(`.board .fchip[data-fly="${el.dataset.fly}"]`);
      if (!t || !t.offsetParent) { tl.to(el, { y: -vh * .5, opacity: 0, duration: .6, ease: 'power2.in' }, .3); return; }
      G.set(t, { y: 0, scale: 1, opacity: 0 });
      const a = el.getBoundingClientRect(), b = t.getBoundingClientRect();
      const dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      tl.to(el, { x: '+=' + dx, y: '+=' + dy, rotation: 0, duration: .85, ease: 'power3.inOut', onComplete: () => { G.set(t, { opacity: 1 }); el.style.opacity = 0; } }, .45 + i * .06);
    });
    const REVEAL = .12 + DRAW * .8;
    tl.add(() => { $$('.hero .rv').forEach(el => el.classList.add('in')); heroIntro(true); }, REVEAL - .05)
      .to('.intro-bg', { opacity: 0, duration: .55, ease: 'power1.inOut' }, REVEAL)
      .to('.intro-arrow, .intro-head', { opacity: 0, duration: .45, ease: 'power1.out' }, REVEAL + .45);
  };
  if (intro && cloud && G && !reduce) {
    buildIntro();
    let started = false; const start = () => { if (started) return; started = true; runIntro(); };
    const fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    Promise.race([fontsReady, new Promise(r => setTimeout(r, 250))]).then(() => requestAnimationFrame(start));
    setTimeout(start, 700);
    setTimeout(() => { const el = $('#intro'); if (el) { el.remove(); $$('.hero .rv').forEach(x => x.classList.add('in')); } $('.hero').classList.add('rdy'); }, 3400);
  } else { if (intro) intro.remove(); $('.hero').classList.add('rdy'); if (document.readyState === 'complete') heroIntro(); else addEventListener('load', () => heroIntro()); }
  addEventListener('load', () => { if (ST) setTimeout(() => ST.refresh(), 200); });
  [...document.images].forEach(i => { i.decoding = 'async'; });
  /* nudge: if someone sits at the top for a while, hint that the story is below; never shown twice */
  { const toast = $('#toast'); let shown = false, hideT; const say = (t, ms = 5000) => { if (!toast) return; toast.lastElementChild.textContent = t; toast.classList.add('on'); clearTimeout(hideT); hideT = setTimeout(() => toast.classList.remove('on'), ms); };
    const idle = setTimeout(() => { if (!shown && scrollY < 80 && !document.hidden) { shown = true; say('Scroll to see the climb ↓'); } }, 9000);
    addEventListener('scroll', () => { if (scrollY > 80) { clearTimeout(idle); if (toast && toast.classList.contains('on')) toast.classList.remove('on'); } }, { passive: true });
    const tt = $('#toTop'); if (tt) { addEventListener('scroll', () => tt.classList.toggle('on', scrollY > innerHeight * 1.5), { passive: true }); tt.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); cleanUrl(); }); } }
  { const mf = $$('.case .money-fx'); if (mf.length) { const mio = new IntersectionObserver(es => es.forEach(x => x.target.classList.toggle('vis', x.isIntersecting)), { threshold: .05 }); mf.forEach(m => mio.observe(m.closest('.case'))); } }
  { const wk = $('.week'); if (wk) new IntersectionObserver(es => es.forEach(x => wk.classList.toggle('run', x.isIntersecting)), { threshold: .1 }).observe(wk); }
  $$('.fcard').forEach(f => f.addEventListener('click', e => { if (!e.target.closest('a')) f.classList.toggle('hov'); }));
  /* copy guard: images, right-click, copy/cut, drag, save/view-source/print shortcuts */
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
  document.addEventListener('dragstart', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
  ['copy', 'cut'].forEach(ev => document.addEventListener(ev, e => { if (!e.target.closest('input, textarea')) { e.preventDefault(); if (e.clipboardData) e.clipboardData.setData('text/plain', '© Pinnakle Media · pinnaklemedia.com'); } }));
  document.addEventListener('keydown', e => { const k = e.key.toLowerCase(); if ((e.metaKey || e.ctrlKey) && ['s', 'u', 'p', 'a', 'c', 'x'].includes(k) && !e.target.closest('input, textarea')) e.preventDefault(); if (k === 'f12' || ((e.metaKey || e.ctrlKey) && e.shiftKey && ['i', 'j', 'c'].includes(k))) e.preventDefault(); });

  /* ---------------- films: nothing loads until play; chapters seek; pauses when scrolled away ----------------
     Two players share this: the client-results film (#film) and the optional founders' story under the ascent
     (#storyFilm, opened by #storyTab). A video with data-mob-tall gets its 4:5 phone cut on small screens. */
  const mobQ = matchMedia('(max-width: 700px)').matches;
  const players = [];
  $$('.film-player').forEach(wrap => {
    const v = $('video', wrap), btn = $('.film-play', wrap);
    const list = wrap.nextElementSibling && wrap.nextElementSibling.matches('.film-ch') ? wrap.nextElementSibling : null;
    const ch = list ? $$('button', list) : [];
    if (!v) return;
    const ev = wrap.closest('#storyFilm') ? 'story' : wrap.closest('#anniversary') ? 'anniversary' : 'film';
    if (mobQ) { if (v.hasAttribute('data-mob-tall')) wrap.classList.add('mob'); if (v.dataset.posterMob) v.poster = v.dataset.posterMob; }
    const go = t => { if (!v.getAttribute('src')) { v.src = mobQ ? v.dataset.mob : v.dataset.desk; v.load(); } wrap.classList.add('on'); v.controls = true; if (typeof t === 'number') { const seek = () => { v.currentTime = t; }; if (v.readyState >= 1) seek(); else v.addEventListener('loadedmetadata', seek, { once: true }); } v.play().catch(() => {}); };
    btn && btn.addEventListener('click', () => go());
    ch.forEach(b => b.addEventListener('click', () => { go(+b.dataset.t); const r = wrap.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) wrap.scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
    v.addEventListener('timeupdate', () => { let k = -1; ch.forEach((b, i) => { if (v.currentTime >= +b.dataset.t - .2) k = i; }); ch.forEach((b, i) => b.classList.toggle('on', i === k)); });
    v.addEventListener('play', () => { players.forEach(p => { if (p.v !== v && !p.v.paused) p.v.pause(); }); if (typeof gtag === 'function') gtag('event', ev + '_play', { position: Math.round(v.currentTime) }); });
    v.addEventListener('ended', () => { if (typeof gtag === 'function') gtag('event', ev + '_complete'); });
    new IntersectionObserver(es => es.forEach(x => { if (!x.isIntersecting && !v.paused) v.pause(); }), { threshold: .15 }).observe(wrap);
    players.push({ v, go });
  });
  { const tab = $('#storyTab'), box = $('#storyFilm');
    if (tab && box) {
      const story = players.find(p => box.contains(p.v));
      const refresh = () => { if (window.ScrollTrigger) window.ScrollTrigger.refresh(); };
      const open = play => { box.hidden = false; tab.setAttribute('aria-expanded', 'true'); tab.classList.add('on'); refresh(); if (play && story) story.go(); };
      const close = () => { box.hidden = true; tab.setAttribute('aria-expanded', 'false'); tab.classList.remove('on'); if (story) story.v.pause(); refresh(); };
      tab.addEventListener('click', () => { if (box.hidden) { open(true); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } else close(); });
      $$('[data-story-open]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(false); setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); }));
    } }
  /* ---------------- scroll-driven bits ---------------- */
  if (G && ST && !reduce) {
    G.to('.hero-bg .r1', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.hero-bg .r2', { yPercent: 24, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.hero-bg .glow', { yPercent: 30, scale: 1.15, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    /* per-case charts draw when in view */
    $$('.viz svg').forEach(svg => {
      const tl = G.timeline({ scrollTrigger: { trigger: svg, start: 'top 92%', once: true } });
      const bars = $$('.bar', svg), lines = $$('.ln', svg), dots = $$('.dot, .sc, .cell', svg), areas = $$('.ar', svg), pills = $$('.pill.hi', svg);
      if (bars.length) tl.to(bars, { scaleY: 1, duration: .7, ease: 'power3.out', stagger: .05 }, 0);
      lines.forEach(p => { const len = p.getTotalLength(); G.set(p, { strokeDasharray: len, strokeDashoffset: len }); tl.to(p, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.out' }, 0); });
      if (areas.length) tl.fromTo(areas, { opacity: 0 }, { opacity: 1, duration: .8 }, .4);
      if (dots.length) tl.to(dots, { scale: 1, duration: .5, ease: 'back.out(2.5)', stagger: .04 }, .3);
      if (pills.length) tl.fromTo(pills, { opacity: 0, scaleY: .3, transformOrigin: 'bottom' }, { opacity: 1, scaleY: 1, duration: .6, ease: 'power3.out', stagger: .08 }, 0);
    });
    const pf = $('#pipeFill'); if (pf) G.to(pf, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', scrollTrigger: { trigger: '.pipe', start: 'top 80%', once: true } });
    G.fromTo('.pstep', { x: 90, opacity: 0 }, { x: 0, opacity: 1, duration: .9, ease: 'power3.out', stagger: .14, scrollTrigger: { trigger: '.pipe', start: 'top 82%', once: true } });
    G.fromTo('.week', { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '.week', start: 'top 88%', once: true } });
    G.fromTo('.pb-side', { x: 80, opacity: 0 }, { x: 0, opacity: 1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.playbook', start: 'top 80%', once: true } });
    const pipe = $('.pipe'); if (pipe) { const dot = document.createElement('i'); dot.className = 'pipe-dot'; pipe.appendChild(dot); const steps = $$('.pstep'); G.fromTo(dot, { left: '4%' }, { left: '96%', ease: 'none', scrollTrigger: { trigger: pipe, start: 'top 85%', end: 'bottom 25%', scrub: .4, onUpdate: st => { const k = Math.min(steps.length - 1, Math.floor(st.progress * steps.length)); steps.forEach((s, i) => s.classList.toggle('lit', i === k)); } } }); }
    if (pbEl && D.playbooks) {
      let k = 0; setInterval(() => { if (pbManual || document.hidden) return; const r = pbEl.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; k = (k + 1) % D.playbooks.length; setPlaybook(k); }, 4200);
      ST.create({ trigger: pbEl, start: 'top 70%', end: 'bottom 30%', onToggle: st => document.body.classList.toggle('themed', st.isActive) });
    }
  } else { $$('.viz .bar, .viz .dot, .viz .sc, .viz .cell').forEach(e => e.style.transform = 'none'); }

  /* mobile: nudge the case strip once so the swipe is obvious */
  if (G && !fine && bento && 'IntersectionObserver' in window) new IntersectionObserver((es, o) => es.forEach(x => { if (x.isIntersecting) { G.fromTo(bento, { scrollLeft: 0 }, { scrollLeft: 56, duration: .55, delay: .5, yoyo: true, repeat: 1, ease: 'power2.inOut' }); o.disconnect(); } }), { threshold: .4 }).observe(bento);
  /* case tilt (fine pointers only) */
  if (fine && !reduce) $$('.case').forEach(card => {
    card.addEventListener('mousemove', e => { const r = card.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; card.style.transform = `perspective(900px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-4px)`; });
    card.addEventListener('mouseleave', () => { card.style.transform = ''; });
  });
  /* magnetic buttons */
  if (fine && !reduce && G) $$('.btn-primary, .btn-brand').forEach(b => {
    b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); G.to(b, { x: (e.clientX - r.left - r.width / 2) * .18, y: (e.clientY - r.top - r.height / 2) * .3, duration: .4, ease: 'power3.out' }); });
    b.addEventListener('mouseleave', () => G.to(b, { x: 0, y: 0, duration: .6, ease: 'elastic.out(1,.5)' }));
  });

  /* ---------------- the ascent (scroll-driven, pinned once fully in view) ---------------- */
  const setStage = () => {
    if (!stage) return; const wrapW = stage.parentElement.clientWidth; const head = $('#ascentPin .ascent-head'); const headH = head ? head.offsetHeight : 120;
    const maxH = Math.max(340, innerHeight - 72 - headH - 70);
    let h = wrapW * 520 / 1200, w = wrapW; if (h > maxH) { h = maxH; w = h * 1200 / 520; }
    stage.style.width = Math.round(w) + 'px'; stage.style.height = Math.round(h) + 'px';
  };
  setStage(); addEventListener('resize', setStage);
  const stationT = [0.02, 0.26, 0.5, 0.74, 0.98];
  /* the cart moves by cable length, so each station's progress must come from the cable, not an even split */
  { const cp = $('#cableDone'); if (cp && cp.getTotalLength) { const L = cp.getTotalLength(); const atX = x => { let lo = 0, hi = L; for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (cp.getPointAtLength(mid).x < x) lo = mid; else hi = mid; } return lo / L; }; ST_X.forEach((x, i) => { const t = atX(x); stationT[i] = i === 0 ? 0.02 : i === ST_X.length - 1 ? 0.98 : +t.toFixed(3); }); } }
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const START = { y: 2022, m: 10 }, TOTAL = 46; /* Nov 2022 → Sep 2026 */
  let lastOdo = -1;
  const ST_M = [0, 4, 14, 26, 38], END_M = 46;
  const monthAt = p => { p = clamp(p, 0, 1); for (let i = 0; i < stationT.length; i++) { const a = stationT[i], b = i < stationT.length - 1 ? stationT[i + 1] : 1, ma = ST_M[i], mb = i < stationT.length - 1 ? ST_M[i + 1] : END_M; if (p <= a) return ma; if (p < b) return Math.round(ma + (p - a) / (b - a) * (mb - ma)); } return END_M; };
  const setOdo = (p, mEl, yEl, stripEl) => { const k = monthAt(p); if (k === lastOdo) return; lastOdo = k; const mi = (START.m + k) % 12, yy = START.y + Math.floor((START.m + k) / 12); if (mEl) { mEl.textContent = MONTHS[mi]; mEl.classList.remove('tick'); void mEl.offsetWidth; mEl.classList.add('tick'); } if (yEl && yEl.textContent !== String(yy)) { yEl.textContent = yy; yEl.classList.remove('tick'); void yEl.offsetWidth; yEl.classList.add('tick'); } if (stripEl) stripEl.innerHTML = `<tspan>${MONTHS[mi]}</tspan> ${yy}`; };
  const head = $('#ascentPin .ascent-head'), hlEl = $('#ascentHl');
  const scenes = $$('#ascentPin .scene');
  const setProgress = p => {
    if (scenes.length) { let si = 0; stationT.forEach((t, i) => { if (p >= t - .02) si = i; }); scenes.forEach((sc, i) => sc.classList.toggle('on', i === si)); $('#ascentPin').classList.toggle('night', si === 4); }
    setOdo(p, $('#odoM'), $('#odoY'), null);
    if (head && hlEl) { let yi = 0; stationT.forEach((t, i) => { if (p >= t - .02) yi = i; }); const hl = D.timeline[yi].hl || D.timeline[yi].title; if (hlEl.dataset.hl !== hl) { hlEl.dataset.hl = hl; hlEl.innerHTML = [...hl].map((ch, k) => ch === ' ' ? ' ' : `<span class="ch" style="--i:${k}">${esc(ch)}</span>`).join(''); } head.classList.toggle('live', p > .03); }
    $$('.station').forEach((s, i) => s.classList.toggle('on', p >= stationT[i] - .02));
    $$('.yearcard').forEach((c, i) => c.classList.toggle('on', p >= stationT[i] - .02 && (i === 4 || p < stationT[i + 1] - .02)));
    const done = $('#cableDone'); if (done) { const len = done.getTotalLength(); done.style.strokeDasharray = len; done.style.strokeDashoffset = len * (1 - p); }
    $$('.vslot').forEach((v, j) => {
      const fin = j === 0 ? 1 : smooth((p - (stationT[j] - .07)) / .06), fout = j === 4 ? 1 : 1 - smooth((p - (stationT[j + 1] - .07)) / .06);
      const o = fin * fout; if (G) G.set(v, { opacity: o, scale: .8 + .2 * o, y: (1 - o) * 10, transformOrigin: '50% 100%' }); else v.style.opacity = o;
    });
  };
  if (stage && svgA && G && ST && MP && !reduce && innerWidth > 1100) {
    G.set('#gondola', { transformOrigin: '50% 100%' });
    const tl = G.timeline({ scrollTrigger: { trigger: '#ascentPin', start: 'top 72px', end: '+=2200', pin: true, pinSpacing: true, anticipatePin: 1, scrub: .9, invalidateOnRefresh: true, onUpdate: s => setProgress(s.progress) } });
    tl.to('#gondola', { motionPath: { path: '#cableDone', align: '#cableDone', alignOrigin: [0.5, 1], autoRotate: true }, ease: 'none', duration: 1 }, 0);
    tl.to('#gondola .wheel', { rotation: 1080, transformOrigin: '50% 50%', ease: 'none', duration: 1 }, 0);
    G.to('#gondola .flame', { scaleX: .55, duration: .11, yoyo: true, repeat: -1, transformOrigin: '100% 50%', ease: 'sine.inOut' });
    setProgress(0);
  } else if (stage && svgA) {
    setProgress(1); const g = $('#gondola'); if (g) g.setAttribute('transform', 'translate(1100,140)');
  }
  /* mobile ascent: the same ride, on a strip that stays pinned at the top while the year cards scroll */
  if (mob && stripSvg) {
    const cards = $$('.mstop', mob), done = $('#stripDone'), gm = $('#gondolaM'); const len = done.getTotalLength(); done.style.strokeDasharray = len;
    const sT = [0, .25, .5, .75, 1];
    const upd = () => {
      const line = innerHeight * .5; let f = 0;
      cards.forEach((c, i) => { const r = c.getBoundingClientRect(); const on = r.top < line; c.classList.toggle('on', on); if (on) f = i + clamp((line - r.top) / (r.height + 14), 0, 1) * .999; });
      const p = clamp(f / (cards.length - 1), 0, 1);
      setOdo(p, null, null, $('#odoStrip'));
      { let yi = 0; sT.forEach((t, i) => { if (p >= t - .02) yi = i; }); const sh = $('#stripHl'), sl = $('#stripLbl'); const hl = D.timeline[yi].hl || D.timeline[yi].title; if (sh && sh.dataset.hl !== hl) { sh.dataset.hl = hl; sh.innerHTML = [...hl].map((ch, k) => ch === ' ' ? ' ' : `<span class="ch" style="--i:${k}">${esc(ch)}</span>`).join(''); if (sl) sl.textContent = `${D.timeline[yi].year} · ${D.timeline[yi].label}`; } const strip = $('#ascentStrip'); if (strip && strip.dataset.scene !== String(yi)) strip.dataset.scene = yi; }
      done.style.strokeDashoffset = len * (1 - p);
      const pt = done.getPointAtLength(p * len), pt2 = done.getPointAtLength(Math.min(len, p * len + 4));
      const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
      gm.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
      $$('.sst', stripSvg).forEach((s, i) => s.classList.toggle('on', p >= sT[i] - .02));
      $$('.vslot', gm).forEach((v, j) => { const fin = j === 0 ? 1 : smooth((p - (sT[j] - .09)) / .07), fout = j === 4 ? 1 : 1 - smooth((p - (sT[j + 1] - .09)) / .07); const o = fin * fout; v.style.opacity = o; v.style.transform = `translateY(${(1 - o) * 8}px) scale(${(.8 + .2 * o).toFixed(3)})`; v.style.transformOrigin = '40px 44px'; });
      $$('.wheel', gm).forEach(w => { w.style.transformBox = 'fill-box'; w.style.transformOrigin = 'center'; w.style.transform = `rotate(${Math.round(p * 1080)}deg)`; });
    };
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  }
  /* station click → jump card */
  $$('.station').forEach(s => s.addEventListener('click', () => openYear(+s.dataset.i)));

  /* active nav */
  if ('IntersectionObserver' in window) {
    const links = $$('.nav-links a[href^="#"]');
    const so = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + x.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
    $$('main section[id]').forEach(s => so.observe(s));
  }
  const y = $('[data-year]'); if (y) y.textContent = new Date().getFullYear();

  /* ---------------- page transition between Studio, Flow and OS ---------------- */
  (() => { const pt = $('#pt'); if (!pt) return; const COL = { studio: '#F6951B', flow: '#0F8A5F', os: '#0F0F0F' };
    try { const from = sessionStorage.getItem('pt'); if (from) { sessionStorage.removeItem('pt'); pt.style.setProperty('--pt', from); pt.classList.add('in'); requestAnimationFrame(() => requestAnimationFrame(() => pt.classList.add('out'))); setTimeout(() => pt.classList.remove('in', 'out'), 900); } } catch (e) {}
    document.addEventListener('click', e => { const a = e.target.closest('.switch .sw'); if (!a || a.classList.contains('on') || reduce) return; const key = a.textContent.trim().toLowerCase(); const col = COL[key] || COL.studio; e.preventDefault(); const r = a.getBoundingClientRect(); pt.style.setProperty('--pt', col); pt.style.setProperty('--x', (r.left + r.width / 2) + 'px'); pt.style.setProperty('--y', (r.top + r.height / 2) + 'px'); pt.classList.add('go'); try { sessionStorage.setItem('pt', col); } catch (x) {} setTimeout(() => { location.href = a.href; }, 520); });
  })();
  /* ---------------- the tree: studio · flow · os (Oct 2026) ---------------- */
  (() => {
    const T = D.tree, tree = $('#tree'), rootEl = $('#trRoot'), brEl = $('#trBranches'), svg = $('#trLinks'), det = $('#trDetail'); if (!T || !tree) return;
    const mobile = () => innerWidth <= 1000;
    rootEl.innerHTML = `<svg viewBox="0 0 24 24"><use href="#pm-mark"/></svg><div><b>${esc(T.root.n)}</b><span>${esc(T.root.t)}</span></div>`;
    brEl.innerHTML = T.branches.map(b => `<div class="tr-branch" data-k="${b.k}" style="--c:${b.c}"><div class="tr-head">${b.img ? `<img class="tr-ico" src="${b.img}" alt="" aria-hidden="true" width="44" height="44" loading="lazy">` : `<span class="sw"></span>`}<div><b>${esc(b.n)}</b><span>${esc(b.t)}</span></div><a href="${b.href}" ${b.ext ? 'target="_blank" rel="noopener"' : ''}>${b.ext ? 'Open ↗' : 'Open →'}</a></div><ol class="tr-spine">${b.nodes.map((n, i) => `<li><button type="button" class="tn" data-id="${b.k}.${n.k}"><img class="tico" src="assets/tree/steps/${b.k}-${n.k}.png" alt="" aria-hidden="true" loading="lazy" onerror="this.remove()"><i>${String(i + 1).padStart(2, '0')}</i><b>${esc(n.n)}</b><span>${esc(n.when)}</span><span class="sub">${(n.sub || []).slice(0, 4).map(s => `<em>${esc(s)}</em>`).join('')}${(n.sub || []).length > 4 ? `<em>+${n.sub.length - 4}</em>` : ''}</span><span class="lk">${(n.links || []).map(l => `<i>${esc(byId(l).b.n)}</i>`).join('')}</span></button></li>`).join('')}</ol></div>`).join('');
    function byId(id) { const [bk, nk] = id.split('.'); const b = T.branches.find(x => x.k === bk); return { b, n: b.nodes.find(x => x.k === nk) }; }
    const nodeEl = id => $(`.tn[data-id="${id}"]`, tree);
    const allLinks = []; T.branches.forEach(b => b.nodes.forEach(n => (n.links || []).forEach(l => { const key = [b.k + '.' + n.k, l].sort().join('|'); if (!allLinks.find(x => x.key === key)) allLinks.push({ key, a: b.k + '.' + n.k, b: l }); })));
    const P = el => { const r = el.getBoundingClientRect(), t = tree.getBoundingClientRect(); return { l: r.left - t.left, r: r.right - t.left, t: r.top - t.top, b: r.bottom - t.top, cx: r.left - t.left + r.width / 2, cy: r.top - t.top + r.height / 2 }; };
    const draw = () => { if (mobile()) { svg.innerHTML = svg.innerHTML.replace(/<path[\s\S]*$/, ''); return; } let s = ''; const rp = P(rootEl); $$('.tr-head', tree).forEach(hd => { const p = P(hd); const ym = (rp.b + p.t) / 2; s += `<path class="trunk" d="M${rp.cx},${rp.b} C${rp.cx},${ym} ${p.cx},${ym} ${p.cx},${p.t}"/>`; });
      allLinks.forEach(L => { const A = nodeEl(L.a), B = nodeEl(L.b); if (!A || !B) return; const a = P(A), b = P(B); const left = a.cx < b.cx ? a : b, right = a.cx < b.cx ? b : a; const dx = (right.l - left.r) * .5; s += `<path class="xl" data-key="${L.key}" d="M${left.r},${left.cy} C${left.r + dx},${left.cy} ${right.l - dx},${right.cy} ${right.l},${right.cy}"/>`; });
      svg.innerHTML = svg.innerHTML.replace(/<path[\s\S]*$/, '') + s; };
    const focus = id => { tree.classList.toggle('focus', !!id); $$('.tn', tree).forEach(n => n.classList.remove('rel')); $$('.xl', svg).forEach(p => p.classList.remove('on')); if (!id) return; const { n } = byId(id); const rel = new Set(n.links || []); allLinks.forEach(L => { if (L.a === id) rel.add(L.b); if (L.b === id) rel.add(L.a); }); rel.forEach(r => { const e = nodeEl(r); if (e) e.classList.add('rel'); const key = [id, r].sort().join('|'); const p = $(`.xl[data-key="${key}"]`, svg); if (p) p.classList.add('on'); }); };
    let cur = null, pinned = false, hideT = null;
    const pop = document.createElement('div'); pop.className = 'tr-pop'; document.body.appendChild(pop); const dim = document.createElement('div'); dim.className = 'tr-dim'; document.body.appendChild(dim); pop.addEventListener('mouseenter', () => clearTimeout(hideT)); pop.addEventListener('mouseleave', () => closePop());
    const ICON = id => 'assets/tree/steps/' + id.replace('.', '-') + '.png';
    const popHtml = id => { const { b, n } = byId(id); const i = b.nodes.indexOf(n), prev = i > 0 ? b.k + '.' + b.nodes[i - 1].k : null, next = i < b.nodes.length - 1 ? b.k + '.' + b.nodes[i + 1].k : null; return `<div class="pv"><img src="${ICON(id)}" alt="" aria-hidden="true" onerror="this.style.display='none'"><div class="pe">${esc(b.n)} · step ${String(i + 1).padStart(2, '0')} of ${b.nodes.length}</div><h4>${esc(n.n)}</h4><div class="pm"><div><small>Who</small><b>${esc(n.who)}</b></div><div><small>When</small><b>${esc(n.when)}</b></div><div><small>Tool</small><b>${esc(n.tool)}</b></div></div><div class="pn">${prev ? `<button type="button" data-go="${prev}">← Previous</button>` : ''}${next ? `<button type="button" data-go="${next}">Next →</button>` : ''}</div></div><div class="pb"><span class="pin">${pinned ? 'pinned · esc to close' : 'click a step to pin'}</span><button type="button" class="px" data-close aria-label="Close">×</button><p><b>What happens</b>${esc(n.what)}</p>${(n.sub || []).length ? `<div class="ps">${n.sub.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : ''}<p><b>What you get</b>${esc(n.get)}</p>${(n.out || []).length ? `<ul>${n.out.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}<p><b>Why it is there</b>${esc(n.why)}</p>${(n.links || []).length ? `<div class="pl"><span>Connected to</span>${n.links.map(l => { const x = byId(l); return `<button type="button" data-go="${l}" style="--c2:${x.b.c}"><i></i>${esc(x.b.n)} · ${esc(x.n.n)}</button>`; }).join('')}</div>` : ''}</div>`; };
    const place = id => { const { b } = byId(id); pop.style.setProperty('--c', b.c); const el = nodeEl(id); if (!el) return; const r = el.getBoundingClientRect(); const W = 460, H = pop.offsetHeight || 170, gap = 14; let x = r.right + gap; if (x + W > innerWidth - 16) x = r.left - gap - W; if (x < 16) x = Math.max(16, (innerWidth - W) / 2); let y = r.top + r.height / 2 - H / 2; if (y + H > innerHeight - 12) y = innerHeight - 12 - H; if (y < 80) y = 80; pop.style.left = x + 'px'; pop.style.top = y + 'px'; };
    const openPop = id => { clearTimeout(hideT); cur = id; pop.innerHTML = popHtml(id); $$('.tn', tree).forEach(e => e.classList.toggle('on', e.dataset.id === id)); pop.classList.add('on'); dim.classList.add('on'); pop.scrollTop = 0; place(id); requestAnimationFrame(() => place(id)); focus(id); };
    const closePop = (force) => { if (pinned && !force) return; pinned = false; clearTimeout(hideT); hideT = setTimeout(() => { pop.classList.remove('on'); dim.classList.remove('on'); $$('.tn', tree).forEach(e => e.classList.remove('on')); cur = null; focus(null); }, force ? 0 : 220); };
    const showMobile = id => { cur = id; const { b, n } = byId(id); $$('.tn', tree).forEach(e => e.classList.toggle('on', e.dataset.id === id)); det.style.setProperty('--c', b.c);
      det.innerHTML = `<div><div class="eyebrow" style="margin-bottom:4px;color:${b.c}">${esc(b.n)} · step ${String(b.nodes.indexOf(n) + 1).padStart(2, '0')} of ${b.nodes.length}</div><h3 class="td-h">${esc(n.n)}</h3><div class="td-meta"><div><small>Who</small>${esc(n.who)}</div><div><small>When</small>${esc(n.when)}</div><div><small>Tool</small>${esc(n.tool)}</div></div>${(n.links || []).length ? `<div class="td-links"><span>Connected to</span>${n.links.map(l => { const x = byId(l); return `<button type="button" data-go="${l}" style="--c2:${x.b.c}"><i></i>${esc(x.b.n)} · ${esc(x.n.n)}</button>`; }).join('')}</div>` : ''}</div><div class="td-body"><p><b>What happens</b>${esc(n.what)}</p>${(n.sub || []).length ? `<div class="td-sub"><b>Inside this step</b>${n.sub.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : ''}<p><b>What you get</b>${esc(n.get)}</p>${(n.out || []).length ? `<ul class="td-out">${n.out.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}<p><b>Why it is there</b>${esc(n.why)}</p></div>`;
      nodeEl(id).closest('li').after(det); };
    tree.addEventListener('mouseover', e => { if (mobile()) return; const n = e.target.closest('.tn'); if (n) { if (pinned && n.dataset.id !== cur) return; openPop(n.dataset.id); } else if (e.target.closest('.tr-pop')) clearTimeout(hideT); });
    tree.addEventListener('mouseout', e => { if (mobile()) return; const to = e.relatedTarget; if (to && (to.closest('.tr-pop') || to.closest('.tn'))) return; if (e.target.closest('.tn') || e.target.closest('.tr-pop')) closePop(); });
    pop.addEventListener('click', e => { if (e.target.closest('[data-close]')) closePop(true); });
    tree.addEventListener('click', e => { const n = e.target.closest('.tn'); if (n) { if (mobile()) { showMobile(n.dataset.id); return; } pinned = true; openPop(n.dataset.id); } });
    dim.addEventListener('click', () => closePop(true));
    addEventListener('keydown', e => { if (e.key === 'Escape' && pop.classList.contains('on')) closePop(true); });
    const go = e => { const g = e.target.closest('[data-go]'); if (!g) return; if (mobile()) { showMobile(g.dataset.go); nodeEl(g.dataset.go).scrollIntoView({ behavior: 'smooth', block: 'center' }); } else { pinned = true; openPop(g.dataset.go); } };
    pop.addEventListener('click', go); det.addEventListener('click', go);
    const show = id => { if (mobile()) showMobile(id); };
    show('studio.record');
    draw(); addEventListener('load', () => { draw(); setTimeout(draw, 900); }); addEventListener('resize', () => { draw(); if (cur) { focus(cur); if (!mobile()) place(cur); } }); addEventListener('scroll', () => { if (cur && !mobile() && pop.classList.contains('on')) place(cur); }, { passive: true });
    $$('.tn', tree).forEach((n, i) => n.style.setProperty('--i', i % 9));
    const live = () => { tree.classList.add('live'); draw(); if (G && !reduce) $$('.trunk', svg).forEach(p => { const L = p.getTotalLength(); G.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', delay: .15 }); }); };
    if (reduce || mobile() || !('IntersectionObserver' in window)) live(); else { const io = new IntersectionObserver((es, o) => { if (!es[0].isIntersecting) return; o.disconnect(); live(); }, { threshold: 0, rootMargin: '0px 0px -10% 0px' }); io.observe(tree); setTimeout(() => { if (!tree.classList.contains('live')) live(); }, 4000); }
  })();
  /* on the board this month */
  { const row = $('#nowRow'); if (row && D.nowBoard) row.innerHTML = D.nowBoard.map(([sl, n, t, ini]) => `<span class="nb"><img src="assets/clients/${sl}.jpg" alt="" aria-hidden="true" loading="lazy" data-ini="${ini}" onerror="PMimgFail(this)"><span><b>${esc(n)}</b><span>${esc(t)}</span></span></span>`).join(''); }
  /* faq + schema */
  { const f = $('#faqList'); if (f && D.faq) { f.innerHTML = D.faq.map(([q, a], i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join(''); const ld = $('#faqLd'); if (ld) ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: D.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }); } }

  /* phone: one tree branch open at a time, short founder cards */
  (() => {
    const mob = () => innerWidth <= 860;
    const tree = $('#tree'); if (tree) { const br = $$('.tr-branch', tree); if (br.length) { br[0].classList.add('open'); }
      tree.addEventListener('click', e => { if (!mob()) return; const hd = e.target.closest('.tr-head'); if (!hd || e.target.closest('a')) return; const b = hd.closest('.tr-branch'); const open = b.classList.contains('open'); br.forEach(x => x.classList.remove('open')); if (!open) { b.classList.add('open'); setTimeout(() => hd.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } }); }
    $$('.fcard').forEach(c => { const p = c.querySelector('p'); if (!p) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'readmore only-m'; b.textContent = 'Read more'; p.after(b); b.addEventListener('click', () => { const m = c.classList.toggle('more'); b.textContent = m ? 'Show less' : 'Read more'; }); });
  })();
  /* pins are measured before lazy images and fonts settle: re-measure once they have */
  /* smooth scroll-behavior makes ScrollTrigger's refresh measure at the wrong scroll position (Brave/Chrome); switch it off while measuring */
  if (ST) { ST.config({ ignoreMobileResize: true }); ST.addEventListener('refreshInit', () => { document.documentElement.style.scrollBehavior = 'auto'; }); ST.addEventListener('refresh', () => { document.documentElement.style.scrollBehavior = ''; }); }
  if (ST) { const rf = () => ST.refresh(); addEventListener('load', () => { setTimeout(rf, 800); setTimeout(rf, 2500); setTimeout(rf, 5000); }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(rf, 100)); }
})();
