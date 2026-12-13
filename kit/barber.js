(() => {
  const C = JSON.parse(document.getElementById('cfg').textContent);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  document.documentElement.classList.add('js');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fT = m => { let h = Math.floor(m / 60) % 24, mm = m % 60, ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + (mm ? ':' + String(mm).padStart(2, '0') : '') + ' ' + ap; };
  const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hrs = d => C.H[(d + 6) % 7];
  const dur = m => m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const go2 = el => el && el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });

  /* ---------- live status + today bar ---------- */
  let mode = 'normal';
  function stat() {
    const now = new Date(), d = now.getDay(), m = now.getHours() * 60 + now.getMinutes(), t = hrs(d);
    let txt = '', open = false;
    if (C.unknown) txt = 'Call for today’s hours';
    else if (t && m >= t[0] && m < t[1]) { open = true; txt = 'Open now · until ' + fT(t[1]); }
    else if (t && m < t[0]) txt = 'Opens today at ' + fT(t[0]);
    else for (let k = 1; k <= 7; k++) { const n = hrs((d + k) % 7); if (n) { txt = 'Closed · opens ' + (k === 1 ? 'tomorrow' : DN[(d + k) % 7]) + ' at ' + fT(n[0]); break; } }
    if (mode === 'closed') { open = false; txt = 'Closed today'; }
    else if (mode === 'walkins') { txt = open ? 'Open now · walk-ins welcome' : 'Walk-ins welcome today'; open = open || !C.unknown && !!t; }
    else if (mode === 'behind') txt = (open ? 'Open · ' : '') + 'running about 15 min behind';
    $$('[data-stat]').forEach(e => { e.classList.toggle('open', open); e.lastElementChild.textContent = txt; });
    $$('tr[data-d]').forEach(r => r.classList.toggle('today', +r.dataset.d === d));
    const tc = $('#tday'); if (!tc) return;
    const set = (k, v) => { const e = $('[data-t="' + k + '"]', tc); if (e) e.textContent = v; };
    const fill = $('.bar i', tc), dot = $('.bar em', tc);
    if (C.unknown || !t || mode === 'closed') {
      tc.classList.add('off');
      set('h', C.unknown ? 'Hours not listed yet' : 'Closed today');
      set('l', C.unknown ? 'Call ahead' : (() => { for (let k = 1; k <= 7; k++) { const n = hrs((d + k) % 7); if (n) return 'Back ' + (k === 1 ? 'tomorrow' : DN[(d + k) % 7]) + ' at ' + fT(n[0]); } return ''; })());
      set('o', ''); set('c', ''); fill.style.width = '0'; dot.style.display = 'none'; return;
    }
    tc.classList.remove('off');
    set('h', 'Today · ' + DN[d]); set('o', fT(t[0])); set('c', fT(t[1]));
    const p = Math.min(1, Math.max(0, (m - t[0]) / (t[1] - t[0])));
    fill.style.width = (p * 100) + '%';
    dot.style.display = m >= t[0] && m < t[1] ? '' : 'none'; dot.style.left = (p * 100) + '%';
    set('l', m < t[0] ? 'Opens in ' + dur(t[0] - m) : m < t[1] ? 'Closes in ' + dur(t[1] - m) : 'Done for the day');
  }
  stat(); setInterval(stat, 30000);
  const y = $('#y'); if (y) y.textContent = new Date().getFullYear();

  /* ---------- scroll progress + header shadow ---------- */
  const prog = $('#prog'), top = $('.top');
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const h = document.documentElement.scrollHeight - innerHeight;
      if (prog) prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')';
      if (top) top.classList.toggle('sc', scrollY > 10);
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- reveal + count-up ---------- */
  const countUp = el => {
    const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
    if (RM) { el.textContent = end.toFixed(dec); return; }
    const t0 = performance.now(), D = 1100;
    const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = (end * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const shown = el => { el.classList.add('in'); if (el.dataset.count) countUp(el); $$('[data-count]', el).forEach(countUp); };
  const rv = $$('.rv, [data-count]');
  if ('IntersectionObserver' in window && !RM) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { shown(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    rv.forEach(el => io.observe(el));
  } else rv.forEach(shown);

  /* ---------- booking ---------- */
  const SV = C.svc, B = { s: new Set(), d: null, t: null, step: 1 };
  const bk = $('#bk');
  const total = () => { let n = 0, q = false; B.s.forEach(i => { const p = SV[i][2], x = p.match(/\$(\d+)/); if (x) { n += +x[1]; if (/from/i.test(p)) q = true; } else q = true; }); return { n, q }; };
  const mins = () => { let n = 0; B.s.forEach(i => n += SV[i][3]); return n; };
  const hoursFor = date => C.unknown ? (date.getDay() === 0 ? null : [600, 1080]) : hrs(date.getDay());
  function slots(date) {
    const h = hoursFor(date); if (!h) return [];
    const need = Math.max(mins(), 30), out = [], now = new Date();
    const today = date.toDateString() === now.toDateString(), nm = now.getHours() * 60 + now.getMinutes() + 30;
    for (let x = h[0]; x + need <= h[1]; x += 30) { if (today && x < nm) continue; out.push(x); }
    return out;
  }
  function days() {
    const out = [], b = new Date(); b.setHours(0, 0, 0, 0);
    for (let k = 0; k < 21 && out.length < 8; k++) { const d = new Date(b); d.setDate(b.getDate() + k); if (slots(d).length) out.push(d); }
    return out;
  }
  const dLabel = d => DS[d.getDay()] + ', ' + MS[d.getMonth()] + ' ' + d.getDate();
  function summary() {
    const el = $('#bksum'); if (!el) return;
    if (!B.s.size) { el.innerHTML = 'Pick one or more services'; return; }
    const { n, q } = total();
    el.innerHTML = '<b>' + B.s.size + ' service' + (B.s.size > 1 ? 's' : '') + '</b> · ' + (n ? '$' + n + (q ? '+' : '') : 'priced at the shop') + ' · about ' + dur(mins()) +
      (B.d ? ' · <b>' + dLabel(B.d) + '</b>' : '') + (B.t != null ? ' at <b>' + fT(B.t) + '</b>' : '');
  }
  function renderSvcs() { $$('[data-svc]', bk).forEach(b => b.setAttribute('aria-pressed', B.s.has(+b.dataset.svc))); }
  function renderDays() {
    const box = $('#bkdays'), list = days(), today = new Date().toDateString();
    box.innerHTML = list.length ? list.map((d, i) => '<button type="button" class="opt day" data-day="' + i + '" aria-pressed="' + (B.d && B.d.toDateString() === d.toDateString()) + '"><small>' + (d.toDateString() === today ? 'Today' : DS[d.getDay()]) + '</small><b>' + d.getDate() + '</b><small>' + MS[d.getMonth()] + '</small></button>').join('') : '<p class="mute">No open days in the next three weeks. Call the shop.</p>';
    $$('[data-day]', box).forEach(b => b.onclick = () => { B.d = list[+b.dataset.day]; B.t = null; go(3); });
  }
  function renderTimes() {
    const box = $('#bktimes'), list = slots(B.d);
    const groups = [['Morning', x => x < 720], ['Afternoon', x => x >= 720 && x < 1020], ['Evening', x => x >= 1020]];
    box.innerHTML = groups.map(([g, f]) => { const xs = list.filter(f); return xs.length ? '<div class="tg"><p class="tgl">' + g + '</p><div class="times">' + xs.map(x => '<button type="button" class="opt time" data-time="' + x + '" aria-pressed="' + (B.t === x) + '">' + fT(x) + '</button>').join('') + '</div></div>' : ''; }).join('') || '<p class="mute">No times left that day.</p>';
    $('#bkdayl').textContent = dLabel(B.d);
    $$('[data-time]', box).forEach(b => b.onclick = () => { B.t = +b.dataset.time; go(4); });
  }
  function renderDone() {
    const names = [...B.s].map(i => SV[i][0]);
    $('#bkdone').innerHTML =
      '<div class="tick" aria-hidden="true">✓</div>' +
      '<h3>' + esc(names.join(' + ')) + '</h3>' +
      '<p class="when">' + dLabel(B.d) + ' at ' + fT(B.t) + ' · about ' + dur(Math.max(mins(), 30)) + '</p>' +
      '<p class="mute">' + esc(C.addr) + '</p>' +
      '<div class="acts">' + (C.book ? '<a class="btn" href="' + esc(C.book[0]) + '" target="_blank" rel="noopener">Finish on ' + esc(C.book[1]) + ' →</a>' : '<a class="btn" href="tel:+1' + C.ph + '">Call to confirm</a>') +
      '<button type="button" class="btn ghost" id="ics">Add to calendar</button></div>' +
      '<p class="flag">Demo only: nothing was booked or sent. ' + (C.book ? 'The button opens the shop’s real ' + esc(C.book[1]) + ' page.' : 'On the live site this can send the request straight to the shop.') + '</p>' +
      '<button type="button" class="linkb" id="bkagain">Start over</button>';
    $('#ics').onclick = ics; $('#bkagain').onclick = () => { B.s.clear(); B.d = null; B.t = null; renderSvcs(); go(1); };
  }
  function go(n) {
    B.step = n;
    $$('.bk-pane', bk).forEach(p => p.hidden = +p.dataset.p !== n);
    $$('.bk-steps button', bk).forEach(b => { const k = +b.dataset.s; b.classList.toggle('on', k === n); b.classList.toggle('done', k < n); b.disabled = k >= n; b.setAttribute('aria-current', k === n ? 'step' : 'false'); });
    if (n === 2) renderDays(); if (n === 3) renderTimes(); if (n === 4) renderDone();
    const nx = $('#bknext');
    nx.hidden = n === 4; nx.disabled = n === 1 ? !B.s.size : n === 2 ? !B.d : B.t == null;
    nx.textContent = n === 1 ? 'Pick a day →' : n === 2 ? 'Pick a time →' : 'Review →';
    summary();
  }
  function ics() {
    const d = B.d, st = B.t, en = st + Math.max(mins(), 30), p = n => String(n).padStart(2, '0');
    const ds = m => d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + 'T' + p(Math.floor(m / 60)) + p(m % 60) + '00';
    const e = s => s.replace(/([,;\\])/g, '\\$1');
    const names = [...B.s].map(i => SV[i][0]).join(' + ');
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AA Web Design//Preview//EN', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@preview', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z', 'DTSTART:' + ds(st), 'DTEND:' + ds(en), 'SUMMARY:' + e(names + ' at ' + C.name), 'LOCATION:' + e(C.addr), 'DESCRIPTION:' + e('Call ' + C.phf + ' to confirm.'), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = C.slug + '-appointment.ics';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  if (bk) {
    $$('[data-svc]', bk).forEach(b => b.onclick = () => { const i = +b.dataset.svc; B.s.has(i) ? B.s.delete(i) : B.s.add(i); B.d = null; B.t = null; renderSvcs(); go(1); });
    $$('.bk-steps button', bk).forEach(b => b.onclick = () => go(+b.dataset.s));
    $('#bknext').onclick = () => go(B.step + 1);
    go(1);
  }
  const pick = i => { B.s = new Set([i]); B.d = null; B.t = null; renderSvcs(); go(2); go2($('#book')); };
  $$('[data-pick]').forEach(b => b.onclick = () => pick(+b.dataset.pick));

  /* ---------- find your cut ---------- */
  const fd = $('#fd');
  if (fd) {
    const G = [
      ['Fresh fade', 'skin fade|fade|taper', 'Say low, mid or high, and bring a photo if you have one.'],
      ['Just a cleanup', 'lineup|buzz|trim', 'A cleanup every two or three weeks keeps a cut looking sharp.'],
      ['Beard work', 'beard sculpt|beard trim|shave|beard', 'Let it grow a week or two before a shape-up so there’s something to sculpt.'],
      ['Cut for my kid', 'first|kid', 'Mornings are usually calmer for little ones. Bring a snack.'],
      ['New colour', 'blond|highlight|colou?r', 'Bring photos of the shade you want, and one you don’t.'],
      ['Locs or braids', 'loc|braid|twist', 'Ask how long it takes so you can plan the rest of your day.'],
      ['Something new', 'style|haircut|cut', 'Show a photo and ask what will work with your hair type.']
    ];
    const find = rx => { for (const alt of rx.split('|')) { const r = new RegExp(alt, 'i'), i = SV.findIndex(s => r.test(s[0])); if (i >= 0) return i; } return -1; };
    const goals = G.map(g => [g[0], find(g[1]), g[2]]).filter(g => g[1] >= 0).slice(0, 6);
    const box = $('.pills', fd), out = $('.fd-out', fd);
    box.innerHTML = goals.map((g, i) => '<button type="button" class="pill" data-g="' + i + '" aria-pressed="false">' + esc(g[0]) + '</button>').join('');
    $$('[data-g]', box).forEach(b => b.onclick = () => {
      $$('[data-g]', box).forEach(x => x.setAttribute('aria-pressed', x === b));
      const g = goals[+b.dataset.g], s = SV[g[1]];
      out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
      out.innerHTML = '<p class="eyebrow">Ask for</p><h3>' + esc(s[0]) + '</h3><p class="mute">' + esc(s[1]) + '</p><p class="meta"><b>' + esc(s[2]) + '</b> · about ' + dur(s[3]) + '</p><p class="tip">' + esc(g[2]) + '</p><button type="button" class="btn" data-pick2="' + g[1] + '">Book this →</button>';
      $('[data-pick2]', out).onclick = () => pick(g[1]);
    });
  }

  /* ---------- reviews rotator ---------- */
  const rot = $('#rot');
  if (rot) {
    const F = $$('figure', rot), dots = $('#rdots'); let k = 0, timer = null;
    const show = i => { k = (i + F.length) % F.length; F.forEach((f, j) => { f.classList.toggle('on', j === k); f.setAttribute('aria-hidden', j !== k); }); if (dots) $$('button', dots).forEach((b, j) => b.setAttribute('aria-current', j === k)); };
    if (F.length > 1) {
      dots.innerHTML = F.map((_, j) => '<button type="button" aria-label="Review ' + (j + 1) + '"></button>').join('');
      $$('button', dots).forEach((b, j) => b.onclick = () => { show(j); restart(); });
      $('#rprev').onclick = () => { show(k - 1); restart(); }; $('#rnext').onclick = () => { show(k + 1); restart(); };
      const restart = () => { clearInterval(timer); if (!RM) timer = setInterval(() => show(k + 1), 7000); };
      rot.parentElement.addEventListener('mouseenter', () => clearInterval(timer)); rot.parentElement.addEventListener('mouseleave', restart);
      let sx = 0; rot.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
      rot.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) { show(k + (dx < 0 ? 1 : -1)); restart(); } });
      restart();
    }
    show(0);
  }

  /* ---------- gallery lightbox ---------- */
  const lb = $('#lb'), gb = $$('#gal button');
  if (lb && gb.length) {
    const big = $('img', lb), cap = $('figcaption', lb); let gi = 0, last = null;
    const set = i => { gi = (i + gb.length) % gb.length; const im = $('img', gb[gi]); big.src = im.src.replace(/w=\d+/, 'w=1600'); big.alt = im.alt; cap.textContent = (gi + 1) + ' / ' + gb.length + ' · Stock photo'; };
    const open = i => { last = document.activeElement; set(i); lb.classList.add('on'); $('.lbx', lb).focus(); };
    const close = () => { lb.classList.remove('on'); if (last) last.focus(); };
    gb.forEach((b, i) => b.onclick = () => open(i));
    $('.lbx', lb).onclick = close; $('.lbp', lb).onclick = e => { e.stopPropagation(); set(gi - 1); }; $('.lbn', lb).onclick = e => { e.stopPropagation(); set(gi + 1); };
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    document.addEventListener('keydown', e => { if (!lb.classList.contains('on')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') set(gi - 1); if (e.key === 'ArrowRight') set(gi + 1); });
    let sx = 0; lb.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
    lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) set(gi + (dx < 0 ? 1 : -1)); });
  }

  /* ---------- owner preview ---------- */
  const fab = $('#ownfab'), own = $('#own'), ann = $('#ann');
  if (fab && own) {
    const toggle = o => { own.hidden = !o; fab.setAttribute('aria-expanded', o); if (o) $('input', own).focus(); };
    fab.onclick = () => toggle(own.hidden);
    $('#ownx').onclick = () => { toggle(false); fab.focus(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !own.hidden) { toggle(false); fab.focus(); } });
    const flash = () => $$('[data-stat]').forEach(s => { s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); });
    $$('input[name=om]', own).forEach(r => r.onchange = () => { mode = r.value; stat(); flash(); });
    const ai = $('#owna'), as = $('#owns');
    const upd = () => { const v = ai.value.trim(); $('span', ann).textContent = v; ann.classList.toggle('on', as.checked && !!v); };
    ai.oninput = upd; as.onchange = upd;
    setTimeout(() => fab.classList.add('nudge'), 5000);
  }
  const shr = $('#share');
  if (shr) shr.onclick = async () => {
    try { if (navigator.share) await navigator.share({ title: C.name, url: location.href }); else { await navigator.clipboard.writeText(location.href); shr.textContent = 'Link copied'; setTimeout(() => shr.textContent = 'Share this shop', 2000); } } catch (e) { }
  };
})();
