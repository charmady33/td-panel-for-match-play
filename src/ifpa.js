// "Submit to IFPA": a button on a completed tournament's Overview and a step-by-step page:
//   1 Results (qualifying + every finals merged, ties numbered right, checks)  2 Meaningful games (per format)
//   3 Format notes  4 Submit (IFPA Tournament Manager checklist)  5 Done (45-day reminder until ticked)
// Grading follows the IFPA TGP guide; anything the guide leaves to IFPA's calculators or to email is flagged.
var TDP = window.TDP || (window.TDP = {});

TDP.ifpa = (() => {
  const T = TDP;
  const DAY = 864e5, WINDOW_DAYS = 45, PCT_PER_GAME = 4;
  const IFPA_URL = 'https://www.ifpapinball.com/tournaments/manage/';   // IFPA Tournament Manager (log in first if asked)
  const IFPA_HOWTO = 'https://www.ifpapinball.com/how-to-submit-tournaments';
  const IFPA_REGISTER = 'https://www.ifpapinball.com/register';
  const TYPE_NAME = {
    matchplay: 'Head-to-head match play', group_matchplay: 'Group match play', target: 'Target match play', max_matchplay: 'Max match play',
    pace_matchplay: 'Pace match play', round_robin: 'Round robin', double_round_robin: 'Double round robin', frenzy: 'Flip Frenzy',
    manual_matchplay: 'Manual match play', knockout: 'Strike knockout', group_knockout: 'Group strike knockout', bracket: 'Single elimination bracket',
    double_bracket: 'Double elimination bracket', group_bracket: 'Group elimination bracket', golf_bracket: 'Pingolf elimination bracket',
    ladder: 'Ladder elimination bracket', amazingrace: 'Amazing Race', best_game: 'Best game', card_best_game: 'Card-based best game', golf: 'Pingolf', bowling: 'Pinbowling',
  };
  const DIRECT = new Set(['matchplay', 'group_matchplay', 'round_robin', 'double_round_robin', 'manual_matchplay', 'target']);
  const POINTS = new Set([...DIRECT, 'max_matchplay', 'pace_matchplay', 'frenzy']);   // standings by points: equal points = tied
  const arr = j => Array.isArray(j) ? j : (j && Array.isArray(j.data) ? j.data : []);
  const done = t => t && String(t.status) === 'completed';
  const ts = v => { const t = Date.parse(v); return isFinite(t) ? t : null; };

  // ---------- the family: qualifying + its finals (A, B, C...) ----------
  // item 154: split qualifying = one event - every group, then the finals (the groups are loaded in the background)
  const groupT = {};
  function family(D) {
    const sp = D.split && D.split.groups && D.split.groups.length > 1 ? D.split : null;
    if (sp) {
      const tOf = id => (id === D.tid ? D.t : groupT[id] || null);
      for (const id of sp.groups) if (!tOf(id) && !groupT['_' + id]) { groupT['_' + id] = 1; T.data.loadTournament(id, 60e3).then(t => { groupT[id] = t; render(T.data.D); }).catch(() => { delete groupT['_' + id]; }); }
      const groups = sp.groups.map(id => ({ tid: id, t: tOf(id), name: T.split.nameOf(sp, id, tOf(id)) }));
      const finals = (D.finals || []).filter(f => f.t);
      const all = [...groups.map(g => g.t).filter(Boolean), ...finals.map(f => f.t)];
      const completedAt = Math.max(0, ...all.map(t => ts(t.completedAt) || 0));
      return { qual: groups[0].t || D.t, finals, all, groups, split: sp, ready: groups.every(g => done(g.t)) && finals.length > 0 && finals.every(f => done(f.t)), completedAt: completedAt || null, qid: sp.groups[0] };
    }
    const qual = D.qual || D.t, finals = (D.finals || []).filter(f => f.t).sort((a, b) => a.linkIndex - b.linkIndex);
    const all = [qual, ...finals.map(f => f.t)];
    const completedAt = Math.max(...all.map(t => ts(t.completedAt) || 0));
    return { qual, finals, all, ready: all.every(done), completedAt: completedAt || null, qid: qual.tournamentId };
  }
  const state = F => (T.tstate[F.qid] || {}).ifpa || {};
  const saveState = (F, patch) => T.saveT(F.qid, { ifpa: { ...state(F), ...patch } });

  // item 100: a lower finals is open when no IFPA rank cutoff is set for its letter and no qualifying player has an
  // "… Ineligible" label with that letter
  function openDiv(F, X) {
    const L = (String(X.label).match(/^([A-Z])\b/i) || [])[1]; if (!L) return false;
    const div = (((T.tstate[F.qid] || {}).divs) || {})[L.toUpperCase()];
    if (div && +div.cutoff > 0) return false;
    return !(F.qual.players || []).some(p => T.finals.lettersOf(p).has(L.toUpperCase()));
  }

  // ---------- data ----------
  async function load(t) {
    const id = t.tournamentId, age = done(t) ? 864e5 : 0;
    const standings = arr(T.data.unwrap(await T.api.get(`/tournaments/${id}/standings`, age)));
    const rounds = arr(T.data.unwrap(await T.api.get(`/tournaments/${id}/rounds`, age)));
    const games = await T.api.all(`/tournaments/${id}/games`, age);
    const gtb = ((await T.store.get('t:' + id, {})) || {}).gtb || {};   // bracket tiebreakers played with the extension
    return { t, standings, rounds, games, gtb, pm: T.data.playerMap(t) };
  }

  // item 154: every group as one qualifying - standings of all (each row knows its group), the first group's rounds and
  // games for meaningful games (the groups play the same format; a difference is flagged), players from every group
  async function loadSplit(F) {
    const Gs = [];
    for (const g of F.groups) { const t = g.t || await T.data.loadTournament(g.tid, 60e3); const X = await load(t); X.name = g.name; X.tid = g.tid; Gs.push(X); }
    const seen = {}, twice = [];
    for (const X of Gs) for (const id of new Set([...X.standings.map(r => r.playerId), ...(X.t.players || []).map(p => p.playerId)])) { if (seen[id] && seen[id] !== X.tid) twice.push((X.pm[id] || {}).name || id); seen[id] = X.tid; }
    const Q = { ...Gs[0], standings: Gs.flatMap(X => X.standings.map(r => ({ ...r, group: X.tid }))), pm: Object.assign({}, ...Gs.map(X => X.pm)), groups: Gs, twice: [...new Set(twice)] };
    Q.t = { ...Gs[0].t, players: Gs.flatMap(X => X.t.players || []) };
    return Q;
  }

  // ---------- 1. results ----------
  // finals places first (A, then B, C...), then everyone else by qualifying position; ties share the place
  // and the next place skips (1, 1, 3); players who played no games are left out
  function results(Q, Fs) {
    const lines = [], used = new Set(), checks = [], left = [];
    const add = (rows, pm, from) => {
      const base = lines.length;
      rows.forEach((r, i) => {
        const first = rows.findIndex(x => x.position === r.position), p = pm[r.playerId] || {};
        lines.push({ place: base + first + 1, pid: r.playerId, name: p.name || ('Player #' + r.playerId), ifpa: p.ifpaId || null, from });
        used.add(r.playerId);
      });
    };
    for (const f of Fs) {
      // a tie broken with the extension's bracket tiebreaker: those players get separate places, in its finish order
      const tb = new Map();
      Object.values(f.gtb || {}).filter(x => x && x.status === 'done' && x.finish).forEach(x => x.finish.forEach((id, i) => tb.set(id, i)));
      // item 168: an accepted tie (B Finals and lower) - those players share the best of their places
      const same = new Map(); Object.values(f.gtb || {}).filter(x => x && x.status === 'done' && x.method === 'accept' && Array.isArray(x.ids)).forEach(x => { const ps = f.standings.filter(r => x.ids.map(Number).includes(Number(r.playerId))).map(r => r.position); if (ps.length) x.ids.forEach(id => same.set(Number(id), Math.min(...ps))); });
      const rows = [...f.standings].filter(r => r.gamesPlayed !== 0).map(r => same.has(Number(r.playerId)) ? { ...r, position: same.get(Number(r.playerId)) } : r).map(r => tb.has(r.playerId) ? { ...r, position: r.position + tb.get(r.playerId) / 100 } : r).sort((a, b) => a.position - b.position);
      add(rows, { ...Q.pm, ...f.pm }, f.label);
    }
    const qrows0 = [...Q.standings].sort((a, b) => a.position - b.position).filter(r => {
      if (used.has(r.playerId)) return false;
      if (r.gamesPlayed === 0) { left.push((Q.pm[r.playerId] || {}).name || r.playerId); return false; }
      return true;
    });
    // item 154: below the finals, players on the same points in their group share a place - a tiebreaker only decides
    // who makes the finals (Match Play gives its losers separate places); split qualifying: the same group place is a tie
    const byPts = POINTS.has(Q.t.type);
    const eff = new Map(); const grp = {};
    qrows0.forEach(r => (grp[r.group || 0] = grp[r.group || 0] || []).push(r));
    for (const rows of Object.values(grp)) for (const r of rows) {
      const same = byPts && r.points != null ? rows.filter(x => x.points != null && Number(x.points) === Number(r.points)) : [r];
      eff.set(r, Math.min(...same.map(x => x.position)));
    }
    const qrows = qrows0.map(r => ({ ...r, position: eff.get(r) })).sort((a, b) => a.position - b.position);
    add(qrows, Q.pm, Fs.length ? 'Qualifying' : '');
    // checks
    const missing = lines.filter(l => !l.ifpa);
    if (missing.length) checks.push({ kind: 'warn', text: `${missing.length} player${missing.length === 1 ? ' has' : 's have'} no IFPA number: ${missing.map(l => l.name).join(', ')}. IFPA matches them by name or adds them as new players. Add their numbers in Matchplay first if they have one.` });
    const seen = {}; lines.forEach(l => { if (l.ifpa) (seen[l.ifpa] = seen[l.ifpa] || []).push(l.name); });
    const dup = Object.entries(seen).filter(([, n]) => n.length > 1);
    if (dup.length) checks.push({ kind: 'err', text: 'Same IFPA number on more than one player: ' + dup.map(([id, n]) => `#${id} (${n.join(', ')})`).join('; ') });
    if (Q.twice && Q.twice.length) checks.push({ kind: 'err', text: `In more than one qualifying group: ${Q.twice.join(', ')}.` });
    const qset = new Set(Q.standings.map(r => r.playerId)), outsiders = lines.filter(l => l.from && l.from !== 'Qualifying' && !qset.has(l.pid));
    if (outsiders.length) checks.push({ kind: 'warn', text: `In finals but not in qualifying: ${outsiders.map(l => l.name).join(', ')}.` });
    const played = Q.standings.filter(r => r.gamesPlayed !== 0).length;
    if (lines.length !== played && !outsiders.length) checks.push({ kind: 'warn', text: `${lines.length} players listed but ${played} played in qualifying.` });
    if (left.length) checks.push({ kind: 'ok', text: `Left out (played no games): ${left.join(', ')}.` });
    if (!checks.some(c => c.kind !== 'ok')) checks.unshift({ kind: 'ok', text: `${lines.length} players, every one with an IFPA number, no duplicates.` });
    return { lines, checks, text: lines.map(l => `${l.place},${l.name},${l.ifpa || ''}`).join('\n') };
  }

  // ---------- 2. meaningful games ----------
  // per round: games each group plays, and the group bonus (majority 4-player x2, majority 3-player x1.5, 3/4 even x1.5)
  function roundInfo(X) {
    const rounds = [...X.rounds].sort((a, b) => ((a.index != null ? a.index : a.roundId) - (b.index != null ? b.index : b.roundId)));
    return rounds.map((r, idx) => {
      const gs = X.games.filter(g => g.roundId === r.roundId && !g.bye && g.set !== 9999);
      const bySet = {}; gs.forEach(g => (bySet[g.set] = bySet[g.set] || []).push(g));
      const groups = Object.values(bySet), sizes = groups.map(l => Math.max(...l.map(g => (g.playerIds || []).length)));
      const n = sizes.length, c = k => sizes.filter(s => s === k).length;
      const mult = !n ? 1 : c(4) * 2 > n ? 2 : c(3) * 2 > n ? 1.5 : (c(3) === c(4) && c(3) * 2 === n) ? 1.5 : 1;
      const counts = groups.map(l => l.length), gpg = counts.length ? counts.sort((a, b) => counts.filter(v => v === b).length - counts.filter(v => v === a).length)[0] : 0;
      const players = new Set(gs.flatMap(g => g.playerIds || []));
      return { idx, r, groups: n, sizes, mult, gpg, players, mixed: n > 1 && new Set(sizes).size > 1, size: n ? sizes.sort((a, b) => c(b) - c(a))[0] : 0 };
    }).filter(x => x.groups);
  }
  const multName = m => m === 2 ? '×2 (4-player groups)' : m === 1.5 ? '×1.5 (3-player groups)' : '';
  const n1 = v => Math.round(v * 10) / 10;
  const tableLookup = (tbl, n) => { for (const [lo, hi, v] of tbl) if (n >= lo && n <= hi) return v; return null; };
  const STRIKES = { 4: [[4, 4, 5], [5, 5, 6], [6, 6, 7], [7, 7, 8], [8, 10, 9], [11, 1e9, 10]], 3: [[3, 3, 3], [4, 5, 4], [6, 1e9, 5]], 2: [[2, 2, 1], [3, 1e9, 2]] };
  // IFPA TGP guide tables (item 156: complete, checked 2026-11; the single elimination ones also match gameboy9's calculator)
  const BRACKET = {
    1: [[4, 5, 2], [6, 11, 3], [12, 22, 4], [23, 45, 5], [46, 91, 6], [92, 189, 7], [190, 350, 8]],
    3: [[4, 4, 5], [5, 6, 6], [7, 7, 7], [8, 10, 8], [11, 13, 9], [14, 18, 10], [19, 24, 11], [25, 31, 12], [32, 42, 13], [43, 55, 14], [56, 73, 15], [74, 97, 16], [98, 127, 17], [128, 168, 18], [169, 222, 19], [223, 294, 20]],
    5: [[4, 4, 8], [5, 5, 9], [6, 6, 10], [7, 7, 11], [8, 8, 12], [9, 10, 13], [11, 12, 14], [13, 14, 15], [15, 17, 16], [18, 20, 17], [21, 24, 18], [25, 29, 19], [30, 34, 20], [35, 41, 21], [42, 49, 22], [50, 58, 23], [59, 69, 24], [70, 82, 25]],
    7: [[4, 4, 11], [5, 5, 13], [6, 6, 14], [7, 7, 15], [8, 9, 17], [10, 10, 18], [11, 11, 19], [12, 13, 20], [14, 15, 21], [16, 17, 22], [18, 19, 23], [20, 21, 24], [22, 24, 25]],
  };
  // winners bracket best-of / losers bracket best-of
  const DOUBLE = {
    '1/1': [[4, 7, 5], [8, 15, 6], [16, 31, 7], [32, 63, 8], [64, 127, 9], [128, 255, 10], [256, 511, 11]],
    '3/1': [[4, 4, 8], [5, 9, 9], [10, 19, 10], [20, 38, 11], [39, 76, 12], [77, 152, 13], [153, 304, 14], [305, 608, 15]],
    '3/3': [[4, 4, 11], [5, 5, 12], [6, 7, 13], [8, 9, 14], [10, 12, 15], [13, 17, 16], [18, 22, 17], [23, 29, 18], [30, 39, 19], [40, 51, 20], [52, 68, 21], [69, 90, 22], [91, 119, 23], [120, 157, 24], [158, 207, 25]],
    '5/1': [[4, 5, 12], [6, 11, 13], [12, 22, 14], [23, 45, 15], [46, 90, 16], [91, 181, 17], [182, 362, 18], [363, 724, 19]],
    '5/3': [[4, 4, 15], [5, 6, 16], [7, 7, 17], [8, 10, 18], [11, 13, 19], [14, 18, 20], [19, 24, 21], [25, 31, 22], [32, 42, 23], [43, 55, 24], [56, 73, 25]],
    '5/5': [[4, 4, 18], [5, 5, 19], [6, 6, 20], [7, 7, 21], [8, 8, 22], [9, 10, 23], [11, 12, 24], [13, 14, 25]],
  };

  // strikes to be out: from the standings if Match Play shows them (the most any eliminated player has), else unknown
  function strikesGuess(X) {
    const v = X.standings.map(r => Number(r.strikes != null ? r.strikes : r.points)).filter(x => Number.isInteger(x) && x > 0 && x < 30);
    return v.length ? Math.max(...v) : null;
  }
  // one tournament's meaningful games: { mg (null = TD enters it), math: [lines], flags: [text], bye: bool, info }
  function mgOf(X) {
    const t = X.t, type = t.type, R = roundInfo(X), out = { mg: null, math: [], flags: [], R };
    const players = X.standings.filter(r => r.gamesPlayed !== 0).length || X.standings.length;
    const allMult = (() => { const s = R.flatMap(x => x.sizes), n = s.length, c = k => s.filter(v => v === k).length; return !n ? 1 : c(4) * 2 > n ? 2 : c(3) * 2 > n ? 1.5 : 1; })();
    const avgPlayed = X.standings.length ? X.standings.reduce((s, r) => s + (r.gamesPlayed || 0), 0) / X.standings.length : 0;
    if (DIRECT.has(type)) {
      let sum = 0;
      const sig = {}; R.forEach(x => { const k = `${x.gpg}|${x.mult}`; (sig[k] = sig[k] || []).push(x); sum += x.gpg * x.mult; });
      Object.values(sig).forEach(l => out.math.push(`${l.length} round${l.length === 1 ? '' : 's'} × ${l[0].gpg} game${l[0].gpg === 1 ? '' : 's'}${l[0].mult !== 1 ? ' ' + multName(l[0].mult) : ''} = ${n1(l.length * l[0].gpg * l[0].mult)}`));
      out.mg = n1(sum);
      const mixed = R.filter(x => x.mixed);
      if (mixed.length) out.flags.push(`${mixed.length} round${mixed.length === 1 ? ' has' : 's have'} mixed group sizes; the bonus follows the majority of groups in each round.`);
    } else if (type === 'max_matchplay' || type === 'pace_matchplay') {
      out.mg = n1(avgPlayed * allMult);
      out.math.push(`average ${n1(avgPlayed)} games played${allMult !== 1 ? ' ' + multName(allMult) : ''} = ${out.mg}`);
      out.flags.push('The TGP guide has no fixed rule for this format; this uses the average games played. Confirm with IFPA.');
    } else if (type === 'frenzy') {
      out.mg = n1(avgPlayed / 2);
      out.math.push(`average ${n1(avgPlayed)} matches played ÷ 2 = ${out.mg}`);
    } else if (type === 'knockout' || type === 'group_knockout') {
      // item 155: IFPA grades strikes with its simulation calculator - the same method, run here (T.strikesim)
      const size = R.length ? Math.max(2, Math.min(4, Math.round(R.reduce((sm, x) => sm + x.size, 0) / R.length))) : 4;
      // Match Play's own strike settings when it has them (strike count, strike type, 3-player groups); else the TD's pick
      const mp = T.strikesim.fromMatchPlay(t), left = X.left || 1;
      if (mp) {
        const g = mp.group || size, sim = T.strikesim.run({ players, group: g, strikes: mp.strikes, dist: mp.dist, left });
        out.mg = sim.mg;
        out.math.push(`Strikes calculator method, 10,000 simulated events: ${players} players, ${g}-player groups, out at ${mp.strikes} strikes, ${mp.name}${left > 1 ? `, until ${left} remain` : ''} → ${sim.rounds} rounds on average = ${sim.mg}`);
        out.strk = { tid: t.tournamentId, size: g, strikes: mp.strikes, left, fromMp: true, link: T.strikesim.link({ players, group: g, strikes: mp.strikes, dist: mp.dist, left }) };
      } else {
        const k = X.strk || {}, guess = strikesGuess(X), n = +k.strikes || guess || 3, st = T.strikesim.TYPES[k.type] ? k.type : 'fair';
        const sim = T.strikesim.run({ players, group: size, strikes: n, type: st, left });
        out.mg = sim.mg;
        out.math.push(`Strikes calculator method, 10,000 simulated events: ${players} players, ${size}-player groups, ${n} strikes, ${T.strikesim.TYPES[st].name}${left > 1 ? `, until ${left} remain` : ''} → ${sim.rounds} rounds on average = ${sim.mg}`);
        out.strk = { tid: t.tournamentId, size, strikes: n, type: st, left, guessed: !k.strikes && !!guess, link: T.strikesim.link({ players, group: size, strikes: n, type: st, left }) };
      }
    } else if (type === 'bracket' || type === 'double_bracket') {
      const bo = [1, 3, 5, 7].includes(t.gamesPerRound) ? t.gamesPerRound : 1;
      if (type === 'bracket') {
        out.mg = tableLookup(BRACKET[bo] || [], players);
        out.math.push(`IFPA single elimination table, best of ${bo}, ${players} players = ${out.mg == null ? '?' : out.mg}`);
      } else {
        // item 156: the losers bracket can be shorter than the winners (best of 3 / best of 1…) - Match Play's setting if it
        // has one, else the TD's pick on this page, else the same as the winners
        const lb = [1, 3, 5].includes(+(X.losersBo || t.losersGamesPerRound || t.gamesPerRoundLosers)) ? +(X.losersBo || t.losersGamesPerRound || t.gamesPerRoundLosers) : Math.min(bo, 5);
        out.mg = tableLookup(DOUBLE[`${Math.min(bo, 5)}/${Math.min(lb, bo, 5)}`] || [], players);
        out.math.push(`IFPA double elimination table, winners best of ${Math.min(bo, 5)}, losers best of ${Math.min(lb, bo, 5)}, ${players} players = ${out.mg == null ? '?' : out.mg}`);
        out.dbl = { tid: t.tournamentId, w: Math.min(bo, 5), l: Math.min(lb, bo, 5) };
      }
      if (out.mg == null) out.flags.push(`${players} players is outside the IFPA table for this format. Contact IFPA and type the number in.`);
      out.flags.push('Check the best-of setting matches what was played (IFPA TGP guide tables).');
    } else if (!R.length && type !== 'amazingrace' && !/best_game|golf|bowling|ladder/.test(type)) {
      out.flags.push(`No played games found in ${t.name || 'this tournament'}. Type the number in.`);
    } else if (type === 'group_bracket') {
      // item 85, IFPA TGP guide "Common Playoff Structures (including byes)": Effective Rounds = the rounds the winner is
      // expected to play, every player in a round being equally likely to win. Going back from the final: the chance the
      // winner played round r = chance for round r+1 × (players who came up from round r) ÷ (players in round r+1).
      const first = {}; R.forEach(x => x.players.forEach(p => { if (first[p] == null) first[p] = x.idx; }));
      const fresh = x => [...x.players].filter(p => first[p] === x.idx).length;
      const pr = new Array(R.length).fill(0); pr[R.length - 1] = 1;
      for (let k = R.length - 2; k >= 0; k--) { const nx = R[k + 1], up = nx.players.size - fresh(nx); pr[k] = nx.players.size ? pr[k + 1] * up / nx.players.size : 0; }
      const evr = pr.reduce((s, v) => s + v, 0);
      out.mg = n1(R.reduce((s, x, k) => s + pr[k] * x.gpg * x.mult, 0));
      const late = R.slice(1).reduce((s, x) => s + fresh(x), 0);
      out.bye = late > 0; out.byes = late; out.evr = Math.round(evr * 100) / 100;
      const g0 = R[0] || {};
      out.math.push(`Effective rounds ${out.evr}${out.bye ? ` (${late} player${late === 1 ? '' : 's'} with byes)` : ''} × ${g0.gpg || 0} games${g0.mult && g0.mult !== 1 ? ' ' + multName(g0.mult) : ''} = ${out.mg}`);
      if (out.bye) out.math.push(`by round: ${R.map((x, k) => `${x.r.name || 'round ' + (k + 1)} ${x.players.size} players, played by the winner ${Math.round(pr[k] * 100)}%`).join(' · ')}`);
    } else if (type === 'amazingrace') {
      out.mg = Math.max(0, players - 1); out.math.push(`${players} players − 1 = ${out.mg}`);
    } else if (type === 'ladder' || type === 'golf_bracket') {
      out.flags.push(`Use IFPA's ${type === 'ladder' ? 'ladder calculator (laddertgp.slapsave.com)' : 'calculator / contact IFPA'} and type the number in.`);
    } else if (type === 'best_game' || type === 'card_best_game') {
      out.flags.push('Count the scores that make up a qualifying total (not every game available). Open qualifying adds 1% per hour (max 20%). Type the number in.');
    } else if (type === 'golf' || type === 'bowling') {
      out.flags.push(type === 'bowling' ? 'Pinbowling: each frame counts 1/3 of a game (10 frames = 3.33, or 4 with a 10th-frame extra). Type the number in.' : 'Pingolf: see IFPA\'s Pingolf rules (course multiplier). Type the number in.');
    } else out.flags.push('Format not covered by the TGP guide: contact IFPA. Type the number in.');
    out.players = players;
    return out;
  }

  // the whole event: qualifying counts only if the A finals cut at least half the field; finals = A's (winner's) path
  function grade(Q, Fs, st = {}) {
    // the TD's picks on this page (item 155: strike type / strikes; 156: losers bracket best-of), per tournament
    for (const X of [Q, ...Fs]) { const id = X.t.tournamentId; X.strk = (st.strk || {})[id] || null; X.losersBo = (st.lbo || {})[id] || null; }
    if (Fs.length) Q.left = Fs[0].standings.filter(r => r.gamesPlayed !== 0).length || Fs[0].standings.length;   // strikes as qualifying: until the finals field remains
    const q = mgOf(Q), f = Fs.map(mgOf), parts = [], warns = [];
    // item 154: split qualifying - every group should give the same number (same format); flag it when they don't
    if (Q.groups && Q.groups.length > 1 && !/knockout/.test(Q.t.type)) {
      const per = Q.groups.map(X => ({ name: X.name, mg: mgOf({ ...X, strk: Q.strk, left: Q.left }).mg }));
      if (new Set(per.map(x => x.mg)).size > 1) warns.push(`The qualifying groups don't match: ${per.map(x => `${x.name} ${x.mg == null ? '?' : x.mg}`).join(', ')} meaningful games. ${per[0].name}'s number is used - check the groups' settings.`);
    }
    const best = new Set(['best_game', 'card_best_game', 'golf', 'bowling']).has(Q.t.type);
    let total = 0, unknown = false;
    if (Fs.length) {
      const A = Fs[0], aSize = A.standings.filter(r => r.gamesPlayed !== 0).length || A.standings.length, field = q.players;
      const cut = field ? 1 - aSize / field : 0, counts = aSize <= field / 2;
      parts.push({ label: `Qualifying · ${TYPE_NAME[Q.t.type] || Q.t.type}`, ...q, counts, note: counts ? `${field} → ${aSize} in A finals (${Math.round(cut * 100)}% cut): counts` : `${field} → ${aSize} in A finals is less than a 50% cut: qualifying is seeding only and doesn't count` });
      if (!counts) warns.push('Qualifying cut is under 50%, so qualifying games don\'t count toward TGP.');
      if (counts) { if (q.mg == null) unknown = true; else total += q.mg; }
      parts.push({ label: `${A.label} · ${TYPE_NAME[A.t.type] || A.t.type}`, ...f[0], counts: true, note: 'Effective rounds - the rounds the winner is expected to play (IFPA TGP guide)' });
      if (f[0].mg == null) unknown = true; else total += f[0].mg;
      Fs.slice(1).forEach((x, i) => parts.push({ label: `${x.label} · ${TYPE_NAME[x.t.type] || x.t.type}`, ...f[i + 1], counts: false, note: x.open ? 'Lower division: doesn\'t add to TGP' : 'Lower division: doesn\'t change places or add to TGP (places come from A finals + qualifying)' }));
    } else {
      parts.push({ label: TYPE_NAME[Q.t.type] || Q.t.type, ...q, counts: true, note: '' });
      if (best) warns.push('Best-game style events need a finals with direct play for at least 10% of players, and a cut of at least half the field.');
      if (q.mg == null) unknown = true; else total += q.mg;
    }
    parts.filter(p => p.counts).forEach(p => p.flags.forEach(x => warns.push(x)));
    if (total * PCT_PER_GAME > (Fs.length ? 200 : 100)) warns.push(`${n1(total)} meaningful games is over ${Fs.length ? 200 : 100}% TGP - IFPA caps TGP, so the extra doesn't count. Check with IFPA if unsure.`);
    return { parts, total: n1(total), unknown, warns: [...new Set(warns)] };
  }

  // ---------- 3. format notes ----------
  function notes(F, Q, Fs, G, mg) {
    const L = [], q = G.parts[0];
    const desc = (X, p) => {
      const R = p.R || [], size = R.length ? R[0].size : 0, gpg = R.length ? R[0].gpg : X.t.gamesPerRound;
      if (DIRECT.has(X.t.type)) return `${p.players} players, ${R.length} round${R.length === 1 ? '' : 's'} of ${gpg}-game ${size ? size + '-player ' : ''}${(TYPE_NAME[X.t.type] || '').toLowerCase()}`;
      if (X.t.type === 'group_bracket') {
        const adv = R.length > 1 && R[0].groups ? Math.round((R[1].players.size - (p.byes || 0)) / R[0].groups) : 2;   // (byes = players who joined after round 1)
        return `${size ? size + '-player groups, ' : ''}${gpg} games/round${p.bye ? `. Seeds 1-${p.byes} had byes to round 2` : ''}; top ${adv} per group advance`;
      }
      return `${p.players} players, ${(TYPE_NAME[X.t.type] || X.t.type).toLowerCase()}`;
    };
    const mgTxt = p => p.counts && p.mg != null ? ` (${p.mg} MG${p.evr != null && p.bye ? `, ${p.evr} effective rounds` : ''})` : '';
    const Gs = Q.groups && Q.groups.length > 1 ? Q.groups : null;
    if (Gs) {   // item 154: split qualifying first, with each group's size and how many of each made the finals
      const inA = new Set(Fs.length ? Fs[0].standings.map(r => r.playerId) : []);
      const cnt = X => X.standings.filter(r => r.gamesPlayed !== 0).length || X.standings.length;
      const per = Gs.map(X => X.standings.filter(r => inA.has(r.playerId)).length), same = new Set(per).size === 1;
      L.push(`Split qualifying: ${Gs.map(X => `${X.name} (${cnt(X)} players)`).join(Gs.length === 2 ? ' and ' : ', ')}, same format; each player played one group.${Fs.length ? ` ${same ? `Top ${per[0]} of each group` : Gs.map((X, i) => `${per[i]} from ${X.name}`).join(', ')} to the finals (${per.reduce((a, b) => a + b, 0)}).` : ''}`);
    }
    if (Fs.length) {
      const sizes = Fs.map(f => (f.standings.filter(r => r.gamesPlayed !== 0).length || f.standings.length));
      L.push(`Qualifying${Gs ? ' (all groups)' : ''}: ${desc(Q, q)}${mgTxt(q)}. Top ${sizes[0]} to finals${Fs.length > 1 ? Fs.slice(1).map((f, i) => `, next ${sizes[i + 1]} to ${f.label}`).join('') : ''}.`);
      L.push(`Finals: ${desc(Fs[0], G.parts[1])}${mgTxt(G.parts[1])}.`);
    } else L.push(`${desc(Q, q)}${mgTxt(q)}.`);
    Fs.filter(f => f.open).forEach(f => L.push(`${f.label.replace(/finals$/, 'Finals')} had no restrictions (open to every player who qualified for it).`));
    // item 168: ties accepted in a lower finals (no tiebreaker game)
    Fs.forEach(f => Object.values(f.gtb || {}).filter(x => x && x.status === 'done' && x.method === 'accept' && Array.isArray(x.ids)).forEach(x => L.push(`${f.label.replace(/finals$/, 'Finals')}: ${x.ids.map(id => ((f.pm || {})[id] || (Q.pm || {})[id] || {}).name || id).join(', ')} tied for ${T.ord(x.place)} (tie accepted, no tiebreaker).`)));
    L.push(`Total: ${mg} meaningful games.`);
    const tb = (Gs ? Gs.map(X => X.tid) : [F.qid]).some(id => Object.values((T.tstate[id] || {}).tb || {}).some(x => x && x.method && x.kind !== 'backup' && (x.status === 'done' || x.final)));
    if (tb) L.push('Qualifying ties broken with played tiebreaker games.');
    const url = id => `https://app.matchplay.events/tournaments/${id}`;
    if (Gs) { Gs.forEach(X => L.push(`${X.name}: ${url(X.tid)}`)); Fs.forEach(f => L.push(`${f.t.name || f.label}: ${url(f.t.tournamentId)}`)); }
    else F.all.forEach(t => L.push(url(t.tournamentId)));
    return L.join('\n');
  }

  // ---------- button on the Overview ----------
  // a copy of Matchplay's own "Re-open tournament" button (same classes, so same size, colour and dark mode),
  // on its own row right under it, with the deadline in small grey text below
  function render(D) {
    const reopen = T.routePage() === 'overview' && D && D.t && D.isTD ? T.findBtn(document.querySelector('main') || document, /^Re-open tournament$/) : null;
    let box = document.getElementById('tdp-ifpa-btn');
    if (!reopen) { if (box) box.remove(); return; }
    if (!done(D.t)) { if (!render.kick || Date.now() - render.kick > 10e3) { render.kick = Date.now(); T.data.refresh(true); } }   // just completed: catch up
    const F = family(D), s = state(F);
    let sub = '', subCls = '';
    if (!F.ready) sub = `${F.finals.some(f => !done(f.t)) ? 'Finals not completed yet' : 'Qualifying not completed yet'} - submitted once for the whole event`;
    else if (s.submittedAt) sub = `Submitted ${new Date(s.submittedAt).toLocaleDateString()}`;
    else { const left = F.completedAt ? Math.ceil((F.completedAt + WINDOW_DAYS * DAY - Date.now()) / DAY) : null; if (left != null) { sub = left > 0 ? `${left} day${left === 1 ? '' : 's'} left to submit` : "IFPA's 45-day window has passed - contact IFPA"; if (left <= 7) subCls = 'red'; } }
    const wrap = reopen.parentElement && reopen.parentElement.tagName === 'SPAN' ? reopen.parentElement : reopen;   // Matchplay wraps the button in a span
    if (!box || wrap.nextElementSibling !== box) {
      if (box) box.remove();
      box = document.createElement('div'); box.id = 'tdp-ifpa-btn'; box.style.marginTop = '8px';
      const copy = wrap.cloneNode(true), btn = copy.tagName === 'BUTTON' ? copy : copy.querySelector('button');
      btn.removeAttribute('disabled'); btn.type = 'button'; btn.dataset.tdpIfpa = '1';
      btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); open(T.data.D); });
      const note = document.createElement('div'); note.className = 'tdp-ifpa-note'; note.style.cssText = 'font-size:12px;text-align:center;margin-top:4px';
      box.append(copy, note);
      wrap.after(box);
    }
    const btn = box.querySelector('[data-tdp-ifpa]'), label = s.submittedAt ? 'IFPA submission ✓' : 'Submit to IFPA';
    if (btn.textContent.trim() !== label) btn.textContent = label;
    if (s.submittedAt) { btn.style.backgroundColor = '#059669'; btn.dataset.green = '1'; }
    else if (btn.dataset.green) { btn.style.backgroundColor = ''; delete btn.dataset.green; }   // only undo our own colour
    const note = box.querySelector('.tdp-ifpa-note');
    const nh = T.esc(sub) + (F.ready && !s.submittedAt ? ` · <a href="${IFPA_URL}" target="_blank" rel="noopener" style="color:#4f46e5">Submit at IFPA ↗</a>` : '');
    if (note.dataset.h !== nh) { note.dataset.h = nh; note.innerHTML = nh; }
    note.style.color = subCls ? '#e11d48' : '#9ca3af';
  }

  // ---------- the page ----------
  let host = null, cur = null;
  const CSS = () => `${T.panel.CSS}
:host{all:initial}
.ov{position:fixed;inset:0;background:rgba(17,24,39,.5);z-index:2147483000;display:flex;align-items:flex-start;justify-content:center;padding:4vh 16px;overflow:auto}
.dlg{background:var(--card);border-radius:8px;box-shadow:0 20px 40px rgba(0,0,0,.25);width:760px;max-width:100%;font-family:ui-sans-serif,system-ui,sans-serif;font-size:14px;color:var(--text)}
.dh{padding:14px 20px 12px;font-size:18px;font-weight:500}
.db{padding:4px 20px 20px;max-height:80vh;overflow:auto;border-top:1px solid var(--line)}
h3{font-size:15px;font-weight:600;margin:18px 0 6px}
ol.steps1{margin:4px 0 8px;padding-left:20px}ol.steps1 li{padding:2px 0}
.df{background:var(--head);padding:12px 20px;display:flex;justify-content:space-between;gap:8px;border-radius:0 0 8px 8px;flex-wrap:wrap}
textarea{width:100%;min-height:220px;font:12px/1.5 ui-monospace,Menlo,monospace;border:1px solid #d1d5db;border-radius:6px;padding:8px;color:var(--text);background:var(--card);box-sizing:border-box}
.chk{display:flex;gap:8px;padding:6px 8px;border-radius:6px;margin-bottom:6px;font-size:13px}
.chk.ok{background:#ecfdf5;color:#065f46}.chk.warn{background:#fffbeb;color:#92400e}.chk.err{background:#fef2f2;color:#991b1b}
.dark .chk.ok{background:#022c22;color:#a7f3d0}.dark .chk.warn{background:#3b2a06;color:#fde68a}.dark .chk.err{background:#4c0519;color:#fecdd3}
table{width:100%;border-collapse:collapse}td,th{padding:5px 6px;border-top:1px solid var(--line);text-align:left;vertical-align:top}
.big{font-size:28px;font-weight:600}
ol.todo{padding-left:0;list-style:none}ol.todo li{display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-top:1px solid var(--line)}`;
  

  async function open(D) {
    const F = family(D);
    cur = { F, loading: true };
    if (!host) {
      host = document.createElement('div'); host.id = 'tdp-ifpa';
      host.attachShadow({ mode: 'open' });
      host.shadowRoot.addEventListener('click', onClick); host.shadowRoot.addEventListener('change', onChange);
      document.documentElement.appendChild(host);
    }
    draw();
    try {
      const Q = F.split ? await loadSplit(F) : await load(F.qual), Fs = [];
      for (const [i, f] of F.finals.entries()) { const X = await load(f.t); X.label = `${(f.t.name || '').match(/\b([A-Z]) Finals\b/i) ? RegExp.$1.toUpperCase() : T.letter(i)} finals`; Fs.push(X); }
      // places: A finals + qualifying (item 86), plus B, C… finals in order while they're open to everyone (item 100)
      let k = 1; while (k < Fs.length && openDiv(F, Fs[k])) Fs[k++].open = true;
      cur.Q = Q; cur.Fs = Fs; cur.R = results(Q, Fs.slice(0, k)); cur.G = grade(Q, Fs, state(F));
    } catch (e) { cur.err = T.apiErrorText ? T.apiErrorText(e) : String(e); }
    cur.loading = false; draw();
  }
  function close() { if (host) host.remove(); host = null; cur = null; }
  const mgNow = () => { const o = state(cur.F).mg; return o != null && o !== '' ? Number(o) : cur.G.total; };

  // items 155 / 156: the settings IFPA's numbers depend on, right by the number (changing one works it out again)
  function extra(p) {
    if (p.strk && p.strk.fromMp) return `<div class="gap mt" style="align-items:center"><span class="small">Strike settings from Match Play.</span> <a class="link" href="${p.strk.link}" target="_blank" rel="noopener">Check on the calculator ↗</a></div><div class="small">The number can move a little between runs (it's a simulation, like IFPA's calculator).</div>`;
    if (p.strk) {
      const k = p.strk, types = T.strikesim.TYPES;
      return `<div class="gap mt" style="flex-wrap:wrap;align-items:center"><select data-f="strkType" data-tid="${k.tid}" style="width:auto">${Object.entries(types).map(([v, x]) => `<option value="${v}"${v === k.type ? ' selected' : ''}>${x.name}</option>`).join('')}</select>
        <label class="gap" style="align-items:center">out at <input type="number" min="1" max="30" data-f="strkN" data-tid="${k.tid}" value="${k.strikes}" style="width:60px"> strikes</label>
        <a class="link" href="${k.link}" target="_blank" rel="noopener">Check on the calculator ↗</a></div>
        <div class="small">${k.guessed ? 'Strikes guessed from the standings - check them and the strike type.' : 'Pick the strike type and strikes you played.'} The number can move a little between runs (it's a simulation, like IFPA's calculator).</div>`;
    }
    if (p.dbl) return `<div class="gap mt" style="align-items:center">Losers bracket: best of <select data-f="lbo" data-tid="${p.dbl.tid}" style="width:auto">${[1, 3, 5].filter(v => v <= p.dbl.w).map(v => `<option value="${v}"${v === p.dbl.l ? ' selected' : ''}>${v}</option>`).join('')}</select></div>`;
    return '';
  }
  function draw() {
    if (!host || !cur) return;
    const F = cur.F, s = state(F);
    const db0 = host.shadowRoot.querySelector('.db'), y = db0 ? db0.scrollTop : 0;
    const left = F.completedAt ? Math.ceil((F.completedAt + WINDOW_DAYS * DAY - Date.now()) / DAY) : null;
    const due = s.submittedAt ? `<span class="badge b-green">Submitted ${new Date(s.submittedAt).toLocaleDateString()}</span>`
      : left == null ? '' : `<span class="badge ${left <= 7 ? 'b-rose' : 'b-amber'}">${left > 0 ? `Due in ${left} day${left === 1 ? '' : 's'}` : 'Past the 45-day window'}</span>`;
    let body = '';
    if (cur.loading) body = '<div class="small">Loading standings and games…</div>';
    else if (cur.err) body = `<div class="chk err">${T.esc(cur.err)}</div>`;
    else {
      if (!F.ready) body += `<div class="chk warn">! <span>${F.all.filter(t => !done(t)).map(t => T.esc(t.name)).join(', ')} ${F.all.filter(t => !done(t)).length === 1 ? 'is' : 'are'} not completed yet. Results go to IFPA once, for the whole event: complete ${F.all.filter(t => !done(t)).length === 1 ? 'it' : 'them'} first.</span></div>`;
      // checks
      const probs = cur.R.checks.filter(c => c.kind !== 'ok').concat([]);
      body += `<h3>Checks</h3>${probs.length ? probs.map(c => `<div class="chk ${c.kind}">${c.kind === 'err' ? '✕' : '!'} <span>${T.esc(c.text)}</span></div>`).join('') : '<div class="chk ok">✓ <span>Ready to submit.</span></div>'}`;
      // results
      body += `<h3>Results</h3><div class="small mb">Finals places first${cur.Fs.length > 1 ? ' (A, then the other divisions)' : ''}, then everyone else by qualifying position. Tied players share a place and the next place is skipped. Format: place,name,IFPA number.</div>
        <textarea readonly data-copy="results">${T.esc(cur.R.text)}</textarea>
        <div class="gap mt"><button class="btn" data-act="copy" data-what="results">Copy results</button></div>`;
      // meaningful games
      body += `<h3>Meaningful games</h3><div class="small mb">They set the event's TGP (each one is worth ${PCT_PER_GAME}%). Worked out from each tournament's format and its Matchplay games, following the IFPA TGP guide.</div>
        <table><tr><th>Part</th><th>Games</th><th>How</th></tr>${cur.G.parts.map(p => `<tr><td><b>${T.esc(p.label)}</b><div class="small">${T.esc(p.note || '')}</div></td><td class="big" style="font-size:18px;${p.counts ? '' : 'opacity:.45;text-decoration:line-through'}">${p.mg == null ? '?' : p.mg}</td><td class="small">${p.math.map(T.esc).join('<br>') || '-'}${extra(p)}</td></tr>`).join('')}</table>
        ${cur.G.warns.map(w => `<div class="chk warn mt">! <span>${T.esc(w)}</span></div>`).join('')}
        <div class="gap mt" style="align-items:center"><span>Total meaningful games</span><input type="number" step="0.5" min="0" data-f="mg" value="${mgNow()}" style="width:90px"><span class="small">${s.mg != null && s.mg !== '' ? `you changed it (worked out: ${cur.G.total}${cur.G.unknown ? ' + ?' : ''})` : cur.G.unknown ? 'part of this needs your number' : 'worked out'} · ≈ ${Math.round(mgNow() * PCT_PER_GAME)}% TGP before IFPA's own limits</span></div>`;
      // notes
      body += `<h3>Format notes</h3><div class="small mb">For the notes / description box: format, the cut, byes, meaningful games and the Matchplay links.</div>
        <textarea data-copy="notes" data-f="notes" style="min-height:150px">${T.esc(s.notes != null ? s.notes : notes(F, cur.Q, cur.Fs, cur.G, mgNow()))}</textarea>
        <div class="gap mt"><button class="btn" data-act="copy" data-what="notes">Copy notes</button>${s.notes != null ? '<button class="btn sec" data-act="resetNotes">Rebuild from Matchplay</button>' : ''}</div>`;
      // what to do at IFPA
      body += `<h3>At IFPA</h3><ol class="steps1">
        <li><a class="link" href="${IFPA_URL}" target="_blank" rel="noopener">Open Submit at IFPA ↗</a> (log in with your director account - it's separate from your IFPA player account)</li>
        <li>Pick this event (the one on the IFPA calendar)</li><li>Paste the results</li><li>Enter ${mgNow()} meaningful games if asked</li><li>Paste the notes</li><li>Submit, then open the results view to check them</li><li>Tick <b>Done</b> here</li></ol>
        <div class="small">IFPA wants results within ${WINDOW_DAYS} days of the event. <a class="link" href="${IFPA_HOWTO}" target="_blank" rel="noopener">How to submit</a> · <a class="link" href="${IFPA_REGISTER}" target="_blank" rel="noopener">No director account? Create one</a></div>`;
    }
    host.shadowRoot.innerHTML = `<style>${CSS()}</style><div class="wrap${TDP.isDark() ? ' dark' : ''}"><div class="ov" data-act="bg"><div class="dlg">
      <div class="dh gap" style="align-items:center;flex-wrap:wrap"><span class="flex1">Submit to IFPA <span class="small">· ${T.esc(F.qual.name || '')}</span></span>${due}
        <a class="btn sm" href="${IFPA_URL}" target="_blank" rel="noopener">Submit results at IFPA ↗</a>
        <label class="gap small" style="color:var(--text)"><input type="checkbox" data-f="done" ${s.submittedAt ? 'checked' : ''}> Done</label>
        <button class="icon" data-act="close" title="Close">✕</button></div>
      <div class="db">${body}</div>
    </div></div></div>`;
    const db = host.shadowRoot.querySelector('.db'); if (db && y) db.scrollTop = y;
  }

  async function onClick(e) {
    const a = e.target.closest('[data-act]'); if (!a || !cur) return;
    if (a.dataset.act === 'bg' && e.target !== a) return;
    const act = a.dataset.act;
    if (act === 'bg' || act === 'close') return close();
    if (act === 'copy') {
      const txt = a.dataset.what === 'results' ? cur.R.text : (state(cur.F).notes != null ? state(cur.F).notes : notes(cur.F, cur.Q, cur.Fs, cur.G, mgNow()));
      try { await navigator.clipboard.writeText(txt); a.textContent = 'Copied ✓'; } catch (err) { const ta = host.shadowRoot.querySelector(`[data-copy=${a.dataset.what}]`); if (ta) { ta.select(); document.execCommand('copy'); a.textContent = 'Copied ✓'; } }
      setTimeout(() => { if (a.isConnected) a.textContent = a.dataset.what === 'results' ? 'Copy results' : 'Copy notes'; }, 1500);
      return;
    }
    if (act === 'resetNotes') { await saveState(cur.F, { notes: null }); return draw(); }
    if (act === 'submitted') { await saveState(cur.F, { submittedAt: Date.now() }); T.inpage.render && T.inpage.render(); return draw(); }
    if (act === 'unsubmit') { await saveState(cur.F, { submittedAt: null }); return draw(); }
  }
  async function onChange(e) {
    const el = e.target; if (!cur) return;
    if (el.dataset.f === 'mg') { const v = el.value === '' ? null : Number(el.value); await saveState(cur.F, { mg: v === cur.G.total ? null : v }); return draw(); }
    if (el.dataset.f === 'notes') { await saveState(cur.F, { notes: el.value }); return; }
    if (el.dataset.f === 'strkType' || el.dataset.f === 'strkN' || el.dataset.f === 'lbo') {
      const s0 = state(cur.F), id = el.dataset.tid;
      if (el.dataset.f === 'lbo') await saveState(cur.F, { lbo: { ...(s0.lbo || {}), [id]: +el.value } });
      else { const k = { ...((s0.strk || {})[id] || {}) }; if (el.dataset.f === 'strkType') k.type = el.value; else k.strikes = Math.max(1, +el.value || 1); await saveState(cur.F, { strk: { ...(s0.strk || {}), [id]: k } }); }
      cur.G = grade(cur.Q, cur.Fs, state(cur.F)); return draw();
    }
    if (el.dataset.f === 'done') { await saveState(cur.F, { submittedAt: el.checked ? Date.now() : null }); if (T.inpage.render) T.inpage.render(); return draw(); }
  }

  return { render, open, close, results, mgOf, grade, notes, family, openDiv };
})();
