// Finals roster + check-in, placed inside Matchplay's own page under the player list on the qualifying Players tab.
// Ticking a player's check-in box adds them to that division's finals tournament as Active (or re-activates them);
// unticking takes them out (removed while the finals hasn't started, Inactive after - item 172). Changes are batched for a few seconds, then done by clicking Matchplay's own controls.
var TDP = window.TDP || (window.TDP = {});

TDP.embed = (() => {
  const T = TDP, F = () => T.finals;
  let host = null, root = null, pending = new Map();   // pending: playerId -> { div, on } - ticks waiting for Confirm
  // waiting ticks are saved per finals (this browser), so they survive other tabs, reloads and closing the page
  function loadPending(tid) {
    // always from the saved copy: the Standings tab check-in (item 117) ticks the same list
    pending = new Map(Object.entries((T.tstate[tid] || {}).ckPending || {}).map(([k, v]) => [Number(k), v]));
  }
  const savePending = tid => { const o = Object.fromEntries(pending); T.tstate[tid] = { ...(T.tstate[tid] || {}), ckPending: o }; return T.saveT(tid, { ckPending: o }); };

  const CSS = () => (T.panel.CSS || '') + `
:host{all:initial;display:block;margin-top:24px}
.wrap{position:static;width:auto}
.embed h2{font-size:18px;font-weight:500;color:var(--text);margin:0 0 4px}
.embed .sub{font-size:14px;color:var(--muted);margin-bottom:12px}
.embed td,.embed th{padding:8px 12px}
.embed .card{margin-bottom:16px}
.ck{width:18px;height:18px}
.embed td.small{white-space:nowrap}
tr.pend td{background:#fffbeb}.dark tr.pend td{background:#3b2a06}
tr.back td{background:var(--head)}
tr.capped td{opacity:.55}
.cbar{position:sticky;top:0;z-index:3;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#eef2ff;border:1px solid var(--prib);border-radius:8px;padding:8px 12px;margin:0 0 12px;box-shadow:0 2px 6px rgba(0,0,0,.08)}
.dark .cbar{background:#1e1b4b}
.spin{width:14px;height:14px;border:2px solid var(--pril);border-right-color:transparent;border-radius:50%;animation:sp .8s linear infinite;display:inline-block}@keyframes sp{to{transform:rotate(360deg)}}`;

  // a finals = linked to a qualifying, with no playoffs or cut lines of its own
  const looksFinals = t => !!(t && (t.linkedTournaments || []).length && !(t.linkedTournaments || []).some(l => l.linkType === 'playoff') && !(t.playoffsCutoffs || []).length);
  function ready() {
    const D = T.data.D;
    return !!(D.qual && D.tid !== D.qual.tournamentId && D.finals.some(f => f.tid === D.tid) && (D.qual.playoffsCutoffs || []).length && D.standings.length);
  }
  function wanted() {
    const D = T.data.D;
    // shows on a FINALS tournament's Players tab (linked playoff of the qualifying); while its players load, a loading card
    return !!(D.isTD !== false && T.routePage() === 'players' && D.t && D.t.tournamentId === D.tid && (ready() || looksFinals(D.t)));
  }
  // put our block right after Matchplay's player table card
  function anchor() {
    const tables = [...document.querySelectorAll('main table')].filter(t => t.querySelector('a[href*="/players/"]'));
    const t = tables[tables.length - 1];
    if (!t) {   // no players yet: no table - go under the "MP Ratings / IFPA rankings" links (or the toolbar)
      const link = T.findBtn(document.querySelector('main') || document, /IFPA rankings$/) || T.findBtn(document.querySelector('main') || document, /^Add players$/);
      if (!link) return null;
      return link.parentElement;   // the row of links; check-in goes right below it
    }
    let card = t; while (card.parentElement && card.parentElement.tagName !== 'MAIN' && !/rounded|shadow/.test(card.className || '')) card = card.parentElement;
    return card;
  }
  function ensure() {
    if (!wanted()) { if (host) { host.remove(); host = root = null; } return false; }
    const a = anchor(); if (!a) return false;
    if (!host || !host.isConnected || host.previousElementSibling !== a) {
      if (host) host.remove();
      host = document.createElement('div'); host.id = 'tdp-embed';
      root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS()}</style><div class="wrap"><div class="embed"></div></div>`;
      root.addEventListener('change', onChange);
      root.addEventListener('click', onClick);
      a.insertAdjacentElement('afterend', host);
    }
    return true;
  }

  let gf = 0;   // split qualifying: show one group only (item 120); 0 = all
  let reloadedFor = 0;
  const put = (w, h) => { const e = w.querySelector('.embed'); if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } };
  function render() {
    if (!ensure()) return;
    const D = T.data.D, w = root.querySelector('.wrap');
    w.classList.toggle('dark', TDP.isDark());
    if (D.split && D.qual && D.qual.splitNoCut) {   // split qualifying: every group needs its cutoff line first (item 122)
      put(w, `<div class="card"><div class="cb"><b>Finals check-in</b> opens once every group has its cutoff line - add it with Manage cutoffs in ${D.qual.splitNoCut.map(T.esc).join(', ')}.</div></div>`);
      return;
    }
    if (!ready()) {
      put(w, D.error && !D.loading ? `<div class="card"><div class="cb gap"><b>Finals check-in</b><span class="small flex1">Couldn't load players: ${T.esc(D.error)}</span><button class="link" data-act="retry">Retry</button></div></div>`
        : `<div class="card"><div class="cb gap"><span class="spin"></span><b>Finals check-in</b><span class="small">Loading players${D.qual ? ` from ${T.esc(D.qual.name)}` : ''}…</span></div></div>`);
      return;
    }
    loadPending(D.tid);
    { const saved = (T.tstate[D.tid] || {}).ckPending || {};   // changed in another tab
      if (JSON.stringify(saved) !== JSON.stringify(Object.fromEntries(pending))) pending = new Map(Object.entries(saved).map(([k, v]) => [Number(k), v])); }
    const job = T.jobs.get(), busy = !!(job && !job.done && !job.error);
    // a check-in task that just finished: Matchplay has the change - show it now, until the API agrees (max 60 s)
    const doneJob = job && job.done && job.title === 'Finals check-in' && Date.now() - (job.doneAt || 0) < 60000 ? job : null;
    const justDone = new Map();
    if (doneJob) {
      for (const st of doneJob.steps) for (const id of (st.args && st.args.ids) || []) justDone.set(st.tid + ':' + id, st.op === 'deactivate' || st.op === 'removePlayers' ? 'off' : 'on');
      if (reloadedFor !== doneJob.doneAt) { reloadedFor = doneJob.doneAt; T.data.reloadOne(D.tid); }
    }
    const divs = F().plan(D).filter(x => x.finals && x.finals.tid === D.tid);
    if (D.qual.status !== 'completed') {
      put(w, `<div class="card"><div class="cb"><b>Finals check-in</b> opens here once the qualifying (${T.esc(D.qual.name)}) is completed.</div></div>`);
      return;
    }
    // players the running task is changing (shown as "Checking in…" until Matchplay has them)
    const inJob = new Map();
    if (busy) for (const st of job.steps.slice(job.i)) for (const id of (st.args && st.args.ids) || []) inJob.set(id, st.op === 'deactivate' || st.op === 'removePlayers' ? 'off' : 'on');
    // waiting ticks Matchplay already matches (e.g. Activate used in Matchplay): nothing left to do for them
    let dropped = false;
    for (const [id, c] of [...pending]) { const x = divs.find(d => d.i === c.div); const p = x && x.inFinals[id]; const act = !!(p && (p.tournamentPlayer || {}).status === 'active'); if (x && act === c.on) { pending.delete(id); dropped = true; } }
    if (dropped) savePending(D.tid);
    let h = `<h2>Finals check-in</h2><div class="sub">Tick each player who checks in (untick to take someone out), then <b>Confirm</b>: they're added to this finals as <b>Active</b>. Backups go in place of a no-show.</div>`;
    if (pending.size) {
      const ins = [...pending].filter(([, c]) => c.on).map(([id]) => nameOf(D, id)), outs = [...pending].filter(([, c]) => !c.on).map(([id]) => nameOf(D, id));
      h += `<div class="cbar"><span class="flex1"><b>${pending.size} change${pending.size === 1 ? '' : 's'}:</b> ${ins.length ? `check in ${ins.map(T.esc).join(', ')}` : ''}${ins.length && outs.length ? ' · ' : ''}${outs.length ? `take out ${outs.map(T.esc).join(', ')}` : ''}</span>
        <button class="btn sm sec" data-act="clear">Clear</button><button class="btn sm" data-act="now" ${busy ? 'disabled title="Waiting for the update that\'s running"' : ''}>Confirm</button></div>`;
    }
    if (D.split && T.split) h += `<div class="gap mb" style="flex-wrap:wrap">${[0, ...D.split.groups].map(g => `<button class="btn sm ${gf === g ? '' : 'sec'}" data-act="gf" data-g="${g}">${g ? T.esc(T.split.nameOf(D.split, g, null)) : 'All groups'}</button>`).join('')}</div>`;
    const vis = r => !gf || r.splitGroup === gf;
    for (const x of divs) {
      const f = x.finals, started = f && f.t && f.t.status !== 'planned';
      const fp = x.inFinals, cap = D.split ? x.size : ((f && f.t && f.t.bracketSize) || x.size);   // (split: every group's qualifiers - item 131)   // the finals' own bracket size, else the cut line
      const activeNow = id => { const jd = f && justDone.get(f.tid + ':' + id); if (jd) return jd === 'on'; const p = fp[id]; return !!(p && (p.tournamentPlayer || {}).status === 'active'); };
      const wantOf = id => { const pend = pending.get(id), working = inJob.get(id); return pend && pend.div === x.i ? pend.on : working ? working === 'on' : activeNow(id); };
      // who will be in: everyone active (or just checked in), ticked, or being checked in
      const ids = new Set([...Object.keys(fp).map(Number), ...[...pending.entries()].filter(([, c]) => c.div === x.i).map(([id]) => id), ...inJob.keys()]);
      const inN = [...ids].filter(wantOf).length, full = !!cap && inN >= cap;
      const lockMsg = started ? `${x.letter} Finals has started: check-in is locked. To swap a player, use Matchplay's Activate / Deactivate above.` : '';
      // item 134: "Not playing" (saved for this finals); item 132: the next backup(s) in line - per group with split qualifying
      const outs = (T.tstate[D.tid] || {}).ckOut || {}, isOut = id => !!outs[id];
      const gOf = r => D.split ? r.splitGroup : 0, gName = g => g && D.split ? T.split.nameOf(D.split, g, null).replace(/\s*group$/i, '') : '';
      const next = new Set(), tied = new Set(), ties = [];
      const grpOf = id => { const r = T.finals.order(D).find(q => q.playerId === id); return r ? gOf(r) : null; };
      // item 175: split qualifying - each group fills its own share (its qualifiers): "Early 12 / 16", a full group locks its backups
      const gCap = {}, gIn = {};
      if (D.split) { for (const r of x.picks) gCap[gOf(r)] = (gCap[gOf(r)] || 0) + 1; for (const id of ids) if (wantOf(id)) { const g = grpOf(id); gIn[g] = (gIn[g] || 0) + 1; } }
      const gFull = g => D.split && gCap[g] != null && (gIn[g] || 0) >= gCap[g];
      for (const g of [...new Set(x.picks.map(gOf))]) {
        // item 177: spots opened by Not playing, minus the ones already filled (a backup or added player of this group checked in / ticked)
        const filled = [...ids].filter(id => wantOf(id) && !x.picks.some(r => r.playerId === id) && grpOf(id) === g).length;
        const open = x.picks.filter(r => gOf(r) === g && isOut(r.playerId)).length - filled; if (open <= 0) continue;
        const cand = bOrd(D, x.backups.filter(r => gOf(r) === g && !isOut(r.playerId) && !wantOf(r.playerId)));
        cand.slice(0, open).forEach(r => next.add(r.playerId));
        // a tie at the last spot that opened: those players play it off (only within the group)
        const pts = r => Number(r.points), last = cand[open - 1];
        if (last && cand[open] && tiedNow(cand[open], last)) { const rows = cand.filter(r => tiedNow(r, last)); if (!(bSet(D, rows.map(r => r.playerId)))) { ties.push({ g, rows, open, inTie: rows.filter(r => cand.indexOf(r) < open).length }); rows.forEach(r => { next.delete(r.playerId); tied.add(r.playerId); }); } }   // item 171: an unbroken tie -> they're all "Tied for next", nobody is Next yet
      }
      const row = (r, label, isBackup) => {
        const pend = pending.get(r.playerId), working = inJob.get(r.playerId), want = wantOf(r.playerId);
        if (isOut(r.playerId)) return `<tr class="capped"><td><input class="ck" type="checkbox" disabled></td><td class="small">${label}${gName(gOf(r)) ? ` · ${T.esc(gName(gOf(r)))}` : ''}</td><td>${T.esc(r.p.name)}</td><td><span class="badge b-rose">Not playing</span> <button class="link" data-act="undo" data-p="${r.playerId}" data-div="${x.i}">Undo</button></td></tr>`;
        const state = working ? `<span class="badge b-amber">${want ? 'Checking in…' : 'Taking out…'}</span>`
          : pend ? `<span class="badge b-amber">${want ? 'Will check in' : 'Will take out'}</span>`
          : want ? '<span class="badge b-green">Checked in</span>' : tied.has(r.playerId) ? `<span class="badge b-amber">Tied for next${gName(gOf(r)) ? ' for ' + T.esc(gName(gOf(r))) : ''}</span>` : next.has(r.playerId) ? `<span class="badge b-indigo">Next${gName(gOf(r)) ? ' for ' + T.esc(gName(gOf(r))) : ' in line'}</span>` : '<span class="badge b-gray">Not checked in</span>';
        const from = isBackup && r.from ? ` <span class="small">(in ${r.from.letter})</span>` : '';
        const gF = !want && gFull(gOf(r)), capped = (full || gF) && !want, off = !f || started || working || capped;
        const tip = started ? lockMsg : full && !want ? `${x.letter} Finals is full (${inN} of ${cap}). Untick a player to check someone else in.` : gF ? `${gName(gOf(r))} is full (${gIn[gOf(r)]} of ${gCap[gOf(r)]}). Untick one of its players to check someone else in.` : '';
        return `<tr class="${pend || working ? 'pend' : isBackup ? 'back' : ''}${capped ? ' capped' : ''}"><td><input class="ck" type="checkbox" data-p="${r.playerId}" data-div="${x.i}" ${want ? 'checked' : ''} ${off ? 'disabled' : ''} ${tip ? `title="${T.esc(tip)}"` : ''}></td>
          <td class="small">${label}${gName(gOf(r)) ? ` · ${T.esc(gName(gOf(r)))}` : ''}</td><td>${T.esc(r.p.name)}${from}</td><td>${state} ${started || working ? '' : `<button class="link" data-act="out" data-p="${r.playerId}" data-div="${x.i}">Not playing</button>`}</td></tr>`;
      };
      const extras = x.finalsPlayers.filter(p => !x.picks.some(r => r.playerId === p.playerId) && !x.backups.some(r => r.playerId === p.playerId));   // item 176: the group filter (Early / Late) covers these too
      const bks = bOrd(D, x.backups);   // (item 132: every backup listed)
      // item 183: tick everyone who's in - the qualifiers not marked Not playing, plus the backups that are Next for their spots
      const toTick = [...x.picks.filter(r => !isOut(r.playerId)), ...x.backups.filter(r => next.has(r.playerId))].filter(r => vis(r) && !wantOf(r.playerId) && !inJob.get(r.playerId)).map(r => r.playerId);
      const allBtn = f && !started && toTick.length ? `<div class="cb gap" style="padding-bottom:0;align-items:center"><button class="btn sm" data-act="all" data-div="${x.i}" data-ids="${toTick.join(',')}">Check in all ${toTick.length}</button><span class="small flex1">Ticks every qualifier not marked Not playing${next.size ? ' and the backups marked Next' : ''}. Then untick the no-shows and Confirm.</span></div>` : '';
      const tieRows = ties.map(t => `<tr><td colspan="4"><div class="callout warn" style="margin:4px 0">${t.rows.map(r => T.esc(r.p.name)).join(', ')} are tied on ${Number(t.rows[0].points)} points${gName(t.g) ? ` in ${T.esc(gName(t.g))}` : ''} for ${t.open > 1 ? (t.inTie > 1 ? `the last ${t.inTie} of ${t.open} open spots` : `the last open spot (${t.open} of ${t.open})`) : 'the open spot'}. <button class="btn sm" data-act="tie" data-g="${t.g || ''}" data-ids="${t.rows.map(r => r.playerId).join(',')}">Break tie</button></div></td></tr>`).join('');
      const seedNote = f && f.t && f.t.seeding && f.t.seeding !== 'manual' ? `<div class="small" style="padding:6px 12px">Seeding is ${T.esc(f.t.seeding)} in this finals: seeds aren't set from here.</div>` : '';
      h += `<div class="card"><div class="ch" style="border-left:4px solid ${(T.panel.cutColor(x.color))[2]}"><span class="h">${x.letter} Finals · top ${cap}${x.i ? ` (${x.letter}-eligible)` : ''}</span>
          ${f ? `<span class="badge ${inN === cap ? 'b-green' : 'b-amber'}">${inN} / ${cap} checked in</span>` : '<span class="badge b-amber">No playoff linked</span>'}${D.split && f ? Object.keys(gCap).map(g => `<span class="badge ${(gIn[g] || 0) === gCap[g] ? 'b-green' : 'b-amber'}">${T.esc(gName(+g))}: ${gIn[g] || 0} / ${gCap[g]}</span>`).join('') : ''}${started ? '<span class="badge b-green">Started</span>' : ''}</div>
        ${f ? '' : `<div class="cb"><div class="callout warn">Create the ${x.letter} playoff: Overview → More… → Manage playoffs → Create playoffs (same order as the cut lines).</div></div>`}
        ${started ? `<div class="cb" style="padding-bottom:0"><div class="callout">${T.esc(lockMsg)}</div></div>`
          : inN > cap ? `<div class="cb" style="padding-bottom:0"><div class="callout warn">${inN} of ${cap} active: take one out.</div></div>`
          : full ? `<div class="cb" style="padding-bottom:0"><div class="callout ok">${x.letter} Finals is full (${inN} of ${cap}). Untick a player to check someone else in.</div></div>`
          : Object.keys(gCap).filter(g => gFull(+g)).map(g => `<div class="cb" style="padding-bottom:0"><div class="callout ok">${T.esc(gName(+g))} is full (${gIn[g]} of ${gCap[g]}): its other backups wait. Untick one of its players to check someone else in.</div></div>`).join('')}
        ${allBtn}
        <table><tr><th style="width:36px">In</th><th style="width:110px">Seed</th><th>Name</th><th>Status</th></tr>
        ${x.picks.map((r, i) => vis(r) ? row(r, 'S' + (i + 1), false) : '').join('')}
        ${extras.map(p => { const r = T.finals.order(D).find(q => q.playerId === p.playerId); return r && vis(r) ? row(r, 'Added', true) : ''; }).join('')}
        ${x.backups.length ? `<tr><th colspan="4">Backups</th></tr>${tieRows}${bks.map((r, i) => vis(r) ? row(r, 'B' + (i + 1), true) : '').join('')}` : ''}
        </table>
        ${seedNote}</div>`;
    }
    put(w, h);
  }

  function onChange(e) {
    const cb = e.target; if (!cb.dataset.p) return;
    const id = +cb.dataset.p, div = +cb.dataset.div, D = T.data.D;
    // already checked in to another (lower) division? moving them takes them out there
    if (cb.checked) {
      const other = F().plan(D).find(o => o.i !== div && o.finals && o.inFinals[id] && (o.inFinals[id].tournamentPlayer || {}).status === 'active');
      const here = F().plan(D).find(o => o.i === div);
      if (other && !confirm(`${nameOf(D, id)} is checked in to ${other.letter}. Move them to ${here ? here.letter : 'this'} finals? They'll be taken out of ${other.letter}.`)) { cb.checked = false; return; }
    }
    if (cb.checked && cb.closest('tr').classList.contains('capped')) { cb.checked = false; return; }
    // ticking back to what Matchplay has = no change
    const x = F().plan(D).find(o => o.i === div), p = x && x.inFinals[id], act = !!(p && (p.tournamentPlayer || {}).status === 'active');
    if (act === cb.checked) pending.delete(id); else pending.set(id, { div, on: cb.checked });
    savePending(D.tid);
    render();
  }
  function onClick(e) {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'now') apply();
    if (a.dataset.act === 'clear') { pending.clear(); savePending(T.data.D.tid); render(); }
    if (a.dataset.act === 'retry') { T.api.clear(); T.data.refresh(true); }
    if (a.dataset.act === 'gf') { gf = +a.dataset.g; render(); return; }
    if (a.dataset.act === 'all') { const div = +a.dataset.div; for (const id of a.dataset.ids.split(',').map(Number)) pending.set(id, { div, on: true }); savePending(T.data.D.tid); render(); return; }   // item 183
    if (a.dataset.act === 'out' || a.dataset.act === 'undo') return outClick(a);
    if (a.dataset.act === 'tie') return tieClick(a);
  }

  // item 134: Not playing / Undo - a checked-in player is queued to be taken out (Undo: back in)
  async function outClick(a) {
    const D = T.data.D, id = +a.dataset.p, div = +a.dataset.div, outs = { ...((T.tstate[D.tid] || {}).ckOut || {}) };
    const x = F().plan(D).find(o => o.i === div), p = x && x.inFinals[id], st = p && (p.tournamentPlayer || {}).status;
    const planned = !!(x && x.finals && x.finals.t && x.finals.t.status === 'planned');
    if (a.dataset.act === 'out') { outs[id] = true; if (st === 'active' || (st && planned)) pending.set(id, { div, on: false }); else pending.delete(id); }   // (item 172: Inactive in a finals not started yet -> removed)
    else { delete outs[id]; if (pending.has(id)) pending.delete(id); else if (st === 'inactive') pending.set(id, { div, on: true }); }
    await T.saveT(D.tid, { ckOut: outs }); await savePending(D.tid);
    render();
  }
  // item 132: backups tied for the next spot - the tiebreaker window (split qualifying: on that group's Standings tab)
  function tieClick(a) {
    // (0.35.1: right here, also on a split finals - the order is kept by the extension, Match Play isn't changed)
    const D = T.data.D, ids = a.dataset.ids.split(',').map(Number);
    const t = backupTie(D, ids); if (t) T.ties.open(D, t);
  }
  function backupTie(D, ids) {
    const rows = T.finals.order(D).filter(r => ids.includes(r.playerId)); if (rows.length < 2) return null;
    return { kind: 'backup', pos: Math.min(...rows.map(r => r.position)), players: rows, spots: 1, why: `Backups tied on ${Number(rows[0].points)} points - who is next in line for the finals`, reasons: [`${rows.length} backups are tied on ${Number(rows[0].points)} points; the order decides who is pulled into the finals first.`] };
  }

  // build one job: per finals tournament add / activate / deactivate, fix seeds, then come back here
  async function apply() {
    if (!pending.size) return;
    const D = T.data.D;
    const changes = [...pending.entries()]; pending.clear(); await savePending(D.tid);
    const steps = await buildSteps(D, changes);
    if (!steps.length) { render(); return; }
    steps.push({ tid: D.tid, page: 'players', op: 'noop', label: 'Back to this Players tab' });
    try { await T.jobs.start('Finals check-in', steps); } catch (e) { T.panel.say(e.message, 'err'); pending = new Map(changes); await savePending(D.tid); }
    render();
  }
  // changes: [[playerId, { div, on }]] -> per finals: add / activate / deactivate, then seeds
  async function buildSteps(D, changes) {
    const divs = F().plan(D), steps = [];
    for (const x of divs) {
      if (!x.finals) continue;
      const mine = changes.filter(([, c]) => c.div === x.i);
      if (!mine.length) continue;
      const add = [], act = [], deact = [], rem = [];
      // item 172: a finals that hasn't started - a player taken out is removed from it (not left Inactive)
      const planned = o => !!(o.finals && o.finals.t && o.finals.t.status === 'planned');
      for (const [id, c] of mine) {
        const p = x.inFinals[id];
        if (c.on) { if (!p) add.push(id); else if ((p.tournamentPlayer || {}).status !== 'active') act.push(id); }
        else if (p && planned(x)) rem.push(id);
        else if (p && (p.tournamentPlayer || {}).status === 'active') deact.push(id);
        // a backup moving up from a lower division leaves it there
        if (c.on) for (const o of divs) if (o.i !== x.i && o.finals && o.inFinals[id] && (o.inFinals[id].tournamentPlayer || {}).status === 'active')
          steps.push(planned(o) ? { tid: o.finals.tid, page: 'players', op: 'removePlayers', args: { ids: [id], names: { [id]: nameOf(D, id) } }, label: `Removing ${nameOf(D, id)} from ${o.letter} (moved up to ${x.letter})` }
            : { tid: o.finals.tid, page: 'players', op: 'deactivate', args: { ids: [id] }, label: `Deactivating ${nameOf(D, id)} in ${o.letter} (moved up to ${x.letter})` });
      }
      const tid = x.finals.tid;
      if (add.length) steps.push({ tid, page: 'players', op: 'addPlayers', args: { ids: add, names: add.map(id => nameOf(D, id)).filter(n => typeof n === 'string') }, label: `${x.letter}: adding ${add.length} checked-in player${add.length === 1 ? '' : 's'}` });
      if (act.length) steps.push({ tid, page: 'players', op: 'activate', args: { ids: act }, label: `${x.letter}: activating ${act.length}` });
      if (deact.length) steps.push({ tid, page: 'players', op: 'deactivate', args: { ids: deact }, label: `${x.letter}: deactivating ${deact.length}` });
      if (rem.length) steps.push({ tid, page: 'players', op: 'removePlayers', args: { ids: rem, names: Object.fromEntries(rem.map(id => [id, nameOf(D, id)])) }, label: `${x.letter}: removing ${rem.length} (not started yet)` });
      // seeds: qualifying order for the planned players, then everyone else (backups) after them
      const inAfter = new Set([...Object.keys(x.inFinals).map(Number), ...add].filter(id => !rem.includes(id)));
      let names = x.picks.filter(r => inAfter.has(r.playerId)).map(r => r.p.name)
        .concat(bOrd(D, T.finals.order(D).filter(r => inAfter.has(r.playerId) && !x.picks.some(q => q.playerId === r.playerId))).map(r => r.p.name));
      if (D.split && T.split) { const sn = await T.split.seedNames(D, inAfter); if (sn && sn.length) names = sn; }   // split qualifying: the combined, alternating order (item 116)
      // only when this finals uses manual seeding (otherwise Matchplay has no "Update seeds")
      if (add.length && names.length > 1 && x.finals.t && x.finals.t.seeding === 'manual') steps.push({ tid, page: 'players', op: 'seeds', args: { names }, label: `${x.letter}: seeds in qualifying order` });
    }
    return steps;
  }
  // 0.34.2: backup ties the TD broke (order kept in the extension)
  const bOrd = (D, rows) => T.ties && T.ties.backupOrder ? T.ties.backupOrder(D, rows) : rows;
  // 0.40.3: still tied = same points AND Match Play still shows the same place (a tie already broken in Match Play's Resolve
  // ties gives them different places - not a tie any more)
  const tiedNow = (a, b) => { const pa = a.groupPosition != null ? a.groupPosition : a.position, pb = b.groupPosition != null ? b.groupPosition : b.position; return Number(a.points) === Number(b.points) && (pa == null || pb == null || pa === pb); };
  const bSet = (D, ids) => !!(T.ties && T.ties.backupSettled && T.ties.backupSettled(D, ids));
  const nameOf = (D, id) => ((T.data.playerMap(D.qual)[id]) || {}).name || id;

  // ---------- items 117, 136: finals check-in on the qualifying Standings tab, in the "Finals standings (eligibility
  // applied)" table - a box, the status, Not playing / Undo - the same ticks as the finals' Players tab ----------
  let doneOk = { tid: null, v: false, at: 0 };
  const pendOf = fid => (T.tstate[fid] || {}).ckPending || {};
  const outOf = fid => (T.tstate[fid] || {}).ckOut || {};
  function ckModel(D) {
    if (T.isFrame || !D || !D.t || !D.isTD || !D.qual || D.tid !== D.qual.tournamentId || !(D.finals || []).length || !D.standings.length) return null;
    if (D.split && T.split) { if (doneOk.tid !== D.tid || Date.now() - doneOk.at > 20e3) { doneOk = { tid: D.tid, v: doneOk.tid === D.tid && doneOk.v, at: Date.now() }; T.split.allDone(D).then(v => { if (doneOk.v !== v) { doneOk.v = v; T.inpage.render(); } }).catch(() => {}); } }
    const ready = D.split ? doneOk.v && String(D.t.status) === 'completed' : String(D.qual.status) === 'completed';
    if (!ready) return { ready: false, cell: () => '', bar: nc => `<tr><td colspan="${nc}" class="small">Finals check-in opens here once ${D.split ? 'every qualifying group is' : 'the qualifying is'} completed.</td></tr>` };
    for (const f of D.finals) if (!T.tstate[f.tid]) { T.tstate[f.tid] = {}; T.loadT(f.tid).then(() => T.inpage.render()); }   // (ticks made on the finals' tab)
    const divs = F().plan(D), where = {};
    // 0.40.2: the division a player is picked for first, then backups (a B finals player is also an A backup - their check-in /
    // Not playing belongs to the B finals, not A's backup list)
    for (const k of ['picks', 'backups']) for (const x of divs) if (x.finals) for (const r of x[k]) if (!where[r.playerId]) where[r.playerId] = x;
    const job = T.jobs.get(), busy = !!(job && !job.done && !job.error);
    const active = (x, id) => { const p = x.inFinals[id]; return !!(p && (p.tournamentPlayer || {}).status === 'active'); };
    const wantOf = (x, id) => { const pd = pendOf(x.finals.tid)[id]; return pd ? pd.on : active(x, id); };
    // next backup(s) in line for spots opened by "Not playing"; backups tied for that spot
    const next = new Set(), tied = new Set(), ties = [];
    for (const x of divs) {
      if (!x.finals) continue;
      const outs = outOf(x.finals.tid), cnt = new Set([...Object.keys(x.inFinals), ...Object.keys(pendOf(x.finals.tid))].map(Number));
      const filled = [...cnt].filter(id => wantOf(x, id) && !x.picks.some(r => r.playerId === id)).length;   // item 177: spots already filled
      const open = x.picks.filter(r => outs[r.playerId]).length - filled; if (open <= 0) continue;
      const cand = bOrd(D, x.backups.filter(r => !outs[r.playerId] && !wantOf(x, r.playerId)));
      cand.slice(0, open).forEach(r => next.add(r.playerId));
      const pts = r => Number(r.points), last = cand[open - 1];
      if (last && cand[open] && tiedNow(cand[open], last)) { const tr = cand.filter(r => tiedNow(r, last)); if (!(bSet(D, tr.map(r => r.playerId)))) { tr.open = open; tr.inTie = tr.filter(r => cand.indexOf(r) < open).length; ties.push(tr); tr.forEach(r => { next.delete(r.playerId); tied.add(r.playerId); }); } }
    }
    const ins = [], outsL = [];
    for (const x of divs) if (x.finals) for (const [id, c] of Object.entries(pendOf(x.finals.tid))) (c.on ? ins : outsL).push(nameOf(D, +id));
    const n = ins.length + outsL.length;
    return {
      ready: true,
      cell: r => {
        const x = where[r.playerId]; if (!x) return '<td></td>';
        const f = x.finals, started = f.t && f.t.status !== 'planned', id = r.playerId, a = `data-p="${id}" data-div="${x.i}" data-f="${f.tid}"`;
        if (outOf(f.tid)[id]) return `<td style="white-space:nowrap"><span class="badge b-rose">Not playing</span> <button class="link small" data-ck="undo" ${a}>Undo</button></td>`;
        const pend = pendOf(f.tid)[id], want = wantOf(x, id);
        const st = pend ? `<span class="badge b-amber">${want ? 'Will check in' : 'Will take out'}</span>` : want ? '<span class="badge b-green">In</span>' : tied.has(id) ? '<span class="badge b-amber">Tied for next</span>' : next.has(id) ? '<span class="badge b-indigo">Next</span>' : '';
        return `<td style="white-space:nowrap"><input type="checkbox" data-ck="tick" ${a} ${want ? 'checked' : ''} ${started || busy ? 'disabled' : ''} title="${x.letter} Finals check-in"> ${st} ${started || busy ? '' : `<button class="link small" data-ck="out" ${a}>Not playing</button>`}</td>`;
      },
      bar: nc => `<tr><td colspan="${nc}"><div class="gap" style="flex-wrap:wrap;align-items:center"><b>Finals check-in</b><span class="small flex1">${n ? `<b>${n} change${n === 1 ? '' : 's'}:</b> ${ins.length ? `check in ${ins.map(T.esc).join(', ')}` : ''}${ins.length && outsL.length ? ' · ' : ''}${outsL.length ? `take out ${outsL.map(T.esc).join(', ')}` : ''}` : 'Tick who checks in, then Confirm - the same list as the finals\' Players tab.'}</span>
        ${n ? `<button class="btn sm sec" data-ck="clear">Clear</button><button class="btn sm" data-ck="now" ${busy ? 'disabled' : ''}>Confirm</button>` : ''}</div>
        ${ties.map(t => `<div class="callout warn" style="margin:6px 0 0">${t.map(r => T.esc(r.p.name)).join(', ')} are tied on ${Number(t[0].points)} points for ${t.open > 1 ? (t.inTie > 1 ? `the last ${t.inTie} of ${t.open} open spots` : `the last open spot (${t.open} of ${t.open})`) : 'the open spot'}. <button class="btn sm" data-ck="tie" data-ids="${t.map(r => r.playerId).join(',')}">Break tie</button></div>`).join('')}</td></tr>`,
    };
  }
  // the table's clicks and ticks (returns true when it was one of ours)
  function ckEvent(e) {
    const el = e.target, a = el.closest && el.closest('[data-ck]'); if (!a) return false;
    const k = a.dataset.ck;
    if (k === 'tick' && e.type !== 'change') return true;
    if (k !== 'tick' && e.type !== 'click') return true;
    (async () => {
      const D = T.data.D, fid = +a.dataset.f, id = +a.dataset.p, div = +a.dataset.div;
      const x = a.dataset.div != null ? F().plan(D).find(o => o.i === div) : null, p = x && x.inFinals[id], st = p && (p.tournamentPlayer || {}).status;
      if (k === 'tick') { const all = { ...pendOf(fid) }; if ((st === 'active') === a.checked) delete all[id]; else all[id] = { div, on: a.checked }; await T.saveT(fid, { ckPending: all }); }
      if (k === 'out' || k === 'undo') {
        const outs = { ...outOf(fid) }, pend = { ...pendOf(fid) };
        if (k === 'out') { outs[id] = true; if (st === 'active') pend[id] = { div, on: false }; else delete pend[id]; }
        else { delete outs[id]; if (pend[id]) delete pend[id]; else if (st === 'inactive') pend[id] = { div, on: true }; }
        await T.saveT(fid, { ckOut: outs, ckPending: pend });
      }
      if (k === 'tie') { const t = backupTie(D, a.dataset.ids.split(',').map(Number)); if (t) T.ties.open(D, t); return; }
      if (k === 'clear') for (const f of D.finals) await T.saveT(f.tid, { ckPending: {} });
      if (k === 'now') await confirmStand(D);
      T.inpage.render();
    })();
    return true;
  }
  async function confirmStand(D) {
    const fids = [...new Set((D.finals || []).map(f => f.tid))];
    const changes = []; for (const fid of fids) for (const [id, c] of Object.entries(pendOf(fid))) changes.push([+id, c]);
    if (!changes.length) return;
    for (const fid of fids) await T.saveT(fid, { ckPending: {} });
    const steps = await buildSteps(D, changes);
    if (!steps.length) return;
    steps.push({ tid: D.tid, page: 'standings', op: 'noop', label: 'Back to the Standings tab' });
    try { await T.jobs.start('Finals check-in', steps); }
    catch (err) { T.panel.say(err.message, 'err'); const by = {}; for (const [id, c] of changes) { const f = F().plan(D).find(o => o.i === c.div); if (f && f.finals) (by[f.finals.tid] = by[f.finals.tid] || {})[id] = c; } for (const [fid, m] of Object.entries(by)) await T.saveT(+fid, { ckPending: m }); }
  }
  // the Standings tab: open a backup tie from the address (split: Break tie on the finals' check-in sends you here)
  function standings(D) {
    if (T.isFrame || T.routePage() !== 'standings' || !D || !D.standings || !D.standings.length) return;
    document.querySelectorAll('[data-tdp=ck]').forEach(e => e.remove()); T.inpage.block('tdp-ck-bar', null);   // (0.33.0's boxes on Match Play's table)
    const m = location.hash.match(/^#tdp-tie=([\d-]+)$/);
    if (m && T.ties) { const t = backupTie(D, m[1].split('-').map(Number)); if (t) { history.replaceState(history.state, '', location.pathname); T.ties.open(D, t); } }
  }

  return { render, standings, ckModel, ckEvent };
})();
