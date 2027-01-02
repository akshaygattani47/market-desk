/* Market Desk front end. Data: data/desk.json, data/stocks.json, data/news.json (built by desk_build.py).
   User data is saved through desk_server.py (/api/desk/*), or in this browser if no server is running. */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LABELS = ['Broad weakness', 'Soft', 'Mixed', 'Healthy, improving', 'Broad strength'];
  const LCOL = ['var(--l0)', 'var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)'];

  let D = null, STOCKS = [], BY = {}, NEWS = {};
  const S = { watch: [], holdings: [], trades: [], prefs: {} };
  let serverOK = false;

  // ------------------------------------------------------------ formatting
  const fmtPct = (v, d = 1) => v == null ? '<span class="dim">–</span>' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted'}">${v > 0 ? '+' : ''}${Number(v).toFixed(d)}%</span>`;
  const fmtNum = (v, d = 2) => v == null ? '–' : Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtInt = (v) => v == null ? '–' : Math.round(v).toLocaleString('en-IN');
  const rsTag = (v) => v == null ? '<span class="rs lo">–</span>' : `<span class="rs ${v >= 80 ? 'hi' : v >= 60 ? 'mid' : 'lo'}">${Math.round(v)}</span>`;
  const fmtDate = (s) => { const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s.replace(' ', 'T')); return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }); };
  const symLink = (s) => `<span class="sym" data-chart="${esc(s)}">${esc(s)}</span>`;
  const star = (s) => `<span class="star ${S.watch.includes(s) ? 'on' : ''}" data-star="${esc(s)}" title="Watch">${S.watch.includes(s) ? '★' : '☆'}</span>`;

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 1800);
  }
  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); toast(`Copied ${what}`); }
    catch (e) { prompt('Copy:', text); }
  }
  const tvList = (syms) => [...new Set(syms)].map(s => 'NSE:' + s).join(',');
  const tvSections = (groups) => groups.map(([name, syms]) => `###${name}\n` + syms.map(s => 'NSE:' + s).join(',')).join('\n');

  // ------------------------------------------------------------ persistence
  async function api(path, body) {
    const r = await fetch('/api/desk/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  async function loadUser() {
    try {
      if (window.DESK_STATIC) throw new Error('static');
      const [w, h, t, p] = await Promise.all([api('watchlist'), api('holdings'), api('trades'), api('prefs')]);
      S.watch = w.symbols || []; S.holdings = h.holdings || []; S.trades = t.trades || []; S.prefs = p.prefs || {};
      serverOK = true;
    } catch (e) {
      const j = JSON.parse(localStorage.getItem('desk_user') || '{}');
      Object.assign(S, { watch: j.watch || [], holdings: j.holdings || [], trades: j.trades || [], prefs: j.prefs || {} });
    }
  }
  async function save(kind) {
    localStorage.setItem('desk_user', JSON.stringify(S));
    if (!serverOK) return;
    try {
      if (kind === 'watch') await api('watchlist', { symbols: S.watch });
      else await api(kind, { [kind]: S[kind] });
    } catch (e) { toast('Could not save to the server; kept in this browser'); }
  }

  // ------------------------------------------------------------ chart links
  function openChart(sym) {
    const dest = $('#chart-dest').value;
    if (dest === 'tv') window.open('https://www.tradingview.com/chart/?symbol=NSE:' + encodeURIComponent(sym), '_blank', 'noopener');
    else window.open('chart/?s=' + encodeURIComponent(sym), 'desk-chart');
  }
  document.addEventListener('click', (e) => {
    const st = e.target.closest('[data-star]');
    if (st) { toggleWatch(st.dataset.star); return; }
    const c = e.target.closest('[data-chart]');
    if (c) { openChart(c.dataset.chart); }
  });
  function toggleWatch(s) {
    const i = S.watch.indexOf(s);
    if (i >= 0) S.watch.splice(i, 1); else S.watch.push(s);
    save('watch');
    $$(`[data-star="${CSS.escape(s)}"]`).forEach(el => { el.classList.toggle('on', i < 0); el.textContent = i < 0 ? '★' : '☆'; });
    renderWatch();
    toast(i < 0 ? `${s} added to watchlist` : `${s} removed from watchlist`);
  }

  // ------------------------------------------------------------ header
  function renderHeader() {
    $('#asof').textContent = fmtDate(D.as_of) + ' ' + D.as_of.slice(0, 4);
    $('#universe').textContent = fmtInt(D.universe);
    $('#strip').innerHTML = D.strip.map(x => `<div class="idx"><div class="nm">${esc(x.name)}</div>
      <div class="v">${fmtNum(x.value)}</div><div class="c">${fmtPct(x.d1, 2)} <span class="dim">1W</span> ${fmtPct(x.w1)}</div></div>`).join('');
    tickClock(); setInterval(tickClock, 1000);
  }
  function istNow() { const n = new Date(); return new Date(n.getTime() + (n.getTimezoneOffset() + 330) * 60000); }
  function tickClock() {
    const t = istNow(), mins = t.getHours() * 60 + t.getMinutes();
    const ymd = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    const off = (x) => x.getDay() === 0 || x.getDay() === 6 || (D.holidays || []).includes(ymd(x));
    const open = !off(t) && mins >= 555 && mins < 930;
    $('#mkt-status').innerHTML = open ? '<b class="pos">●</b> Market open' : (D.holidays || []).includes(ymd(t)) ? 'Market holiday' : 'Market closed';
    const next = new Date(t); next.setHours(19, 0, 0, 0);
    if (t >= next || off(t)) {
      do { next.setDate(next.getDate() + 1); } while (off(next));
      next.setHours(19, 0, 0, 0);
    }
    const s = Math.max(0, Math.floor((next - t) / 1000));
    $('#countdown').textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // ------------------------------------------------------------ market page
  function renderHistory(n) {
    const H = D.history, L = H.label.length, start = Math.max(0, L - n);
    const idx = [...Array(L - start).keys()].map(i => i + start);
    $('#hist-bars').innerHTML = idx.map(i => H.label[i] == null ? '<i style="opacity:.1;background:var(--dim)"></i>' : `<i class="c${H.label[i]}" data-i="${i}"></i>`).join('');
    const counts = [0, 0, 0, 0, 0]; idx.forEach(i => { if (H.label[i] != null) counts[H.label[i]]++; });
    $('#hist-legend').innerHTML = [4, 3, 2, 1, 0].map(k => `<span style="--c:${LCOL[k]}">${LABELS[k]} <b>${counts[k]}</b></span>`).join('');
    const tip = $('#hist-tip');
    $('#hist-bars').onmouseover = (e) => {
      const i = e.target.dataset?.i; if (i == null) return;
      tip.innerHTML = `<b>${fmtDate(H.dates[i])} ${H.dates[i].slice(0, 4)}</b> · ${LABELS[H.label[i]]} · ${H.above50[i]}% above 50-day · net 1M highs ${H.net1m[i] > 0 ? '+' : ''}${H.net1m[i]}%`;
    };
    // heat rows
    const rows = [['Net 1M highs', H.net1m, 15], ['Net 6M highs', H.net6m, 8], ['Above 50-day avg', H.above50.map(v => v == null ? null : v - 50), 30], ['Monthly thrust', H.thrust, 4]];
    $('#heat').innerHTML = rows.map(([name, arr, scale]) => `<span class="muted">${name}</span><div class="row">${idx.map(i => {
      const v = arr[i]; if (v == null) return '<i style="background:var(--panel2)"></i>';
      const a = Math.min(1, Math.abs(v) / scale); const c = v >= 0 ? 'var(--pos)' : 'var(--neg)';
      return `<i title="${H.dates[i]}: ${v.toFixed(1)}" style="background:color-mix(in srgb, ${c} ${Math.round(15 + a * 85)}%, var(--panel2))"></i>`;
    }).join('')}</div>`).join('');
  }

  // One range for both charts (daur.series: February 2016 to today).
  const RG = { r: '3', from: '', to: '' };
  let brEma = '20', brAll = false;
  function rangeIdx() {
    const X = D.sa.breadth.series.d, last = X.length - 1;
    if (RG.r === 'c') {
      let a = X.findIndex(d => d >= RG.from), b = last; while (b > 0 && X[b] > RG.to) b--;
      if (a < 0) a = last; return b - a < 4 ? [Math.max(0, Math.min(a, last - 4)), Math.min(last, Math.max(b, a + 4))] : [a, b];
    }
    const f = new Date(X[last] + 'T00:00:00'); f.setMonth(f.getMonth() - +RG.r);
    const s = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
    return [X.findIndex(d => d >= s), last];
  }
  const axisDates = (X, xOf, H) => { const n = X.length - 1, yr = n > 200; return [0, .25, .5, .75, 1].map((f, k) => { const i = Math.round(f * n), d = new Date(X[i] + 'T00:00:00'); return `<text x="${xOf(i).toFixed(1)}" y="${H - 4}" text-anchor="${k === 0 ? 'start' : k === 4 ? 'end' : 'middle'}">${yr ? d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }) : fmtDate(X[i])}</text>`; }).join(''); };
  // Move over a chart (or touch it) to read one day.
  function readout(box, X, xOf, W, say) {
    const svg = $('svg', box), tip = $('.ch-tip', box), line = $('.ch-line', box);
    const at = (e) => {
      const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; let i = 0, best = 1e9;
      for (let k = 0; k < X.length; k++) { const q = Math.abs(xOf(k) - px); if (q < best) { best = q; i = k; } }
      line.setAttribute('x1', xOf(i)); line.setAttribute('x2', xOf(i)); line.style.display = '';
      tip.innerHTML = say(i); tip.hidden = false; const w = tip.offsetWidth, l = xOf(i) / W * r.width; tip.style.left = Math.max(0, Math.min(r.width - w, l - w / 2)) + 'px';
    };
    svg.onpointermove = svg.onpointerdown = at; svg.onpointerleave = () => { tip.hidden = true; line.style.display = 'none'; };
  }
  // Chart units: wider on a wide screen, so the text and the height stay the same size.
  const chartW = () => innerWidth < 700 ? 400 : Math.max(900, Math.round(($('main').clientWidth - 90) / 1.33));
  const chartBox = (svg) => `<div class="ch"><div class="ch-tip" hidden></div>${svg}</div>`, longDate = (d) => `${fmtDate(d)} ${d.slice(0, 4)}`;
  function initRange() {
    const S0 = D.sa?.breadth?.series; if (!S0) return;
    RG.to = S0.d[S0.d.length - 1]; RG.from = S0.d[Math.max(0, S0.d.length - 500)];
    $$('.rng').forEach(g => {
      const c = document.createElement('div'); c.className = 'rng-c'; c.hidden = true;
      c.innerHTML = `<label>From <input type="date" data-k="from" min="${S0.d[0]}" max="${RG.to}"></label><label>To <input type="date" data-k="to" min="${S0.d[0]}" max="${RG.to}"></label>`;
      g.closest('h2').after(c);
      c.onchange = (e) => { const v = e.target.value; if (!v) return; RG[e.target.dataset.k] = v; if (RG.from > RG.to) [RG.from, RG.to] = [RG.to, RG.from]; drawRange(); };
      g.onclick = (e) => { const b = e.target.closest('button'); if (b) { RG.r = b.dataset.r; drawRange(); } };
    });
    $('#br-more').onclick = () => { brAll = !brAll; renderBreadth(); };
    let z, was = innerWidth; window.addEventListener('resize', () => { if (innerWidth === was) return; was = innerWidth; clearTimeout(z); z = setTimeout(() => { drawRange(); renderHealth(); renderEquity(); }, 250); });
    drawRange();
  }
  function drawRange() {
    $$('.rng button').forEach(b => b.classList.toggle('on', b.dataset.r === RG.r));
    $$('.rng-c').forEach(c => { c.hidden = RG.r !== 'c'; $$('input', c).forEach(i => { i.value = RG[i.dataset.k]; }); });
    drawReading(); renderBreadth();
  }

  // Breadth (sa_read.breadth): traded stocks only, a 4% move counts whatever its volume.
  function renderBreadth(ema) {
    if (ema) brEma = ema;
    const B = D.sa?.breadth, E = B?.ema?.[brEma], Z = B?.series; if (!E || !Z) return;
    $('#br-card').hidden = false; $('#br-text').textContent = E.text;
    // Two panels on one time axis: Smallcap 100 with the rally marks, and the breadth line with its own turns.
    const [a, b] = rangeIdx(), X = Z.d.slice(a, b + 1), Y = Z['a' + brEma].slice(a, b + 1), I = Z.sc.slice(a, b + 1), W = chartW(), P = 78, H = 250, r = 38, n = Math.max(1, Y.length - 1), last = Y.length - 1;
    const x = (i) => 4 + i / n * (W - r - 4), y = (v) => P + 8 + (1 - v / 100) * (H - P - 28), lo = Math.min(...I), hi = Math.max(...I), yi = (v) => 16 + (1 - (v - lo) / (hi - lo || 1)) * (P - 32);
    const at = Object.fromEntries(X.map((d, i) => [d, i])), T = Z.turns.filter(m => m.d in at), R = Z.rev[brEma].filter(m => m[0] in at), path = (V, f) => V.map((v, i) => v == null ? '' : `${x(i).toFixed(1)},${f(v).toFixed(1)}`).join(' ');
    const marks = T.map(m => { const i = at[m.d], up = m.tone === 'good'; return `<text x="${x(i).toFixed(1)}" y="${(up ? Math.min(P - 2, yi(I[i]) + 15) : Math.max(9, yi(I[i]) - 5)).toFixed(1)}" text-anchor="middle" class="br-mk ${m.tone}">${up ? '▲' : '▼'}</text>`; }).join('')
      + R.map(([d, w]) => `<circle cx="${x(at[d]).toFixed(1)}" cy="${y(Y[at[d]]).toFixed(1)}" r="4.5" class="br-rev ${w}"/>`).join('');
    $('#br-chart').innerHTML = chartBox(`<svg class="br-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Smallcap 100, and the share of stocks above their ${brEma} EMA, now ${E.now}%"><text x="6" y="10">Smallcap 100</text><text x="${W - r + 5}" y="${yi(I[last]) + 4}">${(I[last] / 1000).toFixed(1)}k</text><polyline points="${path(I, yi)}" class="br-idx"/>
      <rect x="4" y="${y(100)}" width="${W - r - 4}" height="${y(50) - y(100)}" fill="var(--pos)" opacity=".07"/><rect x="4" y="${y(50)}" width="${W - r - 4}" height="${y(0) - y(50)}" fill="var(--neg)" opacity=".07"/>
      <line x1="4" x2="${W - r}" y1="${y(50)}" y2="${y(50)}" class="br-mid"/>${[20, 50, 80].map(v => `<text x="${W - r + 5}" y="${y(v) + 4}">${v}%</text>`).join('')}<line class="ch-line" y1="14" y2="${H - 20}" style="display:none"/><polyline points="${path(Y, y)}" class="br-line"/>${marks}<circle cx="${x(last)}" cy="${y(Y[last])}" r="4" class="br-dot"/>${axisDates(X, x, H)}</svg>`);
    const RW = { up: 'Turned up from the bottom', down: 'Cooling from the top' };
    readout($('#br-chart .ch'), X, x, W, (i) => `<b>${longDate(X[i])}</b> ${Math.round(Y[i])}% above ${brEma} EMA · Smallcap ${fmtInt(I[i])}${R.filter(m => m[0] === X[i]).map(m => `<br>● ${RW[m[1]]}`).join('')}${T.filter(m => m.d === X[i]).map(m => `<br>${m.tone === 'good' ? '▲' : '▼'} ${esc(m.text)}`).join('')}`);
    const lastD = (V) => V.length ? longDate(V[V.length - 1]) : 'none in this range';
    $('#br-turns').innerHTML = `<span><i class="good">▲</i> Rally confirmed: ${lastD(T.filter(m => m.tone === 'good').map(m => m.d))}</span><span><i class="bad">▼</i> Rally failed: ${lastD(T.filter(m => m.tone === 'bad').map(m => m.d))}</span><span><i class="good">●</i> ${RW.up}: ${lastD(R.filter(m => m[1] === 'up').map(m => m[0]))}</span><span title="Not a sell sign: small-caps did better than usual after it"><i class="mid">●</i> ${RW.down}: ${lastD(R.filter(m => m[1] === 'down').map(m => m[0]))}</span>`;
    const K = B.alike; $('#br-alike').hidden = !K;
    if (K) {
      $('#br-alike summary').innerHTML = `<b>When did it look like this before?</b> Smallcap was higher 10 sessions later in ${K.up} of the ${K.n} most similar days (average ${K.avg > 0 ? '+' : ''}${K.avg}%)`;
      $('#br-alike div').innerHTML = `<p class="sub">Background only. In 7 years of testing, similar days said almost nothing about what came next.</p><table><thead><tr><th>Day</th><th class="n">Above 20 EMA</th><th class="n">Momentum</th><th class="n">Smallcap, next 10 sessions</th></tr></thead><tbody>${K.rows.map(q => `<tr><td>${longDate(q.d)}</td><td class="n">${q.a20}%</td><td class="n">${q.mom > 0 ? '+' : ''}${q.mom}</td><td class="n">${fmtPct(q.f)}</td></tr>`).join('')}</tbody></table>`;
    }
    const two = (p, q) => `<td class="n ${p > q ? 'pos br-w' : ''}">${fmtInt(p)}</td><td class="n ${q > p ? 'neg br-w' : ''}">${fmtInt(q)}</td>`, share = (v) => `<td class="n br-x ${v >= 60 ? 'pos' : v < 40 ? 'neg' : ''}">${v}%</td>`, sg = (v) => `<td class="n ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${v == null ? '–' : (v > 0 ? '+' : '') + v}</td>`;
    $('#br-more').textContent = brAll ? 'Show 5 days' : `Show ${B.rows.length} days`;
    $('#br-rows').innerHTML = [...B.rows].reverse().slice(0, brAll ? 99 : 5).map((q, i) => `<tr class="${i ? '' : 'today'}"><td>${fmtDate(q.d)}</td><td><span class="stg" style="--sc:${TONE_C[q.tone] || 'var(--l2)'}">${esc(q.label)}</span></td><td class="n">${fmtPct(q.sc)}</td>${two(q.up4, q.dn4)}
      <td class="n ${q.vol >= 1 ? 'pos br-w' : ''}">${q.vol.toFixed(2)}</td>${sg(q.uh)}${sg(q.mom).replace('class="n', 'class="n br-x')}${share(q.a20)}${share(q.a50)}${share(q.a200)}</tr>`).join('');
  }

  // The momentum reading (daur.momentum), its three inputs day by day, and the last 7 days in words.
  function renderReading() {
    const O = D.sa_read?.momentum; if (!O) return;
    const sn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
    $('#mo-card').hidden = false; $('#mo-now').textContent = sn(O.now); $('#mo-now').style.color = TONE_C[O.tone];
    $('#mo-zone').innerHTML = `<b>${esc(O.zone)}, ${esc(O.way)}</b> <span class="dim">(${sn(O.was)} a week ago)</span><br>${esc(O.next)}`;
    const Z = D.sa?.breadth?.series; if (!Z?.hv) return;
    $('#mo-rows').innerHTML = Z.d.slice(-7).map((_, q) => Z.d.length - 1 - q).map((i, q) => { const M = moWords(Z, i), m = Z.mom[i]; return `<tr class="${q ? '' : 'today'}"><td>${fmtDate(Z.d[i])}</td>${M.map(([v, w, c]) => `<td><i class="mo-w ${c}" title="${w}">${w.split(' ')[0]}</i> <span>${v}</span></td>`).join('')}<td><b class="${m > 0 ? 'pos' : m < 0 ? 'neg' : ''}">${sn(m)}</b> <span>${m >= 50 ? 'Very strong' : m >= 25 ? 'Strong' : m >= 0 ? 'Mild' : m >= -25 ? 'Weak' : 'Selling'}</span></td></tr>`; }).join('');
  }
  // One day of the three inputs: [numbers, word, tone] each.
  function moWords(Z, i) {
    const u = Z.up4[i], n = Z.dn4[i], c = Z.uh[i], h = Z.hv[i], l = Z.lv[i], q = l ? h / l : 9;
    return [[`${u} / ${n}`, ...(u > n * 1.5 ? ['Buyers', 'good'] : n > u * 1.5 ? ['Sellers', 'bad'] : ['Even', 'mid'])],
      [(c > 0 ? '+' : c < 0 ? '−' : '') + Math.abs(c), ...(c >= 20 ? ['Held the close', 'good'] : c <= -20 ? ['Sold into the close', 'bad'] : ['Even', 'mid'])],
      [`${h}% / ${l}%`, ...(q >= 1 ? ['Strong', 'good'] : q >= .4 ? ['Normal', 'mid'] : q >= .2 ? ['Thin', 'mid'] : ['Dry', 'bad'])]];
  }
  function drawReading() {
    const Z = D.sa?.breadth?.series; if (!Z || !D.sa_read?.momentum) return;
    const sn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), [a, b] = rangeIdx(), Y = Z.mom.slice(a, b + 1), X = Z.d.slice(a, b + 1);
    const W = chartW(), H = 150, r = 38, top = Math.max(50, ...Y.map(v => Math.abs(v ?? 0))) + 5, bw = (W - r - 4) / Y.length, gap = Y.length > 200 ? 0 : .12, y = (v) => 6 + (1 - (v + top) / (2 * top)) * (H - 26), mid = (i) => 4 + (i + .5) * bw, hv = (h) => `<rect class="mo-hv" y="0" width="${Math.max(2, bw).toFixed(2)}" height="${h}" style="display:none"/>`;
    $('#mo-chart').innerHTML = `<svg class="br-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Momentum, now ${Y[Y.length - 1]}">${[50, 25, 0, -25, -50].map(v => `<line x1="4" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" ${v ? 'stroke-dasharray="3 4"' : 'stroke-width="1.5"'}/><text x="${W - r + 5}" y="${y(v) + 4}">${sn(v)}</text>`).join('')}
      ${Y.map((v, i) => v == null ? '' : `<rect x="${(4 + i * bw + bw * gap).toFixed(2)}" width="${(bw * (1 - 2 * gap)).toFixed(2)}" y="${Math.min(y(0), y(v)).toFixed(1)}" height="${Math.max(1, Math.abs(y(v) - y(0))).toFixed(1)}" fill="var(--${v < 0 ? 'neg' : 'pos'})" opacity="${Math.abs(v) >= 25 ? 1 : .5}"/>`).join('')}${hv(H - 20)}${axisDates(X, mid, H)}</svg>`;
    if (!Z.hv) return;
    // Breakouts, close and volume: the same days at the same places as the chart above.
    const cut = (k) => Z[k].slice(a, b + 1), bar = (i, y0, h, c) => h > 0 ? `<rect x="${(4 + i * bw + bw * gap).toFixed(2)}" width="${(bw * (1 - 2 * gap)).toFixed(2)}" y="${y0.toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" fill="var(--${c})"/>` : '';
    const pair = (el, U, N, cu, cn, label, dates) => {
      const mu = Math.max(1, ...U), mn = Math.max(1, ...N), h = 92, f = h / (mu + mn), z = 4 + mu * f, Ht = h + (dates ? 28 : 8);
      $(el).innerHTML = `<svg class="br-svg" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="${label}">${U.map((v, i) => bar(i, z - v * f, v * f, cu)).join('')}${N.map((v, i) => bar(i, z + 1, v * f, cn)).join('')}<line x1="4" x2="${W - r}" y1="${z}" y2="${z}" stroke="var(--dim)"/>${hv(h + 6)}${dates ? axisDates(X, mid, Ht) : ''}</svg>`;
    }, L = Y.length - 1, last = moWords(Z, b), C = cut('uh');
    pair('#mo-c0', cut('up4'), cut('dn4'), 'pos', 'neg', `Stocks up and down 4%, last ${last[0][0]}`);
    pair('#mo-c1', C.map(v => Math.max(0, v)), C.map(v => Math.max(0, -v)), 'pos', 'neg', `Closing strength, last ${last[1][0]}`);
    pair('#mo-c2', cut('hv'), cut('lv'), 'ma2', 'dim', `Heavy and dry volume, last ${last[2][0]}`, true);
    const box = $('#mo-card'), svgs = $$('#mo-chart svg, .mo-p svg', box), say = (i, on) => {
      $$('.mo-hv', box).forEach(x => { x.setAttribute('x', (4 + i * bw).toFixed(2)); x.style.display = on ? '' : 'none'; });
      $('#mo-day').innerHTML = `${longDate(X[i])}: momentum <b>${Y[i] == null ? '–' : sn(Y[i])}</b>`;
      moWords(Z, a + i).forEach(([v, w, c], q) => { $('#mo-v' + q).textContent = v; $('#mo-w' + q).textContent = w; $('#mo-w' + q).className = 'mo-w ' + c; });
    };
    svgs.forEach(s => { s.onpointermove = s.onpointerdown = (e) => { const q = s.getBoundingClientRect(); say(Math.max(0, Math.min(L, Math.floor(((e.clientX - q.left) / q.width * W - 4) / bw))), true); }; s.onpointerleave = () => say(L, false); });
    say(L, false);
  }

  // Good and bad signs (daur.turning). Tap a sign to read what it looks for.
  function renderTurning() {
    const G = D.sa_read?.turning; if (!G) return;
    $('#tp-card').hidden = false;
    $('#tp-text').innerHTML = `<b class="pos">Good ${G.good} of ${G.of[0]}</b> · <b class="neg">Bad ${G.bad} of ${G.of[1]}</b>. ${esc(G.text)}`;
    const col = (good) => `<div><h3 class="${good ? 'pos' : 'neg'}">${good ? 'Getting better' : 'Getting worse'}</h3>${G.signs.filter(s => s.good === good).map(s =>
      `<details class="tp ${s.on ? 'on' : ''} ${s.counts ? '' : 'watch'}" title="${esc(s.tip)}"><summary><i class="${s.on ? (s.counts ? (good ? 'pos' : 'neg') : 'warn') : ''}">${s.on ? '✓' : '○'}</i><span>${esc(s.name)}</span>${s.counts ? '' : '<em>watch only</em>'}</summary><div>${esc(s.tip)}</div></details>`).join('')}</div>`;
    $('#tp-signs').innerHTML = col(true) + col(false);
  }

  function renderHighsLows() {
    $('#hl').innerHTML = D.highs_lows.map(r => `<tr><td>${r.w}</td><td class="n neg">${r.lows}</td><td class="n pos">${r.highs}</td>
      <td class="n"><b class="${r.net >= 0 ? 'pos' : 'neg'}">${r.net > 0 ? '+' : ''}${r.net}</b></td><td class="n muted">${r.prev_net > 0 ? '+' : ''}${r.prev_net}</td></tr>`).join('');
  }

  function rankMove(g) {
    if (g.was_week == null) return '';
    const d = g.was_week - g.rank;
    if (d === 0) return '<span class="mv muted">= wk ago</span>';
    return `<span class="mv ${d > 0 ? 'pos' : 'neg'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)} (was ${g.was_week})</span>`;
  }

  function groupCard(g) {
    const weeks = g.weeks_top <= 1 ? '<span class="new">new this week</span>' : `${g.weeks_top}${g.weeks_top >= 4 ? '+' : ''} weeks in top ${D.top_n}`;
    return `<div class="gc">
      <div class="hd"><span class="rk">${g.rank}</span><span class="nm">${esc(g.name)} <span class="tag ${g.kind === 'Theme' ? 't' : ''}">${g.kind}</span>${g.weekly_only ? ' <span class="tag w">weekly only</span>' : ''}</span><span class="sc">${g.score}</span></div>
      <div class="meta">${rankMove(g)} <span>${weeks}</span></div>
      <div class="meta"><span>${g.leaders}/${g.n} leaders (RS ≥ ${D.settings.leader_rs})</span><span>${g.near_high}/${g.n} near 52W high</span><span>${g.in_setup ? g.in_setup + ' in a setup' : 'no leader in a setup'}</span></div>
      <div class="rets"><span><b>1D</b>${fmtPct(g.d1)}</span><span><b>1W</b>${fmtPct(g.w1)}</span><span><b>1M</b>${fmtPct(g.m1)}</span><span><b>3M</b>${fmtPct(g.m3)}</span></div>
      <div class="support ${g.support}">Support: ${g.support} · ${g.uptrend_pct}% of members in an uptrend</div>
      <table><thead><tr><th></th><th>Strongest</th><th class="n">RS</th><th class="n">1D</th><th class="n">1W</th><th class="n">From high</th><th class="n">₹ Cr</th></tr></thead><tbody>
      ${g.strongest.map(m => `<tr><td>${star(m.s)}</td><td>${symLink(m.s)}</td><td class="n">${rsTag(m.rs)}</td><td class="n">${fmtPct(m.d1)}</td><td class="n">${fmtPct(m.w1)}</td><td class="n">${fmtPct(m.fh)}</td><td class="n">${fmtInt(m.t)}</td></tr>`).join('')}
      </tbody></table></div>`;
  }

  function renderTopGroups() {
    const top = D.groups.slice(0, D.top_n);
    $('#top-groups').innerHTML = top.map(groupCard).join('');
    $('#copy-top').onclick = () => copy(tvSections(top.map(g => [g.name, g.strongest.map(m => m.s)])), 'top-group leaders');
  }

  function renderFlow() {
    const order = { Emerging: 0, Leading: 1, Strengthening: 2, Exhausting: 3, Fading: 4, Neutral: 5, Weak: 6 };
    const col = { Emerging: 'pos', Leading: 'pos', Strengthening: 'pos', Exhausting: 'neg', Fading: 'neg', Weak: 'neg', Neutral: 'muted' };
    const rows = (D.sa?.flow || []).filter(r => r.status !== 'Neutral').sort((a, b) => order[a.status] - order[b.status] || b.m1 - a.m1).slice(0, 16);
    $('#flow').innerHTML = rows.map(r => `<tr title="${esc(r.leaders)}"><td class="wrap">${esc(r.name)} <span class="tag ${r.kind === 'Theme' ? 't' : ''}">${r.kind}</span></td>
      <td class="${col[r.status]}">${r.status}</td><td class="n">${fmtPct(r.w1)}</td><td class="n">${fmtPct(r.m1)}</td><td class="n">${fmtPct(r.m3)}</td>
      <td class="n">${r.above20}%</td><td class="n">${r.chg20 == null ? '–' : (r.chg20 > 0 ? '+' : '') + r.chg20}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No theme status yet.</td></tr>';
  }

  function renderInPlay() {
    const rows = D.sa?.in_play || [];
    $('#in-play').innerHTML = rows.map(r => {
      const n = r.why;
      const why = n ? `<span class="tag">${esc(n.tag)}</span> <a href="${esc(n.u)}" target="_blank" rel="noopener">${esc(n.t.slice(0, 90))}</a>` : '<span class="dim">no clear reason found</span>';
      return `<tr><td>${star(r.s)} ${symLink(r.s)}</td><td class="n">${fmtPct(r.d1)}</td><td class="n">${r.tx ?? '–'}×</td><td style="white-space:normal">${why}</td></tr>`;
    }).join('');
  }

  // Paper trades by the verdict on the day they were bought, and strong themes against the typical stock, per month.
  function renderRecord() {
    const K = D.sa_card, box = $('#record'); box.closest('.card').hidden = !K; if (!K) return;
    const L = ['Normal size', 'Play small', 'Stay in cash'], R = (x) => x.n ? `<span class="${x.r > 0 ? 'pos' : x.r < 0 ? 'neg' : ''}">${x.r > 0 ? '+' : ''}${x.r.toFixed(2)}R</span>` : '<span class="dim">–</span>';
    const T = (v) => v == null ? '<span class="dim">–</span>' : `<span class="${v > 0 ? 'pos' : 'neg'}">${v > 0 ? '+' : ''}${v.toFixed(1)}%</span>`;
    const row = (name, x, cls) => `<tr class="${cls || ''}"><td>${name}</td>${L.map(v => `<td class="n" title="${x.trades[v].n} trades">${R(x.trades[v])}</td>`).join('')}<td class="n">${T(x.themes)}</td></tr>`;
    box.innerHTML = `<table><thead><tr><th>Bought in</th>${L.map(v => `<th class="n">${v}</th>`).join('')}<th class="n">Strong themes</th></tr></thead><tbody>${row('<b>All</b>', K.all)}${[...K.months].reverse().map(m => row(new Date(m.m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }), m)).join('')}</tbody></table>`;
  }

  // ------------------------------------------------------------ market momentum
  function nextSession(asOf) {
    const d = new Date(asOf + 'T00:00:00');
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' }).toUpperCase();
  }
  function renderHealth() {
    const Hh = D.health; if (!Hh) return;
    $('#hl-card').hidden = false;
    const box = $('#hl-verdict'); box.style.setProperty('--sc', Hh.on ? 'var(--l4)' : 'var(--l0)');
    box.innerHTML = `<div class="n">${Hh.on ? '✅' : '⛔'} ${esc(Hh.verdict)}</div><div class="d">${esc(Hh.detail)}</div>`;
    $('#hl-days').textContent = `${Hh.days_in_state} session${Hh.days_in_state === 1 ? '' : 's'} in this state`;
    const ys = Hh.history.avgR, ds = Hh.history.dates, N = ys.length;
    if (N > 1) {
      const W = Math.max(900, Math.round(($('main').clientWidth - 90) * 1.15)), Ht = 200, pl = 6, pr = 50, pt = 12, pb = 22;
      const lo = Math.min(-0.3, ...ys), hi = Math.max(0.3, ...ys);
      const X = (k) => pl + k / (N - 1) * (W - pl - pr), Y = (v) => pt + (hi - v) / (hi - lo) * (Ht - pt - pb);
      let svg = `<rect x="${pl}" y="${pt}" width="${W - pl - pr}" height="${Y(0) - pt}" fill="var(--l4)" opacity=".08"/><rect x="${pl}" y="${Y(0)}" width="${W - pl - pr}" height="${Ht - pb - Y(0)}" fill="var(--l0)" opacity=".08"/>`;
      svg += `<line x1="${pl}" x2="${W - pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--text)" stroke-dasharray="4 4" opacity=".6"/><text x="${W - pr + 4}" y="${Y(0) + 4}">0R</text>`;
      svg += `<polyline points="${ys.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--text)" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
      svg += `<circle cx="${X(N - 1)}" cy="${Y(ys[N - 1])}" r="4" fill="var(--text)"/><text x="${X(N - 1) - 6}" y="${Y(ys[N - 1]) - 8}" text-anchor="end" style="fill:var(--text);font-weight:600">${ys[N - 1].toFixed(2)}R</text>`;
      for (let t = 0; t < 5; t++) { const k = Math.round(t / 4 * (N - 1)); svg += `<text x="${X(k)}" y="${Ht - 5}" text-anchor="${t === 0 ? 'start' : t === 4 ? 'end' : 'middle'}">${ds[k].slice(5)}</text>`; }
      svg += `<text x="${pl + 4}" y="${pt + 12}">3-month average R of closed setup trades</text>`;
      $('#hl-chart').setAttribute('viewBox', `0 0 ${W} ${Ht}`); $('#hl-chart').innerHTML = svg;
    }
    $('#hl-per').innerHTML = Hh.per_setup.map(r => `<tr><td>${esc(r.setup)}</td><td class="n">${r.n}</td><td class="n ${r.avgR > 0 ? 'pos' : r.avgR < 0 ? 'neg' : ''}">${r.avgR == null ? '–' : (r.avgR > 0 ? '+' : '') + r.avgR.toFixed(2)}</td><td class="n">${r.win ?? '–'}</td><td class="n">${r.total > 0 ? '+' : ''}${r.total}</td><td class="n">${r.open}</td></tr>`).join('');
  }

  const TONE_C = { good: 'var(--l4)', mid: 'var(--warn)', bad: 'var(--l0)' };
  function renderBondeSA() {
    const Q = D.bonde_sa; if (!D.verdict && !D.sa_read) return;
    $('#bq-card').hidden = false;
    $('#bq-date').textContent = fmtDate(D.as_of);
    const V = D.verdict, R = D.sa_read, G = R?.stage, chips = [];
    const VC = { 'Stay in cash': 'var(--l0)', 'Play small': 'var(--warn)', 'Normal size': 'var(--l4)' };
    if (V) chips.push(`<div class="bq-chip big" style="--sc:${VC[V.verdict]}" title="${esc(V.reason)}"><span>Size today</span><b>${esc(V.verdict)}</b><i>${V.streak} session${V.streak === 1 ? '' : 's'}</i></div>`);
    if (G) chips.push(`<div class="bq-chip" style="--sc:${TONE_C[G.tone]}"><span>Market stage</span><b>${esc(G.label)}</b><i>${G.label === G.stage ? '' : esc(G.stage) + ', '}day ${G.day}</i></div>`);
    const O = R?.momentum, sn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
    if (O) chips.push(`<div class="bq-chip" style="--sc:${TONE_C[O.tone]}"><span>Momentum</span><b>${sn(O.now)}</b><i>${esc(O.zone)}, ${esc(O.way)}</i></div>`);
    $('#bq-chips').innerHTML = chips.join('');
    $('#bq-checks').innerHTML = (V?.checks || []).map(([n, ok, t, counts]) => `<span class="${ok ? 'ok' : 'no'}"${counts ? '' : ' title="Shown only. In testing it did not improve the size, so it does not change it."'}><i>${ok ? '✓' : '✗'}</i><b>${esc(n)}</b> ${esc(t)}${counts ? '' : ' <em>(does not change the size)</em>'}</span>`).join('');
    if (R) $('#bq-read').innerHTML = (G ? `<div class="sg">${G.lines.map(([k, t]) => `<div class="${k === 'What to do' ? 'do' : ''}"><b>${esc(k)}</b><span>${esc(t)}</span></div>`).join('')}</div>` : `<p>${esc(R.why)}</p>`) + `<p><b>Changed since yesterday:</b> ${esc(R.changed.join('; ') || 'nothing important')}.</p><p><b>When the size changes:</b> ${esc(R.flip)}</p>`;
    if (!Q || !Q.qa?.length) return;
    $('#sa-card').hidden = false;
    $('#bq-list').innerHTML = Q.qa.map(([q, a], i) => `<details class="qa"><summary>${i + 1}. ${esc(q)}</summary><div>${esc(a)}</div></details>`).join('');
    const all = $$('#bq-list details'), lab = () => { $('#bq-all').textContent = all.every(d => d.open) ? 'Close all' : 'Open all'; };
    all.forEach(d => d.addEventListener('toggle', lab));
    $('#bq-all').onclick = () => { const o = !all.every(d => d.open); all.forEach(d => { d.open = o; }); };
  }

  function renderVerdict() {
    const V = D.verdict; if (!V) return;
    const key = { 'Stay in cash': 'cash', 'Play small': 'small', 'Normal size': 'normal' };
    $('#vd-strip').innerHTML = V.last.map(x => `<i class="${key[x.verdict]}" title="${fmtDate(x.date)}: ${esc(x.verdict)}"></i>`).join('');
    $('#vd-strip-txt').textContent = Object.entries(V.counts).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(' · ');
  }

  const ipoF = { age: 365, liq: true, up: false, near: false, setup: false, sort: 'listed', dir: -1 };
  function ipoRows() {
    return (D.ipos || []).filter(r => {
      const ageDays = (new Date(D.as_of) - new Date(r.listed)) / 864e5;
      return ageDays <= ipoF.age && (!ipoF.liq || (r.t || 0) >= 1) && (!ipoF.up || r.up)
        && (!ipoF.near || (r.from_high != null && r.from_high >= -10)) && (!ipoF.setup || r.setup);
    }).sort((a, b) => {
      const x = a[ipoF.sort], y = b[ipoF.sort];
      if (x == null) return 1; if (y == null) return -1;
      return (x > y ? 1 : x < y ? -1 : 0) * ipoF.dir;
    });
  }
  function renderIpos() {
    if (!D.ipos) return;
    const rows = ipoRows();
    $('#ipo-count').textContent = rows.length;
    $('#ipo-rows').innerHTML = rows.map(r => `<tr><td>${star(r.s)}</td><td>${symLink(r.s)} <span class="dim">${esc((r.n || '').slice(0, 26))}</span></td>
      <td class="mono">${fmtDate(r.listed)} ${r.listed.slice(2, 4)}</td><td class="n">${r.days}</td><td class="n">${fmtNum(r.first)}</td><td class="n">${fmtNum(r.c)}</td>
      <td class="n">${fmtPct(r.from_list)}</td><td class="n">${fmtPct(r.from_high)}</td><td class="n">${fmtPct(r.w1)}</td><td class="n">${fmtPct(r.m1)}</td>
      <td class="n">${r.t == null ? '–' : fmtNum(r.t, 1)}</td><td class="n">${rsTag(r.rs)}</td><td>${r.up ? '<span class="pos">up</span>' : '<span class="dim">–</span>'}</td>
      <td>${r.setup ? `<span class="tag t">${esc(r.setup)}</span>` : ''}</td></tr>`).join('') || '<tr><td colspan="14" class="empty">No listings match these filters.</td></tr>';
  }
  function initIpos() {
    if (!D.ipos) return;
    seg('#ipo-age', (v) => { ipoF.age = +v; renderIpos(); });
    [['#ipo-liq', 'liq'], ['#ipo-up', 'up'], ['#ipo-near', 'near'], ['#ipo-setup', 'setup']].forEach(([id, k]) => { $(id).onchange = (e) => { ipoF[k] = e.target.checked; renderIpos(); }; });
    $$('#p-ipos th.sort').forEach(th => th.onclick = () => { const k = th.dataset.k; ipoF.dir = ipoF.sort === k ? -ipoF.dir : -1; ipoF.sort = k; renderIpos(); });
    $('#copy-ipo').onclick = () => copy(tvList(ipoRows().map(r => r.s)), 'listings');
    renderIpos();
  }

  // ------------------------------------------------------------ groups page
  function spark(hist, n) {
    const pts = hist.map((v, i) => v == null ? null : [i, v]).filter(Boolean);
    if (pts.length < 2) return '';
    const w = 120, h = 24, max = n;
    const d = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${(i / (hist.length - 1) * w).toFixed(1)},${((v - 1) / (max - 1) * (h - 4) + 2).toFixed(1)}`).join('');
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><line x1="0" x2="${w}" y1="${((D.top_n - 0.5) / (max - 1) * (h - 4) + 2).toFixed(1)}" y2="${((D.top_n - 0.5) / (max - 1) * (h - 4) + 2).toFixed(1)}" stroke="var(--line)" stroke-dasharray="2 2"/><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="1.5"/></svg>`;
  }

  let grpKind = '';
  function renderAllGroups() {
    const n = D.groups.length;
    const rows = D.groups.filter(g => !grpKind || g.kind === grpKind);
    $('#all-groups').innerHTML = rows.map(g => `<tr data-g="${esc(g.name)}" style="cursor:pointer">
      <td class="n">${g.rank}</td><td>${esc(g.name)} <span class="tag ${g.kind === 'Theme' ? 't' : ''}">${g.kind}</span>${g.weekly_only ? ' <span class="tag w">weekly</span>' : ''}</td>
      <td class="n"><b>${g.score}</b></td><td>${spark(g.history, n)}</td><td class="n">${g.leaders}/${g.n}</td><td class="n">${g.near_high}</td>
      <td class="n">${g.in_setup || ''}</td><td class="support ${g.support}">${g.support}</td>
      <td class="n">${fmtPct(g.d1)}</td><td class="n">${fmtPct(g.w1)}</td><td class="n">${fmtPct(g.m1)}</td><td class="n">${fmtPct(g.m3)}</td></tr>`).join('');
    $('#all-groups').onclick = (e) => {
      if (e.target.closest('[data-chart],[data-star]')) return;
      const tr = e.target.closest('tr[data-g]'); if (tr) showGroup(tr.dataset.g);
    };
  }
  function showGroup(name) {
    const g = D.groups.find(x => x.name === name); if (!g) return;
    const mem = g.members.map(s => BY[s]).filter(Boolean).sort((a, b) => (b.rs || 0) - (a.rs || 0));
    $('#group-detail').innerHTML = `<div class="card" style="margin-top:14px;background:var(--panel2)">
      <h2>${esc(g.name)} · ${mem.length} stocks <span class="sp"></span><button class="btn" id="copy-grp">Copy for TradingView</button></h2>
      <div class="tbl-wrap"><table><thead><tr><th></th><th>Stock</th><th class="n">RS</th><th class="n">Close</th><th class="n">1D</th><th class="n">1W</th><th class="n">1M</th><th class="n">From high</th><th>Trend</th><th>Setup</th></tr></thead><tbody>
      ${mem.map(s => `<tr><td>${star(s.s)}</td><td>${symLink(s.s)} <span class="dim">${esc((s.n || '').slice(0, 28))}</span></td><td class="n">${rsTag(s.rs)}</td><td class="n">${fmtNum(s.c)}</td><td class="n">${fmtPct(s.d1)}</td><td class="n">${fmtPct(s.w1)}</td><td class="n">${fmtPct(s.m1)}</td><td class="n">${fmtPct(s.fh)}</td><td>${s.up ? '<span class="pos">up</span>' : '<span class="dim">–</span>'}</td><td>${s.setup ? `<span class="tag t">${esc(s.setup)}</span>` : ''}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    $('#copy-grp').onclick = () => copy(tvList(mem.map(s => s.s)), g.name);
    $('#group-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }


  // ------------------------------------------------------------ themes (theme_board.py)
  // Industries (every stock in one), hand-picked themes across industries, and sectors (industries put together).
  const TB = () => D.themes_board?.themes || [];
  const kindOf = (t) => t.kind || 'Theme';
  let tbSecs = null;
  function SECS() {
    if (tbSecs) return tbSecs;
    const M = {}; TB().forEach(t => { if (kindOf(t) === 'Industry') t.members.forEach(m => M[m.s] = m); });
    return tbSecs = (D.themes_board?.sectors || []).map(t => ({ ...t, members: t.members.map(s => M[s]).filter(Boolean).sort((a, b) => (b.rs ?? -1) - (a.rs ?? -1)) }));
  }
  const THEMES = (k) => TB().filter(t => kindOf(t) === 'Theme').sort((a, b) => (b.per[k].med ?? -999) - (a.per[k].med ?? -999));
  const tagHtml = (tags) => tags.map(x => `<span class="tag ${x === 'Burst today' ? '' : 't'}">${esc(x)}</span>`).join(' ');
  const shortName = (n) => n.replace(' / Electronics Manufacturing', '').replace(' & Diagnostics', '');

  let tnPer = '1M';
  function renderThemesNow() {
    const T = THEMES(tnPer).filter(t => t.per[tnPer].med != null); if (!T.length) { $('#tn-card').style.display = 'none'; return; }
    const hot = T.slice(0, 5), nm = (t) => `<a href="#groups" data-tb="${esc(t.name)}">${esc(shortName(t.name))}</a> ${fmtPct(t.per[tnPer].med)}`;
    $('#tn-lines').innerHTML = `<div><b class="pos">Hot</b> ${hot.map(nm).join(' · ')}</div><div><b class="neg">Cold</b> ${T.slice(-3).reverse().map(nm).join(' · ')}</div>`;
    const R = D.sa_read, li = (a) => a.map(n => `<a href="#groups" data-tb="${esc(T.find(t => shortName(t.name) === n || t.name.split(' / ')[0] === n)?.name || n)}">${esc(n)}</a>`).join(' · ');
    $('#tn-turn').innerHTML = R?.theme_new ? `<div><b class="pos">New in 5 days</b> ${li(R.theme_new) || '<span class="dim">none</span>'}</div><div><b class="neg">Fading</b> ${li(R.theme_out) || '<span class="dim">none</span>'}</div>` : '';
    // A stock shows once, under the hottest theme it is in.
    const seen = new Set(), rows = hot.map(t => ({ t, P: t.picks.filter(z => !seen.has(z.s) && seen.add(z.s)) })).filter(x => x.P.length).flatMap(({ t, P }) => P.map((z, i) => ({ t, z, i })));
    $('#tn-picks').innerHTML = rows.map(({ t, z, i }) => `<tr${i === 0 ? ' class="tn-first"' : ''}><td>${i === 0 ? esc(shortName(t.name)) : ''}</td>
      <td>${star(z.s)} ${symLink(z.s)} <span class="dim">${esc((z.name || '').slice(0, 22))}</span></td><td class="n">${rsTag(z.rs)}</td>
      <td class="n">${fmtPct(z['1d'])}</td><td class="n">${fmtPct(z['1w'])}</td><td class="n">${fmtPct(z['1m'])}</td><td>${tagHtml(z.tags)}</td></tr>`).join('')
      || '<tr><td colspan="7" class="empty">No hot theme has a stock in a setup today.</td></tr>';
    $('#tn-card').onclick = (e) => { const a = e.target.closest('[data-tb]'); if (a) { tbShow(a.dataset.tb, 'Theme'); setTimeout(tbJump, 60); } };
  }

  // ------------------------------------------------------------ your own watchlist (my_wl.py)
  const WL_ST = { held: ['Held', 'pos'], faded: ['Faded', 'warn'], waiting: ['Waiting', 'muted'], failed: ['Failed', 'neg'], gapped: ['Gapped', 'warn'] };
  // My WL and Journal come from desk_server.py on this PC. The published site has neither the tabs nor the data.
  let J = null;
  async function initPrivate() {
    if (window.DESK_STATIC || !serverOK || !$('#p-mywl')) return;
    $('#wl-sub').textContent = $('#jr-sub').textContent = 'Loading…';
    initMySA();
    initJournal();
    try { const r = await api('private'); D.my_wl = r.my_wl; J = r.journal; renderKite(r.kite); renderBackup(r.backup); }
    catch (e) { $('#wl-sub').textContent = $('#jr-sub').textContent = 'Could not load. Restart start_desk.bat and reload.'; return; }
    initMyWL(); renderJournal(); openLinked(); window.addEventListener('hashchange', openLinked);
  }
  // My SA (my_sa.py): the health of My WL and a note a day. The Market page has the box only on this PC.
  async function initMySA() {
    if (!$('#my-sa')) return;
    const show = (r) => {
      const H = r.health, sy = (a) => a.map(symLink).join(' · ');
      $('#ms-health').innerHTML = H ? `<b>My WL health:</b> ${H.now} of ${H.n} stocks are above their 50 EMA, <b class="${H.now > H.was ? 'pos' : H.now < H.was ? 'neg' : ''}">${H.now > H.was ? 'up from' : H.now < H.was ? 'down from' : 'same as'} ${H.was}</b> five sessions ago.${H.skipped ? ` <span class="dim">${H.skipped} too new to count.</span>` : ''}${H.lost.length ? `<div><b class="neg">Slipped below</b> ${sy(H.lost)}</div>` : ''}${H.gained.length ? `<div><b class="pos">Back above</b> ${sy(H.gained)}</div>` : ''}` : '<span class="dim">Add stocks to My WL to see its health here.</span>';
      $('#ms-old').hidden = !r.notes.length;
      $('#ms-list').innerHTML = r.notes.map(n => `<div class="ms-note"><b>${fmtDate(n.d)}</b><span>${esc(n.t)}</span></div>`).join('');
    };
    try { const r = await api('mysa'); show(r); $('#ms-text').value = r.note; $('#my-sa').hidden = false; } catch (e) { return; }
    $('#ms-save').onclick = async () => {
      const b = $('#ms-save'), m = $('#ms-msg'); b.disabled = true; m.className = 'dim'; m.textContent = 'Saving…';
      try { const r = await api('mysa', { text: $('#ms-text').value }); if (r.status !== 'ok') throw new Error(r.error); show(r); m.textContent = r.note ? 'Saved.' : 'Note removed.'; }
      catch (e) { m.className = 'neg'; m.textContent = 'Could not save. Is the desk server running?'; }
      finally { b.disabled = false; }
    };
  }
  // #journal/<trade id>: a link from the terminal opens that trade.
  function openLinked() {
    const m = /^#journal\/(.+)$/.exec(location.hash), id = m && decodeURIComponent(m[1]);
    if (id && J && J.periods && J.trades.some(t => t.id === id)) { openTrade(id); history.replaceState(null, '', '#journal'); }
  }
  function initMyWL() {
    renderMyWL();
    $('#wl-form').hidden = false;
    $('#wl-in').value = (D.my_wl && D.my_wl.link) || '';
    const msg = (t, bad) => { $('#wl-msg').textContent = t; $('#wl-msg').className = bad ? 'neg' : 'dim'; };
    const send = async (text) => {
      const btns = [$('#wl-save'), $('#wl-pick')]; btns.forEach(b => b.disabled = true); msg('Updating…');
      try {
        const r = await api('mywl', { text });
        if (r.status !== 'ok') { msg(r.error, true); return; }
        D.my_wl = r.my_wl; J = r.journal; $('#wl-in').value = D.my_wl.link || ''; renderMyWL(); renderJournal();
        const v = r.saved; msg(`Saved ${v.n} stocks for ${fmtDate(v.session)}.${v.same_as ? ` Same stocks as your ${fmtDate(v.same_as)} list.` : ''}`);
      } catch (e) { msg('Could not save. Is the desk server running?', true); }
      finally { btns.forEach(b => b.disabled = false); }
    };
    $('#wl-save').onclick = () => send($('#wl-in').value);
    $('#wl-pick').onclick = () => $('#wl-file').click();
    $('#wl-file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) send(await f.text()); };
  }
  function renderMyWL() {
    const W = D.my_wl, N = W && W.now;
    $('#wl-now').hidden = $('#copy-my-wl').hidden = !N; $('#wl-fb').hidden = !N;
    if (!N) { $('#wt-card').hidden = true; $('#wl-count').textContent = ''; $('#wl-sub').textContent = 'Add your list after your daily scan. Its result shows here after the next session.'; return; }
    $('#wl-count').textContent = `${N.rows.length} stocks`;
    $('#wl-sub').innerHTML = `List of <b>${fmtDate(N.session)}</b>${N.added ? `, ${N.added} new` : ''}. `
      + (!N.ready ? 'Entry and stop appear after that day\'s 7 PM update. ' : '')
      + (N.session < W.as_of ? `<b class="warn">No list for ${fmtDate(W.as_of)} yet.</b> ` : '')
      + (N.missing.length ? `<span class="neg">Not found on NSE: ${esc(N.missing.join(', '))}.</span>` : '');
    $('#wl-rows').innerHTML = N.rows.map(r => `<tr class="wl-row"><td class="w-star">${star(r.s)}</td><td class="w-sym">${symLink(r.s)} <span class="dim">${esc((r.name || '').slice(0, 22))}</span></td>
      <td class="w-set">${r.setup ? `<span class="tag t">${esc(r.setup)}</span>` : ''}</td><td class="w-th">${esc(shortName(r.theme || ''))}${r.strong ? ' <span class="pos" title="Strong theme">●</span>' : ''}</td>
      <td class="n w-rs">${rsTag(r.rs)}</td><td class="n w-close" data-l="Close">${fmtNum(r.close)}</td><td class="n w-entry" data-l="Entry"><b>${fmtNum(r.entry)}</b></td><td class="n w-stop" data-l="Stop">${fmtNum(r.stop)}</td>
      <td class="n w-risk ${r.risk > 8 ? 'neg' : ''}" data-l="Risk">${r.risk == null ? '–' : r.risk.toFixed(1) + '%'}</td><td class="n w-move" title="Added ${fmtDate(r.since)}">${fmtPct(r.move)}</td></tr>`).join('') || '<tr><td colspan="10" class="empty">No prices for these stocks.</td></tr>';
    $('#copy-my-wl').onclick = () => copy(tvList(N.rows.map(r => r.s)), 'my WL');
    const L = W.last, sg = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
    $('#wl-fb').hidden = !L;
    if (L) {
      $('#wl-fb-date').textContent = `Result of ${fmtDate(L.date)}`;
      $('#wl-fb-line').innerHTML = `Your list of ${fmtDate(L.listed)} <b>${L.avg > L.market ? 'beat' : L.avg < L.market ? 'lagged' : 'matched'} the market</b>: average ${sg(L.avg)} vs ${sg(L.market)}. ${L.up} of ${L.n} up, ${L.beat} of ${L.n} beat the market.`;
      $('#wl-groups').innerHTML = Object.entries(WL_ST).map(([k, [name, cls]]) => {
        const g = L.rows.filter(r => r.status === k).sort((a, b) => b.chg - a.chg); if (!g.length) return '';
        return `<div><b class="wl-${cls}">${name} ${g.length}</b> <span>${g.map(r => `${symLink(r.s)} ${fmtPct(r.chg)}`).join(' · ')}</span></div>`;
      }).join('');
      $('#wl-moves').innerHTML = W.moves.map(m => `<tr><td>${m.days} session${m.days > 1 ? 's' : ''}</td><td class="n">${m.n}</td><td class="n"><b>${fmtPct(m.avg)}</b></td><td class="n">${fmtPct(m.market)}</td><td class="n wl-x">${Math.round(m.up / m.n * 100)}%</td><td class="n">${Math.round(m.beat / m.n * 100)}%</td></tr>`).join('');
      const Q = W.by_check || [], qn = Q.reduce((a, x) => a + x.n, 0); $('#wl-check').hidden = !qn;
      $('#wl-check-b').innerHTML = Q.map(m => `<tr><td>${esc(m.name)}</td><td class="n">${m.n}</td><td class="n"><b>${fmtPct(m.avg)}</b></td><td class="n">${fmtPct(m.market)}</td><td class="n">${Math.round(m.beat / m.n * 100)}%</td></tr>`).join('');
      $('#wl-check-n').textContent = qn < 60 ? `Only ${qn} pick${qn === 1 ? '' : 's'} so far. Wait for about 60 before you trust this.` : '';
      $('#wl-hist').innerHTML = W.history.map(h => `<tr><td class="mono">${fmtDate(h.date)}</td><td class="n wl-x">${h.n}</td><td class="n">${h.held}</td><td class="n">${h.faded}</td><td class="n wl-x">${h.waiting}</td><td class="n">${h.failed}</td><td class="n wl-x">${h.gapped}</td><td class="n">${fmtPct(h.avg)}</td><td class="n">${fmtPct(h.market)}</td></tr>`).join('');
    }
    renderWLTrades(W.trades);
  }

  function renderWLTrades(W) {
    $('#wt-card').hidden = !(W && W.open.length + W.closed.length); if ($('#wt-card').hidden) return;
    const L = W.stats.live, rTxt = (v) => v == null ? '<span class="dim">–</span>' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted'}">${v > 0 ? '+' : ''}${v.toFixed(2)}R</span>`;
    $('#wt-since').textContent = `Since ${fmtDate(W.live_since)}`;
    $('#wt-stats').innerHTML = [['Closed trades', L.closed], ['Winners', L.closed ? `${L.wins} (${Math.round(L.wins / L.closed * 100)}%)` : '–'], ['Average result', rTxt(L.avgR)], ['Total closed', L.closed ? rTxt(L.totalR) : '–'], [`Open now (${L.open})`, rTxt(L.openR)]]
      .map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
    const sold = W.closed.filter(r => r.exit === W.as_of), nm = (r) => symLink(r.s);
    $('#wt-today').innerHTML = (sold.length ? `<b>Sold on ${fmtDate(W.as_of)}:</b> ${sold.map(r => `${nm(r)} ${rTxt(r.R)}`).join(' · ')}. ` : '')
      + (L.closed < 30 ? `${L.closed ? `Only ${L.closed} trade${L.closed === 1 ? '' : 's'} closed so far` : 'No trade has closed yet'}: too few to judge. Wait for at least 30.` : '')
      + (W.skipped ? ` ${W.skipped} skipped: stop more than 8% (or less than 1%) away.` : '');
    $('#wt-nopen').textContent = W.open.length; $('#wt-nclosed').textContent = W.closed.length;
    $('#wt-open').innerHTML = W.open.map(r => `<tr><td>${nm(r)}</td><td class="mono wt-x">${fmtDate(r.bought)}</td><td class="n wt-x">${r.days}</td><td class="n wt-x">${fmtNum(r.buy)}</td><td class="n">${fmtNum(r.price)}</td><td class="n">${fmtNum(r.stop)}</td><td class="n">${fmtNum(r.ema20)}</td><td class="n"><b>${rTxt(r.R)}</b></td></tr>`).join('') || '<tr><td colspan="8" class="empty">No open trades.</td></tr>';
    $('#wt-closed').innerHTML = W.closed.map(r => `<tr><td>${nm(r)}</td><td class="mono wt-x">${fmtDate(r.bought)}</td><td class="mono">${fmtDate(r.exit)}</td><td class="n wt-x">${fmtNum(r.buy)}</td><td class="n wt-x">${fmtNum(r.price)}</td><td>${esc(r.why)}</td><td class="n"><b>${rTxt(r.R)}</b></td></tr>`).join('') || '<tr><td colspan="7" class="empty">None yet.</td></tr>';
  }

  function toggleTheme() {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; localStorage.setItem('desk_theme', t);
    if (J && J.periods) { renderEquity.done = null; renderEquity(); if (!$('#jc').hidden) jcDraw(); }     // charts are painted, so draw them again
  }
  // ------------------------------------------------------------ journal (my_journal.py)
  let jrView = 'all', jrBy = 'My setup', jrSec = 'now', jrPer = 'All', jrAll = false, hdBy = 'ret';
  let jrDaily = false, jrVs = localStorage.getItem('jr_vs') ?? 'Nifty 500';
  const jrP = () => J.periods[jrPer];
  const jK = (v) => { const a = Math.abs(v); return (v < 0 ? '−' : v > 0 ? '+' : '') + (a >= 1e7 ? (a / 1e7).toFixed(1) + 'Cr' : a >= 1e5 ? (a / 1e5).toFixed(1) + 'L' : a >= 1e3 ? Math.round(a / 1e3) + 'k' : Math.round(a)); };
  const jR = (v) => v == null ? '<span class="dim">–</span>' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted'}">${v > 0 ? '+' : ''}${v.toFixed(2)}R</span>`;
  const jRs = (v) => v == null ? '<span class="dim">–</span>' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted'}">${v > 0 ? '+' : ''}${fmtInt(v)}</span>`;
  const jYear = (d) => d.slice(0, 4) === J.to.slice(0, 4) ? fmtDate(d) : `${fmtDate(d)} ${d.slice(2, 4)}`;
  function initJournal() {
    const msg = (t, bad) => { $('#jr-msg').textContent = t; $('#jr-msg').className = bad ? 'neg' : 'dim'; };
    $('#jr-pick').onclick = () => $('#jr-file').click();
    $('#jr-file').onchange = async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      $('#jr-pick').disabled = true; msg('Importing…');
      try {
        const r = await api('journal', { text: await f.text() });
        if (r.status !== 'ok') { msg(r.error, true); return; }
        J = r.journal; renderJournal(); renderKite(r.kite);
        const v = r.saved; msg(`${v.new} new fills added${v.rows > v.new ? `, ${v.rows - v.new} already there` : ''}${v.other ? `, ${v.other} non-equity rows skipped` : ''}.`);
      } catch (x) { msg('Could not import. Is the desk server running?', true); }
      finally { $('#jr-pick').disabled = false; }
    };
    $('#jr-sync').onclick = async () => {
      const b = $('#jr-sync'); b.disabled = true; msg('Syncing…');
      try {
        const r = await api('kite', {});
        if (r.status === 'login') { msg('Opening Kite login…'); location.href = r.url; return; }
        if (r.status !== 'ok') { msg(r.error, true); return; }
        D.my_wl = r.my_wl; J = r.journal; renderMyWL(); renderJournal(); renderKite(r.kite); msg('');
      } catch (x) { msg('Could not sync. Is the desk server running?', true); }
      finally { b.disabled = false; }
    };
    $('#jr-kite').onclick = async (e) => {
      const b = e.target.closest('button[data-sl]'); if (!b) return;
      b.disabled = true; if (await jrSave({ id: b.dataset.id, stop: b.dataset.sl })) b.disabled = false; else b.replaceWith(' Saved.');
    };
    seg('#jr-view', (v) => { jrView = v; renderJournalRows(); });
    seg('#jr-sec', jrShow);
    seg('#jr-eqv', (v) => { jrDaily = v === 'daily'; renderEquity(); });
    $('#jr-vs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; jrVs = jrVs === b.dataset.v ? '' : b.dataset.v; localStorage.setItem('jr_vs', jrVs); renderEquity(); };
    seg('#jr-per', (v) => { jrPer = v; jrSel = null; renderOverview(); });
    seg('#jr-unit', (v) => { jrPct = v === 'pct'; localStorage.setItem('jr_unit', v); if (jrPct && !J.capital) { toast('Fill My capital first'); $('#jr-menu').open = true; $('#jr-cap').focus(); } renderEquity(); });
    $('#jr-worst').onclick = () => { if (jrE && jrE.worst) jrPickDays(...jrE.worst); };
    $('#jr-day').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.id) openTrade(b.dataset.id);
      else if (b.dataset.go) { const go = b.dataset.go; jrPickDays(jrSel[0] + +go, jrSel[0] + +go); const f = $(`#jr-day [data-go="${go}"]`); if (f && !f.disabled) f.focus(); }
      else { jrSel = null; jrMark(); renderDays(); }
    };
    $('#jr-find').oninput = $('#jr-sort').onchange = renderJournalRows;
    const pickIds = (name, ids) => { if (ids.length) jrFilter({ name, ids }); };
    $('#jr-months').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) { const m = J.months.find(x => x.m === b.dataset.m); pickIds(jMonth(m.m), m.ids); } };
    $('#jr-spread').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) { const x = jrP().spread[+b.dataset.n]; pickIds(x.name + (jrPer === 'All' ? '' : `, ${jrPer.toLowerCase()}`), x.ids); } };
    seg('#jr-by', (v) => { jrBy = v; renderJournalGroup(); });
    $('#jr-rows').onclick = $('#hd-rows').onclick = $('#hd-charts').onclick = (e) => { const x = e.target.closest('[data-id]'); if (x) { e.stopPropagation(); openTrade(x.dataset.id); } };
    $('#hd-head').onclick = (e) => { const b = e.target.closest('[data-by]'); if (b) { hdBy = b.dataset.by; renderOpen(); } };
    $('#jr-all').onclick = () => { jrAll = true; renderJournalRows(); };
    document.addEventListener('click', (e) => { if (!e.target.closest('#jr-menu') && e.target.isConnected) $('#jr-menu').open = false; });
    $('#jr-hab').onclick = $('#jr-money').onclick = (e) => { const tr = e.target.closest('[data-h]'); if (tr) { const H = jrP().habits, h = [...H.bad, ...H.good].find(x => x.name === tr.dataset.h); pickIds(h.name + (jrPer === 'All' ? '' : `, ${jrPer.toLowerCase()}`), h.ids); } };
    $('#jr-clear').onclick = () => { jrPick = null; renderJournalRows(); };
    $('#jr-cap').onchange = () => jrSave({ capital: $('#jr-cap').value });
    initTradeChart();
  }
  // What the last Kite sync did (my_kite.py), or how to set it up.
  function renderKite(k) {
    if (!k) return;
    const box = $('#jr-kite'), L = k.last, out = [];
    $('#jr-sync').hidden = !k.ready; $('#jr-setup').innerHTML = '';
    $('#jr-when').textContent = L && !L.error ? `Synced ${fmtDate(L.at.slice(0, 10))}, ${L.at.slice(11)}: ${L.new ? `${L.new} new fills` : L.fills ? 'nothing new' : 'no trades in Kite that day'}` : '';
    if (!k.ready) $('#jr-setup').innerHTML = (`${k.error ? `<div class="neg">${esc(k.error)}</div>` : ''}<details class="qa" style="border:0"><summary>Connect Kite, to bring in trades with one click</summary><ol><li>On developers.kite.trade create a <b>Personal</b> app (free). Redirect URL: <code>http://localhost:8050/api/desk/kite</code></li><li>Open <b>kite.json</b> in the sa_bot folder and put the API key and secret between the quotes. Never share this file.</li><li>Reload this page and press <b>Sync from Kite</b>.</li></ol></details>`);
    if (!k.ready && k.error) out.push(`<div class="neg">${esc(k.error)}</div>`);
    if (k.ready && L && L.error) out.push(`<div class="neg">${esc(L.error)}</div>`);
    else if (k.ready && L) {
      if (L.early && L.at.slice(0, 10) === new Date().toLocaleDateString('en-CA')) out.push('<div class="warn">Synced while the market was open. Sync again after 3:30 PM.</div>');
      if (L.stops.length) out.push(`<div><b class="pos">SL saved:</b> ${L.stops.map(x => `${esc(x.s)} ${fmtNum(x.sl)}${x.first ? '' : ' (trailed)'}`).join(' · ')}</div>`);
      L.ask.forEach(x => out.push(`<div><b class="warn">${esc(x.s)}:</b> ${esc(x.why)}${x.sl ? `<button class="btn" data-id="${esc(x.id)}" data-sl="${x.sl}">Yes, save as first SL</button>` : ''}</div>`));
      if (L.diff.length) out.push(`<div><b class="warn">Quantity differs:</b> ${L.diff.map(x => `${esc(x.s)} (Kite ${fmtInt(x.kite)}, journal ${fmtInt(x.journal)})`).join(' · ')}</div>`);
      if (L.warn) out.push(`<div class="warn">${esc(L.warn)}</div>`);
    }
    if (k.missed.length) out.push(`<div class="warn">Not synced: ${k.missed.slice(-5).map(fmtDate).join(', ')}${k.missed.length > 5 ? ` and ${k.missed.length - 5} more` : ''}. If you traded then, import the CSV.</div>`);
    box.innerHTML = out.join(''); jrTodo();
  }
  function jrShow(v) {
    jrSec = v; $$('#jr-sec button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    ['now', 'results', 'trades'].forEach(x => { $('#jr-' + x).hidden = x !== v; });
    if (v === 'results') renderEquity();
  }
  // Show only the trades behind a month, a bar or a row of the overview.
  function jrFilter(pick) {
    jrPick = pick; jrView = 'all'; $('#jr-find').value = ''; $$('#jr-view button').forEach(b => b.classList.toggle('on', b.dataset.v === 'all'));
    renderJournalRows(); jrShow('trades'); $('#p-journal').scrollIntoView({ block: 'start' });
  }
  const jMonth = (m) => new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  // Save part of the journal; returns an error text or null.
  let jrWork = Promise.resolve(), jrDirty = false;
  // Setup, grade, mistakes and the two notes: saved without rebuilding every number, which is done once when the trade window closes.
  function jrQuick(body) {
    jrDirty = true;
    jrWork = jrWork.then(async () => { const r = await api('journal', { ...body, quick: true }); if (r.status !== 'ok') throw new Error(r.error); })
      .catch(() => toast('Not saved. Is the desk server running?'));
  }
  async function jrRefresh() {
    if (!jrDirty) return; jrDirty = false; await jrWork;
    try { const r = await api('private'); J = r.journal; renderJournal(); renderBackup(r.backup); } catch (e) { jrDirty = true; }
  }
  async function jrSave(body) {
    await jrWork;
    try {
      const r = await api('journal', body);
      if (r.status !== 'ok') { toast(r.error); return r.error; }
      J = r.journal; renderJournal(); toast('Saved'); return null;
    } catch (e) { toast('Could not save'); return 'Could not save. Is the desk server running?'; }
  }

  // ---- trade chart (trade_chart.js): buys, sells and a stop you drag
  let jc = { id: null, iv: '1d', mode: 'first', sl: null };
  const jcSet = { ma: [{ on: true, n: 20 }, { on: false, n: 50 }, { on: false, n: 200 }], type: 'EMA', style: 'color', range: 'trade', ...JSON.parse(localStorage.getItem('jc_set') || '{}') };
  const jcReplay = ({ on, playing }) => { $('#jc-rp').innerHTML = on ? `<button class="btn" data-c="back" title="One bar back">‹</button><button class="btn" data-c="play">${playing ? '❚❚ Pause' : '▶ Play'}</button><button class="btn" data-c="step" title="Next bar">›</button><button class="btn" data-c="end">End replay</button>` : '<button class="btn" data-c="start" title="Hide what happened after the buy and see it bar by bar">⏮ Replay</button>'; };
  const jcHover = (b, prev) => { const f = (v) => fmtNum(v), ch = prev ? (b.close / prev - 1) * 100 : null; $('#jc-ohlc').innerHTML = `${fmtDate(b.time)} ${b.time.slice(2, 4)} &nbsp;O ${f(b.open)} H ${f(b.high)} L ${f(b.low)} C ${f(b.close)} ${fmtPct(ch)} &nbsp;Vol ${jK(b.volume).replace('+', '')}`; };
  const jcTrade = () => J.trades.find(t => t.id === jc.id);
  let jrPick = null;   // {name, ids} chosen on the overview
  const jrList = () => {
    const q = $('#jr-find').value.trim().toUpperCase(), by = $('#jr-sort').value;
    const T = J.trades.filter(t => (!jrPick || jrPick.ids.includes(t.id)) && (!q || t.s.includes(q)) && (jrView === 'all' || (jrView === 'open' ? !t.exit : jrView === 'win' ? t.exit && t.pnl > 0 : jrView === 'loss' ? t.exit && t.pnl <= 0 : jrView === 'ungraded' ? !t.grade : t.stop == null)));
    return by === 'new' ? T : T.sort((a, b) => ((a.pnl || 0) - (b.pnl || 0)) * (by === 'loss' ? 1 : -1));
  };
  // Quick review: the last closed trades without a grade, one after the other. The grade comes last and opens the next one.
  const REVIEW = 30;
  let jrQ = null;     // ids being reviewed
  const jcList = () => jrQ ? jrQ.map(id => J.trades.find(t => t.id === id)).filter(Boolean) : jrList();
  const toReview = () => J.trades.filter(t => t.exit).slice(0, REVIEW).filter(t => !t.grade);
  const jrTodo = () => { $('#jr-todo').hidden = !$('#jr-kite').innerHTML && !$('#jr-rev').innerHTML; };
  function renderReview() {
    const box = $('#jr-rev'), n = toReview().length, no = J.trades.filter(t => !t.exit && t.stop == null);
    box.innerHTML = no.map(t => `<div><b class="warn">${esc(t.s)}</b> has no SL.<button class="btn" data-id="${esc(t.id)}">Set SL</button></div>`).join('') + (n ? `<div>${n} closed trade${n > 1 ? 's' : ''} to grade.<button class="btn" id="jr-rev-go">Grade now</button></div>` : '');
    box.hidden = !box.innerHTML; jrTodo();
  }
  function reviewNext() {
    const L = jcList(), i = L.findIndex(t => t.id === jc.id), t = [...L.slice(i + 1), ...L.slice(0, i)].find(x => !x.grade);
    if (t) return openTrade(t.id);
    const n = L.length; closeTrade(); toast(`Done: ${n} trade${n === 1 ? '' : 's'} graded`);
  }
  function reviewBar() {
    const el = $('#jc-review'); el.hidden = !jrQ; $('.jc-form').classList.toggle('jc-rev', !!jrQ); if (!jrQ) return;
    const t = jcTrade(), L = jcList(), need = t.grade && !t.my_setup;
    el.innerHTML = `<b>${L.filter(x => x.grade).length} of ${L.length} done</b><span>${need ? '<b class="warn">Now pick the setup.</b>' : 'Setup, then mistakes if any, then the grade.'}</span><span class="dim">A = followed my plan · B = small slip · C = should not have taken it. Grade how you traded, not the profit.</span><span class="sp"></span><button class="btn" id="jc-skip">Skip</button>`;
  }
  function renderBackup(b) {
    const f = (s) => `${fmtDate(s.slice(0, 10))}, ${s.slice(11, 13)}:${s.slice(13, 15)}`;
    $('#jr-bak').innerHTML = !b ? '' : b.error ? `<b class="neg">Backup failed:</b> ${esc(b.error)}` : b.bad.length ? `<b class="neg">Can't be read, so not backed up: ${esc(b.bad.join(', '))}</b>` : b.last ? `Backed up by itself after every change. Latest copy: ${f(b.last)}.` : '';
  }
  function initTradeChart() {
    $('#jr-rev').onclick = (e) => { if (e.target.dataset.id) return openTrade(e.target.dataset.id); if (e.target.id !== 'jr-rev-go') return; const L = toReview(); if (L.length) { jrQ = L.map(t => t.id); openTrade(L[0].id); } };
    $('#jc-review').onclick = (e) => { if (e.target.id === 'jc-skip') jcStep(1); };
    seg('#jc-iv', (v) => { jc.iv = v; jcDraw(); });
    $('#jc-theme').onclick = toggleTheme;
    const keep = () => localStorage.setItem('jc_set', JSON.stringify(jcSet));
    $('#jc-same').onchange = (e) => openTrade(e.target.value);
    $('#jc-range').value = jcSet.range; $('#jc-type').value = jcSet.type; $('#jc-style').value = jcSet.style;
    $('#jc-range').onchange = (e) => { jcSet.range = e.target.value; keep(); TradeChart.range(jcSet.range); };
    $('#jc-type').onchange = (e) => { jcSet.type = e.target.value; keep(); jcDraw(); };
    $('#jc-style').onchange = (e) => { jcSet.style = e.target.value; keep(); jcDraw(); };
    const maBtns = () => { $('#jc-ma').innerHTML = jcSet.ma.map((m, i) => `<button class="jc-chip ${m.on ? 'on' : ''}" data-i="${i}"><i class="ma${i + 1}"></i>${m.n}</button>`).join(''); };
    $('#jc-ma').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const m = jcSet.ma[+b.dataset.i]; m.on = !m.on; keep(); maBtns(); jcDraw(); };
    maBtns(); jcReplay({ on: false });
    $('#jc-rp').onclick = (e) => { const b = e.target.closest('button'); if (b) TradeChart.replay(b.dataset.c); };
    seg('#jc-mode', (v) => { jc.mode = v; jcStop(); });
    $('#jc-x').onclick = closeTrade;
    $('#jc').onclick = (e) => { if (e.target.id === 'jc') closeTrade(); };
    $('#jc-prev').onclick = () => jcStep(-1); $('#jc-next').onclick = () => jcStep(1);
    document.addEventListener('keydown', (e) => {
      if ($('#jc').hidden) return;
      if (e.key === 'Escape') closeTrade();
      else if (!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); jcStep(e.key === 'ArrowLeft' ? -1 : 1); }
      else if (jrQ && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        const k = e.key.toUpperCase(), b = /^[1-9]$/.test(k) ? $$('#jc-setup button')[k - 1] : $(`#jc-grade button[data-v="${J.grades.includes(k) ? k : ''}"]`); if (b) b.click();
      }
    });
    $('#jc-sl').oninput = () => { jc.sl = +$('#jc-sl').value || null; TradeChart.setStop(jc.sl); jcCalc(); };
    $('#jc-date').onchange = jcStop;
    $('#jc-save').onclick = async () => {
      if (!jc.sl) return toast('Drag the line or type a price first');
      const err = await jrSave({ id: jc.id, sl: { price: jc.sl, date: jc.mode === 'trail' ? $('#jc-date').value : null } });
      if (err) { $('#jc-calc').innerHTML = `<span class="neg">${esc(err)}</span>`; return; }
      jcRefresh();
    };
    const chip = (el, key, multi) => { $(el).onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return; const v = b.dataset.v, id = jc.id;
      jcPick(id, key, multi, v);
    }; };
    // The page changes at once; saving follows in the order of your clicks.
    const jcPick = (id, key, multi, v) => {
      const t = jcTrade(), f = key === 'setup' ? 'my_setup' : key; if (!t) return;
      t[f] = multi ? (t.tags.includes(v) ? t.tags.filter(x => x !== v) : [...t.tags, v]) : t[f] === v && !jrQ ? '' : v;
      jrQuick({ id, [key]: t[f] }); jcForm();
      if (jrQ && !multi && t.grade && t.my_setup) setTimeout(() => { if (jc.id === id && jrQ) reviewNext(); }, 250);     // long enough to see what you chose
    };
    chip('#jc-setup', 'setup'); chip('#jc-grade', 'grade'); chip('#jc-mist', 'tags', true);
    // The id is taken when typing starts, so moving to the next trade can't save onto the wrong one.
    [['#jc-why', 'why'], ['#jc-exit', 'exit_why']].forEach(([el, k]) => { $(el).onfocus = () => { $(el).dataset.id = jc.id; }; $(el).onchange = () => { const id = $(el).dataset.id, t = J.trades.find(x => x.id === id); if (t) t[k] = $(el).value; jrQuick({ id, [k]: $(el).value }); }; });
    $('#jc-trail').onclick = async (e) => { const b = e.target.closest('[data-d]'); if (b && !await jrSave({ id: jc.id, del_sl: b.dataset.d })) jcRefresh(); };
  }
  function closeTrade() { if (document.activeElement) document.activeElement.blur(); $('#jc').hidden = true; document.body.style.overflow = ''; TradeChart.close(); jc.id = null; if (jrQ) { jrQ = null; renderReview(); } jrRefresh(); }
  function jcStep(n) { if (document.activeElement) document.activeElement.blur(); const L = jcList(), i = L.findIndex(t => t.id === jc.id), t = L[i < 0 ? 0 : i + n]; if (t) openTrade(t.id); }
  function openTrade(id) {
    jc.id = id; const t = jcTrade(); if (!t) return;
    jc.mode = t.stop && !t.exit ? 'trail' : 'first';
    $('#jc').hidden = false; document.body.style.overflow = 'hidden';
    const d = $('#jc-date'); d.min = t.bought; d.max = t.exit || J.as_of; d.value = t.exit || (J.as_of > t.bought ? J.as_of : t.bought);
    jcForm(); jcDraw();
  }
  async function jcDraw() {
    const t = jcTrade(), el = $('#jc-chart'); jcReplay({ on: false });
    if (!el.querySelector('canvas')) el.innerHTML = '<p class="empty">Loading chart…</p>';
    try {
      const ok = await TradeChart.open(el, t, { interval: jc.iv, same: J.trades.filter(x => x.s === t.s), set: jcSet, onHover: jcHover, onReplay: jcReplay, onDrag: (p) => { jc.sl = p; $('#jc-sl').value = p.toFixed(2); jcCalc(); } });
      if (ok === null) return;
      if (!ok) $('#jc-ohlc').textContent = '';
      if (!ok) el.innerHTML = '<p class="empty">No price history for this stock. You can still type the SL below.</p>';
    } catch (e) { el.innerHTML = `<p class="empty">${esc(e.message)} You can still type the SL below.</p>`; }
    jcStop();
  }
  // Start the draggable line from the saved stop, or from just under the buy day's low.
  function jcStop() {
    const t = jcTrade(); if (!t) return;
    $$('#jc-mode button').forEach(b => { b.classList.toggle('on', b.dataset.v === jc.mode); if (b.dataset.v === 'trail') b.disabled = !t.stop; });
    $('#jc-date').hidden = jc.mode !== 'trail';
    if (jc.mode === 'trail') { const d = $('#jc-date').value; jc.sl = (t.trail.filter(x => x.d <= d).pop() || { p: t.stop }).p; }
    else { const b = TradeChart.barOn(t.bought), low = b && b.time <= t.bought ? b.low : null; jc.sl = t.stop || TradeChart.tick(low && low < t.legs[0][3] ? low * .998 : t.legs[0][3] * .95); }
    $('#jc-sl').value = jc.sl.toFixed(2); TradeChart.setStop(jc.sl); jcCalc();
  }
  function jcCalc() {
    const t = jcTrade(), sl = jc.sl, el = $('#jc-calc'); if (!t || !sl) { el.textContent = ''; return; }
    const saved = jc.mode === 'first' ? t.stop : (t.trail.find(x => x.d === $('#jc-date').value) || {}).p, tag = saved != null && Math.abs(saved - sl) < .005 ? '' : ' <span class="warn">not saved</span>';
    if (jc.mode === 'first') {
      const px = t.legs[0][3], risk = t.legs.filter(l => l[0] === 'b').reduce((a, l) => a + l[2] * Math.max(l[3] - sl, 0), 0), pc = (1 - sl / px) * 100;
      el.innerHTML = (sl >= px ? '<span class="neg">Must be below your buy price</span>' : `<b class="${pc > 8 ? 'neg' : ''}">${pc.toFixed(1)}%</b> away · risk ₹${fmtInt(risk)}${t.pnl != null && risk ? ` · ${t.exit ? 'result' : 'now'} ${jR(t.pnl / risk)}` : ''}`) + tag;
    } else {
      const b = TradeChart.barOn($('#jc-date').value), gap = !b ? '' : sl >= b.close ? ' · <span class="neg">above that day\'s close</span>' : ` · ${((1 - sl / b.close) * 100).toFixed(1)}% below that day's close`;
      el.innerHTML = (t.exit ? `${fmtPct((sl / t.avg - 1) * 100)} from your buy` : `If hit: ${jRs(t.left * (sl - t.avg))} ₹ on the ${fmtInt(t.left)} left`) + gap + tag;
    }
  }
  function jcForm() {
    const t = jcTrade(); if (!t) return;
    $('#jc-name').innerHTML = `${esc(t.s)}${t.exit ? '' : ' <span class="tag t">open</span>'}`;
    $('#jc-info').innerHTML = `${jYear(t.bought)} → ${t.exit ? jYear(t.exit) : 'now'} · ${t.days} session${t.days === 1 ? '' : 's'} · ${jR(t.R)} · ${jRs(t.pnl)} ₹ ${t.pct != null ? `(${fmtPct(t.pct)})` : ''}`;
    const same = J.trades.filter(x => x.s === t.s).reverse(), sel = $('#jc-same');
    sel.innerHTML = same.map((x, k) => `<option value="${esc(x.id)}">Trade ${k + 1} of ${same.length}: ${jYear(x.bought)}, ${x.pnl == null ? '–' : jK(x.pnl) + ' ₹'}</option>`).join(''); sel.value = t.id; sel.disabled = same.length < 2;
    reviewBar(); const L = jcList(), i = L.findIndex(x => x.id === t.id); $('#jc-prev').disabled = i === 0; $('#jc-next').disabled = i === L.length - 1;
    const chips = (el, all, on) => { $(el).innerHTML = all.map(v => `<button class="jc-chip ${on.includes(v) ? 'on' : ''}" data-v="${esc(v)}">${esc(v)}</button>`).join(''); };
    chips('#jc-setup', J.setups, [t.my_setup]); chips('#jc-grade', J.grades, [t.grade]); chips('#jc-mist', J.tag_names, t.tags);
    $('#jc-trail').innerHTML = t.stop ? `<span class="dim">SL path:</span> <span class="tag">First ${fmtNum(t.stop)}</span> ${t.trail.map(x => `<span class="tag">${jYear(x.d)} ${fmtNum(x.p)} <button data-d="${x.d}" title="Remove">✕</button></span>`).join(' ')}` : '';
    $('#jc-why').value = t.why; $('#jc-exit').value = t.exit_why;
    $('#jc-ctx').innerHTML = `${fmtInt(t.qty)} shares, ₹${fmtInt(t.value)}${t.left && t.left < t.qty ? `, ${fmtInt(t.left)} still held` : ''} · charges about ₹${fmtInt(t.cost)}${jrChips(t) ? ' · ' + jrChips(t) : ''} ${jrFlags(t)}${t.best == null ? '' : `<br>Best ${fmtPct(t.best)}, worst ${fmtPct(t.worst)} while you held it`}${t.after == null ? '' : ` · ${fmtPct(t.after)} in the ${t.after_n} sessions after you sold`}`;
  }
  function jcRefresh() { const t = jcTrade(); if (!t) return; TradeChart.update(t); if (jc.mode === 'first' && !t.exit) jc.mode = 'trail'; jcForm(); jcStop(); }

  function renderJournal() {
    const has = J && J.trades.length && J.periods; $('#jr-sec').hidden = !has;
    $('#jr-sub-card').hidden = !!has;
    if (!has) { ['now', 'results', 'trades'].forEach(x => { $('#jr-' + x).hidden = true; }); $('#jr-sub').innerHTML = J && J.trades.length ? 'The desk server is running an older version. Close its window and run start_desk.bat again.' : 'In Zerodha Console open <b>Reports → Tradebook</b>, choose <b>Equity</b> and a date range (up to 365 days), download the <b>CSV</b>, then import it from the ☰ menu. Importing the same days again is fine.'; return; }
    const s = J.stats, orphan = Object.entries(J.orphan);
    $('#jr-info').innerHTML = `Trades from <b>${jYear(J.from)}</b> to <b>${jYear(J.to)}</b>. `
      + (s.no_stop ? `<b class="warn">${s.no_stop} trade${s.no_stop > 1 ? 's have' : ' has'} no SL</b>, so no R. ` : '')
      + (orphan.length ? `Sold but no buy found: ${orphan.map(([k, q]) => `${esc(k)} (${fmtInt(q)})`).join(', ')}. ` : '')
      + (J.shorts ? `${J.shorts} same-day short trade${J.shorts > 1 ? 's' : ''} left out.` : '');
    renderReview(); renderOpen(); renderHeat(); renderJournalRows(); renderMonths(); renderRecent(); renderWhatIf(); renderOverview(); jrShow(jrSec);
    $('#jr-weeks').innerHTML = J.weeks.map(w => `<tr><td class="mono">${jYear(w.week)}</td><td class="n">${w.n}</td><td class="n">${w.wins}</td><td class="n">${jR(w.R)}</td><td class="n">${jRs(w.pnl)}</td><td class="wt-x">${symLink(w.best[0])} ${jRs(w.best[1])}</td><td class="wt-x">${symLink(w.worst[0])} ${jRs(w.worst[1])}</td><td>${w.mistake ? `${esc(w.mistake[0])} (${w.mistake[1]})` : '<span class="dim">–</span>'}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No closed trades yet.</td></tr>';
    $('#jr-mist').innerHTML = J.mistakes.length ? `<div><b>All checks</b> <span>${J.mistakes.map(([n, k, p]) => `${esc(n)} ${k}× (${jRs(p)} ₹)`).join(' · ')}</span></div>` : '';
    $('#jr-miss-card').hidden = !J.missed.length; $('#jr-nmiss').textContent = J.missed.length;
    $('#jr-miss').innerHTML = J.missed.map(m => `<tr><td>${symLink(m.s)}</td><td class="mono">${jYear(m.bought)}</td><td class="n">${fmtNum(m.buy)}</td><td class="n">${fmtNum(m.price)}</td><td class="n"><b>${jR(m.R)}</b>${m.exit ? '' : ' <span class="dim">open</span>'}</td></tr>`).join('');
  }
  const jrChips = (t) => [t.verdict !== 'Unknown' ? t.verdict : '', t.setup !== 'Unknown' ? t.setup : '', t.rs != null ? 'RS ' + t.rs : '', t.theme ? shortName(t.theme) : ''].filter(Boolean).map(esc).join(' · ');
  const jrFlags = (t) => t.flags.map(f => J.flag_names[f]).concat(t.tags).map(f => `<span class="tag jr-f">${esc(f)}</span>`).join(' ');
  function renderOverview() {
    const s = jrP().stats, cl = s.closed;
    $('#jr-stats').innerHTML = [['Profit ₹', jRs(s.pnl) + (J.capital ? ` <span class="dim">${(s.pnl / J.capital * 100).toFixed(1)}%</span>` : '')], ['Win rate', cl ? `${Math.round(s.wins / cl * 100)}% <span class="dim">${s.wins} of ${cl}</span>` : '–'], ['Profit factor', s.pf == null ? '–' : s.pf.toFixed(2)],
      ['Avg win / avg loss ₹', `${jRs(s.avg_win)} / ${jRs(s.avg_loss)}`], ['Average R', s.nR ? `${jR(s.avgR)} <span class="dim">${s.nR} of ${cl}</span>` : '<span class="dim">needs SL</span>'], ['Max fall ₹', `<span id="jr-maxdd">–</span>`]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
    $('#jr-more').innerHTML = cl ? `Average per trade ${jRs(s.per_trade)} ₹ · longest losing run ${s.worst_run} trades${s.run ? `, now ${s.run}` : ''} · charges about ₹${fmtInt(s.charges)}${cl < 30 ? ` · <span class="warn">only ${cl} trade${cl === 1 ? '' : 's'}, too few to judge</span>` : ''}` : 'No trades closed in this period.';
    $('#jr-few').textContent = 'Rows with fewer than 10 trades mean little.';
    $('#jr-spread-sub').textContent = `Closed trades by their result, ${jrPer === 'All' ? 'all trades' : jrPer.toLowerCase()}. Tap a bar to see them.`;
    const S = jrP().spread, mx = Math.max(1, ...S.map(x => x.n));
    $('#jr-spread').innerHTML = S.map((x, i) => `<button class="js" data-n="${i}" title="${esc(x.name)}: ${x.n} trades, ${jK(x.pnl)} ₹"><span>${esc(x.name)}</span><i><u class="${x.up ? 'up' : 'dn'}" style="width:${x.n / mx * 100}%"></u><b>${x.n}</b></i><span class="js-v">${jK(x.pnl)} ₹</span></button>`).join('');
    renderJournalGroup(); renderHabits(); renderEquity();
  }
  function renderMonths() {
    const M = J.months.slice(-18), up = Math.max(0, ...M.map(m => m.pnl)), dn = Math.max(0, ...M.map(m => -m.pnl)), H = 150, k = H / Math.max(1, up + dn);
    $('#jr-months').innerHTML = M.map(m => { const h = Math.max(m.n ? 2 : 0, Math.abs(m.pnl) * k), pos = m.pnl >= 0;
      return `<button data-m="${m.m}" title="${jMonth(m.m)}: ${jK(m.pnl)} ₹, ${m.wins} of ${m.n} won"><span class="jm-p" style="height:${H + 36}px"><u class="${pos ? 'up' : 'dn'}" style="top:${18 + up * k - (pos ? h : 0)}px;height:${h}px"></u><em style="top:${pos ? 18 + up * k - h - 16 : 18 + up * k + h + 1}px">${m.n ? jK(m.pnl) : ''}</em><s style="top:${18 + up * k}px"></s></span><small>${jMonth(m.m).replace(' ', '<br>')}</small></button>`; }).join('');
  }
  function renderRecent() {
    const R = J.recent; $('#jr-recent-card').hidden = !R; if (!R) return;
    const row = (n, s) => `<tr><td>${n}</td><td class="n">${Math.round(s.wins / s.closed * 100)}%</td><td class="n">${s.pf == null ? '–' : s.pf.toFixed(2)}</td><td class="n wt-x">${jRs(s.avg_win)}</td><td class="n wt-x">${jRs(s.avg_loss)}</td><td class="n"><b>${jRs(s.per_trade)}</b></td></tr>`;
    $('#jr-recent').innerHTML = row('Last 20 trades', R.last) + row(`The ${R.before.closed} before`, R.before);
  }
  // ---- Now: what you hold, in the order you choose, with a small chart each
  const hdP = (v, d = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%`, hdC = (v) => v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted';
  const hdR = (v, big) => v == null ? '<span class="hd-b none">–</span>' : `<span class="hd-b ${v >= 2 ? 'hi' : v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}${big ? 'R' : ''}</span>`;
  function renderOpen() {
    const K = J.risk, cap = J.capital, T = new Map(J.trades.map(t => [t.id, t])), of = (v) => cap ? v / cap * 100 : null;
    $('#jr-cap').value = cap ?? '';
    const L = K.rows.map(r => ({ ...r, t: T.get(r.id), size: r.qty * (r.now ?? r.avg), risk: r.sl == null ? null : Math.max(0, -r.hit), ret: r.pnl ?? 0, r: r.R ?? -99 }));
    const val = { size: (x) => x.size, risk: (x) => x.risk ?? 1e12, ret: (x) => x.ret, r: (x) => x.r }[hdBy]; L.sort((a, b) => val(b) - val(a));
    const sum = (f) => L.reduce((a, x) => a + (f(x) || 0), 0), size = sum(x => x.size), risk = sum(x => x.risk), ret = sum(x => x.ret), R = L.filter(x => x.R != null), tR = R.reduce((a, x) => a + x.R, 0), safe = L.filter(x => x.risk === 0).length, noSl = L.filter(x => x.risk == null).length;
    $('#hd-sub').textContent = `${L.length} open position${L.length === 1 ? '' : 's'} · as of ${jYear(J.as_of)} close`;
    $('#hd-sq').innerHTML = L.map(x => `<i class="${x.ret > 0 ? 'up' : x.ret < 0 ? 'dn' : ''}" title="${esc(x.s)}"></i>`).join('');
    const big = (v) => cap ? hdP(of(v)).replace('+', '') : '₹' + fmtInt(Math.abs(v));
    $('#hd-k').innerHTML = [['Invested', big(size), cap ? `of capital · ₹${fmtInt(size)}` : 'at today\'s price'], ['Positions', L.length, `${safe} at cost or better`], ['Open risk', big(risk), noSl ? `<b class="warn">${noSl} without SL, not counted</b>` : `if every SL is hit${cap ? ` · ₹${fmtInt(risk)}` : ''}`],
      ['Return', cap ? hdP(of(ret)) : `${ret < 0 ? '−' : '+'}₹${fmtInt(Math.abs(ret))}`, `${cap ? `${jRs(ret)} ₹ · ` : ''}${R.length ? `${tR < 0 ? '−' : '+'}${Math.abs(tR).toFixed(2)}R` : 'no SL, no R'}`, ret > 0 ? 'up' : ret < 0 ? 'dn' : '']].map(([k, v, s, c = '']) => `<div class="${c}"><span>${k}</span><b>${v}</b><small>${s}</small></div>`).join('');
    const th = (k, name, sub) => `<th class="${k === 'r' ? '' : 'n'}"><button data-by="${k}" title="Sort by ${name}">${name}${hdBy === k ? ' ▾' : ''}${sub ? `<small>${sub}</small>` : ''}</button></th>`, oc = cap ? 'of capital' : '₹';
    $('#hd-head').innerHTML = L.length ? `<tr>${th('r', 'R', '')}<th>Name</th>${th('size', 'Size', oc)}${th('risk', 'Open risk', oc)}${th('ret', 'Return', cap ? 'on capital' : '₹')}</tr>` : '';
    const two = (v, s) => cap ? `<b>${s ? hdP(of(v)) : hdP(of(v), 1).replace('+', '')}</b><small>${s ? jRs(v) : '₹' + fmtInt(v)}</small>` : `<b>${s ? jRs(v) : fmtInt(v)}</b>`;
    const rk = (v) => cap ? `<b>${of(v).toFixed(2)}%</b><small>₹${fmtInt(v)}</small>` : `<b>${fmtInt(v)}</b>`;
    $('#hd-rows').innerHTML = L.map(x => `<tr data-id="${esc(x.id)}" tabindex="0"><td>${hdR(x.R)}</td><td><b>${esc(x.s)}</b><small>${x.t.my_setup ? esc(x.t.my_setup) + ' · ' : ''}${x.t.days}D</small></td><td class="n">${two(x.size)}</td><td class="n">${x.risk == null ? '<b class="warn">No SL</b>' : x.risk === 0 ? '<b class="pos">breakeven</b>' : rk(x.risk)}</td><td class="n ${hdC(x.ret)}">${two(x.ret, true)}</td></tr>`).join('') || '<tr><td class="empty">No open trades. New ones come in with Sync from Kite.</td></tr>';
    $('#hd-rows').onkeydown = (e) => { const x = e.target.closest('[data-id]'); if (x && e.key === 'Enter') openTrade(x.dataset.id); };
    $('#hd-foot').innerHTML = L.length > 1 ? `<tr><td>${R.length ? hdR(tR) : ''}</td><td class="muted">${L.length} open</td><td class="n">${two(size)}</td><td class="n">${rk(risk)}</td><td class="n ${hdC(ret)}">${two(ret, true)}</td></tr>` : '';
    $('#hd-note').textContent = !L.length ? '' : cap ? 'Return is after estimated charges. Open risk is from your average buy price to the SL.' : 'Fill My capital in the ☰ menu to see everything in %.';
    const box = $('#hd-charts'); box.classList.toggle('few', L.length < 5); box.innerHTML = L.map(x => `<button class="hd-c" data-id="${esc(x.id)}"><span class="hd-ct"><b>${esc(x.s)}</b>${hdR(x.R, true)}<em class="${hdC(Math.round((x.pct || 0) * 100))}">${x.pct == null ? '' : hdP(x.pct, 1)}</em></span><span class="hd-cv"></span></button>`).join('') + (L.length ? '<p class="dim hd-cap">% on a chart is the stock\'s move from your average buy. Line = average buy, dots = SL, E = bought, X = sold, blue volume = twice the 20-day average or more.</p>' : '');
    $$('.hd-c', box).forEach((el, i) => TradeChart.mini($('.hd-cv', el), L[i].t).catch(() => { $('.hd-cv', el).innerHTML = '<span class="empty">No price history</span>'; }));
  }
  // A year of days, one column a week: the deeper the colour, the bigger the day.
  function renderHeat() {
    const all = J.equity.points, from = Math.max(0, all.length - 265), P = all.slice(from).map(([d, v], i) => [d, v - (from + i ? all[from + i - 1][1] : 0), from + i]), V = new Map(P.map(x => [x[0], x])), ymd = (x) => x.toLocaleDateString('en-CA');
    const size = P.map(x => Math.abs(x[1])).filter(x => x >= 1).sort((x, y) => x - y), q = (f) => size[Math.floor(size.length * f)] || 1, mid = q(.5), big = q(.85), d = new Date(P[0][0] + 'T00:00:00'), end = P[P.length - 1][0]; d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    let html = '', month = -1;
    while (ymd(d) <= end) {
      html += `<small>${d.getMonth() !== month ? d.toLocaleDateString('en-IN', { month: 'short' }) : ''}</small>`; month = d.getMonth();
      for (let i = 0; i < 5; i++) { const x = V.get(ymd(d)), v = x && x[1]; html += !x ? '<i class="off"></i>' : `<i data-d="${x[2]}" class="${Math.abs(v) < 1 ? '' : (v > 0 ? 'u' : 'd') + (Math.abs(v) > big ? 3 : Math.abs(v) > mid ? 2 : 1)}" title="${jYear(x[0])}: ${v > 0 ? '+' : ''}${fmtInt(v)} ₹"></i>`; d.setDate(d.getDate() + 1); }
      d.setDate(d.getDate() + 2);
    }
    const best = P.reduce((x, y) => y[1] > x[1] ? y : x), worst = P.reduce((x, y) => y[1] < x[1] ? y : x);
    $('#jr-heat').innerHTML = html; $('#jr-hl').innerHTML = `<span>${P.filter(x => x[1] >= 1).length} up days, ${P.filter(x => x[1] <= -1).length} down</span><span>Best ${jYear(best[0])} ${jRs(best[1])} ₹</span><span>Worst ${jYear(worst[0])} ${jRs(worst[1])} ₹</span>`;
    $('#jr-heat').onclick = (e) => {
      const b = e.target.closest('[data-d]'); if (!b) return; const i = +b.dataset.d;
      if (i < jrE.k) { jrPer = 'All'; $$('#jr-per button').forEach(x => x.classList.toggle('on', x.dataset.v === 'All')); jrSel = [i, i]; renderOverview(); } else jrPickDays(i, i);
      $('#jr-eq').scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
  }
  function renderHabits() {
    const H = jrP().habits, few = (h) => h.n < 30 ? ' <span class="dim">few</span>' : '';
    $('#jr-hab-card').hidden = $('#jr-money').hidden = !(H.bad.length + H.good.length);
    const brief = (A) => A.slice(0, 4).map(h => `<button class="jr-dr" data-h="${esc(h.name)}"><b>${esc(h.name)}</b><span class="dim">${h.n} trades, ${h.win}% won</span><span class="sp"></span>${jRs(h.pnl)} ₹</button>`).join('') || '<p class="empty">No clear pattern in this period.</p>';
    $('#jr-good').innerHTML = brief(H.good); $('#jr-cost').innerHTML = brief(H.bad);
    const row = (h) => `<tr class="jr-row" data-h="${esc(h.name)}"><td style="white-space:normal">${esc(h.name)}</td><td class="n">${h.n}${few(h)}</td><td class="n">${h.win}%</td><td class="n wt-x">${fmtPct(h.pct)}</td><td class="n wt-x">${fmtPct(h.rest)}</td><td class="n"><b>${jRs(h.pnl)}</b></td><td class="n wt-x">${jRs(h.no_top)}</td></tr>`;
    $('#jr-hab').innerHTML = (H.bad.length ? `<tr class="wl-sep"><td colspan="7">Costing you</td></tr>${H.bad.map(row).join('')}` : '') + (H.good.length ? `<tr class="wl-sep"><td colspan="7">Earning for you</td></tr>${H.good.map(row).join('')}` : '');
  }
  function renderWhatIf() {
    const W = J.what_if; $('#jr-wi-card').hidden = !W; if (!W) return;
    $('#jr-wi-sub').textContent = `The same ${W.n} closed trades with your own buys, but another way of selling.${W.left_out ? ` ${W.left_out} left out: no price data.` : ''}`;
    $('#jr-wi').innerHTML = W.rows.map((r, i) => `<tr><td style="white-space:normal">${i ? esc(r.name) : `<b>${esc(r.name)}</b>`}</td><td class="n"><b>${jRs(r.pnl)}</b></td><td class="n">${i ? jRs(r.diff) : '–'}</td><td class="n wt-x">${r.win}%</td><td class="n wt-x">${jRs(r.avg_win)} / ${jRs(r.avg_loss)}</td><td class="n wt-x">${r.days}</td>
      <td class="n wt-x">${i ? `${r.better} / ${r.worse}` : '–'}</td><td class="n wt-x">${i ? `${jRs(r.halves[0])} / ${jRs(r.halves[1])}` : '–'}</td><td class="n wt-x">${jRs(r.no_top)}</td></tr>`).join('');
    const op = W.rows.filter(r => r.open).map(r => r.open), good = W.rows.slice(1).filter(r => r.diff > 0 && r.halves.every(x => x > 0));
    $('#jr-wi-note').innerHTML = `${good.length ? `Better in both halves of your trades: <b>${good.map(r => esc(r.name)).join('</b>, <b>')}</b>.` : '<b>No rule was better in both halves of your trades</b>, so none is a safe change yet.'} `
      + `Uses daily prices, so it can't see the order of moves within a day. Longer holds also need more money at once${op.length ? `, and up to ${Math.max(...op)} trades would still be open (valued at the last close)` : ''}.`;
  }
  // ---- equity curve. Days are positions in J.equity.points; the period starts at jrE.k and is measured from the close before it.
  let jrPct = localStorage.getItem('jr_unit') === 'pct', jrSel = null, jrE = null;
  const jPc = (x) => { const v = x == null ? null : Math.round(x * 10) / 10 || 0; return v == null ? '<span class="dim">–</span>' : `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted'}">${v > 0 ? '+' : ''}${v.toFixed(1)}%</span>`; };
  const jBoth = (v) => `${jRs(v)} ₹${J.capital ? ` <span class="dim">(</span>${jPc(v / J.capital * 100)}<span class="dim">)</span>` : ''}`;
  // Your profit and the index's own return from day i to day j, both days included.
  function jrSpan(i, j, name) {
    const Q = J.equity, c = Q.closes[name], rs = Q.points[j][1] - (i ? Q.points[i - 1][1] : 0);
    return { rs, pct: J.capital ? rs / J.capital * 100 : null, ix: c ? (c[j] / c[Math.max(i - 1, 0)] - 1) * 100 : null };
  }
  function renderEquity() {
    if (!J || !J.periods || jrSec !== 'results' || !$('#p-journal').classList.contains('on')) return;
    renderEquity.done = J;
    if (!J.equity.closes) { $('#jr-eq').innerHTML = '<p class="empty">The desk server is still the old one. Close its black window (see the taskbar), then run start_desk.bat again.</p>'; return; }
    const Q = J.equity, all = Q.points, first = all.findIndex(x => x[0] >= jrP().start), k = first < 0 ? all.length : first, base = k > 0 ? all[k - 1][1] : 0, cap = J.capital, pct = jrPct && !!cap, u = pct ? 100 / cap : 1;
    const P = all.slice(k).map(([d, v]) => [d, v - base]), last = P.length - 1;
    let top = 0; const F = P.map(([d, v]) => { top = Math.max(top, v); return [d, v - top]; }), low = F.reduce((a, x, i) => x[1] < F[a][1] ? i : a, 0), fall = F.length ? F[low][1] : 0;
    let peak = low; while (peak > 0 && F[peak - 1][1] < 0) peak--;
    jrE = { k, n: P.length, worst: fall ? [k + peak, k + low] : null };
    $('#jr-maxdd').innerHTML = fall ? jRs(fall) + (cap ? ` <span class="dim">${(-fall / cap * 100).toFixed(1)}%</span>` : '') : '0';
    $('#jr-worst').disabled = !fall;
    $$('#jr-unit button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'pct') === pct));
    // With your capital known the dashed line is the index held all along; without it, the same money on the same days.
    const names = Object.keys(Q.closes), on = names.includes(jrVs), C = on && Q.closes[jrVs], M = on && J.bench[jrVs], c0 = C && C[Math.max(k - 1, 0)], m0 = M && k > 0 ? M[k - 1] : 0;
    const I = on && P.map(([d], i) => [d, cap ? (C[k + i] / c0 - 1) * cap : M[k + i] - m0]), same = on && last >= 0 ? M[k + last] - m0 : null;
    $('#jr-vs').innerHTML = `<span class="dim">vs</span>${names.map(n => `<button class="jc-chip ${n === jrVs ? 'on' : ''}" data-v="${esc(n)}">${esc(n)}</button>`).join('')}`;
    const z = on && cap && last >= 0 ? jrSpan(k, k + last, jrVs) : null, gap = z && z.pct - z.ix;
    $('#jr-beat').innerHTML = z ? `<span>You <b>${jPc(z.pct)}</b></span><span>${esc(jrVs)} <b>${jPc(z.ix)}</b></span><span>${gap >= 0 ? 'Ahead by' : 'Behind by'} <b class="${gap >= 0 ? 'pos' : 'neg'}">${Math.abs(gap).toFixed(1)}%</b></span>` : on ? '<span class="dim">Fill <b style="font-size:13px">My capital</b> in the ☰ menu to compare in %.</span>' : '';
    $('#jr-vs-note').innerHTML = (cap ? ` % is of your capital of ₹${fmtInt(cap)}, taken as the same throughout.` : '') + (on && cap ? ` Dashed line: the whole capital kept in ${esc(jrVs)} from the start of the period.` : on ? ` Dashed line: the same money in ${esc(jrVs)} on the same days, without charges.` : '');
    const val = (v) => pct ? jPc(v * u) : `${jRs(v)} ₹`, day = (i) => P[i][1] - (i ? P[i - 1][1] : 0);
    const say = (i) => { $('#jr-eq-note').innerHTML = i < 0 ? '' : jrDaily ? `${jYear(P[i][0])}: ${val(day(i))} that day` : `${jYear(P[i][0])}: <i class="jr-key"></i>You ${val(P[i][1])}${I ? ` &nbsp;<i class="jr-key ix"></i>${esc(jrVs)} ${val(I[i][1])}` : ''}`; };
    say(last);
    renderBeats(same, last >= 0 ? P[last][1] : 0);
    if (jrSel && jrSel[0] < k) jrSel = null;
    const sc = (a) => a && a.map(([d, v]) => [d, v * u]);
    TradeChart.equity($('#jr-eq'), $('#jr-dd'), sc(P), sc(F), (d) => say(d ? P.findIndex(x => x[0] === d) : last), sc(I), jrDaily,
      { fmt: pct ? (v) => v.toFixed(1) + '%' : (v) => Math.round(v).toLocaleString('en-IN'), phase: Q.phase.slice(k), onPick: (a, b) => jrPickDays(k + a, k + b) })
      .then(() => jrMark()).catch(e => { $('#jr-eq').innerHTML = `<p class="empty">${esc(e.message)}</p>`; });
    renderDays();
  }
  // Did you beat the index? Every period against the chosen index, and how many months you were ahead.
  function renderBeats(same, mine) {
    const box = $('#jr-beats'), Q = J.equity, N = Q.points.length; box.innerHTML = '';
    if (!J.capital || !Q.closes[jrVs]) return;
    const rows = Object.entries(J.periods).map(([name, p]) => { const i = Q.points.findIndex(x => x[0] >= p.start); return i < 0 ? null : [name, jrSpan(i, N - 1, jrVs)]; }).filter(Boolean);
    const months = {}; Q.points.forEach(([d], i) => { (months[d.slice(0, 7)] ??= [i, i])[1] = i; });
    const M = Object.values(months).map(([i, j]) => jrSpan(i, j, jrVs)), won = M.filter(x => x.pct > x.ix).length;
    box.innerHTML = `<h2 style="margin-top:18px">Did you beat ${esc(jrVs)}?</h2><div class="tbl-wrap"><table class="wt-tbl"><thead><tr><th></th><th class="n">You ₹</th><th class="n">You %</th><th class="n">${esc(jrVs)}</th><th class="n">Difference</th></tr></thead><tbody>${rows.map(([name, x]) => `<tr><td>${name}</td><td class="n">${jRs(x.rs)}</td><td class="n">${jPc(x.pct)}</td><td class="n">${jPc(x.ix)}</td><td class="n"><b>${jPc(x.pct - x.ix)}</b></td></tr>`).join('')}</tbody></table></div>`
      + `<p class="sub" style="margin-top:8px">You were ahead in <b>${won} of ${M.length}</b> months.${same == null ? '' : ` Only the money you really used, put in ${esc(jrVs)} on the same days, would have made ${jRs(same)} ₹ in this period. You made ${jRs(mine)} ₹.`}</p>`;
  }
  const jrMark = () => TradeChart.mark(jrSel && jrE ? [jrSel[0] - jrE.k, jrSel[1] - jrE.k] : null);
  function jrPickDays(i, j) { jrSel = [i, j]; jrMark(); renderDays(); }
  // The trades behind the chosen day or days.
  function renderDays() {
    const box = $('#jr-day'); box.hidden = !jrSel; if (!jrSel) { box.innerHTML = ''; return; }
    const [i, j] = jrSel, Q = J.equity, d0 = Q.points[i][0], d1 = Q.points[j][0], one = i === j, sum = new Map(), T = new Map(J.trades.map(t => [t.id, t]));
    for (let n = i; n <= j; n++) for (const [x, v] of Q.days[n]) sum.set(Q.ids[x], (sum.get(Q.ids[x]) || 0) + v);
    const L = [...sum].map(([id, v]) => ({ t: T.get(id), v })).filter(x => x.t && x.v), x = jrSpan(i, j, jrVs), inn = (d) => d && d >= d0 && d <= d1, PN = { n: 'Normal size', s: 'Play small', c: 'Stay in cash' };
    const legs = (t, side) => t.legs.some(l => l[0] === side && inn(l[1])), tag = (t) => [legs(t, 'b') ? 'bought' : '', inn(t.exit) ? 'sold' : legs(t, 's') ? 'sold part' : ''].filter(Boolean).join(', ') || 'held';
    const line = ({ t, v }) => `<button class="jr-dr" data-id="${esc(t.id)}"><b>${esc(t.s)}</b><span class="dim">${tag(t)}</span><span class="sp"></span>${jRs(v)} ₹</button>`, list = (a) => a.slice(0, 6).map(line).join('') + (a.length > 6 ? `<details><summary class="dim" style="padding:6px 2px;font-size:12px;cursor:pointer">${a.length - 6} more: ${jRs(a.slice(6).reduce((s, y) => s + y.v, 0))} ₹</summary>${a.slice(6).map(line).join('')}</details>` : '') || '<div class="dim" style="padding:6px 2px;font-size:13px">None</div>';
    const up = L.filter(y => y.v > 0).sort((a, b) => b.v - a.v), dn = L.filter(y => y.v < 0).sort((a, b) => a.v - b.v), closed = J.trades.filter(t => inn(t.exit)), won = closed.filter(t => t.pnl > 0).length, bought = J.trades.filter(t => inn(t.bought)).length;
    const cnt = { n: 0, s: 0, c: 0 }; for (const c of Q.phase.slice(i, j + 1)) if (c in cnt) cnt[c]++;
    const mk = one ? (PN[Q.phase[i]] || 'not known') : Object.keys(PN).filter(c => cnt[c]).map(c => `${PN[c]} ${cnt[c]} day${cnt[c] > 1 ? 's' : ''}`).join(', ') || 'not known';
    box.innerHTML = `<h3><span>${one ? jYear(d0) : `${jYear(d0)} to ${jYear(d1)} <span class="dim">${j - i + 1} days</span>`}: ${jBoth(x.rs)}</span><span class="sp"></span>${one ? `<button class="btn" data-go="-1" ${i <= jrE.k ? 'disabled' : ''} aria-label="Day before">‹</button><button class="btn" data-go="1" ${i >= Q.points.length - 1 ? 'disabled' : ''} aria-label="Next day">›</button>` : ''}<button class="btn" data-x aria-label="Close">✕</button></h3>`
      + `<p>${x.ix != null ? `${esc(jrVs)} ${jPc(x.ix)} · ` : ''}Market: <b>${mk}</b> · ${bought} new trade${bought === 1 ? '' : 's'}, ${closed.length} closed${closed.length ? `, ${won} won (${Math.round(won / closed.length * 100)}%)` : ''}</p>`
      + `<div class="jr-two"><div><h4>Made money</h4>${list(up)}</div><div><h4>Lost money</h4>${list(dn)}</div></div>`;
  }
  window.addEventListener('hashchange', () => { if (location.hash === '#journal' && J && renderEquity.done !== J) setTimeout(renderEquity); });
  function renderJournalRows() {
    const T = jrList(), M = jrAll ? T : T.slice(0, 50);
    $('#jr-count').textContent = `${T.length} trade${T.length === 1 ? '' : 's'}`;
    $('#jr-clear').hidden = !jrPick; $('#jr-clear').textContent = jrPick ? `${jrPick.name} ✕` : '';
    $('#jr-all').hidden = M.length === T.length; $('#jr-all').textContent = `Show all ${T.length}`;
    $('#jr-rows').innerHTML = M.map(t => `<tr class="jr-row" data-id="${esc(t.id)}"><td><b>${esc(t.s)}</b>${t.exit ? '' : ' <span class="tag t">open</span>'}</td><td class="mono">${jYear(t.bought)}</td><td class="mono wt-x">${t.exit ? jYear(t.exit) : '–'}</td><td class="wt-x">${t.my_setup ? `<span class="tag">${esc(t.my_setup)}</span>` : '<span class="dim">–</span>'}</td><td>${t.grade ? `<span class="tag">${t.grade}</span>` : '<span class="dim">–</span>'}</td><td class="n">${t.stop == null ? '<span class="dim">no SL</span>' : jR(t.R)}</td><td class="n"><b>${jRs(t.pnl)}</b></td><td class="n wt-x">${fmtPct(t.pct)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No trades here.</td></tr>';
  }
  function renderJournalGroup() {
    $('#jr-group').innerHTML = jrP().by[jrBy].map(g => `<tr><td>${esc(g.name)}${g.open ? ` <span class="dim">+${g.open} open</span>` : ''}</td><td class="n">${g.n}</td><td class="n">${g.n ? Math.round(g.wins / g.n * 100) + '%' : '–'}</td><td class="n">${jR(g.avgR)}${g.nR && g.nR < g.n ? ` <span class="dim">(${g.nR})</span>` : ''}</td><td class="n">${jRs(g.pnl)}</td><td class="n wt-x">${fmtInt(g.size)}</td></tr>`).join('');
  }

  // Themes page: the themes with the stocks to look at, then your TradingView sheet (sector > industry). Right: the stocks of the row you clicked.
  let tbPer = '1M', tbSel = null, tbAll = false;
  const TBP = ['1W', '1M', '3M'], tbOpen = new Set(JSON.parse(localStorage.getItem('tb_open') || '[]')), tbKey = (t) => kindOf(t) + '|' + t.name;
  // One-column screens show the stocks below the list, so go there after a tap.
  const tbJump = () => { if (matchMedia('(max-width: 1200px)').matches) $('#tb-detail').scrollIntoView({ block: 'start' }); };
  function tbShow(name, kind) {
    const t = [...TB(), ...SECS()].find(x => x.name === name && (!kind || kindOf(x) === kind)); if (!t) return;
    tbSel = tbKey(t); $('#tb-find').value = ''; if (t.sector) tbOpen.add(t.sector); if (kindOf(t) === 'Theme' && THEMES(tbPer).indexOf(t) > 4) tbAll = true; renderThemeBoard();
  }
  function initThemeBoard() {
    if (!TB().length) { $('#p-groups').innerHTML = '<div class="card"><h2>Themes</h2><p class="empty">No theme data yet.</p></div>'; return; }
    $('#tb-find').oninput = renderThemeBoard;
    $('.tb-list').onclick = (e) => {
      const h = e.target.closest('th[data-per]'), r = e.target.closest('tr[data-k]');
      if (h) { tbPer = h.dataset.per; renderThemeBoard(); }
      else if (e.target.closest('#tb-more')) { tbAll = !tbAll; renderThemeBoard(); }
      else if (r) {
        tbSel = r.dataset.k; const s = r.dataset.sec;
        if (s) { tbOpen.has(s) ? tbOpen.delete(s) : tbOpen.add(s); localStorage.setItem('tb_open', JSON.stringify([...tbOpen])); }
        renderThemeBoard(); if (!s) tbJump();
      }
    };
    const todo = D.themes_board.todo || [];
    $('#tb-todo').innerHTML = todo.length ? `<b class="warn">New, not in an industry yet (${todo.length})</b>: ${todo.slice(0, 15).map(x => symLink(x.s)).join(', ')}${todo.length > 15 ? ' …' : ''}` : '';
    window.addEventListener('hashchange', () => { if (location.hash === '#groups') renderThemeBoard(); });
    renderThemeBoard();
  }
  function renderThemeBoard() {
    const q = ($('#tb-find').value || '').trim().toUpperCase(), med = (t) => t.per[tbPer].med ?? -999, byMed = (a, b) => med(b) - med(a);
    const hit = (t) => !q || t.name.toUpperCase().includes(q) || t.members.some(m => m.s.includes(q) || (m.name || '').toUpperCase().includes(q));
    const T = THEMES(tbPer).filter(hit), I = TB().filter(t => kindOf(t) === 'Industry'), S = SECS().map(s => ({ s, L: I.filter(t => t.sector === s.name && (hit(t) || s.name.toUpperCase().includes(q))).sort(byMed) })).filter(x => x.L.length).sort((a, b) => byMed(a.s, b.s));
    const isOpen = (s) => !!q || tbOpen.has(s.name), shown = [...T, ...S.flatMap(x => [x.s, ...x.L])];
    if (!shown.some(t => tbKey(t) === tbSel)) tbSel = shown.length ? tbKey(q && S.length && !T.length ? S[0].L[0] : shown[0]) : null;
    const nums = (t) => TBP.map(k => `<td class="n">${t.per[k].med == null ? '–' : fmtPct(Math.round(t.per[k].med * 10) / 10 || 0)}</td>`).join(''), head = (a) => `<thead><tr>${a}${TBP.map(k => `<th class="n ${k === tbPer ? 'on' : ''}" data-per="${k}" title="Sort by ${k}">${k}${k === tbPer ? ' ▾' : ''}</th>`).join('')}</tr></thead>`;
    const row = (t, cls, name, extra = '') => `<tr class="${cls} ${tbKey(t) === tbSel ? 'sel' : ''}" data-k="${esc(tbKey(t))}" ${kindOf(t) === 'Sector' ? `data-sec="${esc(t.name)}"` : ''}>${name}${extra}${nums(t)}</tr>`;
    const none = '<tr><td class="empty" colspan="5">Nothing matches.</td></tr>', picks = (t) => t.picks.map(p => esc(p.s)).join(', ') || '–';
    $('#tb-themes').innerHTML = `<table class="tr-table">${head('<th>Theme</th><th class="tr-pk">Stocks to look at</th>')}<tbody>${(q || tbAll ? T : T.slice(0, 5)).map(t => row(t, '', `<td><b>${esc(shortName(t.name))}</b><div class="tr-sub">${picks(t)}</div></td>`, `<td class="tr-pk dim">${picks(t)}</td>`)).join('') || none}</tbody></table>`
      + (!q && T.length > 5 ? `<button class="btn" id="tb-more" style="margin-top:8px">${tbAll ? 'Show the top 5' : `Show all ${T.length} themes`}</button>` : '');
    $('#tb-secs').innerHTML = `<table class="tr-table">${head('<th>Sector and industry</th>')}<tbody>${S.map(({ s, L }) => row(s, 'tr-sec', `<td><i>${isOpen(s) ? '▾' : '▸'}</i>${esc(s.name)}</td>`) + (isOpen(s) ? L.map(t => row(t, 'tr-ind', `<td>${esc(t.name)}</td>`)).join('') : '')).join('') || none}</tbody></table>`;
    renderThemeDetail(shown.find(t => tbKey(t) === tbSel), q);
  }
  function renderThemeDetail(t, q) {
    const el = $('#tb-detail'); if (!t) { el.innerHTML = '<p class="empty">Nothing matches.</p>'; return; }
    el.scrollTop = 0;
    el.innerHTML = `<h2>${esc(t.name)} <span class="dim">${t.members.length} stocks</span><span class="sp"></span><button class="btn tb-back" id="tb-back">↑ List</button><button class="btn" id="tb-copy">Copy TV</button></h2>
      <div class="tbl-wrap"><table><thead><tr><th></th><th>Stock</th><th class="n">RS</th>${TBP.map(k => `<th class="n">${k}</th>`).join('')}<th>Setup</th></tr></thead><tbody>
      ${t.members.map(m => `<tr class="${q && (m.s.includes(q) || (m.name || '').toUpperCase().includes(q)) ? 'sel' : ''}"><td>${star(m.s)}</td><td title="${esc(m.name || '')}">${symLink(m.s)}</td><td class="n">${rsTag(m.rs)}</td>
        ${TBP.map(k => `<td class="n">${fmtPct(m[k.toLowerCase()])}</td>`).join('')}<td>${tagHtml(m.tags)}</td></tr>`).join('')}
      </tbody></table></div>`;
    $('#tb-back').onclick = () => $('.tb-list').scrollIntoView({ block: 'start' });
    $('#tb-copy').onclick = () => copy(tvList(t.members.map(m => m.s)), t.name);
  }

  function renderSectorIdx() {
    $('#sector-idx').innerHTML = D.sectors.map(s => {
      const mv = s.was == null ? '' : s.was > s.rank ? `<span class="mv pos">▲${s.was - s.rank}</span>` : s.was < s.rank ? `<span class="mv neg">▼${s.rank - s.was}</span>` : '';
      return `<tr><td class="n">${s.rank}</td><td>${esc(s.name)} ${mv}</td><td class="n"><b>${s.score}</b></td><td class="n">${fmtPct(s.d1)}</td><td class="n">${fmtPct(s.w1)}</td><td class="n">${fmtPct(s.m1)}</td><td class="n">${fmtPct(s.m3)}</td><td class="n">${fmtPct(s.y1)}</td><td class="n">${s.under == null ? '–' : s.under.toFixed(1) + '%'}</td></tr>`;
    }).join('');
  }

  let rrgTf = 'weekly', rrgSet = 'top';
  function renderRRG() {
    const R = D.rotation, all = R[rrgTf] || [];
    let items = all;
    if (rrgSet === 'top') items = [...all].sort((a, b) => b.x - a.x).slice(0, 8);
    $('#rrg-sub').textContent = `${rrgTf === 'weekly' ? 'Weekly' : 'Daily'} RS-Ratio and RS-Momentum against the ${R.bench} as of ${R[rrgTf + '_asof'] || ''}. Sectors usually turn clockwise: Improving → Leading → Weakening → Lagging. Tails show the last few ${rrgTf === 'weekly' ? 'weeks' : 'days'}.`;
    const W = 640, H = 480, P = 36;
    const xs = items.flatMap(i => i.tail.map(t => t[0])), ys = items.flatMap(i => i.tail.map(t => t[1]));
    const bounds = (arr) => { let lo = Math.min(100, ...arr), hi = Math.max(100, ...arr); const pad = Math.max(0.6, (hi - lo) * 0.08); return [lo - pad, hi + pad]; };
    const [x0, x1] = bounds(xs), [y0, y1] = bounds(ys);
    const X = (v) => P + (v - x0) / (x1 - x0) * (W - 2 * P), Y = (v) => H - P - (v - y0) / (y1 - y0) * (H - 2 * P);
    const qc = { Leading: 'var(--pos)', Weakening: 'var(--warn)', Lagging: 'var(--neg)', Improving: '#5b8def' };
    const palette = ['#3fb6a8', '#e3a33b', '#d16ba5', '#5b8def', '#9fbf3b', '#e0663f', '#8f7ae5', '#47b5e8', '#c9a227', '#6fcf97'];
    let svg = `<rect x="${X(100)}" y="${P}" width="${W - P - X(100)}" height="${Y(100) - P}" fill="var(--pos)" opacity=".06"/>
      <rect x="${X(100)}" y="${Y(100)}" width="${W - P - X(100)}" height="${H - P - Y(100)}" fill="var(--warn)" opacity=".06"/>
      <rect x="${P}" y="${Y(100)}" width="${X(100) - P}" height="${H - P - Y(100)}" fill="var(--neg)" opacity=".06"/>
      <rect x="${P}" y="${P}" width="${X(100) - P}" height="${Y(100) - P}" fill="#5b8def" opacity=".06"/>
      <line x1="${X(100)}" x2="${X(100)}" y1="${P}" y2="${H - P}" stroke="var(--line)"/><line x1="${P}" x2="${W - P}" y1="${Y(100)}" y2="${Y(100)}" stroke="var(--line)"/>
      <text class="ql" x="${W - P - 6}" y="${P + 14}" text-anchor="end" style="fill:var(--pos)">Leading</text>
      <text class="ql" x="${W - P - 6}" y="${H - P - 8}" text-anchor="end" style="fill:var(--warn)">Weakening</text>
      <text class="ql" x="${P + 6}" y="${H - P - 8}" style="fill:var(--neg)">Lagging</text>
      <text class="ql" x="${P + 6}" y="${P + 14}" style="fill:#5b8def">Improving</text>
      <text x="${W / 2}" y="${H - 8}" text-anchor="middle">RS-Ratio →</text><text x="12" y="${H / 2}" transform="rotate(-90 12 ${H / 2})" text-anchor="middle">RS-Momentum →</text>`;
    items.forEach((it, k) => {
      const c = palette[k % palette.length];
      const pts = it.tail.map(t => `${X(t[0]).toFixed(1)},${Y(t[1]).toFixed(1)}`).join(' ');
      svg += `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="1.6" opacity=".75"/>`;
      it.tail.slice(0, -1).forEach(t => { svg += `<circle cx="${X(t[0])}" cy="${Y(t[1])}" r="2" fill="${c}" opacity=".6"/>`; });
      svg += `<circle cx="${X(it.x)}" cy="${Y(it.y)}" r="5" fill="${c}" stroke="var(--panel)" stroke-width="1.5"><title>${esc(it.name)}: ${it.quad} (${it.x}, ${it.y})</title></circle>
        <text x="${X(it.x) + 7}" y="${Y(it.y) - 6}" style="fill:${c};font-weight:600">${esc(it.name)}</text>`;
    });
    $('#rrg').innerHTML = svg;
    const head = (it) => {
      const next = { Improving: 'Leading', Leading: 'Weakening', Weakening: 'Lagging', Lagging: 'Improving' };
      const deeper = (it.quad === 'Leading' && it.dx > 0 && it.dy > 0) || (it.quad === 'Lagging' && it.dx < 0 && it.dy < 0);
      return deeper ? `deeper in ${it.quad}` : `toward ${next[it.quad]}`;
    };
    $('#rrg-table').innerHTML = [...all].sort((a, b) => b.x - a.x).map(it => `<tr><td class="wrap">${esc(it.name)}</td><td style="color:${qc[it.quad]}">${it.quad}</td><td class="n">${it.x.toFixed(2)}</td><td class="n">${it.y.toFixed(2)}</td><td class="muted wrap">${head(it)}</td></tr>`).join('');
  }

  // ------------------------------------------------------------ setups page
  const dsF = { type: '', top: false, hidew: false };
  function setupRowsFiltered() {
    return D.daily_setups.filter(r => (!dsF.type || r.type === dsF.type) && (!dsF.top || r.top) && (!dsF.hidew || !r.weekly_only));
  }
  function renderDaily() {
    const rows = setupRowsFiltered();
    $('#ds-count').textContent = rows.length;
    $('#ds-sub').innerHTML = `Liquid stocks (₹${D.settings.setup_turnover} Cr+/day) with RS ≥ ${D.settings.setup_rs}, above a rising 50-day average.
      <b>Tight</b>: 5-day range under ${6}% near the 10-day average (trigger = 5-day high, stop = 5-day low).
      <b>Pullback</b>: dipped to the 20-day average after a run (trigger = today's high, stop = below the dip). Grouped by theme or industry, top groups first.`;
    const topNames = D.groups.slice(0, D.top_n).map(g => g.name);
    const groups = {};
    rows.forEach(r => {
      const g = r.groups.find(x => topNames.includes(x)) || r.groups[0] || r.ind || 'Other';
      (groups[g] = groups[g] || []).push(r);
    });
    const order = Object.keys(groups).sort((a, b) => {
      const ia = topNames.indexOf(a), ib = topNames.indexOf(b);
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      return groups[b].length - groups[a].length;
    });
    $('#daily-setups').innerHTML = order.map(g => {
      const list = groups[g].sort((a, b) => (b.rs || 0) - (a.rs || 0));
      const isTop = topNames.includes(g), wk = D.weekly_only.includes(g);
      return `<div class="setup-group"><h3>${esc(g)} <span class="pill">${list.length}</span>${isTop ? ' <span class="tag t">top group</span>' : ''}${wk ? ' <span class="tag w">weekly only</span>' : ''}
        <button class="btn" data-copyg="${esc(g)}" style="padding:2px 8px;font-size:11px">Copy</button></h3>
        <div class="tbl-wrap"><table><thead><tr><th></th><th>Stock</th><th>Type</th><th class="n">RS</th><th class="n">Close</th><th class="n">Trigger</th><th class="n">Stop</th><th class="n">Risk</th><th class="n">From high</th><th class="n">₹ Cr/day</th><th></th></tr></thead><tbody>
        ${list.map(r => `<tr><td>${star(r.s)}</td><td>${symLink(r.s)}</td><td><span class="tag ${r.type === 'Tight' ? 't' : ''}">${r.type}</span></td><td class="n">${rsTag(r.rs)}</td>
          <td class="n">${fmtNum(r.c)}</td><td class="n">${fmtNum(r.entry)}</td><td class="n">${fmtNum(r.stop)}</td><td class="n">${r.risk}%</td><td class="n">${fmtPct(r.fh)}</td><td class="n">${fmtInt(r.t)}</td>
          <td><button class="btn" data-size="${esc(r.s)}" style="padding:1px 8px;font-size:11px">Size</button></td></tr>`).join('')}
        </tbody></table></div></div>`;
    }).join('') || '<div class="empty">No setups match these filters.</div>';
    $('#daily-setups').onclick = (e) => {
      const b = e.target.closest('[data-copyg]');
      if (b) return copy(tvList(groups[b.dataset.copyg].map(r => r.s)), b.dataset.copyg);
      const sz = e.target.closest('[data-size]');
      if (sz) { const r = D.daily_setups.find(x => x.s === sz.dataset.size); sizeFrom(r); }
    };
  }
  function renderWeekly() {
    $('#ws-count').textContent = D.weekly_setups.length;
    $('#weekly-setups').innerHTML = D.weekly_setups.map(r => `<tr><td>${star(r.s)}</td><td>${symLink(r.s)}</td><td><span class="tag ${r.type === 'Weekly tight' ? 't' : ''}">${r.type.replace('Weekly ', '')}</span></td>
      <td class="n">${rsTag(r.rs)}</td><td class="n">${fmtNum(r.c)}</td><td class="n">${fmtNum(r.entry)}</td><td class="n">${fmtNum(r.stop)}</td><td class="n">${r.risk}%</td><td class="n">${fmtPct(r.fh)}</td><td class="n">${fmtInt(r.t)}</td>
      <td>${esc(r.groups[0] || r.ind || '')}${r.top ? ' <span class="tag t">top</span>' : ''}</td></tr>`).join('');
  }
  function sizeFrom(r) {
    $('#ps-entry').value = r.entry; $('#ps-stop').value = r.stop;
    location.hash = '#tools'; calcSize();
    setTimeout(() => $('#ps-entry').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    toast(`Position size for ${r.s}`);
  }

  // ------------------------------------------------------------ tools
  function attachAC(input, list, onPick) {
    let sel = -1, hits = [];
    const render = () => {
      const q = input.value.trim().toUpperCase();
      if (!q) { list.hidden = true; return; }
      hits = STOCKS.filter(s => s.s.startsWith(q)).slice(0, 8);
      if (hits.length < 8) hits = hits.concat(STOCKS.filter(s => !s.s.startsWith(q) && (s.n || '').toUpperCase().includes(q)).slice(0, 8 - hits.length));
      sel = hits.length ? 0 : -1;
      list.innerHTML = hits.map((s, i) => `<div data-i="${i}" class="${i === sel ? 'on' : ''}"><b>${esc(s.s)}</b> <span class="muted">${esc(s.n)}</span></div>`).join('');
      list.hidden = !hits.length;
    };
    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (list.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; $$('div', list).forEach((d, i) => d.classList.toggle('on', i === sel)); e.preventDefault(); }
      if (e.key === 'Enter' && sel >= 0) { onPick(hits[sel]); list.hidden = true; e.preventDefault(); }
      if (e.key === 'Escape') list.hidden = true;
    });
    list.addEventListener('mousedown', (e) => { const d = e.target.closest('[data-i]'); if (d) { onPick(hits[+d.dataset.i]); list.hidden = true; } });
    input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 150));
  }

  function newsList(items, fresh = () => false) {
    return items.map(n => `<li class="${fresh(n) ? 'fresh' : ''}"><span class="d">${fmtDate(n.d)}</span><span class="k ${n.k}">${n.k === 'A' ? 'FILING' : 'NEWS'}</span>
      <span>${n.sym ? symLink(n.sym) + ' · ' : ''}${n.tag ? `<span class="tag">${esc(n.tag)}</span> ` : ''}<a href="${esc(n.u)}" target="_blank" rel="noopener">${esc(n.t)}</a>${n.src && n.k === 'N' ? ` <span class="dim">${esc(n.src)}</span>` : ''}</span></li>`).join('');
  }

  function showStock(s) {
    $('#find').value = s.s;
    const grpRanks = s.g.map(n => D.groups.find(g => g.name === n)).filter(Boolean);
    const setup = D.daily_setups.find(r => r.s === s.s) || D.weekly_setups.find(r => r.s === s.s);
    $('#find-out').innerHTML = `<div class="stock-card">
      <h3>${star(s.s)} ${symLink(s.s)} <span class="muted" style="font-size:14px;font-weight:400">${esc(s.n)}</span> <span class="num">₹${fmtNum(s.c)}</span> ${fmtPct(s.d1)}</h3>
      <div class="kv">
        <div><span>RS rating</span><b>${s.rs == null ? '– (illiquid)' : Math.round(s.rs)}</b></div>
        <div><span>From 52W high</span><b>${s.fh == null ? '–' : s.fh + '%'}</b></div>
        <div><span>1W / 1M</span><b>${s.w1 ?? '–'}% / ${s.m1 ?? '–'}%</b></div>
        <div><span>Trend</span><b>${s.up ? 'Uptrend' : 'No uptrend'}</b></div>
        <div><span>Avg turnover</span><b>₹${s.t ?? '–'} Cr</b></div>
        <div><span>Setup today</span><b>${setup ? esc(setup.type) + ` · trigger ${fmtNum(setup.entry)} / stop ${fmtNum(setup.stop)}` : 'none'}</b></div>
      </div>
      <p class="sub" style="margin-top:10px">${esc(s.ind || 'No industry yet')}${grpRanks.length ? ' · groups: ' + grpRanks.map(g => `${esc(g.name)} (#${g.rank})`).join(', ') : ''}</p>
      <div class="btns"><button class="btn pri" data-chart="${esc(s.s)}">Open chart</button>
        <button class="btn" id="find-hold">Add to holdings</button>${setup ? `<button class="btn" id="find-size">Position size</button>` : ''}</div>
      ${(NEWS[s.s] || []).length ? `<ul class="news-list">${newsList(NEWS[s.s].slice(0, 8))}</ul>` : '<p class="empty">No recent filings or cached headlines.</p>'}
    </div>`;
    $('#find-hold').onclick = () => { addHolding(s.s, null, null); };
    if (setup) $('#find-size').onclick = () => sizeFrom(setup);
  }

  function renderWatch() {
    const rows = S.watch.map(s => BY[s] || { s });
    $('#wl').innerHTML = rows.map(s => `<tr><td>${star(s.s)}</td><td>${symLink(s.s)}</td><td class="n">${fmtNum(s.c)}</td><td class="n">${fmtPct(s.d1)}</td><td class="n">${fmtPct(s.w1)}</td>
      <td class="n">${rsTag(s.rs)}</td><td class="n">${fmtPct(s.fh)}</td><td>${s.setup ? `<span class="tag t">${esc(s.setup)}</span>` : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">Your watchlist is empty.</td></tr>';
    $('#copy-wl').onclick = () => copy(tvList(S.watch), 'watchlist');
  }

  function addHolding(sym, qty, avg) {
    sym = String(sym || '').toUpperCase().trim();
    if (!BY[sym]) return toast(`${sym || 'That'} is not an NSE stock in the data`);
    const ex = S.holdings.find(h => h.s === sym);
    if (ex) { if (qty) ex.q = qty; if (avg) ex.a = avg; }
    else S.holdings.push({ s: sym, q: qty || null, a: avg || null, added: new Date().toISOString() });
    save('holdings'); renderHoldings(); toast(`${sym} in holdings`);
  }
  function renderHoldings() {
    let tot = 0, cost = 0;
    $('#holdings').innerHTML = S.holdings.map((h, i) => {
      const s = BY[h.s] || {};
      const pl = h.q && h.a && s.c ? (s.c - h.a) * h.q : null;
      if (pl != null) { tot += pl; cost += h.a * h.q; }
      return `<tr><td>${symLink(h.s)}</td><td class="n">${h.q ?? '–'}</td><td class="n">${h.a ? fmtNum(h.a) : '–'}</td><td class="n">${fmtNum(s.c)}</td><td class="n">${fmtPct(s.d1)}</td>
        <td class="n ${pl > 0 ? 'pos' : pl < 0 ? 'neg' : ''}">${pl == null ? '–' : fmtInt(pl)}</td><td class="n">${pl == null ? '–' : fmtPct((s.c / h.a - 1) * 100)}</td>
        <td class="n">${rsTag(s.rs)}</td><td class="n">${fmtPct(s.fh)}</td><td>${s.up ? '<span class="pos">up</span>' : '<span class="neg">weak</span>'}</td>
        <td><button class="btn" data-rm="${i}" style="padding:1px 8px;font-size:11px">Remove</button></td></tr>`;
    }).join('') + (cost ? `<tr><td colspan="5"><b>Total</b></td><td class="n ${tot >= 0 ? 'pos' : 'neg'}"><b>${fmtInt(tot)}</b></td><td class="n">${fmtPct(tot / cost * 100)}</td><td colspan="4"></td></tr>` : '')
      || '<tr><td colspan="11" class="empty">No holdings yet.</td></tr>';
    $('#holdings').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { S.holdings.splice(+b.dataset.rm, 1); save('holdings'); renderHoldings(); } };
    // news for holdings, newest first; highlight items newer than the last visit
    const seen = S.prefs.news_seen || '';
    const items = S.holdings.flatMap(h => (NEWS[h.s] || []).map(n => ({ ...n, sym: h.s }))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 40);
    const fresh = items.filter(n => n.d > seen).length;
    $('#hold-new').textContent = seen ? `${fresh} new since last visit` : `${items.length} items`;
    $('#hold-news').innerHTML = newsList(items, n => seen && n.d > seen) || '<li class="empty">Add holdings to see their filings and news.</li>';
    if (fresh && seen && Notification?.permission === 'granted') new Notification('Market Desk', { body: `${fresh} new filings/news for your holdings` });
    if (items.length) { S.prefs.news_seen_next = items[0].d; }
  }

  function calcSize() {
    const cap = +$('#ps-cap').value, risk = +$('#ps-risk').value, e = +$('#ps-entry').value, st = +$('#ps-stop').value, mx = +$('#ps-max').value;
    if (!(cap > 0 && risk > 0 && e > 0 && st > 0) || e === st) { $('#ps-out').innerHTML = '<div class="muted">Enter entry and stop.</div>'; return; }
    const perShare = Math.abs(e - st), riskAmt = cap * risk / 100;
    let qty = Math.floor(riskAmt / perShare); let capped = false;
    const maxQty = Math.floor(cap * (mx / 100) / e);
    if (mx > 0 && qty > maxQty) { qty = maxQty; capped = true; }
    const val = qty * e;
    $('#ps-out').innerHTML = `<div><span>Quantity</span><b>${fmtInt(qty)}</b></div><div><span>Position value</span><b>₹${fmtInt(val)}</b></div>
      <div><span>% of capital</span><b>${(val / cap * 100).toFixed(1)}%</b></div><div><span>Risk</span><b>₹${fmtInt(qty * perShare)}</b></div>
      <div><span>Stop distance</span><b>${(perShare / e * 100).toFixed(2)}%</b></div><div><span>2R / 3R target</span><b>${fmtNum(e + 2 * (e - st))} / ${fmtNum(e + 3 * (e - st))}</b></div>
      ${capped ? '<div style="grid-column:1/-1" class="muted">Capped by the max-position limit.</div>' : ''}`;
    S.prefs.ps = { cap, risk, mx }; clearTimeout(calcSize._t); calcSize._t = setTimeout(() => save('prefs'), 800);
  }

  function initTools() {
    attachAC($('#find'), $('#find-ac'), showStock);
    attachAC($('#h-sym'), $('#h-ac'), (s) => { $('#h-sym').value = s.s; $('#h-qty').focus(); });
    $('#h-add').onclick = () => { addHolding($('#h-sym').value, +$('#h-qty').value || null, +$('#h-avg').value || null); $('#h-sym').value = $('#h-qty').value = $('#h-avg').value = ''; };
    if (S.prefs.ps) { $('#ps-cap').value = S.prefs.ps.cap; $('#ps-risk').value = S.prefs.ps.risk; $('#ps-max').value = S.prefs.ps.mx; }
    $$('#p-tools .form-grid input').forEach(i => i.addEventListener('input', calcSize));
    calcSize();
  }

  // ------------------------------------------------------------ routing + controls
  function route() {
    const p = (location.hash || '#market').slice(1).split('/')[0];
    const page = ['market', 'mywl', 'journal', 'satest', 'groups', 'setups', 'ipos', 'tools'].includes(p) && $('#p-' + p) ? p : 'market';
    $$('.page').forEach(s => s.classList.toggle('on', s.id === 'p-' + page));
    $$('#tabs a[data-p]').forEach(a => a.classList.toggle('on', a.dataset.p === page));
    if (page === 'tools' && S.prefs.news_seen_next && S.prefs.news_seen !== S.prefs.news_seen_next) {
      // mark news as seen a little after the holdings page is shown
      clearTimeout(route._t); route._t = setTimeout(() => { S.prefs.news_seen = S.prefs.news_seen_next; save('prefs'); }, 4000);
    }
  }
  function seg(id, cb) {
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', $(id)).forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.v ?? b.dataset.n);
    });
  }

  async function boot() {
    const theme = localStorage.getItem('desk_theme') || 'dark';
    document.documentElement.dataset.theme = theme;
    $('#theme').onclick = toggleTheme;
    $('#chart-dest').value = localStorage.getItem('desk_chart_dest') || 'desk';
    $('#chart-dest').onchange = () => localStorage.setItem('desk_chart_dest', $('#chart-dest').value);
    try {
      [D, STOCKS, NEWS] = await Promise.all(['desk', 'stocks', 'news'].map(n => fetch(`data/${n}.json`, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(n); return r.json(); })));
    } catch (e) {
      document.querySelector('main').innerHTML = `<div class="card"><h2>No data yet</h2><p>Run <code>python desk_build.py</code> in the SA_Bot folder, then reload.</p></div>`;
      return;
    }
    BY = Object.fromEntries(STOCKS.map(s => [s.s, s]));
    await loadUser();
    renderHeader(); renderVerdict(); renderBondeSA(); renderReading(); renderTurning(); initRange(); renderHealth(); renderHighsLows(); renderThemesNow(); renderInPlay(); renderRecord();
    initThemeBoard(); initPrivate();
    renderDaily(); renderWeekly();
    renderWatch(); renderHoldings(); initTools(); initIpos();
    seg('#br-ema', renderBreadth);
    seg('#tn-per', (v) => { tnPer = v; renderThemesNow(); });
    seg('#ds-type', (v) => { dsF.type = v; renderDaily(); });
    $('#ds-top').onchange = (e) => { dsF.top = e.target.checked; renderDaily(); };
    $('#ds-hidew').onchange = (e) => { dsF.hidew = e.target.checked; renderDaily(); };
    $('#copy-daily').onclick = () => copy(tvList(setupRowsFiltered().map(r => r.s)), 'daily setups');
    $('#copy-weekly').onclick = () => copy(tvList(D.weekly_setups.map(r => r.s)), 'weekly setups');
    window.addEventListener('hashchange', route); route();
    if (S.holdings.length && window.Notification && Notification.permission === 'default') {
      $('#hold-new').style.cursor = 'pointer'; $('#hold-new').title = 'Click to allow pop-ups for new filings';
      $('#hold-new').onclick = () => Notification.requestPermission();
    }
  }
  boot();
})();
