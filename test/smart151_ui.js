// item 151: "Any category (game time)" on a finals - in Start next round, the finals hint, the other finals' machines in
// play left out, and nothing saved that would change auto close/start.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const F = require('./fixtures');
const order = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'))).content_scripts.find(c => c.js.includes('src/main.js')).js;
const bundle = order.map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
const q = F.qual; q.status = 'started'; q.playoffsCutoffs = [{ index: 0, value: 8, cumulative: 8, text: 'A FINALS CUTOFF', color: 'green' }, { index: 1, value: 8, cumulative: 16, text: 'B FINALS CUTOFF', color: 'fuchsia' }];
const A = { ...F.finalsA, status: 'started' }, B = { ...F.finalsB, status: 'started' };
const bArena = B.arenas[1];   // "Far Out" in play in B right now
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1300, height: 1000 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('https://api.matchplay.events/**', route => { const u = new URL(route.request().url()), p = u.pathname, json = d => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(d) });
    if (p === '/api/users/profile') return json({ data: F.me }); let m;
    if ((m = p.match(/^\/api\/tournaments\/(\d+)$/))) return json({ data: { 280051: q, 280073: A, 280074: B }[m[1]] });
    if (p === '/api/tournaments/280074/rounds') return json({ data: [{ roundId: 77, index: 0, status: 'started', name: 'Round 1' }] });
    if (p === '/api/tournaments/280074/games') return json({ data: [{ gameId: 1, roundId: 77, set: 0, arenaId: bArena.arenaId, status: 'started', playerIds: [1, 2], resultPositions: [null, null] }, { gameId: 2, roundId: 77, set: 1, arenaId: B.arenas[2].arenaId, status: 'completed', playerIds: [3, 4], resultPositions: [3, 4] }], meta: { last_page: 1 } });
    if (p.match(/\/standings$/)) return json(F.standings); if (p.match(/\/rounds$/)) return json({ data: [] }); if (p.match(/\/games$/)) return json({ data: [], meta: { last_page: 1 } });
    return json({ data: [] }); });
  const HTML = `<!doctype html><html><head><meta charset=utf-8></head><body><main style="padding:24px 40px"><a href="/tournaments/280073/edit">Edit</a><h1>A Finals</h1><div><button>Start next round</button></div></main></body></html>`;
  await page.route('https://app.matchplay.events/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: HTML }));
  await page.goto('https://app.matchplay.events/tournaments/280073/matches');
  await page.evaluate(() => localStorage.setItem('tdp:settings', JSON.stringify({ token: 't' })));
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(5000);
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
  const fin = await page.evaluate(() => !!(TDP.data.D.qual && TDP.data.D.qual.tournamentId === 280051 && TDP.data.D.tid === 280073));
  ok(fin, 'on A Finals (qualifying 280051)');
  const opt = await page.evaluate(async () => {
    const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.innerHTML = '<h2>Start next round</h2><label>Limit arenas to <select id="categoryId"><option value="0">Any category</option><option value="-1">Don\'t draw arenas</option></select></label><button>Start round</button>';
    document.body.appendChild(d); await new Promise(r => setTimeout(r, 400)); TDP.smart.decorate();
    const sel = d.querySelector('select'), has = [...sel.options].map(o => o.value).includes(TDP.smart.VALUE);
    TDP.setVal ? TDP.setVal(sel, TDP.smart.VALUE) : (sel.value = TDP.smart.VALUE); sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 300));
    const hint = (d.querySelector('#tdp-smart-hint') || {}).textContent || '';
    const saved = (TDP.tstate[280073] || {}).smartArenas; d.remove();
    return { has, hint, saved: !!saved, type: TDP.rounds.typeOf(TDP.data.D) };
  });
  ok(opt.has, '151 the option is in Start next round on a finals');
  ok(/haven't played yet in this finals/.test(opt.hint) && /other finals/.test(opt.hint), '151 finals hint: ' + opt.hint.slice(0, 90));
  ok(!opt.saved && opt.type === '', '151 nothing saved: auto close/start stays as it is: ' + JSON.stringify(opt));
  const busy = await page.evaluate(async () => [...await TDP.smart.siblingArenas(TDP.data.D)]);
  ok(busy.length === 1 && busy[0] === 'far out', '151 machines in play in B Finals: ' + JSON.stringify(busy));
  const q2 = await page.evaluate(async () => [...await TDP.smart.siblingArenas({ ...TDP.data.D, tid: 280051, qual: { tournamentId: 280051 } })].length);
  ok(q2 === 0, '151 qualifying: nothing left out');
  console.log('errors', errors); console.log(fails ? `${fails} FAILED` : 'all passed');
  await browser.close(); if (fails) process.exit(1);
})();
