// item 168: "Accept the tie" (B Finals and lower) - the tie counts as handled (no warnings, auto close goes on), and
// Submit to IFPA gives the tied players one shared place
global.window = global; global.document = { querySelector: () => null, querySelectorAll: () => [] };
for (const f of ['util', 'api', 'timing', 'banks', 'data', 'finals']) require(require('path').join(__dirname, '../src/') + f + '.js');
const T = window.TDP, D = T.data.D;
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const g = (id, set, idx, pl, pts, round = 2, st = 'completed') => ({ gameId: id, roundId: round, set, index: idx, status: st, playerIds: pl, resultPoints: pts.map(String) });
D.tid = 9; D.t = { tournamentId: 9, type: 'group_bracket', roundCount: 2, players: [1, 2, 3, 4].map(i => ({ playerId: i, name: 'P' + i })) };
D.rounds = [{ roundId: 1, name: 'Semifinals', index: 0, status: 'completed' }, { roundId: 2, name: 'Finals', index: 1, status: 'started' }];
// final round: P1 1st, P2/P3/P4 tied on 5 for 2nd-4th; Match Play added its tiebreaker game
D.games = [g(1, 0, 0, [1, 2, 3, 4], [7, 1, 3, 5]), g(2, 0, 1, [1, 2, 3, 4], [7, 5, 1, 3]), g(3, 0, 2, [1, 2, 3, 4], [7, 3, 5, 1 ]), { gameId: 9, roundId: 2, set: 9999, index: 0, status: 'started', playerIds: [2, 3, 4], arenaId: null, resultPoints: null }];
const tie = T.finals.groupTies(D).find(t => t.kind === 'final');
ok(tie && tie.ids.length === 3 && tie.tbOpen && !tie.tbDone, 'B Finals: 3 tied for 2nd-4th, Match Play tiebreaker game open');
T.ties = { gRec: () => ({ status: 'done', method: 'accept', ids: tie.ids, place: tie.place, finish: [] }) };
const t2 = T.finals.groupTies(D).find(t => t.kind === 'final');
ok(t2.tbDone && !t2.tbOpen && t2.ours && t2.ours.method === 'accept', 'accepted: done, nothing open (no warnings, auto close not held)');
ok(T.finals.groupTies(D).filter(t => !t.tbDone).length === 0, 'auto close: no tie left to wait for');
// IFPA: A Finals 8 players, B Finals P1 9th, P2-P4 share 10th
TDP.letter = i => String.fromCharCode(65 + i);
eval(require('fs').readFileSync(require('path').join(__dirname, '../src/ifpa.js'), 'utf8'));
const mkp = (ids, b) => ids.map(i => ({ playerId: b + i, name: 'Q' + (b + i), ifpaId: 1000 + b + i }));
const Q = { t: { tournamentId: 1, type: 'group_matchplay', players: mkp([...Array(12).keys()].map(i => i + 1), 0) }, standings: [...Array(12).keys()].map(i => ({ playerId: i + 1, position: i + 1, points: 50 - i, gamesPlayed: 10 })), rounds: [], games: [], gtb: {}, pm: {} };
Q.pm = Object.fromEntries(Q.t.players.map(p => [p.playerId, p]));
const A = { t: { tournamentId: 2, type: 'group_bracket' }, standings: [1, 2, 3, 4, 5, 6, 7, 8].map((id, i) => ({ playerId: id, position: i + 1, gamesPlayed: 3 })), rounds: [], games: [], gtb: {}, pm: {}, label: 'A finals' };
const B = { t: { tournamentId: 3, type: 'group_bracket' }, standings: [[9, 1], [10, 2], [11, 3], [12, 4]].map(([id, pos]) => ({ playerId: id, position: pos, gamesPlayed: 3 })), rounds: [], games: [], pm: {}, label: 'B finals', open: true,
  gtb: { k: { status: 'done', method: 'accept', ids: [10, 11, 12], place: 2, finish: [] } } };
const R = TDP.ifpa.results(Q, [A, B]), pl = Object.fromEntries(R.lines.map(l => [l.name, l.place]));
ok(pl.Q9 === 9 && pl.Q10 === 10 && pl.Q11 === 10 && pl.Q12 === 10, 'IFPA: B Finals 9th, then three share 10th: ' + [pl.Q9, pl.Q10, pl.Q11, pl.Q12].join(','));
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
