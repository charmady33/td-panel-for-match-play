// items 137-139: a split finals not linked in Match Play gets its players from Add players -> Existing players (by name);
// the "Split qualifying" row under Config (item 140: like Match Play's rows - "No split" / "Split"), the window pre-filled
// from Match Play (same-day names), Save, the window once linked (IDs, names, existing finals, Save).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const order = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'))).content_scripts.find(c => c.js.includes('src/main.js')).js;
const bundle = order.map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
const me = { userId: 22114, name: 'Clark McCoy' };
const P = (id, name) => ({ playerId: id, name, tournamentPlayer: { status: 'active', labels: [] } });
const base = { status: 'completed', type: 'group_matchplay', organizerId: 22114, startLocal: '2026-11-22 16:00:00', startUtc: '2026-11-22T16:00:00Z', arenas: [], banks: [], linkedTournaments: [], playoffsCutoffs: [{ index: 0, value: 2, cumulative: 2, text: 'CUT' }] };
const T501 = { ...base, tournamentId: 501, name: 'Space - Early Group', players: [P(600, 'E1'), P(601, 'E2')] };
const T502 = { ...base, tournamentId: 502, name: 'Space - Late Group', startUtc: '2026-11-22T18:00:00Z', players: [P(700, 'L1'), P(701, 'L2')] };
const T503 = { ...base, tournamentId: 503, name: 'Space - Finals', type: 'group_bracket', status: 'planned', players: [], playoffsCutoffs: [] };
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1300, height: 1000 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('https://api.matchplay.events/**', route => { const u = new URL(route.request().url()), p = u.pathname, json = d => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(d) });
    if (p === '/api/users/profile') return json({ data: me }); let m;
    if (p === '/api/tournaments') return json({ data: [T501, T502, T503] });
    if ((m = p.match(/^\/api\/tournaments\/(\d+)$/))) return json({ data: { 501: T501, 502: T502, 503: T503 }[m[1]] });
    if (p.match(/\/standings$/)) return json([]); if (p.match(/\/rounds$/)) return json({ data: [] }); if (p.match(/\/games$/)) return json({ data: [], meta: { last_page: 1 } });
    return json({ data: [] }); });
  const HTML = `<!doctype html><html><head><meta charset=utf-8></head><body><main style="padding:24px 40px"><a href="/tournaments/501/edit">Edit</a><h1>Space - Early Group</h1><div>Group match play</div>
    <div><nav><a href="/tournaments/501">Overview</a><a href="/tournaments/501/players">Players</a></nav></div>
    <div class="grid gap-4"><dl class=""><dt class="text-sm font-medium text-default">Arena assignment</dt><dd class="mt-1 text-sm text-primary"><button type="button" class="link font-medium">Balanced</button></dd></dl><dl class=""><dt class="text-sm font-medium text-default">Linked arenas</dt><dd class="mt-1 text-sm text-primary"><button type="button" class="link font-medium">Manage tournaments</button></dd></dl></div>
    <div><button id="ap">Add players</button></div></main>
    <template id="tpl"><div role="dialog"><h2>Add players</h2><button>Existing players</button><ul><li><label><input type="checkbox"> E1</label></li><li><label><input type="checkbox"> L1</label></li><li><label><input type="checkbox"> X9</label></li></ul><button id="go">Add 0 players</button><button>Close</button></div></template>
    <script>document.getElementById('ap').onclick = () => { document.body.appendChild(document.getElementById('tpl').content.cloneNode(true)); const d = document.querySelector('[role=dialog]'); const go = d.querySelector('#go');
      d.addEventListener('change', () => { go.textContent = 'Add ' + d.querySelectorAll('input:checked').length + ' players'; }); go.onclick = () => { window.__added = [...d.querySelectorAll('input:checked')].map(c => c.parentElement.textContent.trim()); d.remove(); }; [...d.querySelectorAll('button')].pop().onclick = () => d.remove(); };</script></body></html>`;
  await page.route('https://app.matchplay.events/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: HTML }));
  await page.goto('https://app.matchplay.events/tournaments/501');
  await page.evaluate(() => localStorage.setItem('tdp:settings', JSON.stringify({ token: 't' })));
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(6000);
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
  await page.evaluate(() => { window.__jobs = []; TDP.jobs.start = async (t, s) => { window.__jobs.push({ t, s: s.map(x => x.tid + ':' + x.op + ':' + JSON.stringify(x.args || {})) }); }; });
  const row = () => page.evaluate(() => { const h = document.getElementById('tdp-split-set'); return h ? [h.tagName, h.previousElementSibling && h.previousElementSibling.textContent.includes('Linked arenas'), h.querySelector('dt').className, h.querySelector('button').className, h.textContent].join(' | ') : null; });
  const r1 = await row();
  ok(r1 === 'DL | true | text-sm font-medium text-default | link font-medium | Split qualifyingNo split', '140 row like Match Play\'s, after Linked arenas: ' + r1);
  await page.waitForTimeout(1500);
  await page.evaluate(async () => { document.querySelector('#tdp-split-set button').click(); await new Promise(r => setTimeout(r, 800)); });
  const w0 = await page.evaluate(() => { const r = document.getElementById('tdp-split-win').shadowRoot; return [...r.querySelectorAll('[data-w=id]')].map(i => i.value).join(',') + ' | fin ' + r.querySelector('[data-w=finId]').value + ' | ' + (r.querySelector('.callout') || {}).textContent; });
  ok(/^501,502 \| fin 503 \| Found in Match Play: Early Group · Late Group → Finals/.test(w0), '140 window pre-filled from Match Play: ' + w0);
  await page.evaluate(async () => { document.getElementById('tdp-split-win').shadowRoot.querySelector('[data-w=save]').click(); await new Promise(r => setTimeout(r, 2500)); });
  const st = await page.evaluate(() => JSON.stringify((TDP.tstate[501] || {}).split));
  ok(/"groups":\[501,502\]/.test(st) && /"finals":503/.test(st), '140 Save -> linked: ' + st);
  const lj = await page.evaluate(() => JSON.stringify(window.__jobs)).then(x => x.replace(/\\/g, ''));
  ok(/501:linkArenas:\{"names":\["Space - Finals"\]\}/.test(lj) && !/Late Group/.test(lj), "170 Linked arenas: each group to the finals only: " + lj.slice(0, 200));
  await page.waitForTimeout(1500);
  const r2 = await row();
  ok(/\| Split qualifyingSplit$/.test(r2 || ''), '140 row once linked: ' + r2);
  // the window once linked: change the order, save -> the link follows
  await page.evaluate(async () => { document.querySelector('#tdp-split-set button').click(); await new Promise(r => setTimeout(r, 800)); });
  const w = await page.evaluate(() => { const r = document.getElementById('tdp-split-win').shadowRoot; return [...r.querySelectorAll('[data-w=id]')].map(i => i.value).join(',') + ' | fin ' + r.querySelector('[data-w=finId]').value; });
  ok(w === '501,502 | fin 503', '138 window filled in: ' + w);
  await page.evaluate(async () => { const r = document.getElementById('tdp-split-win').shadowRoot; r.querySelectorAll('[data-w=down]')[0].click(); await new Promise(x => setTimeout(x, 200)); document.getElementById('tdp-split-win').shadowRoot.querySelector('[data-w=save]').click(); await new Promise(x => setTimeout(x, 2000)); window.__wmsg = document.getElementById('tdp-split-win') ? (document.getElementById('tdp-split-win').shadowRoot.querySelector('.db') || {}).innerText.slice(0, 250) : 'closed'; });
  console.log('win after save:', await page.evaluate(() => (window.__wmsg || '').replace(/\s+/g, ' ')));
  const st2 = await page.evaluate(() => JSON.stringify((TDP.tstate[501] || {}).split));
  ok(/"groups":\[502,501\]/.test(st2), '138 Save with a new order: ' + st2);
  // 137: Add players -> Existing players by name
  const add = await page.evaluate(async () => { const n = await TDP.mp.addExisting(['E1', 'L1']); let err = null; try { await TDP.mp.addExisting(['E1', 'Nobody']); } catch (e) { err = e.message; } return { n, added: window.__added, err, open: document.querySelectorAll('[role=dialog]').length }; });
  ok(add.n === 2 && add.added.join() === 'E1,L1' && /Nobody \(not in your players list\)/.test(add.err || '') && add.open === 0, '137 addExisting: ' + JSON.stringify(add));
  console.log('errors', errors);
  console.log(fails ? `${fails} FAILED` : 'all passed');
  await browser.close(); if (fails) process.exit(1);
})();
