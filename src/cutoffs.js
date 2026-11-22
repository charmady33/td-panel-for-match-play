// Items 72, 76, 79: finals cutoff lines with an IFPA rank cut for each division after A, kept on the players as
// Matchplay labels ("B/C Ineligible", "C Ineligible"…), and "TD" / "Scorekeeper" labels.
//  - Manage cutoffs (Players tab bar + Standings tab): one window with every line - players above, label, IFPA rank
//  - Matchplay's own Manage cutoffs window: an "IFPA rank" box next to "Players above cutoff" (cutoff 2 on)
//  - Create new tournament: set the lines (and create the finals) up front - done right after Create tournament
//  - labels: Matchplay's own "Set rank labels" (its IFPA data, by IFPA number) for each rank range; new players (any
//    device, incl. the phone app) get theirs automatically; TD = organizer/managers, Scorekeeper = scorekeepers
//    (never both), matched by Match Play account; they don't count for standings or eligibility.
var TDP = window.TDP || (window.TDP = {});

TDP.cutoffs = (() => {
  const T = TDP;
  const COLORS = ['rose', 'orange', 'purple', 'sky', 'gray'];   // B…, C…, D… eligibility labels
  const STAFF = ['TD', 'Scorekeeper'];
  const FORMATS = [['group_bracket', 'Group elimination bracket'], ['bracket', 'Single elimination bracket'], ['double_bracket', 'Double elimination bracket'], ['golf_bracket', 'Pingolf elimination bracket'], ['bowling', 'Pinbowling finals'], ['ladder', 'Ladder elimination bracket'], ['amazingrace', 'Amazing Race'], ['group_matchplay', 'Group match play']];
  const isQual = D => !!(D && D.qual && D.tid === D.qual.tournamentId && D.isTD);
  const qst = D => T.tstate[D.qual.tournamentId] || {};
  const isElig = l => T.finals.ELIG_RE.test(String(l).trim());
  const isStaff = l => STAFF.includes(String(l).trim());
  const colorOf = label => { const m = String(label).match(/^([A-Z])/); return m ? COLORS[(m[1].charCodeAt(0) - 66 + COLORS.length * 4) % COLORS.length] : 'rose'; };

  // ---------- the rules (pure) ----------
  const cutsOf = D => { const out = {}; for (const [L, v] of Object.entries(qst(D).divs || {})) if (v && +v.cutoff > 0) out[L] = +v.cutoff; return out; };
  // {B: 1000, C: 3000} -> ranks 1-1000 "B/C Ineligible", 1001-3000 "C Ineligible"
  function ranges(cuts) {
    const e = Object.entries(cuts).filter(([, v]) => v > 0).sort((a, b) => a[1] - b[1]);
    let prev = 0;
    return e.map(([, v]) => {
      const letters = e.filter(([, w]) => w >= v).map(x => x[0]).sort();
      const r = { from: prev + 1, to: v, label: T.finals.eligLabel(letters), color: colorOf(letters[0]) };
      prev = v; return r;
    }).filter(r => r.from <= r.to);
  }
  // groups that take the eligibility labels off (other labels kept) - before Matchplay labels the ranges again
  function stripGroups(t) {
    const groups = new Map();
    for (const p of (t && t.players) || []) {
      const have = T.finals.labelsOf(p); if (!have.some(isElig)) continue;
      const next = have.filter(l => !isElig(l)), k = next.join('|');
      if (!groups.has(k)) groups.set(k, { ids: [], labels: next, color: next.includes('TD') ? 'sky' : next.includes('Scorekeeper') ? 'gray' : undefined });
      groups.get(k).ids.push(p.playerId);
    }
    return [...groups.values()];
  }
  // TD = organizer + managers; Scorekeeper = scorekeepers who aren't TDs (unknown list -> Scorekeeper labels left alone)
  function staffMap(t) {
    const uid = m => (m && typeof m === 'object' ? (m.userId || m.id) : m);
    const td = new Set([t.organizerId, ...(t.managers || []).map(uid)].filter(Boolean));
    const sk = Array.isArray(t.scorekeepers) ? new Set(t.scorekeepers.filter(x => x && x.role === 'scorekeeper').map(x => x.userId).filter(u => u && !td.has(u))) : null;
    return { td, sk };
  }
  function staffGroups(t) {
    if (!t) return [];
    const { td, sk } = staffMap(t), groups = new Map();
    for (const p of t.players || []) {
      const u = p.claimedBy, have = T.finals.labelsOf(p);
      let want = u && td.has(u) ? 'TD' : u && sk && sk.has(u) ? 'Scorekeeper' : null;
      if (!want && !sk && have.includes('Scorekeeper') && !(u && td.has(u))) want = 'Scorekeeper';   // (scorekeeper list not known here)
      const keep = have.filter(l => !isStaff(l)), next = want ? [...keep, want] : keep;
      if (next.join('|') === have.join('|')) continue;
      const el = keep.find(isElig);
      const color = el ? colorOf(el) : want === 'TD' ? 'sky' : want ? 'gray' : ((p.tournamentPlayer || {}).labelColor || undefined);
      const k = next.join('|') + '#' + color;
      if (!groups.has(k)) groups.set(k, { ids: [], labels: next, color });
      groups.get(k).ids.push(p.playerId);
    }
    return [...groups.values()];
  }

  // ---------- job steps ----------
  // everyone again: take the old eligibility labels off, Matchplay labels each rank range, then TD/Scorekeeper back
  function applySteps(D) {
    const qid = D.qual.tournamentId, rs = ranges(cutsOf(D)), strip = stripGroups(D.qual), steps = [];
    if (strip.length) steps.push({ tid: qid, page: 'players', op: 'labels', args: { groups: strip }, label: 'Taking off the old eligibility labels' });
    if (rs.length) steps.push({ tid: qid, page: 'players', op: 'eligApply', args: { tid: qid, ranges: rs, only: false }, label: 'Eligibility labels from IFPA ranks' });
    steps.push({ tid: qid, page: 'players', op: 'staffLabels', args: { tid: qid }, label: 'TD and Scorekeeper labels' });
    return steps;
  }
  async function saveCuts(D, cuts) {
    const st = { ...(qst(D).divs || {}) };
    for (const L of Object.keys(st)) if (!(L in cuts)) st[L] = { ...st[L], cutoff: null };
    for (const [L, v] of Object.entries(cuts)) st[L] = { ...(st[L] || {}), cutoff: v || null, label: null };
    await T.saveT(D.qual.tournamentId, { divs: st });
  }
  async function startApply(D, title) {
    const steps = applySteps(D);
    await T.saveT(D.qual.tournamentId, { knownPlayers: (D.qual.players || []).map(p => p.playerId) });
    try { await T.jobs.start(title || 'Eligibility labels', steps); } catch (e) { T.panel.say(e.message || String(e), 'err'); }
  }

  // ---------- new players (any device) and TD / Scorekeeper changes: labels by themselves ----------
  let autoAt = 0;
  async function auto(D) {
    if (!D || !D.t || !D.isTD || T.isDone(D.t) || D.tid !== T.routeTid() || T.jobs.active() || Date.now() - autoAt < 15000) return;
    const st = T.tstate[D.tid] || {}, ids = (D.t.players || []).map(p => p.playerId);
    const steps = [];
    if (isQual(D)) {
      const known = st.knownPlayers;
      if (!known) { await T.saveT(D.tid, { knownPlayers: ids }); return; }   // first look: nothing to catch up on
      const fresh = ids.filter(id => !known.includes(id)), rs = ranges(cutsOf(D));
      if (fresh.length && rs.length) steps.push({ tid: D.tid, page: 'players', op: 'eligApply', args: { tid: D.tid, ranges: rs, only: true }, label: `Eligibility labels for ${fresh.length} new player${fresh.length === 1 ? '' : 's'}` });
      if (!(fresh.length && rs.length) && ids.length !== known.length) await T.saveT(D.tid, { knownPlayers: ids });   // (with labels to add: saved once the task has started - item 130)
    }
    const sg = staffGroups(D.t), sig = JSON.stringify(sg.map(g => [g.ids, g.labels]));
    let staffMark = null;
    if (sg.length && (st.staffTried !== sig || Date.now() - (st.staffTriedAt || 0) > 30 * 60e3)) { steps.push({ tid: D.tid, page: 'players', op: 'staffLabels', args: { tid: D.tid }, label: 'TD and Scorekeeper labels' }); staffMark = { staffTried: sig, staffTriedAt: Date.now() }; }
    else if (steps.length) steps.push({ tid: D.tid, page: 'players', op: 'staffLabels', args: { tid: D.tid }, label: 'TD and Scorekeeper labels' });
    if (!steps.length) return;
    autoAt = Date.now();
    try { await T.jobs.start('Player labels', steps); await T.saveT(D.tid, { ...(staffMark || {}), ...(isQual(D) ? { knownPlayers: ids } : {}) }); } catch (e) { /* another task is running: next time (nothing marked yet) */ }
  }

  // ---------- Players tab bar + Standings button ----------
  function anchor() {
    const table = document.querySelector('main table'); if (!table) return null;
    let w = table;
    while (w.parentElement && w.parentElement.tagName !== 'MAIN' && !T.findBtn(w.parentElement, /^Add players$/) && !(w.parentElement.querySelector('#tdp-links') && w.parentElement.contains(table))) w = w.parentElement;
    return w;
  }
  function summary(D) {
    const ds = T.finals.divisions(D), cuts = cutsOf(D);
    return ds.map((d, i) => `<b>${T.esc(d.letter)}</b> ${d.size}${i && cuts[d.letter] ? ` · IFPA ≤ ${cuts[d.letter]}` : ''}`).join(' &nbsp;|&nbsp; ') || 'No cutoff lines yet.';
  }
  function counts(D) {
    const c = {}; for (const p of D.qual.players || []) { if (p.tournamentPlayer && p.tournamentPlayer.status === 'inactive') continue; for (const l of T.finals.labelsOf(p)) if (isElig(l) || isStaff(l)) c[l] = (c[l] || 0) + 1; }
    return Object.entries(c).sort().map(([l, n]) => `${T.esc(l)}: ${n}`).join(' · ');
  }
  function render(D) {
    if (T.isFrame) return;
    const page = T.routePage(), on = isQual(D) && (page === 'players' || page === 'standings');
    const a = on ? anchor() : null;
    if (!a) T.inpage.block('tdp-cut-bar', null);
    else T.inpage.block('tdp-cut-bar', a, 'before', `<div class="card" style="margin:0 0 12px"><div class="cb gap" style="flex-wrap:wrap;align-items:center">
      <span class="h">Cutoffs</span><button class="btn sm" data-act="open">Manage cutoffs</button>
      <span class="small flex1">${summary(D)}${counts(D) ? ` <span class="muted">· ${counts(D)}</span>` : ''}</span></div></div>`, onBar);
    if (D && D.t) auto(D);
  }
  function onBar(e) { if (e.type === 'click' && e.target.closest('[data-act=open]')) open(T.data.D); }

  // ---------- the Manage cutoffs window ----------
  let host = null, cur = null;
  const CSS = () => `${T.panel.CSS}
:host{all:initial}
.ov{position:fixed;inset:0;background:rgba(17,24,39,.5);z-index:2147483000;display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px;overflow:auto}
.dlg{background:var(--card);border-radius:8px;box-shadow:0 20px 40px rgba(0,0,0,.25);width:720px;max-width:100%;font-family:ui-sans-serif,system-ui,sans-serif;font-size:14px;color:var(--text)}
.dh{padding:16px 20px 8px;font-size:18px;font-weight:500}.db{padding:4px 20px 16px;max-height:65vh;overflow:auto}
.df{background:var(--head);padding:12px 20px;display:flex;justify-content:flex-end;gap:8px;border-radius:0 0 8px 8px;flex-wrap:wrap}
.ln{display:grid;grid-template-columns:80px 110px 1fr 120px 70px;gap:8px;align-items:center;margin:6px 0}.ln input{width:100%;box-sizing:border-box}
.hd{font-size:12px;color:var(--soft)}`;
  function open(D) {
    if (!isQual(D)) return;
    const cuts = cutsOf(D);
    cur = { lines: T.finals.divisions(D).map((d, i) => ({ above: d.size, text: d.text || '', color: d.color, rank: i ? (cuts[d.letter] || '') : '' })), err: '' };
    if (!cur.lines.length) cur.lines.push({ above: 8, text: 'A FINALS CUTOFF', rank: '' });
    cur.orig = JSON.stringify(cur.lines.map(l => [l.above, l.text]));
    if (!host) { host = document.createElement('div'); host.id = 'tdp-cut-dlg'; host.attachShadow({ mode: 'open' }); host.shadowRoot.addEventListener('click', onClick); host.shadowRoot.addEventListener('input', onInput); document.documentElement.appendChild(host); }
    draw();
  }
  function close() { if (host) host.remove(); host = null; cur = null; }
  function valid() {
    let prev = 0;
    for (const [i, l] of cur.lines.entries()) {
      if (!(+l.above > 0)) return `Cutoff ${i + 1}: players above must be 1 or more.`;
      if (i && l.rank) { if (+l.rank <= prev) return `Cutoff ${i + 1}: the IFPA rank must be a bigger number than the one before it.`; prev = +l.rank; }
    }
    return '';
  }
  function draw() {
    const rs = ranges(Object.fromEntries(cur.lines.map((l, i) => [T.letter(i), i ? +l.rank || 0 : 0]).filter(([, v]) => v)));
    host.shadowRoot.innerHTML = `<style>${CSS()}</style><div class="wrap${TDP.isDark() ? ' dark' : ''}"><div class="ov" data-act="bg"><div class="dlg">
      <div class="dh">Manage cutoffs</div><div class="db">
        <div class="ln hd"><span></span><span>Players above</span><span>Line text</span><span>IFPA rank</span><span></span></div>
        ${cur.lines.map((l, i) => `<div class="ln"><b>Cutoff ${i + 1}</b><input type="number" min="1" data-f="above" data-i="${i}" value="${T.esc(l.above)}"><input type="text" data-f="text" data-i="${i}" value="${T.esc(l.text)}" placeholder="e.g. ${T.letter(i)} FINALS CUTOFF">${i ? `<input type="number" min="1" data-f="rank" data-i="${i}" value="${T.esc(l.rank)}" placeholder="e.g. 1000" title="Players ranked this or better can't play ${T.letter(i)} finals">` : '<span class="small muted">(A: open to all)</span>'}${cur.lines.length > 1 ? `<button class="btn sm sec" data-act="rm" data-i="${i}">Remove</button>` : '<span></span>'}</div>`).join('')}
        <button class="btn sm sec" data-act="add">+ Add another cutoff</button>
        ${cur.err ? `<div class="callout err mt">${T.esc(cur.err)}</div>` : ''}
        <div class="lab mt">Labels</div>
        <div class="small">${rs.length ? rs.map(r => `IFPA rank ${r.from}–${r.to}: <b>${T.esc(r.label)}</b>`).join('<br>') + '<br>Everyone else (and unranked players): no label - eligible for every finals.' : 'No IFPA rank cuts: nobody gets an eligibility label.'}</div>
        <div class="small muted mt">IFPA ranks come from Match Play's own IFPA data (refreshed when you save). Players added later - from any device, the phone app included - get their label automatically. TD and Scorekeeper labels are kept.</div>
      </div><div class="df"><button class="btn sec" data-act="close">Cancel</button><button class="btn" data-act="save">Save</button></div></div></div></div>`;
  }
  function onInput(e) { const f = e.target.dataset && e.target.dataset.f; if (!f || !cur) return; cur.lines[+e.target.dataset.i][f] = e.target.value; }
  async function onClick(e) {
    const a = e.target.closest('[data-act]'); if (!a || !cur) return;
    if (a.dataset.act === 'bg' && e.target !== a) return;
    const D = T.data.D, act = a.dataset.act;
    if (act === 'bg' || act === 'close') return close();
    if (act === 'add') { cur.lines.push({ above: 8, text: `${T.letter(cur.lines.length)} FINALS CUTOFF`, rank: '' }); return draw(); }
    if (act === 'rm') { cur.lines.splice(+a.dataset.i, 1); return draw(); }
    if (act === 'save') {
      cur.err = valid(); if (cur.err) return draw();
      const lines = cur.lines.map(l => ({ above: Math.round(+l.above), text: l.text, color: l.color }));
      const cuts = {}; cur.lines.forEach((l, i) => { if (i) cuts[T.letter(i)] = +l.rank || null; });
      const changed = JSON.stringify(lines.map(l => [l.above, l.text])) !== cur.orig;
      close();
      await saveCuts(D, cuts);
      const steps = [];
      if (changed) steps.push({ tid: D.qual.tournamentId, page: 'overview', op: 'setCutoffs', args: { lines }, label: "Saving the cutoff lines in Match Play" });
      steps.push(...applySteps(D));
      await T.saveT(D.qual.tournamentId, { knownPlayers: (D.qual.players || []).map(p => p.playerId) });
      try { await T.jobs.start('Cutoffs and labels', steps); } catch (err) { T.panel.say(err.message || String(err), 'err'); }
    }
  }

  // ---------- Matchplay's own Manage cutoffs window: an IFPA rank box per line (from cutoff 2) ----------
  function cutBlocks(d) {
    const all = [...d.querySelectorAll('div')].filter(x => x.firstElementChild && /^Cutoff \d+/.test(T.txt(x.firstElementChild)) && x.querySelector('input'));
    return all.filter(b => !all.some(o => o !== b && b.contains(o)));
  }
  function decorate() {
    if (T.isFrame || T.settings.off || T.dead) return;
    const d = T.dialog(), D = T.data.D;
    if (d && D) playoffDecor();
    if (!d || !D || !isQual(D) || !/Players above cutoff/.test(T.txt(d)) || !T.findBtn(d, /^Add (another )?cutoff$/i)) return;
    const cuts = cutsOf(D);
    cutBlocks(d).forEach((b, i) => {
      if (!i || b.querySelector('[data-tdp=ifpa]')) return;
      const num = b.querySelector('input'); const row = num && num.closest('div.flex'); if (!row) return;
      const w = document.createElement('div'); w.dataset.tdp = 'ifpa'; w.style.cssText = 'display:flex;align-items:center;gap:6px;margin-left:16px';
      w.innerHTML = `<span style="font-size:13px;font-weight:500">IFPA rank</span><input data-tdp="ifpa-in" type="text" inputmode="numeric" value="${cuts[T.letter(i)] || ''}" placeholder="e.g. 1000" title="Players ranked this or better can't play ${T.letter(i)} finals (blank = no rank limit)" style="width:90px;height:34px;box-sizing:border-box;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;font-size:14px">`;
      row.appendChild(w);
    });
  }
  // Update in Matchplay's window: keep the ranks; once Matchplay has saved the lines, label everyone again
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button'); const d = b && b.closest('[role=dialog]');
    if (!d || T.txt(b) !== 'Update' || !d.querySelector('[data-tdp=ifpa-in]') && !/Players above cutoff/.test(T.txt(d))) return;
    const D = T.data.D; if (!isQual(D)) return;
    const cuts = {}; cutBlocks(d).forEach((blk, i) => { if (!i) return; const inp = blk.querySelector('[data-tdp=ifpa-in]'); const v = inp ? parseInt(inp.value, 10) : NaN; cuts[T.letter(i)] = v > 0 ? v : null; });
    (async () => {
      await saveCuts(D, cuts);
      await T.waitFor(() => !T.dialog(), 8000, 100);
      await T.sleep(1200); await T.data.refresh(true);
      startApply(T.data.D, 'Eligibility labels');
    })();
  }, true);

  // ---------- Create new tournament: split qualifying, finals, cutoff lines up front (items 75, 118, 119, 122) ----------
  // laid out like Match Play's own form (label left, fields right, a line between rows). Split qualifying is its own option;
  // each finals: Format ("No finals" = none), Name, then an optional cutoff line whose number can be left for later.
  let copts = null;
  const onCreatePage = () => /^\/tournaments\/new\/?$/.test(location.pathname);
  const newLine = k => ({ format: '', name: `${T.letter(k)} Finals`, cut: false, above: '', text: `${T.letter(k)} FINALS CUTOFF`, rank: '' });
  async function cload() {
    if (copts) return copts;
    const o = await T.store.get('cutoffs:create', {});
    // (older settings: "Cutoffs and finals" on/off, "create finals" per line)
    const lines = (o.lines && o.lines.length ? o.lines : [newLine(0)]).map((l, k) => ({ ...newLine(k), ...l, format: l.finals === false || (o.on === false && o.v !== 2) ? '' : (l.format || ''), cut: l.cut != null ? !!l.cut : !!(o.on && l.above) }));
    copts = { v: 2, lines, split: o.split && Array.isArray(o.split.groups) ? o.split : { on: false, groups: ['Early Group', 'Late Group'] } };
    return copts;
  }
  const CCSS = `<style>.mrow{display:grid;grid-template-columns:1fr 2fr;gap:16px;align-items:start;border-top:1px solid var(--line);padding-top:20px;margin-top:20px}
.ml{font-size:14px;font-weight:500;color:var(--text);padding-top:6px}.ml .small{display:block;font-weight:400;margin-top:2px}
.mf{display:flex;flex-direction:column;gap:8px}.mf .gap{align-items:center;flex-wrap:wrap}.mf input[type=text],.mf input[type=number],.mf select{max-width:420px}
.sub3{display:grid;grid-template-columns:120px 1fr 120px;gap:8px;max-width:520px}.sub3 label{font-size:12px;color:var(--soft)}
@media(max-width:640px){.mrow{grid-template-columns:1fr}}</style>`;
  function createRender() {
    if (T.isFrame || !onCreatePage()) { T.inpage.block('tdp-cut-create', null); return; }
    const sub = [...document.querySelectorAll('main button')].find(b => /^Create tournament$/i.test(T.txt(b)));
    const form = sub && (sub.closest('form') || sub.parentElement);
    if (!form) { T.inpage.block('tdp-cut-create', null); return; }
    if (!copts) { cload().then(createRender); return; }
    const L = copts.lines, sp = copts.split;
    const shown = sp.on ? L.slice(0, 1) : L;   // split qualifying: one finals for every group
    let foot = sub; while (foot.parentElement && foot.parentElement !== form && foot.parentElement.tagName !== 'MAIN') foot = foot.parentElement;   // (the button row)
    const row = (label, hint, fields) => `<div class="mrow"><div class="ml">${label}${hint ? `<span class="small">${hint}</span>` : ''}</div><div class="mf">${fields}</div></div>`;
    let h = CCSS + row('Split qualifying', 'TD Panel', `<label class="gap"><input type="checkbox" data-c="split" ${sp.on ? 'checked' : ''}><span>Run qualifying in groups that feed one finals</span></label>
      ${sp.on ? `<label class="gap">Groups <input type="number" min="2" max="6" data-c="ngroups" value="${sp.groups.length}" style="width:70px"></label>
      ${sp.groups.map((g, i) => `<label class="gap">Group ${i + 1} <input type="text" data-c="gname" data-i="${i}" value="${T.esc(g)}" style="max-width:260px"></label>`).join('')}
      <span class="small">Each group is its own tournament (this one is group 1), named "<i>tournament name</i> - <i>group</i>", same format, date and cutoff line. Seeds alternate between the groups: the group whose 1st place has the most points goes first.</span>` : ''}`);
    shown.forEach((l, i) => {
      const X = sp.on ? '' : T.letter(i) + ' ', fin = `${X}Finals`;
      h += row(`${fin} format`, i && !sp.on ? `<button class="link" data-c="rm" data-i="${i}" type="button">Remove</button>` : 'TD Panel', `<select data-c="format" data-i="${i}"><option value=""${l.format ? '' : ' selected'}>No finals</option>${FORMATS.map(([v, t]) => `<option value="${v}"${l.format === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
        ${l.format ? '' : `<span class="small">Pick a format to create ${sp.on ? 'the finals' : fin} with Match Play's own Create playoffs${sp.on ? ' (a tournament of its own)' : ''}, right after Create tournament.</span>`}`);
      if (l.format) h += row(`${fin} name`, '', `<input type="text" data-c="name" data-i="${i}" value="${T.esc(l.name)}">`);
      h += row(`${sp.on ? '' : X}Cutoff line`, sp.on ? 'every group' : 'optional', `<label class="gap"><input type="checkbox" data-c="cut" data-i="${i}" ${l.cut ? 'checked' : ''}><span>Add a cutoff line${l.format ? ` for ${fin}` : ''}</span></label>
        ${l.cut ? `<div class="sub3"><label>Players above<input type="number" min="1" data-c="above" data-i="${i}" value="${T.esc(l.above)}" placeholder="later"></label>
        <label>Line text<input type="text" data-c="text" data-i="${i}" value="${T.esc(l.text)}"></label>
        <label>IFPA rank${i && !sp.on ? `<input type="number" min="1" data-c="rank" data-i="${i}" value="${T.esc(l.rank)}" placeholder="e.g. 1000">` : '<span class="small" style="display:block;padding-top:8px">open</span>'}</label></div>
        <span class="small">Players above can stay empty if you don't know it yet - then add the line later with Manage cutoffs (Players or Standings tab).${i && !sp.on ? ' IFPA rank: players ranked this or better can\'t play this finals.' : ''}</span>` : ''}`);
    });
    if (!sp.on && L[L.length - 1].format) h += row('', '', `<div><button class="btn sm sec" data-c="add" type="button">+ Add another finals</button></div>`);
    T.inpage.block('tdp-cut-create', foot, 'before', `<div style="margin:0 0 20px">${h}</div>`, onCreateEvent);
  }
  function onCreateEvent(e) {
    if (!copts) return;
    const el = e.target, c = el.dataset && el.dataset.c; if (!c) return;
    const i = +el.dataset.i, L = copts.lines, sp = copts.split;
    if (e.type === 'click' && c === 'add') L.push(newLine(L.length));
    else if (e.type === 'click' && c === 'rm') L.splice(i, 1);
    else if (e.type === 'change' && c === 'split') sp.on = el.checked;
    else if (e.type === 'change' && c === 'ngroups') { const n = Math.max(2, Math.min(6, Math.round(+el.value || 2))); while (sp.groups.length < n) sp.groups.push(`Group ${sp.groups.length + 1}`); sp.groups.length = n; }
    else if (e.type === 'change' && c === 'gname') { sp.groups[i] = el.value.trim() || `Group ${i + 1}`; T.store.set('cutoffs:create', copts); return; }
    else if (e.type === 'change' && c === 'cut') L[i].cut = el.checked;
    else if (e.type === 'change' && c === 'format') L[i].format = el.value;
    else if (e.type === 'change' && ['above', 'text', 'rank', 'name'].includes(c)) { L[i][c] = el.value; T.store.set('cutoffs:create', copts); return; }
    else return;
    T.store.set('cutoffs:create', copts); createRender();
  }
  if (!T.isFrame) document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button'); if (!b || !onCreatePage() || !/^Create tournament$/i.test(T.txt(b)) || !copts) return;
    const sp = copts.split, lines = (sp.on ? copts.lines.slice(0, 1) : copts.lines).map(l => ({ ...l }));
    if (!sp.on && !lines.some(l => l.format || l.cut)) return;   // nothing to set up
    const m = document.querySelector('main'), v = sel => ((m && m.querySelector(sel)) || {}).value || '';
    const split = sp.on ? { groups: [...sp.groups], base: v('#name').trim(), format: v('#format'), date: v('#startDate'), time: v('#startTime'), test: !!(m && m.querySelector('#test-enabled') && m.querySelector('#test-enabled').checked) } : null;
    T.store.set('cutoffs:pending', { lines, split, at: Date.now() });
  }, true);
  // on the new tournament's page: Matchplay's cutoff lines, the finals, and the rank cuts (split: the other groups + finals)
  async function after(tid) {
    if (T.isFrame || !tid) return;
    const p = await T.store.get('cutoffs:pending', null);
    if (!p || Date.now() - p.at > 120e3) return;
    await T.store.del('cutoffs:pending');
    // cutoff lines in order, as far as they have a number (a later line can't come first: its letter would change)
    const withNum = []; for (const l of p.lines) { if (!(l.cut && +l.above > 0)) break; withNum.push(l); }
    const lines = withNum.map(l => ({ above: Math.round(+l.above), text: l.text }));
    const steps = lines.length ? [{ tid, page: 'overview', op: 'setCutoffs', args: { lines }, label: `Adding the cutoff line${lines.length === 1 ? '' : 's'}` }] : [];
    if (p.split) {
      const S = p.split, key = String(tid), nm = g => `${S.base} - ${g}`, f = p.lines[0];
      await T.store.set('split:build:' + key, { groups: [tid], finals: null, names: { [tid]: S.groups[0] } });
      steps.push({ tid, page: 'edit', op: 'renameTournament', args: { name: nm(S.groups[0]) }, label: `Naming this one "${nm(S.groups[0])}"` });
      S.groups.slice(1).forEach(g => steps.push({ tid, page: 'new', op: 'createTournament', args: { key, role: 'group', name: nm(g), short: g, format: S.format, date: S.date, time: S.time, test: S.test, lines }, label: `Creating ${nm(g)}` }));
      if (f.format) {
        steps.push({ tid, page: 'new', op: 'createTournament', args: { key, role: 'finals', name: nm(f.name || 'Finals'), short: f.name || 'Finals', format: f.format, date: S.date, time: S.time, test: S.test, size: lines.length ? lines[0].above * S.groups.length : null }, label: `Creating ${nm(f.name || 'Finals')}` });
        steps.push({ tid, page: 'overview', op: 'splitLink', args: { key, full: Object.fromEntries(S.groups.map(g => [g, nm(g)])) }, label: 'Linking the groups to the finals' });
      }
    } else {
      const divs = {}; withNum.forEach((l, i) => { if (i) divs[T.letter(i)] = { cutoff: +l.rank || null, label: null }; });
      if (Object.keys(divs).length) { await T.loadT(tid); await T.saveT(tid, { divs }); }
      p.lines.forEach((l, i) => { if (l.format) steps.push({ tid, page: 'playoffs', op: 'createPlayoff', args: { name: l.name || `${T.letter(i)} Finals`, format: l.format, limit: l.cut && +l.above > 0 ? Math.max(2, Math.round(+l.above)) : null }, label: `Creating ${l.name || T.letter(i) + ' Finals'}` }); });
    }
    if (!steps.length) return;
    const wait = async () => { for (let k = 0; k < 400 && T.jobs.active(); k++) await T.sleep(1500); };   // (Quick test setup may run first)
    await wait();
    try { await T.jobs.start(p.split ? 'Split qualifying and finals' : 'Cutoffs and finals', steps); } catch (e) { T.panel.say(e.message || String(e), 'err'); }
  }

  // ---------- item 81: Matchplay's Create playoffs window - pick one of the cutoff lines, or add a new one ----------
  let pcur = null;
  function playoffDecor() {
    const d = T.dialog(), D = T.data.D;
    if (!d || !D || !isQual(D) || !d.querySelector('#playerLimit') || !d.querySelector('#format') || !T.findBtn(d, 'Create playoffs')) { if (!d) pcur = null; return; }
    if (d.querySelector('[data-tdp=pocut]')) return;
    const ds = T.finals.divisions(D), cuts = cutsOf(D), taken = new Set((D.finals || []).map(f => f.linkIndex));
    const first = ds.findIndex((x, i) => !taken.has(i));
    pcur = { d, ds, pick: first >= 0 ? first : 'new', name0: (d.querySelector('#name') || {}).value || '' };
    const box = document.createElement('div'); box.dataset.tdp = 'pocut';
    box.style.cssText = 'margin:0 0 12px;padding:10px;border:1px solid #c7d2fe;border-radius:8px;font-size:13px';
    const opt = (x, i) => `<option value="${i}"${pcur.pick === i ? ' selected' : ''}>Cutoff ${i + 1}: ${T.esc(x.text || x.letter + ' cutoff')} · ${x.size} players${i && cuts[x.letter] ? ` · IFPA ≤ ${cuts[x.letter]}` : ''}${taken.has(i) ? ' (has a finals)' : ''}</option>`;
    box.innerHTML = `<label style="display:block;font-weight:600;margin-bottom:4px">Cutoff line</label>
      <select data-po="pick" style="width:100%;height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px">${ds.map(opt).join('')}<option value="new"${pcur.pick === 'new' ? ' selected' : ''}>+ New cutoff line</option></select>
      <div data-po="new" style="display:${pcur.pick === 'new' ? 'flex' : 'none'};gap:8px;flex-wrap:wrap;margin-top:8px;align-items:end">
        <label>Players above<br><input data-po="above" type="text" inputmode="numeric" value="8" style="width:80px;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 6px"></label>
        <label>Line text<br><input data-po="text" type="text" value="${T.letter(ds.length)} FINALS CUTOFF" style="width:170px;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 6px"></label>
        ${ds.length ? `<label>IFPA rank<br><input data-po="rank" type="text" inputmode="numeric" placeholder="e.g. 1000" style="width:90px;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 6px"></label>` : ''}
      </div><div style="color:#6b7280;margin-top:6px">TD Panel: fills in the number of players (and a name) from the line; a new line is added to the cutoffs when you create the playoffs.</div>`;
    const form = d.querySelector('#name') && (d.querySelector('#name').closest('form') || d.querySelector('#name').parentElement.parentElement);
    (form || d).prepend(box);
    box.addEventListener('change', e => { if (e.target.dataset.po === 'pick') { pcur.pick = e.target.value === 'new' ? 'new' : +e.target.value; box.querySelector('[data-po=new]').style.display = pcur.pick === 'new' ? 'flex' : 'none'; fill(); } });
    box.addEventListener('input', e => { if (e.target.dataset.po === 'above' || e.target.dataset.po === 'text') fill(); });
    fill();
  }
  // the line's players -> Number of players; "B Finals" as the name while it's still Matchplay's default
  function fill() {
    if (!pcur) return;
    const d = pcur.d, nm = d.querySelector('#name'), pl = d.querySelector('#playerLimit');
    const isNew = pcur.pick === 'new', x = isNew ? null : pcur.ds[pcur.pick];
    const n = isNew ? parseInt((d.querySelector('[data-po=above]') || {}).value, 10) : x.size;
    const letter = isNew ? T.letter(pcur.ds.length) : x.letter;
    if (pl && n > 0) {
      const has = [...pl.options].some(o => o.value === String(n));
      T.setVal(pl, has ? String(n) : '0');
      if (!has) setTimeout(() => { const other = [...d.querySelectorAll('input')].find(i => !i.closest('[data-tdp]') && i !== nm && /number|text/.test(i.type)); if (other) T.setVal(other, String(n)); }, 150);
    }
    if (nm && (nm.value === pcur.name0 || /^[A-Z] Finals$/.test(nm.value))) { T.setVal(nm, `${letter} Finals`); pcur.name0 = nm.value; }
  }
  // Create playoffs with a new line: once Matchplay has made the finals, add the line (and its rank cut) and label
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button'); if (!b || !pcur || pcur.pick !== 'new' || T.txt(b) !== 'Create playoffs' || !b.closest('[role=dialog]')) return;
    const d = pcur.d, D = T.data.D; if (!isQual(D)) return;
    const above = Math.max(1, parseInt((d.querySelector('[data-po=above]') || {}).value, 10) || 8), text = (d.querySelector('[data-po=text]') || {}).value || '';
    const rank = parseInt((d.querySelector('[data-po=rank]') || {}).value, 10) || null;
    const lines = [...pcur.ds.map(x => ({ above: x.size, text: x.text || '' })), { above, text }];
    const letter = T.letter(pcur.ds.length);
    pcur = null;
    (async () => {
      await T.waitFor(() => !T.dialog(), 15000, 200);
      const cuts = cutsOf(D); if (lines.length > 1) cuts[letter] = rank;
      await saveCuts(D, cuts);
      await T.sleep(800); await T.data.refresh(true);
      const D2 = T.data.D, qid = D2.qual.tournamentId;
      const steps = [{ tid: qid, page: 'overview', op: 'setCutoffs', args: { lines }, label: 'Adding the new cutoff line' }, ...(rank ? applySteps(D2) : [])];
      try { await T.jobs.start('New cutoff line', steps); } catch (err) { T.panel.say(err.message || String(err), 'err'); }
    })();
  }, true);

  return { render, decorate, createRender, after, ranges, staffGroups, stripGroups, staffMap, open, applySteps };
})();
