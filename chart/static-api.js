/* Static mode for the chart: answers the chart's /api/... calls from pre-built JSON files
   (data/charts/<SYM>.json, data/stocks.json, data/desk.json) and keeps your own data
   (drawings, alerts, watchlists, settings) in this browser. Active only when window.DESK_STATIC is true. */
(() => {
  if (!window.DESK_STATIC) return;
  const DATA = '../data/';
  const realFetch = window.fetch.bind(window);
  const cache = {};
  const getJSON = (path) => (cache[path] = cache[path] || realFetch(DATA + path, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null));
  const ok = (obj) => Promise.resolve(new Response(JSON.stringify(obj), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const notFound = () => Promise.resolve(new Response('{"status":"error"}', { status: 404 }));
  const store = {
    get: (k, d) => { try { const v = JSON.parse(localStorage.getItem('desk_static_' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('desk_static_' + k, JSON.stringify(v)),
  };
  const uid = (p) => p + Date.now() + Math.floor(Math.random() * 1000);

  // ---------------------------------------------------------------- market data
  const chartFile = (sym) => getJSON('charts/' + encodeURIComponent(sym) + '.json');
  async function dailyBars(sym) {
    const f = await chartFile(sym);
    if (!f) return [];
    return f.b.map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5] }));
  }
  function aggregate(bars, keyOf) {
    const out = []; let cur = null, key = null;
    for (const b of bars) {
      const k = keyOf(b.time);
      if (k !== key) { if (cur) out.push(cur); cur = { ...b }; key = k; }
      else { cur.high = Math.max(cur.high, b.high); cur.low = Math.min(cur.low, b.low); cur.close = b.close; cur.volume += b.volume; }
    }
    if (cur) out.push(cur);
    return out;
  }
  const weekKey = (t) => { const d = new Date(t + 'T00:00:00Z'); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
  async function bars(sym, interval) {
    const b = await dailyBars(sym);
    if (interval === '1w' || interval === '1wk') return aggregate(b, weekKey);
    if (interval === '1mo') return aggregate(b, t => t.slice(0, 7)).map(x => ({ ...x, time: x.time.slice(0, 7) + '-01' }));
    if (interval === '1d') return b;
    return [];
  }
  async function stocks() {
    const s = (await getJSON('stocks.json')) || [];
    return s.filter(x => (x.t || 0) >= 0.5).map(r => ({
      symbol: r.s, name: r.n || r.s, exchange: 'NSE', sector: r.ind || '', industry: r.ind || '', current_price: r.c,
      prev_close: r.c && r.d1 != null ? +(r.c / (1 + r.d1 / 100)).toFixed(2) : null, perf_daily: r.d1,
      avg_turnover_cr: r.t, rs_rating: r.rs, setup: r.setup,
    }));
  }
  async function generatedWatchlists() {
    const d = await getJSON('desk.json');
    const lists = {};
    if (!d) return lists;
    const byGroup = (rows) => {
      const groups = {}, out = [], seen = new Set();
      rows.forEach(r => { const g = (r.groups && r.groups[0]) || r.ind || 'Other'; (groups[g] = groups[g] || []).push(r.s); });
      Object.entries(groups).forEach(([g, syms]) => { out.push('### ' + g.toUpperCase()); syms.forEach(s => { if (!seen.has(s)) { out.push(s); seen.add(s); } }); });
      return out;
    };
    lists['Desk · Daily setups'] = byGroup(d.daily_setups || []);
    lists['Desk · Weekly setups'] = byGroup(d.weekly_setups || []);
    const top = [];
    (d.groups || []).slice(0, d.top_n || 7).forEach(g => { top.push('### ' + g.name.toUpperCase()); (g.strongest || []).forEach(m => top.push(m.s)); });
    lists['Desk · Top groups'] = top;
    lists['Desk · Stocks in play'] = ((d.sa || {}).in_play || []).map(x => x.s);
    return lists;
  }
  async function rsLine(sym) {
    const [b, bench] = await Promise.all([dailyBars(sym), getJSON('charts/_BENCH.json')]);
    if (!b.length || !bench) return { status: 'ok', rs_line: [] };
    const bm = Object.fromEntries(bench.b.map(r => [r[0], r[1]]));
    let pts = b.filter(x => bm[x.time]).map(x => ({ time: x.time, value: x.close / bm[x.time] }));
    if (!pts.length) return { status: 'ok', rs_line: [] };
    const k = pts[0].value; pts = pts.map(p => ({ time: p.time, value: +(p.value / k).toFixed(4) }));
    const dots = []; let hi = -Infinity;
    pts.forEach((p, i) => { if (i >= 60 && p.value >= hi) dots.push(p.time); hi = Math.max(hi, p.value); });
    return { status: 'ok', rs_line: pts, blue_dot_dates: dots };
  }

  // ---------------------------------------------------------------- user data in this browser
  function checkAlerts(alerts, stockList) {
    const px = Object.fromEntries(stockList.map(s => [s.symbol, s.current_price]));
    alerts.forEach(a => {
      if (a.triggered) return;
      const c = px[String(a.symbol || '').toUpperCase()], tgt = a.target_price ?? a.targetPrice ?? a.price;
      if (c == null || tgt == null) return;
      const cond = String(a.condition || 'above').toLowerCase();
      if ((cond.startsWith('above') && c >= +tgt) || (cond.startsWith('below') && c <= +tgt)) Object.assign(a, { triggered: true, status: 'triggered', triggerPrice: c });
    });
    return alerts;
  }

  async function route(method, path, q, body) {
    const p = path.split('/').filter(Boolean).slice(1).map(decodeURIComponent);
    const head = p[0] || '', sym = (p[p.length - 1] || '').toUpperCase();
    switch (head) {
      case 'stocks': return { status: 'ok', stocks: await stocks() };
      case 'search_symbols': {
        const needle = (q.get('q') || '').toUpperCase().trim(), all = await stocks();
        let hits = all.filter(s => s.symbol.startsWith(needle));
        hits = hits.concat(all.filter(s => !s.symbol.startsWith(needle) && s.name.toUpperCase().includes(needle)));
        return hits.slice(0, 8).map(s => ({ symbol: s.symbol, name: s.name, exchange: 'NSE' }));
      }
      case 'chart_data':
        if (p[1] === 'batch') {
          const charts = {};
          for (const s of (body.symbols || []).slice(0, 15)) charts[s.toUpperCase()] = await dailyBars(s.toUpperCase());
          return { status: 'ok', charts };
        }
        return { status: 'ok', interval: q.get('interval') || '1d', data: await bars(sym, q.get('interval') || '1d') };
      case 'chart_events': {
        const s = ((await getJSON('stocks.json')) || []).find(x => x.s === sym) || {};
        return { status: 'ok', sector: s.ind || '', industry: s.ind || '', earnings: [], circuit_history: [], upcoming_circuit: null };
      }
      case 'chart_catalysts':
        if (p[1] === 'batch') {
          const items = [];
          for (const s of (body.symbols || []).slice(0, 40)) {
            const f = await chartFile(s.toUpperCase());
            ((f && f.c) || []).slice(-3).forEach(c => items.push({ ...c, symbol: s.toUpperCase() }));
          }
          items.sort((a, b) => b.event_date.localeCompare(a.event_date));
          return { status: 'ok', items };
        }
        return { status: 'ok', catalysts: ((await chartFile(sym)) || {}).c || [] };
      case 'chart_rs': return rsLine(sym);
      case 'chart_compare': return { status: 'ok', data: (await dailyBars(sym)).map(b => ({ time: b.time, value: b.close })) };
      case 'calendar': return (await getJSON('holidays.json')) || { holidays: [], is_today_holiday: false };
      case 'watchlists': {
        if (method === 'POST') {
          const wl = body.watchlists || body;
          if (wl && typeof wl === 'object') store.set('watchlists', Object.fromEntries(Object.entries(wl).filter(([k]) => !k.startsWith('Desk · '))));
        }
        const mine = store.get('watchlists', {});
        try { const w = JSON.parse(localStorage.getItem('desk_user') || '{}').watch; if (w) mine['My watchlist'] = w; } catch (e) { }
        return { status: 'ok', watchlists: { ...(await generatedWatchlists()), ...mine } };
      }
      case 'alerts': {
        let alerts = store.get('alerts', []);
        if (p[1] === 'sound') { if (method === 'POST') store.set('sound', body.preset); return { status: 'ok', preset: store.get('sound', 'Crystal') }; }
        if (p[1] === 'delete' || method === 'DELETE') { alerts = alerts.filter(a => a.id !== (body.id || p[1])); store.set('alerts', alerts); return { status: 'ok' }; }
        if (method === 'POST') { const a = { triggered: false, ...body }; a.id = a.id || uid('a'); alerts = alerts.filter(x => x.id !== a.id).concat([a]); store.set('alerts', alerts); return { status: 'ok', alert: a }; }
        alerts = checkAlerts(alerts, await stocks()); store.set('alerts', alerts);
        return { status: 'ok', alerts };
      }
      case 'tvk': {
        const sub = p[1];
        if (sub === 'state') { const st = store.get('state', {}); if (method === 'POST') { Object.assign(st, body); store.set('state', st); } return { status: 'ok', ...st }; }
        if (sub === 'drawings') {
          const all = store.get('drawings', {});
          if (method === 'POST' || method === 'PUT') { const prev = all[sym] || {}; all[sym] = { drawings: body.drawings || [], avwaps: body.avwaps || prev.avwaps || [] }; store.set('drawings', all); }
          const d = all[sym] || {}; return { status: 'ok', drawings: d.drawings || [], avwaps: d.avwaps || [] };
        }
        if (sub === 'trendline_alerts') {
          let tl = store.get('tl_alerts', []);
          if (p.length > 2) {
            const id = p[2];
            if (method === 'DELETE' || body.action === 'delete' || !Object.keys(body).length) tl = tl.filter(a => a.id !== id);
            else tl.forEach(a => { if (a.id === id) Object.assign(a, body); });
            store.set('tl_alerts', tl); return { status: 'ok' };
          }
          if (method === 'POST') { const a = { ...body, id: uid('t'), status: 'active', projected_price: body.p2 }; tl.push(a); store.set('tl_alerts', tl); return { status: 'ok', alert: a }; }
          const want = q.get('status') || 'active';
          return { status: 'ok', alerts: tl.filter(a => (a.status === 'triggered') === (want === 'triggered')) };
        }
        if (sub === 'earnings') return { status: 'ok', upcoming_earnings_days: null };
        if (sub === 'journal') {
          if (body.image_data_url) { const a = document.createElement('a'); a.href = body.image_data_url; a.download = `${body.symbol || 'chart'}.png`; a.click(); }
          return { status: 'ok', path: 'your Downloads folder' };
        }
        return { status: 'ok' };
      }
      default: return null;
    }
  }

  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const u = new URL(url, location.href);
    const idx = u.pathname.indexOf('/api/');
    if (idx < 0 || u.origin !== location.origin) return realFetch(input, init);
    const method = ((init && init.method) || 'GET').toUpperCase();
    let body = {};
    try { body = init && init.body ? JSON.parse(init.body) : {}; } catch (e) { body = {}; }
    return route(method, u.pathname.slice(idx), u.searchParams, body).then(res => res == null ? notFound() : ok(res)).catch(() => notFound());
  };

  // No live prices online: replace the live stream with a quiet stub.
  const RealES = window.EventSource;
  window.EventSource = function (url, cfg) {
    if (String(url).includes('/api/')) return { close() { }, addEventListener() { }, readyState: 1 };
    return new RealES(url, cfg);
  };
})();
