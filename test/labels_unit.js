// items 147/148: eligibility labels only with an IFPA rank cut, only when the player list changed; no TD / Scorekeeper labels
global.window = global; global.document = { addEventListener() {}, querySelector: () => null, documentElement: { classList: { contains: () => false } } };
global.MutationObserver = class { observe() {} };
const jobs = [];
global.TDP = { tstate: {}, letter: i => String.fromCharCode(65 + i), isFrame: false, settings: {}, routeTid: () => 1, isDone: () => false,
  saveT: async (tid, p) => { TDP.tstate[tid] = { ...(TDP.tstate[tid] || {}), ...p }; }, jobs: { active: () => false, start: async (t, s) => { jobs.push([t, s.map(x => x.op)]); } } };
const fs = require('fs'), path = require('path');
for (const f of ['finals.js', 'cutoffs.js']) eval(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const t = { tournamentId: 1, status: 'started', players: [{ playerId: 1 }, { playerId: 2 }] };
  const D = { tid: 1, t, qual: t, isTD: true };
  await TDP.cutoffs.auto(D);
  ok(!jobs.length && !TDP.tstate[1], '148 no rank cut: nothing runs, nothing saved');
  TDP.tstate[1] = { divs: { B: { cutoff: 1000 } } };
  await TDP.cutoffs.auto(D);
  ok(!jobs.length && JSON.stringify(TDP.tstate[1].knownPlayers) === '[1,2]', '148 first look with a cut: list saved, no task');
  t.players = [...t.players, { playerId: 3 }];
  await TDP.cutoffs.auto(D);
  ok(jobs.length === 1 && jobs[0][1].join() === 'eligApply', '147/148 new player: one eligibility task, no TD/Scorekeeper step: ' + JSON.stringify(jobs));
  await TDP.cutoffs.auto(D);
  ok(jobs.length === 1, '148 same list: nothing again');
  const fin = { tid: 5, t: { tournamentId: 5, players: [{ playerId: 9 }] }, qual: t, isTD: true }; TDP.routeTid = () => 5;
  await TDP.cutoffs.auto(fin);
  ok(jobs.length === 1, '148 a finals: nothing');
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
