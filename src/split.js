// TD Panel for Match Play - split qualifying (items 116-120): two or more qualifying groups (e.g. Early / Late) feed one
// finals. Match Play can link a finals to one qualifying only, so the extension keeps the set itself:
//   T.tstate[tid].split = { groups: [tid, …], finals: tid, names: { tid: 'Early Group', … } } on every member.
// Rules (from the 2026 Space City Open, #266106 / #266107 -> #278290): each group's own cut line (the same for every group)
// decides who qualifies; seeds strictly alternate between the groups - the group whose 1st place has the most points goes
// first, then #1 of the other, #2 of the first… Ties keep each group's own order (break them there, or set them by hand).
// A player plays one group only. Finals check-in opens once every group is completed.
var TDP = window.TDP || (window.TDP = {});

TDP.split = (() => {
  const T = TDP;
  const of = tid => { const s = (T.tstate[tid] || {}).split; return s && Array.isArray(s.groups) && s.groups.length > 1 && s.finals ? s : null; };
  const nameOf = (s, tid, t) => (s.names || {})[tid] || (t && t.name) || ('#' + tid);
  const done = t => !!t && String(t.status) === 'completed';

  // every group's tournament (players) and standings; the API / other tabs' page data, cached a little
  async function groups(s, maxAge = 30e3) {
    const out = [];
    for (const gid of s.groups) {
      const t = await T.data.loadTournament(gid, maxAge);
      let standings = [];
      const sh = T.page ? await T.page.shared(gid, maxAge) : null;
      if (sh && sh.standings) standings = sh.standings;
      else standings = T.data.arr(T.data.unwrap(await T.api.get(`/tournaments/${gid}/standings`, maxAge)));
      out.push({ tid: gid, t, name: nameOf(s, gid, t), standings });
    }
    return out;
  }
  // one group's qualifiers in its own order (positions; tied players in Match Play's order, after any resolved ties)
  function ranked(g) {
    const pm = T.data.playerMap(g.t);
    return [...(g.standings || [])].sort((a, b) => (a.position || 999) - (b.position || 999))
      .filter(r => { const p = pm[r.playerId]; return p && (!p.tournamentPlayer || p.tournamentPlayer.status !== 'inactive'); })
      .map(r => ({ ...r, p: pm[r.playerId], group: g.tid }));
  }
  const cutOf = g => { const c = (g.t && g.t.playoffsCutoffs) || []; return c.length ? +c[0].value || 0 : 0; };
  // the combined finals order: qualifiers alternate between the groups; then everyone else (backups), alternating too
  function combine(gs) {
    const lists = gs.map(g => ({ g, rows: ranked(g), cut: cutOf(g) }));
    const pts = l => Number((l.rows[0] || {}).points) || 0;
    const order = lists.map((l, i) => ({ l, i })).sort((a, b) => (pts(b.l) - pts(a.l)) || (a.i - b.i)).map(x => x.l);   // highest 1st place goes first
    const alt = take => { const out = []; const qs = order.map(l => take(l)); for (let k = 0; qs.some(q => k < q.length); k++) for (const q of qs) if (k < q.length) out.push(q[k]); return out; };
    const quals = alt(l => l.cut ? l.rows.slice(0, l.cut) : l.rows), rest = alt(l => l.cut ? l.rows.slice(l.cut) : []);
    return { quals, rest, first: order[0] ? order[0].g : null, cut: Math.max(0, ...lists.map(l => l.cut)) };
  }

  // finals view: a stand-in qualifying made of every group (players of all groups, standings renumbered in the combined
  // order, one cut line of cut × groups) - check-in, the roster and seeds then work as for one qualifying
  async function virtual(D) {
    const s = of(D.tid); if (!s) return null;
    const gs = await groups(s);
    const c = combine(gs), all = [...c.quals, ...c.rest];
    const players = [], seen = new Set();
    for (const g of gs) for (const p of (g.t && g.t.players) || []) if (!seen.has(p.playerId)) { seen.add(p.playerId); players.push(p); }
    const base = gs[0].t || {}, noCut = gs.some(g => !cutOf(g));   // (item 122: a group without its cutoff line yet - no roster)
    const qual = { ...base, tournamentId: gs[0].tid, name: gs.map(g => g.name).join(' + '), status: gs.every(g => done(g.t)) ? 'completed' : 'started', players, splitNoCut: noCut ? gs.filter(g => !cutOf(g)).map(g => g.name) : null,
      playoffsCutoffs: noCut ? [] : [{ index: 0, value: c.quals.length, cumulative: c.quals.length, text: ((base.playoffsCutoffs || [])[0] || {}).text || 'FINALS CUTOFF', color: ((base.playoffsCutoffs || [])[0] || {}).color || 'green' }] };
    const standings = all.map((r, i) => ({ ...r, position: i + 1, manualTiebreakerGroup: null, splitGroup: r.group }));
    return { qual, standings, gs, combined: c };
  }
  // seeds for the finals: names in the combined order, only those who are (or are being put) in the finals
  async function seedNames(D, inAfter) {
    const s = of(D.tid); if (!s) return null;
    const c = combine(await groups(s, 0));
    return [...c.quals, ...c.rest].filter(r => inAfter.has(r.playerId)).map(r => r.p.name);
  }
  // check-in opens once every group is completed
  async function allDone(D) { const s = of(D.tid); if (!s) return true; for (const gid of s.groups) { const t = await T.data.loadTournament(gid, 30e3); if (!done(t)) return false; } return true; }
  // players entered in more than one group (one group only - item 116)
  async function overlap(D) {
    const s = of(D.tid); if (!s) return [];
    const by = {}; for (const gid of s.groups) { const t = await T.data.loadTournament(gid, 30e3); for (const p of (t && t.players) || []) (by[p.playerId] = by[p.playerId] || { name: p.name, g: [] }).g.push(nameOf(s, gid, t)); }
    return Object.values(by).filter(x => x.g.length > 1);
  }

  // ---------- warning on a group's Players tab: a player in two groups ----------
  let ovAt = 0, ovList = [], ovTid = null;
  function render(D) {
    if (T.isFrame) return;
    if (D && D.t) setting(D);
    const s = D && D.t && of(D.tid), on = s && D.isTD && s.groups.includes(D.tid) && T.routePage() === 'players';
    const table = on ? document.querySelector('main table') : null;
    if (!table) { T.inpage.block('tdp-split-warn', null); return; }
    if (ovTid !== D.tid || Date.now() - ovAt > 20e3) { ovTid = D.tid; ovAt = Date.now(); overlap(D).then(l => { ovList = l; render(T.data.D); }).catch(() => {}); }
    let card = table; while (card.parentElement && card.parentElement.tagName !== 'MAIN' && !/rounded|shadow/.test(card.className || '')) card = card.parentElement;
    T.inpage.block('tdp-split-warn', ovList.length ? card : null, 'before', `<div class="callout warn" style="margin:0 0 12px">Split qualifying - one group per player: ${ovList.map(x => `<b>${T.esc(x.name)}</b> is in ${x.g.map(T.esc).join(' and ')}`).join('; ')}. Remove them from one group.</div>`);
  }

  // ---------- a finals' Overview: "Qualifying groups" - link groups made another way (item 116) ----------
  const FIN = ['group_bracket', 'bracket', 'double_bracket', 'golf_bracket', 'bowling', 'ladder', 'amazingrace'];
  function setting(D) {
    const main = document.querySelector('main'), h1 = main && main.querySelector('h1');
    const qualLinked = (D.t.linkedTournaments || []).some(l => l.linkType === 'qualifying');
    const on = h1 && D.isTD && T.routePage() === 'overview' && !String(D.t.status).match(/completed/) && (D.split ? D.split.finals === D.tid : FIN.includes(D.t.type) && !qualLinked);
    let anchor = h1; while (anchor && anchor.parentElement && anchor.parentElement !== main) anchor = anchor.parentElement;
    if (!on || !anchor) { T.inpage.block('tdp-split-set', null); return; }
    const s = D.split;
    T.inpage.block('tdp-split-set', anchor, 'after', s
      ? `<div class="card" style="margin:12px 0"><div class="cb gap" style="flex-wrap:wrap;align-items:center"><span class="h">Split qualifying</span><span class="small flex1">This finals is fed by ${s.groups.map(g => `<b>${T.esc(nameOf(s, g, null))}</b> (#${g})`).join(' + ')}: seeds alternate between the groups.</span><button class="btn sm sec" data-sp="unlink">Unlink</button></div></div>`
      : `<div class="card" style="margin:12px 0"><div class="cb gap" style="flex-wrap:wrap;align-items:center"><span class="h">Split qualifying?</span>
        <input type="text" data-sp="ids" placeholder="Qualifying groups: IDs or links, in order (e.g. 266106, 266107)" style="flex:2;min-width:240px">
        <input type="text" data-sp="names" placeholder="Names (e.g. Early Group, Late Group)" style="flex:1;min-width:180px">
        <button class="btn sm" data-sp="save">Link groups</button></div></div>`, onSet);
  }
  async function onSet(e) {
    const b = e.target.closest && e.target.closest('[data-sp]'); if (!b || e.type !== 'click') return;
    const D = T.data.D, box = b.closest('.card');
    if (b.dataset.sp === 'unlink') { if (!confirm('Unlink the qualifying groups from this finals?')) return; await unlink(D.tid); return T.data.refresh(true); }
    if (b.dataset.sp !== 'save') return;
    const ids = [...new Set(((box.querySelector('[data-sp=ids]') || {}).value || '').match(/\d{4,}/g) || [])].map(Number).filter(x => x !== D.tid);
    if (ids.length < 2) return T.panel.say('Enter at least two qualifying groups (their IDs or links).', 'err');
    const nm = ((box.querySelector('[data-sp=names]') || {}).value || '').split(',').map(x => x.trim()).filter(Boolean), names = {};
    for (const [i, g] of ids.entries()) { const t = await T.data.loadTournament(g, 0).catch(() => null); if (!t) return T.panel.say(`Tournament #${g} not found.`, 'err'); names[g] = nm[i] || t.name; }
    names[D.tid] = 'Finals';
    await link(ids, D.tid, names);
    T.panel.say('Qualifying groups linked: check-in and seeds now use every group.');
    T.data.refresh(true);
  }

  // ---------- item 128: the groups stay matched - change one, the others follow (automatically, any group, always) ----------
  const KEYS = { seeding: 'Seeding', pairing: 'Player pairing', duration: 'Number of rounds', playerOrder: 'Player order', playerOrderOpen: 'Manage player order', arenaAssignment: 'Arena assignment', gamesPerRound: 'Matches each round', pointsMap: 'Scoring', tiebreaker: 'Automatic tiebreaker', suggestions: 'Suggested results' };
  const arenaMap = t => { const o = {}; for (const a of (t && t.arenas) || []) o[a.name] = a.tournamentArena && a.tournamentArena.status === 'inactive' ? 'off' : 'on'; return o; };
  function cfg(t) {
    const o = {}; for (const k of Object.keys(KEYS)) if (t[k] !== undefined) o[k] = JSON.stringify(t[k]);   // (a value the data doesn't have isn't a change)
    o.cut = JSON.stringify((t.playoffsCutoffs || []).map(c => [+c.value, c.text || '']));
    o.arenas = arenaMap(t);
    return o;
  }
  let syncing = false;
  async function syncCheck(D) {
    const s = D && D.split;
    if (!s || !s.groups.includes(D.tid) || T.isFrame || !D.isTD || !D.t || !Array.isArray(D.t.arenas) || syncing || T.jobs.active()) return;
    const now = cfg(D.t), snap = (T.tstate[D.tid] || {}).splitSnap;
    if (!snap) { await T.saveT(D.tid, { splitSnap: now }); return; }   // first look: nothing to copy yet
    const keys = Object.keys(KEYS).filter(k => snap[k] !== undefined && now[k] !== undefined && snap[k] !== now[k]), cutCh = snap.cut !== now.cut;
    const added = Object.keys(now.arenas).filter(n => !(n in snap.arenas)), gone = Object.keys(snap.arenas).filter(n => !(n in now.arenas));
    const flip = Object.keys(now.arenas).filter(n => n in snap.arenas && snap.arenas[n] !== now.arenas[n]);
    if (!keys.length && !cutCh && !added.length && !gone.length && !flip.length) return;
    syncing = true;
    try {
      const steps = [], targets = [], said = [], snaps = [];   // (item 130: the snapshots are saved only once the task has started)
      for (const g of s.groups) {
        if (g === D.tid) continue;
        const tg = await T.data.loadTournament(g, 0); if (!tg) continue;
        const name = nameOf(s, g, tg), before = cfg(tg), labels = keys.filter(k => tg[k] === undefined || JSON.stringify(tg[k]) !== now[k]).map(k => KEYS[k]);
        if (labels.length) { targets.push({ tid: g, name, labels }); said.push(`${name}: ${labels.join(', ')}`); }
        if (cutCh && before.cut !== now.cut && !said.some(x => /Bracket size/.test(x))) { const per = +((D.t.playoffsCutoffs || [])[0] || {}).value || 0; if (per) { steps.push({ tid: s.finals, page: 'overview', op: 'bracketSize', args: { size: per * s.groups.length }, label: `Finals: Bracket size ${per * s.groups.length}` }); said.push(`Finals: Bracket size ${per * s.groups.length}`); } }   // (item 131)
        if (cutCh && before.cut !== now.cut) { steps.push({ tid: g, page: 'overview', op: 'setCutoffs', args: { lines: (D.t.playoffsCutoffs || []).map(c => ({ above: +c.value, text: c.text || '' })) }, label: `${name}: cutoff line` }); said.push(`${name}: cutoff line`); }
        const ta = before.arenas, am = {}; for (const a of tg.arenas || []) am[a.name] = a.arenaId;
        const add = added.filter(n => !(n in ta));
        if (add.length) { steps.push({ tid: g, page: 'arenas', op: 'copyArenas', args: { names: add }, label: `${name}: adding ${add.join(', ')}` }); said.push(`${name}: + ${add.join(', ')}`); }
        // removed in one group = turned off in the others (keeps their history); on / off copied as it is
        const want = {}; gone.forEach(n => { want[n] = 'off'; }); flip.forEach(n => { want[n] = now.arenas[n]; });
        for (const [n, v] of Object.entries(want)) if (n in ta && ta[n] !== v && am[n] != null) { steps.push({ tid: g, page: 'arenas', op: 'arenaStatus', args: { arenaId: am[n], active: v === 'on', name: n, tname: name }, label: `${name}: ${n} ${v === 'on' ? 'on' : 'off'}` }); said.push(`${name}: ${n} ${v}`); }
        // what that group will look like once done: no change goes back and forth
        const after = { ...before, arenas: { ...ta } };
        keys.forEach(k => { after[k] = now[k]; }); if (cutCh) after.cut = now.cut;
        add.forEach(n => { after.arenas[n] = 'on'; }); Object.entries(want).forEach(([n, v]) => { if (n in after.arenas) after.arenas[n] = v; });
        snaps.push([g, after]);
      }
      snaps.push([D.tid, now]);
      const keep = async () => { for (const [g, sn] of snaps) { if (!T.tstate[g]) await T.loadT(g); await T.saveT(g, { splitSnap: sn }); } };
      if (targets.length) steps.unshift({ tid: D.tid, page: 'overview', op: 'readSettings', args: { labels: [...new Set(targets.flatMap(x => x.labels))], targets }, label: `Reading the changed setting${keys.length === 1 ? '' : 's'} in ${nameOf(s, D.tid, D.t)}` });
      if (!steps.length) { await keep(); return; }
      await T.jobs.start('Keeping the groups the same', steps);
      await keep();
      T.panel.say(`Keeping the groups the same - ${said.join(' · ')}`);
    } catch (e) { if (!T.jobs.isBusyErr(e)) T.warn('split sync', e); }   // (another task running: tried again when it ends)
    finally { syncing = false; }
  }

  // ---------- saving the set (Create page, or the finals' "Qualifying groups" setting) ----------
  async function link(groupsIds, finalsId, names) {
    const s = { groups: groupsIds.map(Number), finals: Number(finalsId), names: names || {} };
    for (const tid of [...s.groups, s.finals]) { await T.loadT(tid); await T.saveT(tid, { split: s }); }
    return s;
  }
  async function unlink(tid) { const s = of(tid); if (!s) return; for (const x of [...s.groups, s.finals]) { await T.loadT(x); await T.saveT(x, { split: null }); } }

  return { syncCheck, cfg, of, groups, combine, virtual, seedNames, allDone, overlap, render, link, unlink, nameOf };
})();
