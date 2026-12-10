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
    const standings = all.map((r, i) => ({ ...r, position: i + 1, groupPosition: r.position, manualTiebreakerGroup: null, splitGroup: r.group }));   // (groupPosition: the place in its own group - ties, 0.40.3)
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

  // ---------- items 138-140: "Split qualifying" under Config on the Overview (every group and the finals) ----------
  // a row like Match Play's: "No split" / "Split"; the window is pre-filled when Match Play already ties some tournaments
  // together (Linked arenas, a playoffs link, same-day names)
  const FIN = ['group_bracket', 'bracket', 'double_bracket', 'golf_bracket', 'bowling', 'ladder', 'amazingrace'];
  const FORMATS = [['group_bracket', 'Group elimination bracket'], ['bracket', 'Single elimination bracket'], ['double_bracket', 'Double elimination bracket'], ['golf_bracket', 'Pingolf elimination bracket'], ['bowling', 'Pinbowling finals'], ['ladder', 'Ladder elimination bracket'], ['amazingrace', 'Amazing Race'], ['group_matchplay', 'Group match play']];
  const short = n => String(n || '').replace(/\s*group$/i, '');
  const prefixOf = n => { const m = String(n || '').match(/^(.*?)\s+[-–]\s+/); return m ? m[1].trim() : null; };
  const suffixOf = n => { const m = String(n || '').match(/^.*?\s+[-–]\s+(.+)$/); return m ? m[1].trim() : String(n || ''); };
  const day = t => String((t && (t.startLocal || t.startUtc)) || '').slice(0, 10);
  let sug = { tid: null, at: 0, v: null, busy: false };
  async function suggest(D) {
    const ids = new Set([D.tid]);
    for (const l of D.t.linkedTournaments || []) if (/arena|playoff|qualifying/.test(l.linkType || '')) ids.add(l.tournamentId);
    const pre = prefixOf(D.t.name);
    if (pre) {   // your tournaments the same day whose names start the same ("Carpool test - Early Group" / "- Late Group" / "- A Finals")
      const me = D.me || T.data.unwrap(await T.api.get('/users/profile', 3600e3));
      const list = me && me.userId ? T.data.arr(await T.api.get(`/tournaments?owner=${me.userId}&limit=100`, 120e3)) : [];
      for (const t of list) if (prefixOf(t.name) === pre && day(t) === day(D.t)) ids.add(t.tournamentId);
    }
    const ts = []; for (const id of ids) { const t = id === D.tid ? D.t : await T.data.loadTournament(id, 120e3).catch(() => null); if (t) ts.push(t); }
    const groups = ts.filter(t => !FIN.includes(t.type)).sort((a, b) => String(a.startUtc || '').localeCompare(String(b.startUtc || '')) || a.tournamentId - b.tournamentId);
    const fins = ts.filter(t => FIN.includes(t.type));
    if (groups.length < 2 || fins.length !== 1) return null;
    const names = {}; groups.forEach(t => { names[t.tournamentId] = suffixOf(t.name); }); names[fins[0].tournamentId] = suffixOf(fins[0].name);
    return { groups: groups.map(t => t.tournamentId), finals: fins[0].tournamentId, names, sig: [...groups.map(t => t.tournamentId), fins[0].tournamentId].join(',') };
  }
  // item 140: a row like Match Play's own (its dl / dt / dd / link button, so light and dark look the same) -
  // "No split" / "Split"; a click opens the window (pre-filled with what Match Play's links suggest)
  function setting(D) {
    const main = document.querySelector('main');
    const dts = main ? [...main.querySelectorAll('dt')].filter(d => !d.closest('[data-tdp]')) : [];
    const dt = dts.find(d => T.txt(d) === 'Linked arenas') || dts.find(d => T.txt(d) === 'Arena assignment');
    const anchor = dt && dt.closest('dl'), on = anchor && D.isTD && T.routePage() === 'overview';
    let el = document.getElementById('tdp-split-set');
    if (!on) { if (el) el.remove(); return; }
    const s = D.split;
    if (!s && sug.tid !== D.tid && !sug.busy) { sug = { tid: D.tid, at: Date.now(), v: null, busy: true }; suggest(D).then(v => { sug.v = v; sug.busy = false; }).catch(() => { sug.busy = false; }); }
    if (!el || el.tagName !== 'DL') {
      if (el) el.remove();
      el = document.createElement('dl'); el.id = 'tdp-split-set'; el.dataset.tdp = 'split';
      el.addEventListener('click', e => { if (e.target.closest('button')) openWin(T.data.D); });
    }
    const dd = anchor.querySelector('dd'), btn = dd && dd.querySelector('button');
    const html = `<dt class="${T.esc(dt.className)}">Split qualifying</dt><dd class="${T.esc(dd ? dd.className : '')}"><button type="button" class="${T.esc(btn ? btn.className : 'link font-medium')}">${s ? 'Split' : 'No split'}</button></dd>`;
    if (el.className !== anchor.className) el.className = anchor.className;
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
    if (anchor.nextElementSibling !== el) anchor.after(el);
  }
  // the Set up / Change window
  let win = null, wst = null;
  function openWin(D) {
    const s = D.split || (sug.tid === D.tid && sug.v) || null;
    wst = s ? { rows: s.groups.map(g => ({ id: String(g), name: short(nameOf(s, g, null)), t: null })), fin: 'existing', finId: String(s.finals), format: 'group_bracket', fname: 'Finals' }
      : { rows: [{ id: String(D.tid), name: short(suffixOf(D.t.name)) || 'Group 1', t: D.t }, { id: '', name: 'Group 2', t: null }], fin: FIN.includes(D.t.type) ? 'existing' : 'create', finId: FIN.includes(D.t.type) ? String(D.tid) : '', format: 'group_bracket', fname: 'Finals' };
    if (FIN.includes(D.t.type) && !s) wst.rows = [{ id: '', name: 'Early', t: null }, { id: '', name: 'Late', t: null }];
    if (!D.split && s) wst.note = `Found in Match Play: ${s.groups.map(g => T.esc(nameOf(s, g, null))).join(' · ')} → ${T.esc(nameOf(s, s.finals, null))}. Check it and Save.`;
    if (!win) { win = document.createElement('div'); win.id = 'tdp-split-win'; win.attachShadow({ mode: 'open' }); win.shadowRoot.addEventListener('click', onWin); win.shadowRoot.addEventListener('change', onWin); document.documentElement.appendChild(win); }
    drawWin(); lookups();
  }
  const idOf = v => { const m = String(v || '').match(/(\d+)/); return m ? +m[1] : null; };
  async function lookups() { for (const r of wst.rows) { const id = idOf(r.id); if (id && (!r.t || r.t.tournamentId !== id)) { r.t = await T.data.loadTournament(id, 60e3).catch(() => null); drawWin(); } } }
  function drawWin(msg) {
    if (!win || !wst) return;
    const D = T.data.D, W = wst;
    const rows = W.rows.map((r, i) => `<tr><td class="small">${i + 1}</td><td><input type="text" data-w="id" data-i="${i}" value="${T.esc(r.id)}" placeholder="Match Play ID or link"><div class="small">${r.t ? `<a class="link" href="/tournaments/${r.t.tournamentId}" target="_blank">${T.esc(r.t.name)}</a>` : idOf(r.id) ? 'looking it up…' : ''}</div></td>
      <td><input type="text" data-w="name" data-i="${i}" value="${T.esc(r.name)}" style="width:110px"></td>
      <td style="white-space:nowrap"><button class="btn sm sec" data-w="up" data-i="${i}" ${i ? '' : 'disabled'}>↑</button><button class="btn sm sec" data-w="down" data-i="${i}" ${i < W.rows.length - 1 ? '' : 'disabled'}>↓</button>${W.rows.length > 2 ? `<button class="btn sm sec" data-w="rm" data-i="${i}">✕</button>` : ''}</td></tr>`).join('');
    win.shadowRoot.innerHTML = `<style>${T.panel.CSS}:host{all:initial}.wrap{position:fixed;inset:0;width:auto;z-index:2147482500}.ov{position:fixed;inset:0;background:rgba(17,24,39,.45);display:flex;align-items:flex-start;justify-content:center;padding-top:8vh}.dlg{background:var(--card);border-radius:10px;width:620px;max-width:94vw;max-height:84vh;overflow:auto;box-shadow:0 20px 45px rgba(0,0,0,.25)}.dh{padding:14px 16px;font-weight:600;border-bottom:1px solid var(--line)}.db{padding:14px 16px}.df{padding:12px 16px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end}</style>
      <div class="wrap${T.isDark() ? ' dark' : ''}"><div class="ov"><div class="dlg"><div class="dh">Split qualifying</div><div class="db">
      ${msg ? `<div class="callout ${msg.kind || ''}">${msg.text}</div>` : W.note ? `<div class="callout">${W.note}</div>` : ''}
      <div class="lab">Qualifying groups <span class="small">(in order - seeds alternate starting with the group whose 1st place has the most points)</span></div>
      <table class="mb"><tr><th></th><th>Tournament</th><th>Short name</th><th></th></tr>${rows}</table>
      <button class="btn sm sec" data-w="add">+ Add another group</button>
      <div class="lab mt">Finals</div>
      <label class="gap"><input type="radio" name="fin" data-w="fin" value="existing" ${W.fin === 'existing' ? 'checked' : ''}> Existing finals <input type="text" data-w="finId" value="${T.esc(W.finId)}" placeholder="Match Play ID or link" style="max-width:220px"></label>
      <label class="gap mt"><input type="radio" name="fin" data-w="fin" value="create" ${W.fin === 'create' ? 'checked' : ''}> Create the finals <select data-w="format" style="max-width:240px">${FORMATS.map(([k, n]) => `<option value="${k}"${W.format === k ? ' selected' : ''}>${n}</option>`).join('')}</select> <input type="text" data-w="fname" value="${T.esc(W.fname)}" style="max-width:140px"></label>
      </div>${D.split && D.split.groups.includes(D.tid) && (D.t.linkedTournaments || []).some(l => l.linkType === 'arena' && D.split.groups.includes(l.tournamentId) && l.tournamentId !== D.tid) ? `<div class="callout warn" style="margin:8px 0">The groups are linked to each other in Match Play's Linked arenas, so a machine in use in one group can't be given to the other (no arena available when both play at once). Each group only needs its link to the finals. <button class="btn sm" data-w="ungroup">Remove the group-to-group links</button></div>` : ''}<div class="df">${D.split ? '<button class="btn sec" data-w="unlink" style="margin-right:auto">Unlink</button>' : ''}<button class="btn sec" data-w="cancel">Cancel</button><button class="btn" data-w="save">Save</button></div></div></div></div>`;
  }
  async function onWin(e) {
    const el = e.target, k = el.dataset && el.dataset.w; if (!k || !wst) return;
    const i = +el.dataset.i, R = wst.rows;
    if (e.type === 'change') {
      if (k === 'id') { R[i].id = el.value.trim(); R[i].t = null; drawWin(); lookups(); }
      if (k === 'name') R[i].name = el.value.trim();
      if (k === 'finId') wst.finId = el.value.trim();
      if (k === 'fin') { wst.fin = el.value; drawWin(); }
      if (k === 'format') wst.format = el.value;
      if (k === 'fname') wst.fname = el.value.trim() || 'Finals';
      return;
    }
    if (k === 'add') { R.push({ id: '', name: `Group ${R.length + 1}`, t: null }); return drawWin(); }
    if (k === 'rm') { R.splice(i, 1); return drawWin(); }
    if (k === 'up' || k === 'down') { const j = k === 'up' ? i - 1 : i + 1; [R[i], R[j]] = [R[j], R[i]]; return drawWin(); }
    if (k === 'cancel') { win.remove(); win = null; return; }
    // item 170: take the other groups out of each group's Linked arenas (the finals link stays)
    if (k === 'ungroup') {
      const sp = T.data.D.split, fulls = {};
      for (const id of sp.groups) { const t = await T.data.loadTournament(id, 60e3).catch(() => null); if (t) fulls[id] = t.name; }
      const steps = sp.groups.slice(0, -1).map((g, i) => ({ tid: g, page: 'overview', op: 'unlinkArenas', args: { names: sp.groups.slice(i + 1).map(x => fulls[x]).filter(Boolean) }, label: `${nameOf(sp, g, null)}: remove the other groups from Linked arenas` }));
      win.remove(); win = null;
      try { await T.jobs.start('Groups: Linked arenas', steps); } catch (e) { T.panel.say(e.message, 'err'); }
      return;
    }
    if (k === 'unlink') { if (!confirm('Unlink these groups and the finals? (Match Play\'s Linked arenas stay - remove them on the Overview if you like.)')) return; await unlink(T.data.D.tid); win.remove(); win = null; return T.data.refresh(true); }
    if (k === 'save') {
      const D = T.data.D, ids = R.map(r => idOf(r.id)), fid = wst.fin === 'existing' ? idOf(wst.finId) : null;
      if (ids.some(x => !x) || new Set(ids).size !== ids.length || ids.length < 2) return drawWin({ kind: 'err', text: 'Enter at least two different qualifying groups (Match Play IDs or links).' });
      if (wst.fin === 'existing' && !fid) return drawWin({ kind: 'err', text: 'Enter the finals\' Match Play ID, or pick Create the finals.' });
      if (fid && ids.includes(fid)) return drawWin({ kind: 'err', text: 'A group can\'t also be the finals.' });
      const me = D.me && D.me.userId;
      for (const [k2, id] of [...ids.map(x => ['g', x]), ...(fid ? [['f', fid]] : [])]) {
        const t = await T.data.loadTournament(id, 0).catch(() => null);
        if (!t) return drawWin({ kind: 'err', text: `Tournament #${id} wasn't found.` });
        if (me && t.organizerId !== me && !(t.managers || []).some(m => m === me || (m && m.userId === me))) return drawWin({ kind: 'err', text: `${T.esc(t.name)} isn't one of your tournaments.` });
        if (k2 === 'g' && FIN.includes(t.type)) return drawWin({ kind: 'warn', text: `${T.esc(t.name)} is a ${T.esc(t.type)} - a finals format. Use it as the finals instead?` });
      }
      const names = {}; R.forEach((r, n) => { names[ids[n]] = r.name || `Group ${n + 1}`; });
      win.remove(); win = null;
      return save(D, ids, wst.fin === 'existing' ? { existing: fid } : { create: { format: wst.format, name: wst.fname } }, names);
    }
  }
  // link them (and Match Play's Linked arenas, so any computer can see they belong together - item 139)
  async function save(D, ids, fin, names) {
    if (fin.existing) {
      names[fin.existing] = names[fin.existing] || 'Finals';
      await link(ids, fin.existing, names);
      const ov = await overlap(T.data.D).catch(() => []);
      T.panel.say(`Split qualifying linked${ov.length ? ` - note: ${ov.map(x => x.name).join(', ')} ${ov.length === 1 ? 'is' : 'are'} in more than one group` : ''}.`, ov.length ? 'err' : undefined);
      const fulls = {}; for (const id of [...ids, fin.existing]) { const t = await T.data.loadTournament(id, 60e3).catch(() => null); if (t) fulls[id] = t.name; }
      const steps = ids.map((g, i) => ({ tid: g, page: 'overview', op: 'linkArenas', args: { names: [fin.existing].map(x => fulls[x]).filter(Boolean) }, label: `${names[g]}: Linked arenas` }));
      try { await T.jobs.start('Linking the groups in Match Play', steps); } catch (e) { /* busy: the link itself is saved */ }
      return T.data.refresh(true);
    }
    // create the finals first (Match Play's Create new tournament), then link
    const t0 = await T.data.loadTournament(ids[0], 60e3), key = 'x' + Date.now(), cut = +(((t0 && t0.playoffsCutoffs) || [])[0] || {}).value || 0;
    const base = prefixOf(t0 && t0.name) || (t0 && t0.name) || 'Finals', fname = `${base} - ${fin.create.name}`;
    await T.store.set('split:build:' + key, { groups: ids, finals: null, names });
    const full = {}; for (const id of ids) { const t = await T.data.loadTournament(id, 60e3).catch(() => null); if (t) full[id] = t.name; }
    try {
      await T.jobs.start('Creating the finals', [
        { tid: ids[0], page: 'new', op: 'createTournament', args: { key, role: 'finals', name: fname, short: fin.create.name, format: fin.create.format, date: day(t0), time: String((t0 && t0.startLocal) || '').slice(11, 16), test: !!(t0 && t0.test), size: cut ? cut * ids.length : null }, label: `Creating ${fname}` },
        { tid: ids[0], page: 'overview', op: 'splitLink', args: { key, full: { ...full } }, label: 'Linking the groups to the finals' }]);
    } catch (e) { T.panel.say(e.message || String(e), 'err'); }
  }

  // ---------- item 128: the groups stay matched - change one, the others follow (automatically, any group, always) ----------
  const KEYS = { seeding: 'Seeding', pairing: 'Player pairing', duration: 'Number of rounds', playerOrder: 'Player order', playerOrderOpen: 'Manage player order', arenaAssignment: 'Arena assignment', gamesPerRound: 'Matches each round', pointsMap: 'Scoring', tiebreaker: 'Automatic tiebreaker', suggestions: 'Suggested results' };
  const arenaMap = t => { const o = {}; for (const a of (t && t.arenas) || []) o[a.name] = a.tournamentArena && a.tournamentArena.status === 'inactive' ? 'off' : 'on'; return o; };
  // 0.41.3: one way of writing a value - Match Play's page has 2, the API can have "2" (that looked like a change every time
  // you switched groups, and "Keeping the groups the same" ran again and again)
  const norm = v => JSON.stringify(v, (k, x) => (typeof x === 'string' && x.trim() !== '' && !isNaN(+x) ? +x : x));
  function cfg(t) {
    const o = {}; for (const k of Object.keys(KEYS)) if (t[k] !== undefined) o[k] = norm(t[k]);   // (a value the data doesn't have isn't a change)
    o.cut = JSON.stringify((t.playoffsCutoffs || []).map(c => [+c.value, c.text || '']));
    o.arenas = arenaMap(t);
    return o;
  }
  let syncing = false;
  async function syncCheck(D) {
    const s = D && D.split;
    if (!s || !s.groups.includes(D.tid) || T.isFrame || !D.isTD || !D.t || T.isDone(D.t) || !Array.isArray(D.t.arenas) || syncing || T.jobs.active()) return;   // (item 152: never from a completed group)
    let tNow = D.t, now = cfg(tNow);
    const snap = (T.tstate[D.tid] || {}).splitSnap;
    if (!snap) { await T.saveT(D.tid, { splitSnap: now }); return; }   // first look: nothing to copy yet
    const diff = () => {
      const keys = Object.keys(KEYS).filter(k => snap[k] !== undefined && now[k] !== undefined && snap[k] !== now[k]), cutCh = snap.cut !== now.cut;
      const added = Object.keys(now.arenas).filter(n => !(n in snap.arenas)), gone = Object.keys(snap.arenas).filter(n => !(n in now.arenas));
      const flip = Object.keys(now.arenas).filter(n => n in snap.arenas && snap.arenas[n] !== now.arenas[n]);
      return { keys, cutCh, added, gone, flip, any: keys.length || cutCh || added.length || gone.length || flip.length };
    };
    if (!diff().any) return;
    syncing = true;
    try {
      // 0.41.4: right after switching groups, Match Play's page can still show this group's old settings (from before the other
      // group's change was copied here) - that looked like a change made here and was copied back. Match Play itself decides:
      const fresh = await T.data.loadTournament(D.tid, 0, true, true).catch(() => null);
      if (fresh && Array.isArray(fresh.arenas)) { tNow = fresh; now = cfg(fresh); }
      const { keys, cutCh, added, gone, flip, any } = diff();
      if (!any) return;   // (nothing changed here after all)
      const steps = [], targets = [], said = [], snaps = [];   // (item 130: the snapshots are saved only once the task has started)
      for (const g of s.groups) {
        if (g === D.tid) continue;
        const tg = await T.data.loadTournament(g, 0); if (!tg || T.isDone(tg)) continue;   // (item 152: never into a completed group)
        const name = nameOf(s, g, tg), before = cfg(tg), labels = keys.filter(k => tg[k] === undefined || norm(tg[k]) !== now[k]).map(k => KEYS[k]);
        if (labels.length) { targets.push({ tid: g, name, labels }); said.push(`${name}: ${labels.join(', ')}`); }
        if (cutCh && before.cut !== now.cut && !said.some(x => /Bracket size/.test(x)) && !(D.finals || []).some(f => f.tid === s.finals && T.isDone(f.t))) { const per = +((tNow.playoffsCutoffs || [])[0] || {}).value || 0; if (per) { steps.push({ tid: s.finals, page: 'overview', op: 'bracketSize', args: { size: per * s.groups.length }, label: `Finals: Bracket size ${per * s.groups.length}` }); said.push(`Finals: Bracket size ${per * s.groups.length}`); } }   // (item 131)
        if (cutCh && before.cut !== now.cut) { steps.push({ tid: g, page: 'overview', op: 'setCutoffs', args: { lines: (tNow.playoffsCutoffs || []).map(c => ({ above: +c.value, text: c.text || '' })) }, label: `${name}: cutoff line` }); said.push(`${name}: cutoff line`); }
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
