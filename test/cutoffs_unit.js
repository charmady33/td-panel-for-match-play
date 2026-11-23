// Item 72: IFPA rank ranges -> eligibility labels; other labels (e.g. TD) don't count for eligibility and are kept;
// item 147: no TD / Scorekeeper labels any more; the number-box rules (orderbox.assign / toFinish).
global.window = global; global.TDP = { tstate: {}, letter: i => String.fromCharCode(65 + i), isFrame: true, settings: {} };
global.document = { addEventListener() {}, documentElement: { classList: { contains: () => false } } };
global.MutationObserver = class { observe() {} };
const fs = require('fs'), path = require('path');
for (const f of ['finals.js', 'cutoffs.js', 'orderbox.js']) eval(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
const r = TDP.cutoffs.ranges({ B: 1000, C: 3000 });
console.log('ranges', JSON.stringify(r));
ok(r.length === 2 && r[0].from === 1 && r[0].to === 1000 && r[0].label === 'B/C Ineligible' && r[1].from === 1001 && r[1].to === 3000 && r[1].label === 'C Ineligible', 'B 1000 / C 3000 ranges');
ok(TDP.cutoffs.ranges({ B: 500 }).length === 1 && TDP.cutoffs.ranges({}).length === 0, 'one cut / none');
const P = (id, user, labels = []) => ({ playerId: id, name: 'P' + id, claimedBy: user, tournamentPlayer: { labels, status: 'active' } });
ok(!TDP.cutoffs.staffGroups && !TDP.cutoffs.staffMap, '147 no TD / Scorekeeper label code');
// staff labels never count for eligibility
const d = { i: 1, letter: 'B', cutoff: null, label: 'B Ineligible' };
ok(!TDP.finals.ineligible(P(30, 1, ['TD']), d, {}) && !TDP.finals.ineligible(P(31, 3, ['Scorekeeper']), d, {}), 'TD / Scorekeeper are eligible');
ok(TDP.finals.ineligible(P(32, 1, ['B Ineligible', 'TD']), d, {}), 'B Ineligible + TD still ineligible for B');
// strip: only eligibility labels come off
const s = TDP.cutoffs.stripGroups({ players: [P(40, 1, ['B/C Ineligible', 'TD']), P(41, 2, ['C Ineligible']), P(42, 3, ['Scorekeeper'])] });
ok(s.length === 2 && s.some(x => x.ids[0] === 40 && x.labels.join() === 'TD') && s.some(x => x.ids[0] === 41 && !x.labels.length), 'strip keeps TD');
// number boxes: shift + last fills itself
const o = TDP.orderbox.assign({ a: 1, b: 2 }, ['a', 'b', 'c', 'd'], 'c', 1);
console.log('assign', JSON.stringify(o));
ok(o.c === 1 && o.a === 2 && o.b === 3 && o.d === 4, 'c to 1st: a, b shift; d fills itself');
const f = TDP.orderbox.toFinish([11, 12, 13, 14], [11, 12, 13, 14], 14, 1);
ok(f.join() === '14,11,12,13', 'finish: 4th to 1st shifts the rest down');
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
