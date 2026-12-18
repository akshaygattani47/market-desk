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
    const t = istNow(), day = t.getDay(), mins = t.getHours() * 60 + t.getMinutes();
    const open = day >= 1 && day <= 5 && mins >= 555 && mins < 930;
    $('#mkt-status').innerHTML = open ? '<b class="pos">●</b> Market open' : 'Market closed';
    const next = new Date(t); next.setHours(19, 0, 0, 0);
    if (t >= next || day === 0 || day === 6) {
      do { next.setDate(next.getDate() + 1); } while (next.getDay() === 0 || next.getDay() === 6);
      next.setHours(19, 0, 0, 0);
    }
    const s = Math.max(0, Math.floor((next - t) / 1000));
    $('#countdown').textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // ------------------------------------------------------------ market page
  function renderRead() {
    const r = D.read, sa = D.sa || {};
    const lab = $('#read-label'); lab.textContent = r.label; lab.className = 'label lv' + r.level;
    $('#read-text').textContent = r.text;
    $('#read-was').textContent = r.was ? `changed from “${r.was}” yesterday` : '';
    $('#sa-view').innerHTML = (sa.view || []).map(l => `<li>${esc(l)}</li>`).join('');
    const st = sa.stats || {};
    const kv = [['Volume indicator', st.vol_indicator?.toFixed(2)], ['Above 10 EMA', st.above10 + '%'], ['Above 20 EMA', st.above20 + '%'],
      ['Above 200 EMA', st.above200 + '%'], ['4% up / down', `${st.adv4} / ${st.dec4}`], ['Breakouts / downs', `${st.breakouts} / ${st.breakdowns}`]];
    $('#sa-stats').innerHTML = kv.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
    if (sa.setups_env?.length) $('#sa-stats').innerHTML += sa.setups_env.map(s => `<div><span>${esc(s.name)}</span><b>${esc(s.verdict)}</b></div>`).join('');
  }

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
      const n = (NEWS[r.s] || [])[0];
      const why = n ? `<span class="tag">${esc(n.tag || (n.k === 'A' ? 'Filing' : 'News'))}</span> <a href="${esc(n.u)}" target="_blank" rel="noopener">${esc(n.t.slice(0, 70))}</a>` : '<span class="dim">no filing or news found</span>';
      return `<tr><td>${star(r.s)} ${symLink(r.s)}</td><td class="n">${fmtPct(r.d1)}</td><td class="n">${r.tx ?? '–'}×</td><td style="white-space:normal">${why}</td></tr>`;
    }).join('');
  }

  function renderRecord() {
    const r = (D.sa?.record || []).filter(x => x.window === 'last 20');
    const all = Object.fromEntries((D.sa?.record || []).filter(x => x.window === 'all').map(x => [x.name, x]));
    $('#record').innerHTML = r.map(x => `<div><span>${esc(x.name)}</span><b>${Math.round(x.hit / x.n * 100)}%</b> <span class="dim" style="display:inline">${x.hit}/${x.n} last 20 · ${all[x.name] ? Math.round(all[x.name].hit / all[x.name].n * 100) + '% all' : ''}</span></div>`).join('') || '<div class="empty">No calls logged yet.</div>';
  }

  // ------------------------------------------------------------ market momentum
  function nextSession(asOf) {
    const d = new Date(asOf + 'T00:00:00');
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' }).toUpperCase();
  }
  const MM_COL = { Weak: 'var(--l0)', Neutral: 'var(--l2)', Improving: '#5b8def', Strong: 'var(--l4)', Deteriorating: 'var(--l1)', Overheated: '#b06be0' };
  function renderMomentum(n) {
    const M = D.mmi; if (!M) return;
    $('#mm-card').hidden = false;
    $('#mm-score').textContent = M.mmi.toFixed(1);
    const ch = M.mmi - M.prev;
    $('#mm-chg').innerHTML = `<span class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(1)}</span> <span class="dim">vs previous session · 5-day trend ${M.dir > 0 ? '+' : ''}${M.dir}</span>`;
    const box = $('#mm-state'); box.style.setProperty('--sc', MM_COL[M.state]);
    box.innerHTML = `<div class="n">${esc(M.state)}</div><div class="d">${esc(M.describe)} · ${M.days_in_state} session${M.days_in_state === 1 ? '' : 's'}${M.prev_state !== M.state ? ` (was ${esc(M.prev_state)})` : ''}</div>`;
    $('#mm-line').textContent = M.line;
    if (M.flat_tomorrow != null) {
      const fd = M.flat_tomorrow - M.mmi;
      $('#mm-flat').innerHTML = `<div>If the market is quiet tomorrow (no 4% movers, prices and volume unchanged), MMI will be about <b class="mono">${M.flat_tomorrow.toFixed(1)}</b> (${fd >= 0 ? '+' : ''}${fd.toFixed(1)}). It needs real breakouts that hold to rise much, and failing ones or 4% drops to fall.</div>`;
    }
    $('#mm-last7').innerHTML = (M.last7 || []).map((r, k, arr) => `<tr class="${k === arr.length - 1 ? 'today' : ''}"><td>${fmtDate(r.date)}</td><td class="n mono"><b>${r.mmi.toFixed(1)}</b></td>
      <td style="color:${MM_COL[r.state] || 'inherit'}">${esc(r.state || '')}</td><td class="n mono">${r.flat == null ? '–' : r.flat.toFixed(1)}</td>
      <td class="n pos">${r.up4}</td><td class="n neg">${r.dn4}</td><td class="n">${r.above20.toFixed(0)}%</td><td class="n">${r.hi52.toFixed(2)}%</td><td class="n">${r.lo52.toFixed(2)}%</td></tr>`).join('');
    const T = M.recent_turn, E = M.evidence;
    if (T) {
      const e = E[T.kind];
      $('#mm-turn').hidden = false;
      $('#mm-turn').innerHTML = T.kind === 'up'
        ? `<b>Breadth turned up on ${fmtDate(T.date)}.</b> In ${e.n20} past turns the Smallcap 250 was higher 20 days later in ${e.up20} (avg ${e.avg20 > 0 ? '+' : ''}${e.avg20}%), with an average worst dip of ${e.worst40}%. Swing setups did not do better than usual after a turn.`
        : `<b>Breadth broke down on ${fmtDate(T.date)}.</b> In ${e.n40} past breakdowns the Smallcap 250 was lower 40 days later in only ${e.up40} — often just a pullback. Watch, don't panic.`;
    } else $('#mm-turn').hidden = true;
    // chart
    const H = M.history, L = H.mmi.length, s0 = Math.max(0, L - n);
    const ys = H.mmi.slice(s0), ds = H.dates.slice(s0), st = H.state.slice(s0), N = ys.length;
    const W = 900, Ht = 260, pl = 6, pr = 40, pt = 12, pb = 24;
    const X = (k) => pl + k / Math.max(1, N - 1) * (W - pl - pr), Y = (v) => pt + (1 - v / 100) * (Ht - pt - pb);
    const bw = (W - pl - pr) / Math.max(1, N - 1);
    let svg = '';
    st.forEach((s, k) => { svg += `<rect x="${X(k) - bw / 2}" width="${bw + 0.5}" y="${pt}" height="${Ht - pt - pb}" fill="${MM_COL[s] || 'transparent'}" opacity=".12"/>`; });
    [35, 55, 75].forEach(v => { svg += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="${W - pr + 4}" y="${Y(v) + 4}">${v}</text>`; });
    svg += `<polyline points="${ys.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--text)" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    (M.turns || []).forEach(t => {
      const k = ds.indexOf(t.date); if (k < 0) return;
      const c = t.kind === 'up' ? 'var(--pos)' : 'var(--neg)';
      svg += `<line x1="${X(k)}" x2="${X(k)}" y1="${pt}" y2="${Ht - pb}" stroke="${c}" stroke-width="1.5" opacity=".8"/><text x="${X(k) + 3}" y="${pt + 11}" style="fill:${c};font-weight:600">${t.kind === 'up' ? '▲ turn up' : '▼ breakdown'}</text>`;
    });
    svg += `<circle cx="${X(N - 1)}" cy="${Y(ys[N - 1])}" r="4" fill="var(--text)"/><text x="${X(N - 1) - 6}" y="${Y(ys[N - 1]) - 8}" text-anchor="end" style="fill:var(--text);font-weight:600">${ys[N - 1].toFixed(0)}</text>`;
    for (let t = 0; t < 6; t++) { const k = Math.round(t / 5 * (N - 1)); svg += `<text x="${X(k)}" y="${Ht - 6}" text-anchor="${t === 0 ? 'start' : t === 5 ? 'end' : 'middle'}">${ds[k].slice(5)}</text>`; }
    $('#mm-chart').innerHTML = svg;
    $('#mm-legend').innerHTML = Object.entries(MM_COL).map(([k, c]) => `<span style="--c:${c}">${k}</span>`).join('') + '<span style="--c:var(--pos)">▲ turned up</span><span style="--c:var(--neg)">▼ broke down</span>';
    $('#mm-parts').innerHTML = M.parts.map(p => `<div class="mm-part"><span>${esc(p.name)}</span>
      <div class="bar"><i style="width:${p.rank}%;background:${p.rank >= 60 ? 'var(--pos)' : p.rank >= 40 ? 'var(--warn)' : 'var(--neg)'}"></i></div><b class="mono">${p.rank}</b></div>`).join('') +
      '<div class="dim" style="font-size:11.5px">Each bar: where today sits versus 2020–2026 (0 = weakest, 100 = strongest).</div>';
    const u = E.up, dn = E.down;
    $('#mm-evidence').innerHTML = `<div class="ev-box"><b class="h pos">▲ When breadth turned up (MMI from below 35 to above 55) — ${u.n} times</b>
        Smallcap 250 higher 20 days later in <b>${u.up20} of ${u.n20}</b>; average move ${u.avg10 > 0 ? '+' : ''}${u.avg10}% / ${u.avg20 > 0 ? '+' : ''}${u.avg20}% / ${u.avg40 > 0 ? '+' : ''}${u.avg40}% after 10 / 20 / 40 days (typical day: +0.9% / +1.8% / +3.9%).
        Swing setups entered in the next 30 sessions: ${u.setups_after > 0 ? '+' : ''}${u.setups_after}R vs ${u.setups_other > 0 ? '+' : ''}${u.setups_other}R at other times — <b>no better</b>.</div>
      <div class="ev-box"><b class="h neg">▼ When breadth broke down (MMI from above 60 to below 40) — ${dn.n} times</b>
        Smallcap 250 lower 40 days later in only <b>${dn.up40} of ${dn.n40}</b>. Not a reliable sell signal; often a pullback inside an uptrend.</div>
      <p class="sub">Read it as what the market is doing. Turning up tends to help the market for 2–4 weeks, but in 2020–2026 it did not decide whether swing setups worked.</p>`;
  }

  function renderHealth() {
    const Hh = D.health; if (!Hh) return;
    $('#hl-card').hidden = false;
    const box = $('#hl-verdict'); box.style.setProperty('--sc', Hh.on ? 'var(--l4)' : 'var(--l0)');
    box.innerHTML = `<div class="n">${Hh.on ? '✅' : '⛔'} ${esc(Hh.verdict)}</div><div class="d">${esc(Hh.detail)}</div>`;
    $('#hl-days').textContent = `${Hh.days_in_state} session${Hh.days_in_state === 1 ? '' : 's'} in this state`;
    const ys = Hh.history.avgR, ds = Hh.history.dates, N = ys.length;
    if (N > 1) {
      const W = 900, Ht = 200, pl = 6, pr = 50, pt = 12, pb = 22;
      const lo = Math.min(-0.3, ...ys), hi = Math.max(0.3, ...ys);
      const X = (k) => pl + k / (N - 1) * (W - pl - pr), Y = (v) => pt + (hi - v) / (hi - lo) * (Ht - pt - pb);
      let svg = `<rect x="${pl}" y="${pt}" width="${W - pl - pr}" height="${Y(0) - pt}" fill="var(--l4)" opacity=".08"/><rect x="${pl}" y="${Y(0)}" width="${W - pl - pr}" height="${Ht - pb - Y(0)}" fill="var(--l0)" opacity=".08"/>`;
      svg += `<line x1="${pl}" x2="${W - pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--text)" stroke-dasharray="4 4" opacity=".6"/><text x="${W - pr + 4}" y="${Y(0) + 4}">0R</text>`;
      svg += `<polyline points="${ys.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--text)" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
      svg += `<circle cx="${X(N - 1)}" cy="${Y(ys[N - 1])}" r="4" fill="var(--text)"/><text x="${X(N - 1) - 6}" y="${Y(ys[N - 1]) - 8}" text-anchor="end" style="fill:var(--text);font-weight:600">${ys[N - 1].toFixed(2)}R</text>`;
      for (let t = 0; t < 5; t++) { const k = Math.round(t / 4 * (N - 1)); svg += `<text x="${X(k)}" y="${Ht - 5}" text-anchor="${t === 0 ? 'start' : t === 4 ? 'end' : 'middle'}">${ds[k].slice(5)}</text>`; }
      svg += `<text x="${pl + 4}" y="${pt + 12}">3-month average R of closed setup trades</text>`;
      $('#hl-chart').innerHTML = svg;
    }
    $('#hl-per').innerHTML = Hh.per_setup.map(r => `<tr><td>${esc(r.setup)}</td><td class="n">${r.n}</td><td class="n ${r.avgR > 0 ? 'pos' : r.avgR < 0 ? 'neg' : ''}">${r.avgR == null ? '–' : (r.avgR > 0 ? '+' : '') + r.avgR.toFixed(2)}</td><td class="n">${r.win ?? '–'}</td><td class="n">${r.total > 0 ? '+' : ''}${r.total}</td><td class="n">${r.open}</td></tr>`).join('');
    const E = Hh.evidence;
    $('#hl-ev').innerHTML = `<table><thead><tr><th>Period</th><th class="n">Always trade</th><th class="n">With the rule</th></tr></thead><tbody>${E.rows.map(r => `<tr><td>${esc(r.period)}</td><td class="n ${r.always >= 0 ? 'pos' : 'neg'}">${r.always > 0 ? '+' : ''}${r.always}R</td><td class="n ${r.rule >= 0 ? 'pos' : 'neg'}">${r.rule > 0 ? '+' : ''}${r.rule}R</td></tr>`).join('')}</tbody></table>
      <p class="sub" style="margin-top:8px">${esc(E.period)}. Worst drawdown ${E.dd.always}R → ${E.dd.rule}R. It protected in both long bear markets (2018–19, 2025–26) but missed the start of the 2017 bull run. R totals assume every signal is taken; use them to compare, not as account returns.</p>`;
  }

  function renderVerdict() {
    const V = D.verdict; if (!V) return;
    $('#vd-card').hidden = false;
    const key = { 'Stay in cash': 'cash', 'Play small': 'small', 'Normal size': 'normal' };
    const icon = { 'Stay in cash': '■', 'Play small': '◆', 'Normal size': '▲' };
    $('#vd-levels').innerHTML = V.levels.map(l => `<div class="${key[l]} ${l === V.verdict ? 'on' : ''}">${icon[l]} ${esc(l)}</div>`).join('');
    $('#vd-reason').textContent = V.reason;
    $('#vd-streak').textContent = `${V.streak} session${V.streak === 1 ? '' : 's'} in a row`;
    $('#vd-strip').innerHTML = V.last.map(x => `<i class="${key[x.verdict]}" title="${fmtDate(x.date)}: ${esc(x.verdict)}"></i>`).join('');
    $('#vd-strip-txt').textContent = Object.entries(V.counts).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(' · ');
    const E = V.evidence;
    $('#vd-ev').innerHTML = `<table style="margin-top:8px"><thead><tr><th>Period</th><th class="n">Always normal size</th><th class="n">Setups rule only</th><th class="n">This verdict</th></tr></thead><tbody>
      ${E.rows.map(r => `<tr><td>${esc(r.period)}</td><td class="n">${esc(r.always)}</td><td class="n">${esc(r.health)}</td><td class="n"><b>${esc(r.verdict)}</b></td></tr>`).join('')}</tbody></table>
      <p class="sub" style="margin-top:6px">${esc(E.note)} Lower drawdown than the setups rule alone in every period; it gives up some profit in strong bull runs (2022–24). A "Size big" level was tested and dropped: it helped only in 2022–24 and hurt badly in 2025–26.</p>`;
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
      <p class="sub" style="margin-top:10px">${esc(s.ind || 'No NSE industry')}${grpRanks.length ? ' · groups: ' + grpRanks.map(g => `${esc(g.name)} (#${g.rank})`).join(', ') : ''}</p>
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

  function renderTrades() {
    const closed = S.trades.filter(t => t.exit != null);
    const r = closed.map(t => (t.side === 'Short' ? t.entry - t.exit : t.exit - t.entry) / Math.abs(t.entry - t.stop));
    const wins = r.filter(x => x > 0);
    $('#t-stats').innerHTML = closed.length ? `<div><span>Closed trades</span><b>${closed.length}</b></div><div><span>Win rate</span><b>${Math.round(wins.length / closed.length * 100)}%</b></div>
      <div><span>Avg R</span><b>${(r.reduce((a, b) => a + b, 0) / r.length).toFixed(2)}</b></div><div><span>Best / worst R</span><b>${Math.max(...r).toFixed(1)} / ${Math.min(...r).toFixed(1)}</b></div>` : '';
    $('#trades').innerHTML = S.trades.map((t, i) => {
      const R = t.exit != null ? (t.side === 'Short' ? t.entry - t.exit : t.exit - t.entry) / Math.abs(t.entry - t.stop) : null;
      const pl = t.exit != null ? (t.side === 'Short' ? t.entry - t.exit : t.exit - t.entry) * t.qty : null;
      return `<tr><td class="mono">${t.date}</td><td>${symLink(t.s)}</td><td>${t.side}</td><td class="n">${fmtNum(t.entry)}</td><td class="n">${fmtNum(t.stop)}</td><td class="n">${t.qty}</td>
        <td class="n">${t.exit != null ? fmtNum(t.exit) : `<button class="btn" data-close="${i}" style="padding:1px 8px;font-size:11px">Close</button>`}</td>
        <td class="n ${R > 0 ? 'pos' : R < 0 ? 'neg' : ''}">${R == null ? '–' : R.toFixed(2)}</td><td class="n ${pl > 0 ? 'pos' : pl < 0 ? 'neg' : ''}">${pl == null ? '–' : fmtInt(pl)}</td>
        <td style="white-space:normal">${esc(t.note || '')}</td><td><button class="btn" data-del="${i}" style="padding:1px 8px;font-size:11px">✕</button></td></tr>`;
    }).reverse().join('') || '<tr><td colspan="11" class="empty">No trades logged.</td></tr>';
    $('#trades').onclick = (e) => {
      const c = e.target.closest('[data-close]'), d = e.target.closest('[data-del]');
      if (c) { const t = S.trades[+c.dataset.close]; const px = prompt(`Exit price for ${t.s}`, BY[t.s]?.c || ''); if (px) { t.exit = +px; t.exit_date = D.as_of; save('trades'); renderTrades(); } }
      if (d && confirm('Delete this trade?')) { S.trades.splice(+d.dataset.del, 1); save('trades'); renderTrades(); }
    };
  }

  function initTools() {
    attachAC($('#find'), $('#find-ac'), showStock);
    attachAC($('#h-sym'), $('#h-ac'), (s) => { $('#h-sym').value = s.s; $('#h-qty').focus(); });
    $('#h-add').onclick = () => { addHolding($('#h-sym').value, +$('#h-qty').value || null, +$('#h-avg').value || null); $('#h-sym').value = $('#h-qty').value = $('#h-avg').value = ''; };
    if (S.prefs.ps) { $('#ps-cap').value = S.prefs.ps.cap; $('#ps-risk').value = S.prefs.ps.risk; $('#ps-max').value = S.prefs.ps.mx; }
    $$('#p-tools .form-grid input').forEach(i => i.addEventListener('input', calcSize));
    calcSize();
    $('#t-add').onclick = () => {
      const t = { date: D.as_of, s: $('#t-sym').value.toUpperCase().trim(), side: $('#t-side').value, entry: +$('#t-entry').value, stop: +$('#t-stop').value,
        qty: +$('#t-qty').value, note: $('#t-setup').value, exit: null };
      if (!t.s || !t.entry || !t.stop || !t.qty) return toast('Fill symbol, entry, stop and qty');
      t.date = new Date().toISOString().slice(0, 10);
      S.trades.push(t); save('trades'); renderTrades();
      ['#t-sym', '#t-entry', '#t-stop', '#t-qty', '#t-setup'].forEach(s => { $(s).value = ''; });
    };
  }

  // ------------------------------------------------------------ routing + controls
  function route() {
    const p = (location.hash || '#market').slice(1).split('/')[0];
    const page = ['market', 'groups', 'setups', 'ipos', 'tools'].includes(p) ? p : 'market';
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
    $('#theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('desk_theme', t); };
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
    renderHeader(); renderVerdict(); renderMomentum(90); renderHealth(); renderRead(); renderHistory(126); renderHighsLows(); renderTopGroups(); renderFlow(); renderInPlay(); renderRecord();
    renderAllGroups(); renderSectorIdx(); renderRRG();
    renderDaily(); renderWeekly();
    renderWatch(); renderHoldings(); renderTrades(); initTools(); initIpos();
    seg('#hist-range', (n) => renderHistory(+n));
    seg('#mm-range', (n) => renderMomentum(+n));
    seg('#rrg-tf', (v) => { rrgTf = v; renderRRG(); });
    seg('#rrg-set', (v) => { rrgSet = v; renderRRG(); });
    seg('#grp-kind', (v) => { grpKind = v; renderAllGroups(); });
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
