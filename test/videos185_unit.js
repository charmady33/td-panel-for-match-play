// Item 185: Add Video - chapters from a YouTube description matched to Match Play games.
// Replay of Clark's 12/15 stream (youtube 3ODp4F7MngE) against "Three Strike - XXX Tuesday (12/15)" (#289917).
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { window: {}, console, location: { pathname: '/' }, document: {}, sessionStorage: { getItem: () => 'x', setItem() {} } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/util.js'), 'utf8'), ctx);
const T = ctx.TDP;
T.data = { playerMap: t => Object.fromEntries(t.players.map(p => [p.playerId, p])), arenaMap: t => Object.fromEntries(t.arenas.map(a => [a.arenaId, a])) };
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/videos.js'), 'utf8'), ctx);
const V = T.videos;

const players = 'Ben Whittington:20423;Nicholas Gustafson:27531;Edward Chavez ⚓️:32966;Renan Asunción:167167;Joan Hauff:209591;Thomas Bernard:212263;Clark McCoy:214119;Raynier Asunción:342490;Stephanie Manley:425405;Carlos S Garcia:449006;Caroline Guevara:478636;Karen Zach:627858'
  .split(';').map(x => { const [name, id] = x.split(':'); return { playerId: +id, name }; });
const arenas = "501=Twilight Zone;504=World Cup Soccer;525=Elvira and the Party Monsters;530=Bram Stoker's Dracula;531=Jack*Bot;3603=Firepower;6053=Ghostbusters;20969=Cyclone;25450=Paragon;34824=Deadpool (Pro);71275=The Simpsons (one player games with restart);73725=Spy Hunter;83120=Xenon;106949=Old Coney Island!;171599=Liberty Bell (two player game)"
  .split(';').map(x => { const [id, name] = x.split('='); return { arenaId: +id, name }; });
const rounds = '1284959,1285046,1285093,1285131,1285168,1285224,1285259,1285274,1285296,1285333,1285346'.split(',').map((id, i) => ({ roundId: +id, name: `Round ${i + 1}` }));
const games = `8574971,1284959,34824,27531.449006.167167.212263;8574972,1284959,531,478636.20423.209591.32966;8574973,1284959,71275,342490.425405.214119;8575423,1285046,3603,214119.209591.27531.20423;8575424,1285046,525,449006.478636.342490.167167;8575425,1285046,83120,32966.212263.425405.627858;8575702,1285093,20969,214119.27531.478636.342490;8575703,1285093,106949,20423.627858.32966.449006;8575704,1285093,6053,209591.167167.212263.425405;8575897,1285131,171599,32966.342490.27531.214119;8575898,1285131,25450,425405.449006.20423.209591;8575899,1285131,504,212263.478636.627858;8576110,1285168,530,20423.214119.342490.27531;8576111,1285168,73725,627858.32966.209591.212263;8576386,1285224,504,27531.342490.214119;8576387,1285224,171599,209591.20423.627858;8576550,1285259,25450,342490.27531.214119;8576551,1285259,83120,20423.209591;8576619,1285274,106949,209591.214119.27531;8576724,1285296,525,27531.214119.209591;8576925,1285333,531,214119.27531;8577028,1285346,73725,214119.27531`
  .split(';').map(x => { const [gameId, roundId, arenaId, p] = x.split(','); return { gameId: +gameId, roundId: +roundId, arenaId: +arenaId, playerIds: p.split('.').map(Number) }; });
const D = { t: { players, arenas }, rounds, games };

const desc = `0:00 Three Strike - XXX Tuesday (12/15)
7:52 Round 1 · Deadpool (Pro) – Nicholas G., Carlos G., Renan A., Thomas B.
43:09 Round 2 · Firepower – Clark M., Joan H., Nicholas G., Ben W.
1:10:09 Round 3 · Old Coney Island! – Ben W., Karen Z., Edward ⚓., Carlos G.
1:24:47 Round 3 · Ghostbusters (Pro) – Joan H., Renan A., Thomas B., Stephanie M.
1:27:03 Round 4 · Liberty Bell – Edward ⚓., Raynier A., Nicholas G., Clark M.
1:45:59 Round 5 · Spy Hunter – Karen Z., Edward ⚓., Joan H., Thomas B.
1:59:28 Round 5 · Bram Stoker's Dracula – Ben W., Clark M., Raynier A., Nicholas G.
2:19:46 Round 6 · World Cup Soccer – Nicholas G., Raynier A., Clark M.
2:31:15 Round 6 · Liberty Bell – Joan H., Ben W., Karen Z.
2:39:25 Round 7 · Xenon – Ben W., Joan H.
2:47:20 Round 8 · Old Coney Island! – Joan H., Clark M., Nicholas G.
2:57:42 Round 9 · Elvira and the Party Monsters – Nicholas G., Clark M., Joan H.
3:13:02 Round 10 · Jack•Bot – Clark M., Nicholas G.
3:22:43 Round 11 · Spy Hunter – Clark M., Nicholas G.`;

let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const chs = V.chapters(desc);
ok(chs && chs.length === 15, '15 chapters');
const rows = V.match(D, chs);
const want = { 472: 8574971, 2589: 8575423, 4209: 8575703, 5087: 8575704, 5223: 8575897, 6359: 8576111, 7168: 8576110, 8386: 8576386, 9075: 8576387, 9565: 8576551, 10040: 8576619, 10662: 8576724, 11582: 8576925, 12163: 8577028 };
for (const r of rows) {
  if (r.sec === 0) { ok(!r.game && r.why === 'not a game', 'intro is not a game: ' + r.why); continue; }
  ok(r.game && r.game.gameId === want[r.sec], `${r.text} -> ${r.game ? r.game.gameId : r.why}`);
}
// no chapters / wrong order / links
ok(!V.chapters('1:00 a\n2:00 b\n3:00 c'), 'first chapter must be 0:00');
ok(!V.chapters('0:00 a\n2:00 b'), 'at least 3');
ok(V.videoId('https://www.youtube.com/watch?v=3ODp4F7MngE&t=472s') === '3ODp4F7MngE', 'watch link');
ok(V.videoId('https://youtu.be/3ODp4F7MngE?si=abc') === '3ODp4F7MngE', 'short link');
ok(V.videoId('https://www.youtube.com/live/3ODp4F7MngE') === '3ODp4F7MngE', 'live link');
ok(!V.videoId('https://example.com/x'), 'not youtube');
// a chapter for a game that wasn't played: no match
ok(!V.match(D, [{ sec: 0, text: 'x' }, { sec: 9, text: 'Round 2 · Paragon – Clark M., Joan H.' }])[1].game, 'wrong machine + too few players -> none');
console.log(bad ? `${bad} failed` : 'videos185_unit: all passed');
process.exit(bad ? 1 : 0);
