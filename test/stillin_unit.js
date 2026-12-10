// item 158: "N of M still in" for knockout formats
global.window = global; global.document = { addEventListener() {}, getElementById: () => null, querySelector: () => null, documentElement: { classList: { contains: () => false } } };
global.addEventListener = () => {}; global.localStorage = { getItem: () => null, setItem() {} };
const fs = require('fs'), path = require('path');
eval(fs.readFileSync(path.join(__dirname, '../src/util.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '../src/panel.js'), 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const P = n => Array.from({ length: n }, (_, i) => ({ playerId: i + 1, tournamentPlayer: { status: 'active' } }));
// strikes: out at 10, standings strikeCount
const t = { tournamentId: 1, type: 'group_knockout', status: 'started', knockoutStrikeCount: 10, players: P(8) };
const D = { tid: 1, t, qual: t, standings: [9, 11, 10, 4, 6, 10, 2, 0].map((s, i) => ({ playerId: i + 1, strikeCount: s })), rounds: [], games: [] };
let k = TDP.panel.stillIn(D); ok(k && k.in === 5 && k.total === 8 && k.out === 10, 'strikes: 5 of 8 still in, out at 10: ' + JSON.stringify(k));
// bracket: round 1 all 8, round 2 four of them; byes: player 9 hasn't played yet
const b = { tournamentId: 2, type: 'group_bracket', status: 'started', players: P(9) };
const games = [{ roundId: 1, playerIds: [1, 2, 3, 4] }, { roundId: 1, playerIds: [5, 6, 7, 8] }, { roundId: 2, playerIds: [1, 2, 5, 6] }];
k = TDP.panel.stillIn({ tid: 2, t: b, qual: b, standings: [], rounds: [{ roundId: 1, index: 0 }, { roundId: 2, index: 1 }], games });
ok(k && k.in === 5 && k.total === 9 && !k.out, 'bracket: 4 in round 2 + 1 bye = 5 of 9: ' + JSON.stringify(k));
const doneG = games.map(x => ({ ...x, status: 'completed' })).concat([{ gameId: 99, roundId: 2, set: 9999, status: 'started', playerIds: [1, 2] }]);
TDP.finals = { acceptedTb: () => new Set([99]) };
ok(!TDP.panel.stillIn({ tid: 2, t: b, qual: b, standings: [], rounds: [{ roundId: 1, index: 0 }, { roundId: 2, index: 1 }], games: doneG }), '0.41.1 newest round played (accepted tie\'s tiebreaker aside): no still-in label');
delete TDP.finals;
ok(!TDP.panel.stillIn({ tid: 3, t: { ...b, type: 'group_matchplay' } }) && !TDP.panel.stillIn({ tid: 2, t: { ...b, status: 'completed' } }), 'not shown for match play or a finished event');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
