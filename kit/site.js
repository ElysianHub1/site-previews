/* AA Web Design preview kit, v3: live hours, booking preview, owner tools. */
(() => {
  const C = JSON.parse(document.getElementById('cfg').textContent);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fT = m => { let h = Math.floor(m / 60) % 24, mm = m % 60, ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + (mm ? ':' + String(mm).padStart(2, '0') : '') + ' ' + ap; };
  const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hrs = d => C.H[(d + 6) % 7];
  const dur = m => m >= 60 ? Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- live status ---------- */
  let mode = 'normal';
  const nextOpen = d => { for (let k = 1; k <= 7; k++) { const n = hrs((d + k) % 7); if (n) return (k === 1 ? 'tomorrow' : DN[(d + k) % 7]) + ' at ' + fT(n[0]); } return ''; };
  function stat() {
    const now = new Date(), d = now.getDay(), m = now.getHours() * 60 + now.getMinutes(), t = hrs(d);
    let txt, open = false;
    if (C.unknown) txt = 'Call for today’s hours';
    else if (t && m >= t[0] && m < t[1]) { open = true; txt = 'Open now until ' + fT(t[1]); }
    else if (t && m < t[0]) txt = 'Opens today at ' + fT(t[0]);
    else txt = 'Closed now. Opens ' + nextOpen(d);
    if (mode === 'closed') { open = false; txt = 'Closed today. Opens ' + nextOpen(d); }
    else if (mode === 'walkins') { txt = open ? 'Open until ' + fT(t[1]) + ', walk-ins welcome' : 'Walk-ins welcome today'; }
    else if (mode === 'behind') { txt = open ? 'Open, running about 15 minutes behind' : 'Running about 15 minutes behind today'; }
    $$('[data-stat]').forEach(e => { e.classList.toggle('open', open); e.lastElementChild.textContent = txt; });
    $$('tr[data-d]').forEach(r => r.classList.toggle('today', +r.dataset.d === d));
  }
  stat(); setInterval(stat, 30000);
  $$('[data-y]').forEach(e => e.textContent = new Date().getFullYear());

  /* ---------- booking preview ---------- */
  const SV = C.svc, B = { s: new Set(), d: null, t: null, step: 1 }, bk = $('#bk');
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
  const dLabel = d => DN[d.getDay()] + ', ' + MS[d.getMonth()] + ' ' + d.getDate();
  const price = () => { const { n, q } = total(); return n ? '$' + n + (q ? '+' : '') : 'Priced at the shop'; };
  function summary() {
    const el = $('#bksum'); if (!el) return;
    if (!B.s.size) { el.textContent = 'No service selected'; return; }
    el.innerHTML = '<b>' + B.s.size + ' service' + (B.s.size > 1 ? 's' : '') + '</b>, ' + price() + ', ' + dur(Math.max(mins(), 15)) +
      (B.d ? ' · <b>' + DS[B.d.getDay()] + ' ' + MS[B.d.getMonth()] + ' ' + B.d.getDate() + (B.t != null ? ', ' + fT(B.t) : '') + '</b>' : '');
  }
  const renderSvcs = () => $$('[data-svc]', bk).forEach(b => b.setAttribute('aria-pressed', B.s.has(+b.dataset.svc)));
  function renderDays() {
    const box = $('#bkdays'), list = days(), today = new Date().toDateString();
    box.innerHTML = list.length ? list.map((d, i) => '<button type="button" class="opt day" data-day="' + i + '" aria-pressed="' + (!!B.d && B.d.toDateString() === d.toDateString()) + '"><small>' + (d.toDateString() === today ? 'Today' : DS[d.getDay()]) + '</small><b>' + d.getDate() + '</b><small>' + MS[d.getMonth()] + '</small></button>').join('')
      : '<p class="mute">No open days in the next three weeks. Please call the shop.</p>';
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
    $('#bkdone').innerHTML = '<div class="cf"><h3>Review your appointment</h3><dl>' +
      '<dt>Service</dt><dd>' + esc(names.join(', ')) + '</dd>' +
      '<dt>When</dt><dd>' + dLabel(B.d) + ' at ' + fT(B.t) + '</dd>' +
      '<dt>Length</dt><dd>About ' + dur(Math.max(mins(), 30)) + '</dd>' +
      '<dt>Price</dt><dd>' + price() + '</dd>' +
      '<dt>Where</dt><dd>' + esc(C.addr) + '</dd></dl>' +
      '<div class="acts">' + (C.book ? '<a class="btn" href="' + esc(C.book[0]) + '" target="_blank" rel="noopener">Continue on ' + esc(C.book[1]) + '</a>' : '<a class="btn" href="tel:+1' + C.ph + '">Call to confirm</a>') +
      '<button type="button" class="btn alt" id="ics">Add to calendar</button></div>' +
      '<p class="fn">This is a preview, so nothing has been booked. ' + (C.book ? 'The button opens the shop’s real ' + esc(C.book[1]) + ' page.' : 'On a live site this request would go straight to the shop.') + '</p>' +
      '<button type="button" class="lnk" id="bkagain">Start over</button></div>';
    $('#ics').onclick = ics; $('#bkagain').onclick = () => { B.s.clear(); B.d = null; B.t = null; renderSvcs(); go(1); };
  }
  function go(n) {
    B.step = n;
    $$('.bk-pane', bk).forEach(p => p.hidden = +p.dataset.p !== n);
    $$('.bk-steps button', bk).forEach(b => { const k = +b.dataset.s; b.classList.toggle('on', k === n); b.classList.toggle('done', k < n); b.disabled = k >= n; if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    if (n === 2) renderDays(); if (n === 3) renderTimes(); if (n === 4) renderDone();
    const nx = $('#bknext');
    nx.hidden = n === 4; nx.disabled = n === 1 ? !B.s.size : n === 2 ? !B.d : B.t == null;
    nx.textContent = n === 1 ? 'Choose a day' : n === 2 ? 'Choose a time' : 'Review';
    summary();
  }
  function ics() {
    const d = B.d, st = B.t, en = st + Math.max(mins(), 30), p = n => String(n).padStart(2, '0');
    const ds = m => d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + 'T' + p(Math.floor(m / 60)) + p(m % 60) + '00';
    const e = s => s.replace(/([,;\\])/g, '\\$1');
    const names = [...B.s].map(i => SV[i][0]).join(', ');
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

  /* ---------- owner tools (preview only) ---------- */
  const ob = $('#ownbtn'), own = $('#own'), ann = $('#ann');
  if (ob && own) {
    const toggle = o => { own.hidden = !o; ob.setAttribute('aria-expanded', o); if (o) $('input:checked', own).focus(); };
    ob.onclick = e => { e.stopPropagation(); toggle(own.hidden); };
    $('.x', own).onclick = () => { toggle(false); ob.focus(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !own.hidden) { toggle(false); ob.focus(); } });
    document.addEventListener('click', e => { if (!own.hidden && !own.contains(e.target) && e.target !== ob) toggle(false); });
    $$('input[name=om]', own).forEach(r => r.onchange = () => { mode = r.value; stat(); });
    const ai = $('#owna'), as = $('#owns');
    const upd = () => { const v = ai.value.trim(); ann.textContent = v; ann.hidden = !(as.checked && v); };
    ai.oninput = upd; as.onchange = upd;
  }
})();
