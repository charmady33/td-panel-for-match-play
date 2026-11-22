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

  // ---------- saving the set (Create page, or the finals' "Qualifying groups" setting) ----------
  async function link(groupsIds, finalsId, names) {
    const s = { groups: groupsIds.map(Number), finals: Number(finalsId), names: names || {} };
    for (const tid of [...s.groups, s.finals]) { await T.loadT(tid); await T.saveT(tid, { split: s }); }
    return s;
  }
  async function unlink(tid) { const s = of(tid); if (!s) return; for (const x of [...s.groups, s.finals]) { await T.loadT(x); await T.saveT(x, { split: null }); } }

  return { of, groups, combine, virtual, seedNames, allDone, overlap, render, link, unlink, nameOf };
})();
