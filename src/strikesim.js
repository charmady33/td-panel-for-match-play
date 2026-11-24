// Item 155: strikes (knockout) meaningful games, the way the strikes TGP calculators do it - IFPA grades strike formats
// with a simulation calculator, not a table. This is a port of the simulation in gameboy9's "IFPA Calculators -
// Knockout" (https://gameboy9.github.io/strikes.html, MIT License, Copyright (c) 2024 Patrick Fifield), itself based on
// Arno N's TGP calculator (strikestgp.slapsave.com, the one IFPA uses) and Keith P. Johnson's strikes simulator.
//   Players of equal skill; each round they are drawn into groups (4, 3 or 2 - same rule as the calculator), each group's
//   finishing order gives strikes by the strike type's table, players at the strike limit are out; until `left` remain.
//   Meaningful games = average rounds × (2P games ×1 + 3P ×1.5 + 4P ×2) ÷ all games.
// The simulation is adapted from gameboy9.github.io (js/strikes.js), under its license:
//   MIT License
//
//   Copyright (c) 2024 Patrick Fifield
//
//   Permission is hereby granted, free of charge, to any person obtaining a copy
//   of this software and associated documentation files (the "Software"), to deal
//   in the Software without restriction, including without limitation the rights
//   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
//   copies of the Software, and to permit persons to whom the Software is
//   furnished to do so, subject to the following conditions:
//
//   The above copyright notice and this permission notice shall be included in all
//   copies or substantial portions of the Software.
//
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
//   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
//   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
//   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
//   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
//   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
//   SOFTWARE.
var TDP = window.TDP || (window.TDP = {});

TDP.strikesim = (() => {
  // strikes per finishing place (1st, 2nd, …) for 2-, 3- and 4-player groups - the calculator's presets
  const TYPES = {
    fair: { name: 'Fair strikes', letter: 'F', d: [[0, 2], [0, 1, 2], [0, 1, 1, 2]] },
    progressive: { name: 'Progressive strikes', letter: 'P', d: [[0, 1], [0, 1, 2], [0, 1, 2, 3]] },
    single: { name: 'Single / slow strikes', letter: '1', d: [[0, 1], [0, 0, 1], [0, 0, 0, 1]] },
    lenient: { name: 'Lenient group strikes', letter: 'L', d: [[0, 1], [0, 0, 1], [0, 0, 1, 1]] },
    strict: { name: 'Strict group strikes', letter: 'S', d: [[0, 1], [0, 1, 1], [0, 0, 1, 1]] },
    oprah: { name: 'Oprah strikes', letter: 'O', d: [[0, 1], [0, 1, 1], [0, 1, 1, 1]] },
  };
  // Match Play's own settings (group_knockout / knockout): knockoutStrikeCount, knockoutFourPlayerStrikes (101 Fair 0/1/1/2,
  // 100 Progressive 0/1/2/3, 2 Traditional - two strikes a group, 1 Slow - one, 3 Fast - three) and, for Traditional /
  // Slow / Fast, knockoutThreePlayerStrikes (0 = two strikes in a 3-player group, 1 = one). Fair / Progressive: 3P 0/1/2.
  const MP4 = { 101: ['Fair strikes', [0, 1, 1, 2]], 100: ['Progressive strikes', [0, 1, 2, 3]], 2: ['Traditional (two strikes)', [0, 0, 1, 1]], 1: ['Slow (one strike)', [0, 0, 0, 1]], 3: ['Fast (three strikes)', [0, 1, 1, 1]] };
  function fromMatchPlay(t) {
    if (!t || !/knockout/.test(t.type || '')) return null;
    const n = Number(t.knockoutStrikeCount);
    if (t.type === 'knockout') return n > 0 ? { strikes: n, dist: [[0, 1], [0, 0, 1], [0, 0, 0, 1]], name: 'Head-to-head (one strike to the loser)', group: 2 } : null;
    const f = MP4[Number(t.knockoutFourPlayerStrikes)]; if (!f || !(n > 0)) return null;
    const three = f[1][3] >= 2 ? [0, 1, 2] : Number(t.knockoutThreePlayerStrikes) === 1 ? [0, 0, 1] : [0, 1, 1];
    return { strikes: n, dist: [[0, f[1][3] >= 2 ? 2 : 1], three, f[1]], name: f[0] + (f[1][3] >= 2 ? '' : `, ${three[1] ? 'two strikes' : 'one strike'} in 3-player groups`) };
  }
  function rng(seed) {
    if (seed == null) return Math.random;
    let a = (seed >>> 0) || 1;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // one tournament: returns rounds played; adds the matches of each size to games[0..2]
  function once(o, games, R) {
    let pl = [];
    for (let i = 0; i < o.players; i++) pl.push(o.start ? o.start(i) : 0);   // starting strikes (byes)
    let round = 0;
    while (pl.length > o.left) {
      round++;
      const order = pl.map((s, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      let k = 0;
      while (order.length - k > 1) {   // a lone player left over sits the round out
        const n = order.length - k;
        let size = 4;
        if ((o.group === 3 && n > 2) || (o.group === 4 && (n === 9 || n === 6 || n === 5 || n === 3))) size = 3;
        else if (o.group === 2 || n === 2) size = 2;
        games[size - 2]++;
        const d = o.dist[size - 2];   // equal skill: the draw order is the finishing order
        for (let p = 0; p < size; p++) pl[order[k + p]] += d[Math.min(p, d.length - 1)];
        k += size;
      }
      pl = pl.filter(s => s < o.strikes);
    }
    return round;
  }
  // o: { players, group (2-4), strikes (limit), type (key of TYPES) or dist, left (stop at, default 1), runs, seed }
  function run(o) {
    const dist = o.dist || (TYPES[o.type] || TYPES.fair).d, runs = o.runs || 10000, R = rng(o.seed);
    const opt = { players: Math.max(2, o.players | 0), group: Math.min(4, Math.max(2, o.group | 0 || 4)), strikes: Math.max(1, o.strikes | 0 || 3), left: Math.max(1, o.left | 0 || 1), dist, start: o.start };
    const games = [0, 0, 0]; let rounds = 0;
    for (let i = 0; i < runs; i++) rounds += once(opt, games, R);
    const all = games[0] + games[1] + games[2], avg = rounds / runs;
    const mg = all ? avg * (games[0] + 1.5 * games[1] + 2 * games[2]) / all : 0;
    return { mg: Math.round(mg * 100) / 100, rounds: Math.round(avg * 100) / 100, runs };
  }
  // the calculator page with this event filled in (its share link; it runs by itself when opened)
  function link(o) {
    const t = TYPES[o.type] || TYPES.fair, d = o.dist || t.d;
    const g = [d[0][0], d[0][1], d[1][0], d[1][1], d[1][2], d[2][0], d[2][1], d[2][2], d[2][3]];
    return `https://gameboy9.github.io/strikes.html?tourney1=${[t.letter, o.players, o.left || 1, o.group || 4, o.strikes || 3, ...g].join(',')}`;
  }
  return { TYPES, run, link, fromMatchPlay };
})();
