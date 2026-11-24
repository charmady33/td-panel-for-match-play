// items 154-156: Submit to IFPA - split qualifying (one event, same group place = tie, field = all groups, notes + links),
// players below the finals on the same points share a place, strikes by the calculator method, full bracket tables
global.window = global; global.TDP = {};
const fs = require('fs'), path = require('path');
TDP.tstate = {}; TDP.letter = i => String.fromCharCode(65 + i);
TDP.data = { unwrap: j => j, playerMap: t => Object.fromEntries((t.players || []).map(p => [p.playerId, p])) };
for (const f of ['strikesim.js', 'ifpa.js']) eval(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'));
const T = TDP; let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const mk = (tid, name, n, base, pts) => {
  const players = Array.from({ length: n }, (_, i) => ({ playerId: base + i, name: name[0] + (i + 1), ifpaId: base * 10 + i }));
  const standings = players.map((p, i) => ({ playerId: p.playerId, position: i + 1, points: pts ? pts(i) : 100 - i, gamesPlayed: 10 }));
  const rounds = [1, 2, 3].map(r => ({ roundId: tid * 10 + r, index: r }));
  const games = []; rounds.forEach(r => { for (let s = 0; s < n / 4; s++) for (let g = 0; g < 2; g++) games.push({ roundId: r.roundId, set: s, index: g, playerIds: players.slice(s * 4, s * 4 + 4).map(p => p.playerId) }); });
  return { t: { tournamentId: tid, name, type: 'group_matchplay', status: 'completed', players }, standings, rounds, games, gtb: {}, pm: Object.fromEntries(players.map(p => [p.playerId, p])), name, tid };
};
// 1) one qualifying: 12 players, positions 4/5/6 tied on points and resolved by a tiebreaker (Match Play gave 4, 5, 6);
//    the winner (4th) made the 4-player finals - the two losers share 5th
{
  const Q = mk(1, 'Qual', 12, 100, i => (i < 3 ? 100 - i : i <= 5 ? 70 : 60 - i));
  const fin = [100, 101, 102, 103], F = { t: { tournamentId: 2, name: 'A Finals', type: 'group_bracket', players: fin.map(id => Q.pm[id]) }, standings: fin.map((id, i) => ({ playerId: id, position: i + 1, gamesPlayed: 3 })), rounds: [], games: [], gtb: {}, pm: {}, label: 'A finals' };
  const r = T.ifpa.results(Q, [F]);
  const pl = Object.fromEntries(r.lines.map(l => [l.name, l.place]));
  ok(pl.Q5 === 5 && pl.Q6 === 5 && pl.Q7 === 7, 'tiebreaker losers below the finals share a place: Q5 ' + pl.Q5 + ', Q6 ' + pl.Q6 + ', next Q7 ' + pl.Q7);
}
// 2) split: Early 12, Late 12, top 4 of each to an 8-player finals
{
  const E = mk(11, 'Early Group', 12, 200), L = mk(12, 'Late Group', 12, 300);
  const Q = { ...E, standings: [...E.standings.map(r => ({ ...r, group: 11 })), ...L.standings.map(r => ({ ...r, group: 12 }))], pm: { ...E.pm, ...L.pm }, groups: [E, L], twice: [] };
  Q.t = { ...E.t, players: [...E.t.players, ...L.t.players] };
  const fin = [200, 300, 201, 301, 202, 302, 203, 303];
  const F = { t: { tournamentId: 13, name: 'A Finals', type: 'group_bracket', players: [] }, standings: fin.map((id, i) => ({ playerId: id, position: i + 1, gamesPlayed: 3 })), rounds: [], games: [], gtb: {}, pm: {}, label: 'A finals' };
  const r = T.ifpa.results(Q, [F]), pl = Object.fromEntries(r.lines.map(l => [l.name, l.place]));
  ok(r.lines.length === 24, 'every player of both groups is listed: ' + r.lines.length);
  ok(pl.E5 === 9 && pl.L5 === 9 && pl.E6 === 11 && pl.L6 === 11 && pl.E12 === 23 && pl.L12 === 23, 'same group place = tie: E5/L5 ' + pl.E5 + '/' + pl.L5 + ', E6/L6 ' + pl.E6 + '/' + pl.L6 + ', last ' + pl.E12);
  const G = T.ifpa.grade(Q, [F]);
  ok(/24 → 8/.test(G.parts[0].note) && G.parts[0].counts, 'field = all groups (24 → 8): ' + G.parts[0].note);
  ok(!G.warns.some(w => /don't match/.test(w)), 'same format: no warning');
  const L2 = mk(12, 'Late Group', 12, 300); L2.rounds = L2.rounds.slice(0, 2); L2.games = L2.games.filter(g => g.roundId !== 123);
  const Q2 = { ...Q, groups: [E, L2] }, G2 = T.ifpa.grade(Q2, [F]);
  ok(G2.warns.some(w => /don't match: Early Group 12, Late Group 8/.test(w)), 'groups differ -> warning: ' + G2.warns.find(w => /match/.test(w)));
  const N = T.ifpa.notes({ qid: 11, all: [E.t, L.t, F.t] }, Q, [F], G, G.total);
  ok(/^Split qualifying: Early Group \(12 players\) and Late Group \(12 players\), same format; each player played one group\. Top 4 of each group to the finals \(8\)\./.test(N), 'notes: split line');
  ok(/Early Group: https:\/\/app\.matchplay\.events\/tournaments\/11/.test(N) && /Late Group: https:\/\/app\.matchplay\.events\/tournaments\/12/.test(N) && /A Finals: https:\/\/app\.matchplay\.events\/tournaments\/13/.test(N), 'notes: a Match Play link for each group and the finals');
  console.log(N);
}
// 3) strikes: the calculator method, with the TD's settings
{
  const X = mk(21, 'Strikes', 40, 400); X.t.type = 'knockout'; X.standings.forEach((r, i) => { r.points = i === 0 ? 2 : 4; });
  const m = T.ifpa.mgOf(X);
  ok(m.strk && m.strk.strikes === 4 && m.strk.guessed && Math.abs(m.mg - 14.1) < 0.4, 'strikes: 40 players, 4P groups, 4 strikes (from standings), fair ≈ 14.1: ' + m.mg);
  ok(/^https:\/\/gameboy9\.github\.io\/strikes\.html\?tourney1=F,40,1,4,4,0,2,0,1,2,0,1,1,2$/.test(m.strk.link), 'calculator link filled in: ' + m.strk.link);
  // Match Play's own settings (#285519 "strikes test": group_knockout, 10 strikes, Fair = knockoutFourPlayerStrikes 101)
  const Y = { ...X, t: { ...X.t, type: 'group_knockout', knockoutStrikeCount: 10, knockoutFourPlayerStrikes: 2, knockoutThreePlayerStrikes: 0 } }, my = T.ifpa.mgOf(Y);
  ok(my.strk.fromMp && my.strk.strikes === 10 && /Traditional \(two strikes\), two strikes in 3-player groups/.test(my.math[0]) && /tourney1=F,40,1,4,10,0,1,0,1,1,0,0,1,1$/.test(my.strk.link), 'Match Play settings used (Traditional, 10 strikes): ' + my.mg + ' · ' + my.strk.link);
  X.strk = { type: 'progressive', strikes: 3 }; const m2 = T.ifpa.mgOf(X);
  ok(m2.strk.type === 'progressive' && m2.strk.strikes === 3 && !m2.strk.guessed && m2.mg < m.mg, 'TD picks progressive / 3: ' + m2.mg);
}
// 4) bracket tables: the guide's full ranges, double elim with a shorter losers bracket
{
  const B = n => ({ t: { tournamentId: 31, type: 'bracket', gamesPerRound: 3 }, standings: Array.from({ length: n }, (_, i) => ({ playerId: i, position: i + 1, gamesPlayed: 2 })), rounds: [], games: [] });
  ok(T.ifpa.mgOf(B(200)).mg === 19 && T.ifpa.mgOf(B(290)).mg === 20, 'single elim best of 3: 200 players = 19, 290 = 20');
  const D = { ...B(16), t: { tournamentId: 32, type: 'double_bracket', gamesPerRound: 3 }, losersBo: 1 };
  ok(T.ifpa.mgOf(D).mg === 10 && T.ifpa.mgOf({ ...D, losersBo: 3 }).mg === 16, 'double elim 16 players: winners BO3 + losers BO1 = 10, BO3/BO3 = 16');
  ok(T.ifpa.mgOf({ ...B(400), t: { tournamentId: 33, type: 'double_bracket', gamesPerRound: 1 } }).mg === 11, 'double elim BO1, 400 players = 11');
}
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
