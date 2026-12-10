// items 116-121: split qualifying. Two groups (#501 Early, #502 Late, top 3 each) feed finals #503.
// Checks: alternating seeds (the group with the higher 1st place first, ties in group order), the linked row
// "Early | Late | Finals", the finals check-in roster (both groups, group filter), seeds in the combined order on Confirm,
// Standings tab check-in boxes + Confirm (item 117), the player-in-two-groups warning, the Create page card (119).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const order = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'))).content_scripts.find(c => c.js.includes('src/main.js')).js;
const bundle = order.map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
const me = { userId: 22114, name: 'Clark McCoy' };
const P = (id, name) => ({ playerId: id, name, ifpaId: null, tournamentPlayer: { status: 'active', seed: 0, labels: [] } });
const early = ['E1', 'E2', 'E3', 'E4', 'E5'].map((n, i) => P(600 + i, n)), late = ['L1', 'L2', 'L3', 'L4', 'L5'].map((n, i) => P(700 + i, n));
const cut = [{ index: 0, value: 3, cumulative: 3, text: 'FINALS CUTOFF', color: 'red' }];
const T501 = { tournamentId: 501, name: 'Space - Early Group', status: 'completed', type: 'group_matchplay', organizerId: 22114, players: early, arenas: [], banks: [], linkedTournaments: [], playoffsCutoffs: cut };
const T502 = { tournamentId: 502, name: 'Space - Late Group', status: 'completed', type: 'group_matchplay', organizerId: 22114, players: late, arenas: [], banks: [], linkedTournaments: [], playoffsCutoffs: cut };
const T503 = { tournamentId: 503, name: 'Space - Finals', status: 'planned', type: 'group_bracket', organizerId: 22114, seeding: 'manual', players: [], arenas: [], banks: [], linkedTournaments: [], playoffsCutoffs: [] };
// Early: 74, 70, 70 (E2/E3 tied - Match Play lists E3 first), 66, 60. Late: 76, 70, 68, 66, 64.
const S = { 501: [[602, 2, 70], [600, 1, 74], [601, 2, 70], [603, 4, 66], [604, 4, 66]], 502: [[700, 1, 76], [701, 2, 70], [702, 3, 68], [703, 4, 66], [704, 5, 64]] };
const st = id => S[id].map(([playerId, position, points]) => ({ playerId, position, points: points.toFixed(2), gamesPlayed: 12, manualTiebreakerGroup: null }));
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1300, height: 1200 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('https://api.matchplay.events/**', route => { const u = new URL(route.request().url()), p = u.pathname, json = d => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(d) });
    if (p === '/api/users/profile') return json({ data: me }); let m;
    if ((m = p.match(/^\/api\/tournaments\/(\d+)$/))) return json({ data: { 501: T501, 502: T502, 503: T503 }[m[1]] });
    if ((m = p.match(/^\/api\/tournaments\/(\d+)\/standings$/))) return json(S[m[1]] ? st(+m[1]) : []);
    if (p.match(/\/rounds$/)) return json({ data: [] }); if (p.match(/\/games$/)) return json({ data: [], meta: { last_page: 1 } });
    return json({ data: [] }); });
  let path0 = '/tournaments/503/players';
  const HTML = () => `<!doctype html><html><head><meta charset=utf-8></head><body><main style="padding:24px 40px"><a href="/tournaments/x/edit">Edit</a><h1>t</h1><div>x</div>
    <div><nav><a href="${path0.replace(/\/(players|standings)$/, '')}">Overview</a><a href="${path0.replace(/\/(players|standings)$/, '')}/players">Players</a></nav></div>
    <div class="mb-2"><button>Add players</button></div>
    <div class="flex flex-col"><div class="rounded shadow"><table><thead><tr><th>#</th><th>Name</th><th>Points</th><th>Games</th></tr></thead><tbody>
    ${(path0.startsWith('/tournaments/501') ? st(501) : []).sort((a, b) => a.position - b.position).map(r => `<tr><td>${r.position}</td><td><a href="/tournaments/501/players/${r.playerId}">${early.find(p => p.playerId === r.playerId).name}</a></td><td>${r.points}</td><td>12</td></tr>`).join('')}
    </tbody></table></div></div></main></body></html>`;
  await page.route('https://app.matchplay.events/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: HTML() }));
  // the set, as the Create page / "Link groups" saves it
  const split = { groups: [501, 502], finals: 503, names: { 501: 'Early Group', 502: 'Late Group', 503: 'Finals' } };
  await page.goto('https://app.matchplay.events' + path0);
  await page.evaluate(s => { localStorage.setItem('tdp:settings', JSON.stringify({ token: 't' })); for (const id of [501, 502, 503]) localStorage.setItem('tdp:t:' + id, JSON.stringify({ split: s })); }, split);
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(6000);
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
  // 116: combined order
  const seeds = await page.evaluate(() => TDP.finals.plan(TDP.data.D)[0].picks.map(r => r.p.name).join(','));
  ok(seeds === 'L1,E1,L2,E3,L3,E2', '116 seeds alternate, Late first (76 > 74), Early tie in Match Play order: ' + seeds);
  // 120: linked row
  const links = await page.evaluate(() => { const b = document.getElementById('tdp-links'); return b ? [...b.querySelectorAll('a')].map(a => a.textContent.trim()).join(' | ') : null; });
  ok(links === 'Early Group | Late Group | Finals', '120 links row: ' + links);
  // finals check-in: both groups, filter
  const roster = () => page.evaluate(() => { const h = document.getElementById('tdp-embed'); return h ? [...h.shadowRoot.querySelectorAll('tr')].map(t => t.innerText.replace(/\s+/g, ' ').trim()).filter(x => /^S\d/.test(x)).map(x => x.replace(/^S\d+( · \w+)? /, '').split(' ')[0]).join(',') : 'NO CHECK-IN'; });
  ok((await roster()) === 'L1,E1,L2,E3,L3,E2', '116 finals check-in roster: ' + await roster());
  await page.evaluate(() => { const b = [...document.getElementById('tdp-embed').shadowRoot.querySelectorAll('[data-act=gf]')].find(x => /Early/.test(x.textContent)); b.click(); });
  await page.waitForTimeout(200);
  ok((await roster()) === 'E1,E3,E2', '120 group filter Early: ' + await roster());
  // 133: group next to each seed; 134: Not playing -> next Early backup; 132: Early backups tied -> Break tie
  const labs = await page.evaluate(() => [...document.getElementById('tdp-embed').shadowRoot.querySelectorAll('tr')].map(t => (t.children[1] || {}).textContent || '').filter(x => /^[SB]\d/.test(x)).slice(0, 2).join(','));
  ok(labs === 'S2 · Early,S4 · Early', '133 group by the seed (Early filter on): ' + labs);
  await page.evaluate(async () => { const r = document.getElementById('tdp-embed').shadowRoot; [...r.querySelectorAll('[data-act=out]')].find(b => b.closest('tr').textContent.includes('E1')).click(); await new Promise(x => setTimeout(x, 400)); });
  const st134 = await page.evaluate(() => { const r = document.getElementById('tdp-embed').shadowRoot; const rows = [...r.querySelectorAll('tr')].map(t => t.textContent.replace(/\s+/g, ' ')); return { out: rows.some(x => /E1.*Not playing.*Undo/.test(x)), next: rows.filter(x => /Tied for next for Early/.test(x)).map(x => x.match(/E\d/)[0]), tie: !!r.querySelector('[data-act=tie]') }; });
  ok(st134.out && st134.next.join() === 'E4,E5', '171 Not playing -> E4/E5 tied for next for Early: ' + JSON.stringify(st134));
  ok(st134.tie, '132 E4 / E5 tied on 66 -> Break tie');
  // 177: E4 ticked for E1's spot -> the spot is filled: nobody else is Next for Early, no tie
  const st177 = await page.evaluate(async () => { const r = document.getElementById('tdp-embed').shadowRoot; const c = [...r.querySelectorAll('input.ck[data-p]')].find(b => b.closest('tr').textContent.includes('E4')); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 500));
    const rows = [...r.querySelectorAll('tr')].map(t => t.textContent.replace(/\s+/g, ' ')); const res = { next: rows.filter(x => /(Next|Tied for next) for Early/.test(x)).map(x => x.match(/E\d/)[0]), tie: !!r.querySelector('[data-act=tie]') };
    const cl = r.querySelector('[data-act=clear]'); if (cl) cl.click(); await new Promise(x => setTimeout(x, 500)); res.back = !!r.querySelector('[data-act=tie]'); return res; });
  ok(!st177.next.length && !st177.tie && st177.back, '177 the open spot filled -> no more Next for Early / tie: ' + JSON.stringify(st177));
  // 183: Check in all ticks the qualifiers not marked Not playing (E1 is out)
  const st183 = await page.evaluate(async () => { const r = document.getElementById('tdp-embed').shadowRoot; const b = r.querySelector('[data-act=all]'); const label = b ? b.textContent : ''; if (b) b.click(); await new Promise(x => setTimeout(x, 400));
    const bar = (r.querySelector('.cbar') || {}).textContent || ''; const cl = r.querySelector('[data-act=clear]'); if (cl) cl.click(); await new Promise(x => setTimeout(x, 300)); return { label, bar: bar.replace(/\s+/g, ' ') }; });
  ok(/Check in all \d+/.test(st183.label) && /check in/.test(st183.bar) && !/E1\b/.test(st183.bar.replace(/E1\d/g, '')), '183 Check in all: ' + JSON.stringify(st183));
  // 0.40.3: a tie already broken in Match Play (different places) is no tie
  const broken = await page.evaluate(async () => { const D = TDP.data.D, keep = D.standings; D.standings = keep.map(r => r.p && r.p.name === 'E5' || (TDP.data.playerMap(D.qual)[r.playerId] || {}).name === 'E5' ? { ...r, groupPosition: 5 } : r); TDP.embed.render(); await new Promise(x => setTimeout(x, 300)); const t = !!document.getElementById('tdp-embed').shadowRoot.querySelector('[data-act=tie]'); D.standings = keep; TDP.embed.render(); await new Promise(x => setTimeout(x, 300)); return t; });
  ok(!broken, '0.40.3 tie already broken in Match Play: no Break tie');
  const stay = await page.evaluate(async () => { const p0 = location.pathname; document.getElementById('tdp-embed').shadowRoot.querySelector('[data-act=tie]').click(); await new Promise(x => setTimeout(x, 400)); const open = [...document.querySelectorAll('*')].some(e => e.shadowRoot && e.shadowRoot.querySelector('[data-act=mHand]')); TDP.ties.close(); return { same: location.pathname === p0, open }; });
  ok(stay.same && stay.open, '0.35.1 Break tie opens here on the finals (no trip to the group): ' + JSON.stringify(stay));
  // 0.34.2: breaking a backup tie is kept in the extension (Match Play doesn't list it) - no task, E5 now next
  const bt = await page.evaluate(async () => {
    const T = TDP, D = T.data.D, sl = ms => new Promise(x => setTimeout(x, ms)), jobs = []; const js = T.jobs.start; T.jobs.start = async (n, s) => { jobs.push(s.map(x => x.op)); };
    const rows = T.finals.order(D).filter(r => /^E[45]$/.test(r.p.name));
    T.ties.open(D, { kind: 'backup', pos: Math.min(...rows.map(r => r.position)), players: rows, spots: 1, why: 'x', reasons: [] });
    await sl(200); const tr = document.querySelector('#tdp-ties, [id^=tdp-tie]') ; const sr = [...document.querySelectorAll('*')].map(e => e.shadowRoot).find(r => r && r.querySelector('[data-act=mHand]'));
    sr.querySelector('[data-act=mHand]').click(); await sl(300);
    // put E5 first: click names in the hand order (Name buttons), whichever the window offers
    const sr2 = [...document.querySelectorAll('*')].map(e => e.shadowRoot).find(r => r && r.querySelector('[data-act=apply]'));
    const e5 = rows.find(r => r.p.name === 'E5').playerId, e4 = rows.find(r => r.p.name === 'E4').playerId;
    const fin = [...sr2.querySelectorAll('[data-act=Name]')]; if (fin.length) { fin.find(b => +b.dataset.p === e5).click(); await sl(150); }
    let sr3 = [...document.querySelectorAll('*')].map(e => e.shadowRoot).find(r => r && r.querySelector('[data-act=apply]'));
    const fin2 = [];   // (the last place fills itself)
    sr3 = [...document.querySelectorAll('*')].map(e => e.shadowRoot).find(r => r && r.querySelector('[data-act=apply]'));
    sr3.querySelector('[data-act=apply]').click(); await sl(600); T.jobs.start = js;
    const rec = Object.values(((T.tstate[D.qual.tournamentId] || {}).tb) || {}).concat(...(D.split.groups || []).map(g => Object.values(((T.tstate[g] || {}).tb) || {}))).find(x => x && x.kind === 'backup');
    T.inpage.render(); await sl(400);
    const r = document.getElementById('tdp-embed').shadowRoot, trs = [...r.querySelectorAll('tr')].map(t => t.textContent.replace(/\s+/g, ' '));
    return { jobs, status: rec && rec.status, fin: rec && rec.final,  next: trs.filter(x => /Next for Early/.test(x)).map(x => x.match(/E\d/)[0]), tie: !!r.querySelector('[data-act=tie]'), e5, e4 };
  });
  ok(!bt.jobs.length && bt.status === 'done' && bt.next.join() === 'E5' && !bt.tie, '0.34.2 backup tie kept here, no Match Play task, E5 next: ' + JSON.stringify(bt));
  await page.evaluate(async () => { const r = document.getElementById('tdp-embed').shadowRoot; r.querySelector('[data-act=undo]').click(); await new Promise(x => setTimeout(x, 400)); });
  ok(await page.evaluate(() => !document.getElementById('tdp-embed').shadowRoot.textContent.includes('Undo') && !document.getElementById('tdp-embed').shadowRoot.querySelector('[data-act=tie]')), '134 Undo puts them back');
  // check in three, Confirm: seeds in the combined order
  await page.evaluate(() => { window.__jobs = []; TDP.jobs.start = async (t, s) => { window.__jobs.push({ t, s }); }; const r = document.getElementById('tdp-embed').shadowRoot; [...r.querySelectorAll('[data-act=gf]')][0].click(); });
  await page.waitForTimeout(200);
  await page.evaluate(async () => { const r = document.getElementById('tdp-embed').shadowRoot; for (const k of [0, 1, 2]) { const c = r.querySelectorAll('input.ck')[k]; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 100)); } r.querySelector('[data-act=now]').click(); await new Promise(x => setTimeout(x, 1500)); });
  const job = await page.evaluate(() => JSON.stringify((window.__jobs[0] || {}).s && window.__jobs[0].s.map(x => x.op + ':' + JSON.stringify(x.args && (x.args.names || x.args.ids)))));
  ok(/addPlayers:\[\\?"(E1|L1|L2)\\?",/.test(job || '') && (job || '').replace(/\\/g, '').includes('seeds:["L1","E1","L2"]'), '116 Confirm: add + seeds in combined order: ' + job);
  // 175: a count per group in the finals header; 172: unticking a checked-in player of a finals not started -> removed (not Inactive)
  const r172 = await page.evaluate(async () => { const T = TDP, D = T.data.D, sl = ms => new Promise(x => setTimeout(x, ms)); window.__jobs = []; T.jobs.start = async (t, s) => { window.__jobs.push({ t, s }); };
    const e1 = T.finals.order(D).find(r => r.p.name === 'E1'); const ft = D.finals[0].t; D.finals[0].t = { ...ft, players: [...(ft.players || []), { ...e1.p, playerId: e1.playerId, tournamentPlayer: { status: 'active' } }] };
    T.embed.render(); await sl(300); const r = document.getElementById('tdp-embed').shadowRoot; const head = (r.querySelector('.ch') || {}).textContent || '';
    const c = [...r.querySelectorAll('input.ck[data-p]')].find(b => b.closest('tr').textContent.includes('E1')); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); await sl(150);
    r.querySelector('[data-act=now]').click(); await sl(1500); D.finals[0].t = ft; T.embed.render(); await sl(200);
    return { head: head.replace(/\s+/g, ' '), ops: ((window.__jobs[0] || {}).s || []).map(x => x.op) }; });
  ok(/Early: 1 \/ \d+/.test(r172.head) && /Late: 0 \/ \d+/.test(r172.head), '175 per-group count in the header: ' + r172.head);
  ok(r172.ops.includes('removePlayers') && !r172.ops.includes('deactivate'), '172 untick before the finals starts -> removePlayers: ' + r172.ops.join());
  // 117: Standings tab of the Early group: boxes + Confirm
  path0 = '/tournaments/501/standings';
  await page.goto('https://app.matchplay.events' + path0);
  await page.evaluate(s => { localStorage.setItem('tdp:settings', JSON.stringify({ token: 't' })); for (const id of [501, 502, 503]) localStorage.setItem('tdp:t:' + id, JSON.stringify({ split: s })); }, split);
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(6000);
  await page.evaluate(() => { window.__jobs = []; TDP.jobs.start = async (t, s) => { window.__jobs.push({ t, s }); }; });
  const el = () => document.getElementById('tdp-elig').shadowRoot;
  const boxes = await page.evaluate(() => { const h = document.getElementById('tdp-elig'); return h ? h.shadowRoot.querySelectorAll('[data-ck=tick]').length : -1; });
  ok(boxes === 5, '136 check-in boxes in the Finals standings table (3 qualifiers + 2 backups): ' + boxes);
  await page.evaluate(async () => { const c = document.getElementById('tdp-elig').shadowRoot.querySelector('[data-ck=tick]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 700)); });
  const bar = await page.evaluate(() => document.getElementById('tdp-elig').shadowRoot.textContent.replace(/\s+/g, ' ').match(/Finals check-in.{0,80}/)[0]);
  ok(/1 change: check in E1/.test(bar || ''), '136 bar in the table: ' + bar);
  // Not playing (E3, a qualifier) -> E4 Next; Undo
  const np = await page.evaluate(async () => { const r = document.getElementById('tdp-elig').shadowRoot; [...r.querySelectorAll('[data-ck=out]')].find(b => b.closest('tr').textContent.includes('E3')).click(); await new Promise(x => setTimeout(x, 700));
    const rows = [...document.getElementById('tdp-elig').shadowRoot.querySelectorAll('tr')].map(t => t.textContent.replace(/\s+/g, ' ')); return { out: rows.some(x => /E3.*Not playing.*Undo/.test(x)), next: rows.filter(x => /Tied for next/.test(x) && !/Finals/.test(x)).map(x => (x.match(/E\d/) || [''])[0]) }; });
  ok(np.out && np.next.join() === 'E4,E5', '171 Not playing in the table -> E4/E5 tied for next: ' + JSON.stringify(np));
  await page.evaluate(async () => { document.getElementById('tdp-elig').shadowRoot.querySelector('[data-ck=undo]').click(); await new Promise(x => setTimeout(x, 700)); });
  await page.evaluate(async () => { document.getElementById('tdp-elig').shadowRoot.querySelector('[data-ck=now]').click(); await new Promise(x => setTimeout(x, 1500)); });
  const job2 = await page.evaluate(() => JSON.stringify((window.__jobs[0] || {}).s && window.__jobs[0].s.map(x => x.tid + ':' + x.op)));
  ok(/503:addPlayers/.test(job2 || '') && /501:noop/.test(job2 || ''), '117 Confirm from Standings: ' + job2);
  // 116: player in two groups -> warning on a group's Players tab
  late.push(P(600, 'E1'));
  path0 = '/tournaments/502/players';
  await page.goto('https://app.matchplay.events' + path0);
  await page.evaluate(s => { localStorage.setItem('tdp:settings', JSON.stringify({ token: 't' })); for (const id of [501, 502, 503]) localStorage.setItem('tdp:t:' + id, JSON.stringify({ split: s })); }, split);
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(6000);
  const warn = await page.evaluate(() => { const h = document.getElementById('tdp-split-warn'); return h ? h.shadowRoot.textContent.replace(/\s+/g, ' ').replace(/^.*Split/, 'Split').slice(0, 140) : null; });
  ok(/E1<?\/?b?>? is in Early Group and Late Group|E1 is in Early Group and Late Group/.test(warn || ''), '116 two-group warning: ' + warn);
  // 154: Submit to IFPA from a group - one event: both groups below the finals, same group place = tie, split notes + links
  T503.status = 'completed'; S[503] = [[600, 1, 0], [700, 2, 0], [701, 3, 0], [601, 4, 0]];
  const ifp = await page.evaluate(async () => {
    TDP.api.clear(); await TDP.ifpa.open(TDP.data.D); await new Promise(r => setTimeout(r, 1500));
    const r = document.getElementById('tdp-ifpa').shadowRoot;
    const out = { res: (r.querySelector('[data-copy=results]') || {}).value || '', notes: (r.querySelector('[data-copy=notes]') || {}).value || '', checks: [...r.querySelectorAll('.chk')].map(c => c.textContent.trim()).join(' | ') };
    TDP.ifpa.close(); return out;
  });
  const lines = ifp.res.split('\n');
  ok(lines.length >= 9 && /^5,E2?/.test(lines[4]) && lines.some(l => /^\d+,L4,/.test(l)), '154 results: finals, then both groups: ' + lines.join(' / '));
  const plc = n => (lines.find(l => l.split(',')[1] === n) || '').split(',')[0];
  ok(plc('E4') === plc('L4') && plc('E5') === plc('E4'), '154 same group place / same points = tie: E4 ' + plc('E4') + ' L4 ' + plc('L4') + ' E5 ' + plc('E5'));
  ok(/^Split qualifying: Early Group \(\d+ players\) and Late Group/.test(ifp.notes) && /Early Group: https:\/\/app\.matchplay\.events\/tournaments\/501/.test(ifp.notes) && /Late Group: https:\/\/app\.matchplay\.events\/tournaments\/502/.test(ifp.notes), '154 notes: split + links: ' + ifp.notes.replace(/\n/g, ' / ').slice(0, 300));
  ok(/more than one qualifying group: E1/.test(ifp.checks), '154 check: a player in two groups: ' + ifp.checks.slice(0, 200));
  T503.status = 'planned'; delete S[503];
  // 128: change one group, the others follow (Number of rounds + a new game in Late -> Early)
  // 152: completed groups are never synced - first while completed (nothing), then as if still running
  const done152 = await page.evaluate(async () => {
    window.__jobs = []; TDP.jobs.start = async (t, s) => { window.__jobs.push(t); };
    const D = TDP.data.D; await TDP.saveT(D.tid, { splitSnap: TDP.split.cfg({ ...D.t, duration: 12, arenas: [] }) });
    await TDP.split.syncCheck({ ...D, t: { ...D.t, duration: 10 } }); return window.__jobs.length;
  });
  ok(done152 === 0, '152 a completed group: nothing copied');
  T501.status = T502.status = 'started';
  T502.duration = 10; T501.duration = 12; T502.arenas = [{ arenaId: 1, name: 'Aztec', tournamentArena: { status: 'active' } }]; T501.arenas = [];
  const sync = await page.evaluate(async () => {
    window.__jobs = []; TDP.jobs.start = async (t, s) => { window.__jobs.push({ t, s: s.map(x => x.tid + ':' + x.op + ':' + JSON.stringify(x.args || {})) }); };
    await new Promise(r => setTimeout(r, 3000));   // (no refresh running)
    TDP.api.clear();   // (completed tournaments are kept in the API cache - the groups are running again here)
    const D = TDP.data.D;
    await TDP.saveT(502, { splitSnap: TDP.split.cfg({ ...D.t, duration: 12, arenas: [] }) });
    D.t = { ...D.t, status: 'started', duration: 10, arenas: [{ arenaId: 1, name: 'Aztec', tournamentArena: { status: 'active' } }] };
    await TDP.split.syncCheck(D);
    const D2 = TDP.data.D; return { dbg: [D2.tid, !!D2.split, D2.isTD, Array.isArray(D2.t.arenas), D2.t.duration, TDP.jobs.active(), JSON.stringify((TDP.tstate[502] || {}).splitSnap || null).slice(0, 80)], jobs: window.__jobs, snap501: (TDP.tstate[501] || {}).splitSnap };
  });
  const js = JSON.stringify(sync.jobs).replace(/\\/g, '');
  console.log('dbg', JSON.stringify(sync.dbg)); ok(/502:readSettings/.test(js) && /"Number of rounds"/.test(js) && /501:copyArenas:\{"names":\["Aztec"\]\}/.test(js), '128 Late changed -> read there, Early follows: ' + js.slice(0, 300));
  ok(sync.snap501 && sync.snap501.duration === '10' && sync.snap501.arenas.Aztec === 'on', '128 Early\'s snapshot set ahead (no echo back)');
  const same = await page.evaluate(() => { const a = TDP.split.cfg({ gamesPerRound: '2', pointsMap: [['7'], ['7', '1']], seeding: 'random' }), b = TDP.split.cfg({ gamesPerRound: 2, pointsMap: [[7], [7, 1]], seeding: 'random' }); return a.gamesPerRound === b.gamesPerRound && a.pointsMap === b.pointsMap && a.seeding === b.seeding; });
  ok(same, '0.41.3 "2" (API) and 2 (page) are the same setting - no sync every time you switch groups');
  // 0.41.4: the page still shows this group's old setting right after switching (Match Play hasn't caught up) - Match Play's
  // own current settings are checked first, so nothing is copied back
  const stale = await page.evaluate(async () => {
    window.__jobs = []; TDP.jobs.start = async (t, s) => { window.__jobs.push(t); };
    const D = TDP.data.D; TDP.api.clear();
    await TDP.saveT(D.tid, { splitSnap: TDP.split.cfg({ ...D.t, duration: 10, arenas: [{ arenaId: 1, name: 'Aztec', tournamentArena: { status: 'active' } }] }) });
    await TDP.split.syncCheck({ ...D, t: { ...D.t, status: 'started', duration: 12, arenas: [{ arenaId: 1, name: 'Aztec', tournamentArena: { status: 'active' } }] } });
    return window.__jobs.length;
  });
  ok(stale === 0, '0.41.4 old settings still on the page after switching groups: nothing copied back (' + stale + ' tasks)');
  T501.status = T502.status = 'completed';
  // the settings drivers on a mock "Update Number of rounds" / radio window
  const drv = await page.evaluate(async () => {
    const main = document.querySelector('main'); const dl = document.createElement('dl'); dl.innerHTML = '<dt>Number of rounds</dt><dd><button id="nr">12 rounds</button></dd><dt>Seeding</dt><dd><button id="sd">Random</button></dd>'; main.appendChild(dl);
    document.getElementById('nr').onclick = () => { const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.innerHTML = '<h2>Update Number of rounds</h2><select><option value="10">10 rounds</option><option value="12" selected>12 rounds</option></select><button id="u">Update</button><button>Cancel</button>'; document.body.appendChild(d); d.querySelector('#u').onclick = () => { window.__nr = d.querySelector('select').value; d.remove(); }; [...d.querySelectorAll('button')][1].onclick = () => d.remove(); };
    document.getElementById('sd').onclick = () => { const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.innerHTML = '<h2>Update Seeding</h2><input type="radio" name="option" value="random" checked><button>Show 2 additional options</button><button id="u">Update</button><button>Cancel</button>'; document.body.appendChild(d); const bs = d.querySelectorAll('button'); bs[0].onclick = () => { const r = document.createElement('input'); r.type = 'radio'; r.name = 'option'; r.value = 'ifpa'; d.prepend(r); }; d.querySelector('#u').onclick = () => { window.__sd = [...d.querySelectorAll('input')].find(x => x.checked).value; d.remove(); }; bs[2].onclick = () => d.remove(); };
    const r1 = await TDP.mp.readSetting('Number of rounds'); await TDP.mp.setSetting('Number of rounds', '10'); await TDP.mp.setSetting('Seeding', 'ifpa');
    return { r1, nr: window.__nr, sd: window.__sd, open: document.querySelectorAll('[role=dialog]').length };
  });
  ok(drv.r1 === '12' && drv.nr === '10' && drv.sd === 'ifpa' && drv.open === 0, '128 settings drivers (select + hidden radio): ' + JSON.stringify(drv));
  // 119: the Create page card (Match Play layout: Format, Name, Cutoff rows; split option)
  await page.route('https://app.matchplay.events/tournaments/new', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body><main><form><div><label for="name">Tournament name</label><input id="name"></div><div><select id="format"><option value="group_matchplay">Group match play</option><option value="bracket">Single elimination bracket</option></select></div><div><button type="button">Create tournament</button></div></form></main></body></html>' }));
  await page.goto('https://app.matchplay.events/tournaments/new');
  await page.evaluate(() => { localStorage.setItem('tdp:settings', JSON.stringify({ token: 't' })); localStorage.setItem('tdp:cutoffs:create', JSON.stringify({ on: true, split: { on: true, groups: ['Early Group', 'Late Group'] } })); });
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(2500);
  console.log('create dbg', await page.evaluate(() => [location.pathname, !!document.querySelector('main button'), typeof TDP.cutoffs.createRender, (()=>{try{TDP.cutoffs.createRender(); return 'ran'}catch(e){return e.message}})()]));
  await page.waitForTimeout(500);
  const card = await page.evaluate(() => { const h = document.getElementById('tdp-cut-create'); return h ? [...h.shadowRoot.querySelectorAll('.ml')].map(x => x.firstChild ? x.firstChild.textContent.trim() : '').filter(Boolean).join(' | ') : null; });
  ok(card === 'Finals format | Cutoff line', '122 card rows (split on, no format yet): ' + card);
  // 157: Split qualifying right under Match Play's Format; gone for a bracket format
  const sp157 = await page.evaluate(async () => {
    const h = document.getElementById('tdp-split-create'), at = h && h.previousElementSibling && !!h.previousElementSibling.querySelector('#format');
    const txt = h ? h.shadowRoot.querySelector('.ml').textContent.trim() : null, max = h ? h.shadowRoot.querySelector('[data-c=ngroups]').max : null;
    const f = document.getElementById('format'); f.value = 'bracket'; f.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 200));
    const gone = !document.getElementById('tdp-split-create'), card = [...document.getElementById('tdp-cut-create').shadowRoot.querySelectorAll('.ml')].map(x => x.firstChild ? x.firstChild.textContent.trim() : '').filter(Boolean).join(' | ');
    f.value = 'group_matchplay'; f.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 200));
    return { at, txt, max, gone, card, back: !!document.getElementById('tdp-split-create') };
  });
  ok(sp157.at && /^Split qualifying/.test(sp157.txt) && sp157.max === '4' && sp157.gone && sp157.back && /^A Finals format/.test(sp157.card), '157 under Format, up to 4 groups, hidden for a bracket: ' + JSON.stringify(sp157));
  // pick a format and tick the cutoff line: Name appears; Players above may stay empty
  const card2 = await page.evaluate(async () => { const r = document.getElementById('tdp-cut-create').shadowRoot; const f = r.querySelector('[data-c=format]'); f.value = 'group_bracket'; f.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 100));
    const c = document.getElementById('tdp-cut-create').shadowRoot.querySelector('[data-c=cut]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 100));
    return [...document.getElementById('tdp-cut-create').shadowRoot.querySelectorAll('.ml')].map(x => x.firstChild ? x.firstChild.textContent.trim() : '').filter(Boolean).join(' | '); });
  ok(card2 === 'Finals format | Finals name | Cutoff line', '122 with a format + cutoff ticked: ' + card2);
  // no number yet: no cutoff step; the finals is still created (not split)
  const steps = await page.evaluate(async () => { window.__jobs = []; TDP.jobs.start = async (t, s) => { window.__jobs.push({ t, s: s.map(x => x.op + ' ' + JSON.stringify(x.args)) }); };
    await TDP.store.set('cutoffs:pending', { lines: [{ format: 'group_bracket', name: 'A Finals', cut: true, above: '', text: 'A FINALS CUTOFF', rank: '' }], split: null, at: Date.now() });
    await TDP.cutoffs.after(9999); return JSON.stringify(window.__jobs); });
  ok(!/setCutoffs/.test(steps) && /createPlayoff/.test(steps) && steps.replace(/\\/g, '').includes('"limit":null'), '122 Players above blank: finals only, no line: ' + steps);
  console.log('errors', errors.filter(e => !/WebSocket/.test(e)));
  console.log(fails ? `${fails} FAILED` : 'all passed');
  await browser.close(); if (fails) process.exit(1);
})();
