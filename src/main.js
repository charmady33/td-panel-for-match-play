// Entry point: follows Matchplay's in-app navigation, draws the extension's parts into Matchplay's pages on
// tournaments you run, resumes unfinished jobs, and runs the optional auto close/start round.
// One page watcher (MutationObserver) does all the redrawing - no polling timers.
var TDP = window.TDP || (window.TDP = {});

(async () => {
  const T = TDP;
  if (window.__tdpStarted) return; window.__tdpStarted = true;
  await T.loadSettings();
  const tabId = Math.random().toString(36).slice(2);

  await T.jobs.init();

  // ---------- inside the hidden worker frame: only run tasks, show nothing ----------
  if (T.isFrame) {
    let last = null;
    const go = async () => { if (location.pathname === last) return; last = location.pathname; const tid = T.routeTid(); if (tid) await T.data.useTournament(tid); T.jobs.resume(); };
    new MutationObserver(() => go()).observe(document.documentElement, { childList: true, subtree: true });
    addEventListener('popstate', () => setTimeout(go, 0));
    go();
    return;
  }

  // the on/off switch (toolbar button): off = nothing on Matchplay's pages, no automatic options (a task already
  // running finishes, so Matchplay isn't left half-changed)
  const off = () => !!T.settings.off || T.dead;
  function teardown() {
    T.panel.unmount(); T.data.stop(); T.live.stop();
    document.querySelectorAll('[id^="tdp-"]').forEach(e => { if (!/^tdp-(worker|busy-card|cover|host)/.test(e.id)) e.remove(); });
    document.querySelectorAll('[data-tdp]').forEach(e => { if (e.closest('[id^="tdp-"]')) return; if (e.tagName === 'OPTION' || e.dataset.tdp === 'note' || e.dataset.tdpPlays || e.id === 'tdp-smart-hint' || e.dataset.tdp === 'timer') e.remove(); });
  }

  // the extension was updated while this tab was open: never leave the page locked - lift the cover, stop this old
  // copy, and ask for a reload (the saved task carries on after it)
  function orphaned() {
    if (T.dead) return; T.dead = true;
    try { teardown(); } catch (e) { /* */ }
    try { T.busy.release(); } catch (e) { /* */ }
    if (T.worker) try { T.worker.close(); } catch (e) { /* */ }
    const bar = document.createElement('div'); bar.id = 'tdp-dead';
    bar.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;background:#fef3c7;color:#78350f;border:1px solid #fcd34d;border-radius:8px;padding:8px 14px;font:14px ui-sans-serif,system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.15);display:flex;gap:10px;align-items:center';
    bar.innerHTML = '<span><b>TD Panel was updated</b> - reload this page (F5) to carry on. A task that was running continues after the reload.</span>';
    const b = document.createElement('button'); b.textContent = 'Reload'; b.style.cssText = 'font:600 13px ui-sans-serif,system-ui,sans-serif;background:#4f46e5;color:#fff;border:0;border-radius:6px;padding:5px 12px;cursor:pointer'; b.onclick = () => location.reload();
    bar.appendChild(b); document.body.appendChild(bar);
  }
  T.onDead = () => { if (!T.alive()) orphaned(); };
  const deadTimer = setInterval(() => { if (!T.alive()) { clearInterval(deadTimer); orphaned(); } }, 3000);

  // item 150: back from sleep (a long gap between ticks - hidden tabs tick about once a minute): reconnect and refresh now
  let lastBeat = Date.now();
  setInterval(() => {
    const now = Date.now(), gap = now - lastBeat; lastBeat = now;
    if (gap < 3 * 60e3 || off()) return;
    T.live.wake();
    if (T.data.D && T.data.D.t) T.data.refresh(true);
  }, 15e3);

  T.busy.render();   // mid-task reload: cover the page straight away
  if (!off()) bgRunner();
  T.jobs.afterLoad();

  // ---------- route watching (Matchplay is a single-page app) ----------
  let lastPath = null;
  async function onRoute() {
    if (off()) { lastPath = null; return; }
    if (location.pathname === lastPath || T.sync.hopping()) return;   // (a soft refresh hops away and back - not a new page)
    const prevTid = lastPath ? Number((lastPath.match(/^\/tournaments\/(\d+)/) || [])[1]) : null;
    lastPath = location.pathname;
    // another tab of the same tournament: Matchplay's page data is already current (no API reload, nothing goes
    // missing while it loads); without page data, fresh details from the API
    if (prevTid && prevTid === T.routeTid()) { T.data.refresh(!(T.page && T.page.get(prevTid))); return; }
    const tid = T.routeTid();
    if (!tid) { T.panel.unmount(); T.data.setTournament(null); T.deltest.render(); T.jobs.resume(); return; }   // (a task can continue from any page)
    T.panel.mount(); T.panel.render();
    T.jobs.resume();   // a task in progress carries on straight away (it doesn't need the tournament data first)
    await T.data.setTournament(tid);
    T.embed.render();
    await T.quicktest.after(tid);   // just created with Quick test setup: add its players and arenas
    if (T.cutoffs) T.cutoffs.after(tid);   // just created with cutoffs / finals set up
  }
  onRoute();
  addEventListener('popstate', () => setTimeout(onRoute, 0));

  // the page watcher: whenever Matchplay draws or changes its page - a new address (in-app navigation), our parts
  // put back where Matchplay redrew, the flag, and Matchplay's own toasts ("Round started"…) -> reload details
  let drawTimer = null, toastTimer = null, microQ = false, microDraws = 0, frameReset = false;
  const draw = () => {
    drawTimer = null;
    if (off()) { if (T.jobs.get()) T.busy.render(); return; }
    onRoute();
    T.flag.swap();
    if (T.data.D.t) { T.inpage.render(); T.embed.render(); T.panel.render(); }
    T.deltest.render();   // (Organized page: no tournament open)
    T.quicktest.render();   // (Create new tournament page)
    if (T.cutoffs) { T.cutoffs.createRender(); T.cutoffs.decorate(); }
    T.smart.decorate();   // Start next round window: our "Any category (game time)" choice
    completeNote();
    if (T.jobs.get()) T.busy.render();
  };
  const big = n => { let c = 0; const w = document.createTreeWalker(n, 1); while (w.nextNode()) if (++c > 30) return true; return false; };   // (stops counting at 31)
  new MutationObserver(ms => {
    if (ms.every(m => m.target.closest && m.target.closest('[data-tdp]'))) return;   // only our own timers ticking
    for (const m of ms) for (const n of m.addedNodes) {
      if (n.nodeType !== 1 || (n.id || '').startsWith('tdp-') || big(n)) continue;   // (item 144: big blocks aren't toasts - their text isn't read)
      const tx = n.textContent || ''; if (tx.length > 200) continue;   // toasts are short
      if (/(Tournament|Round) (started|completed|published)|Round created/i.test(tx)) { clearTimeout(toastTimer); toastTimer = setTimeout(() => T.data.refresh(true), 800); }
    }
    // our parts go back in before the browser paints (no flicker when Matchplay redraws a tab); at most a few times a
    // frame - anything more waits for the usual short timer
    if (microDraws < 3) { if (!microQ) { microQ = true; microDraws++; Promise.resolve().then(() => { microQ = false; if (drawTimer) { clearTimeout(drawTimer); } draw(); }); } if (!frameReset) { frameReset = true; requestAnimationFrame(() => { microDraws = 0; frameReset = false; }); setTimeout(() => { microDraws = 0; frameReset = false; }, 100); } return; }
    if (!drawTimer) drawTimer = setTimeout(draw, 60);
  }).observe(document.documentElement, { childList: true, subtree: true });
  // item 115: Match Play's light / dark switch - everything we add redraws in the new colours at once
  let wasDark = T.isDark();
  const themeWatch = new MutationObserver(() => { const d = T.isDark(); if (d === wasDark) return; wasDark = d; if (T.panel.render) T.panel.render(); T.inpage.render(); });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  if (document.body) themeWatch.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // Matchplay's real-time events: refresh as soon as something changes in a tournament of this event
  // item 143: only what changed - this tournament with Match Play's page data: that page updates itself, so just fresh
  // standings; another tournament of the event: just that one; a split group seen from its finals, or no page data: all
  const liveT = {};
  const famOf = D => [D.tid, D.qual && D.qual.tournamentId, ...(D.finals || []).map(f => f.tid), ...((D.split && D.split.groups) || [])];
  T.live.on(tid => {
    const D = T.data.D; if (off() || !D.t) return;
    if (!famOf(D).includes(tid)) return;
    clearTimeout(liveT[tid]);
    liveT[tid] = setTimeout(() => {
      const d = T.data.D; delete liveT[tid];
      if (!d.t || !famOf(d).includes(tid)) return;
      if (tid === d.tid) return (T.page && T.page.get(d.tid)) ? T.data.refresh(false, { stand: true }) : T.data.refresh(true);
      if (d.split && d.split.groups.includes(tid)) return T.data.refresh(true);   // (the stand-in qualifying is rebuilt from every group)
      T.data.refreshOther(tid);
    }, 500);
  });
  T.data.on(D => {
    if (off()) return;
    if (D.t && D.isTD) T.live.watch(T.isDone(D.t) && (!D.qual || T.isDone(D.qual)) && (D.finals || []).every(f => f.t && T.isDone(f.t)) ? [] : famOf(D));   // (0.36.1: a finished event - nothing to listen to)
    if (D.isTD === false && T.settings.token) { T.panel.unmount(); return; }   // not your tournament: stay out of the way
    T.panel.mount(); T.panel.render();
    T.embed.render(); T.inpage.render();
    autos();
  });
  let refreshedFor = null;
  T.jobs.on(j => {
    // a task that stopped part way: show what it did change (the normal refresh only follows a finished task)
    if (j && j.error && j.i > 0 && refreshedFor !== j.startedAt && j.owner === T.tabId && j.steps.slice(0, j.i).some(s => s.tid === T.routeTid())) { refreshedFor = j.startedAt; setTimeout(() => T.sync.soft(), 300); }
  });
  T.jobs.on(() => { if (off()) { T.busy.render(); return; } T.panel.render(); T.embed.render(); T.busy.render(); T.inpage.render(); T.deltest.render(); });
  // Match Play's page updates itself (its own real-time feed): no Refresh clicks while we read its data (item 70).
  // Only without page data (API fallback) does a change Match Play's page should show make it fetch again
  T.data.onChange(D => { if (!off() && !(T.page && T.page.get(D.tid))) T.sync.auto(); });
  // a setting changed (here or in another tab): redraw everything that shows settings
  let sharedTimer = null;
  let lastToken = T.settings.token, wasOff = off();
  T.onShared(() => {
    if (off() !== wasOff) { wasOff = off(); if (wasOff) { teardown(); return; } lastPath = null; onRoute(); draw(); return; }
    if (off()) return;
    if (T.settings.token !== lastToken) { lastToken = T.settings.token; T.api.clear(); T.data.D.me = null; T.data.refresh(true); }   // token set from the toolbar button
    clearTimeout(sharedTimer); sharedTimer = setTimeout(() => { T.panel.render(); T.embed.render(); T.inpage.render(); }, 150);
  });

  // ---------- auto close round & start next (default off, per tournament) ----------
  let autoBusy = false;
  const isFinals = D => !!(D.qual && D.qual.tournamentId !== D.tid);
  async function lock(tid) {
    const k = 'lock:auto:' + tid, cur = await T.store.get(k, null);
    if (cur && cur.tab !== tabId && Date.now() - cur.at < 30000) return false;
    await T.store.set(k, { tab: tabId, at: Date.now() }); return true;
  }
  const state = s => { T.panel.setAutoState(s); T.inpage.setAutoState(s); };
  // item 165: a short history of what auto close did and why it waited (last 15, per tournament; the counts of games
  // still open aren't logged - only things that change what happens)
  async function hist(tid, text) {
    const L = ((T.tstate[tid] || {}).autoLog) || [];
    if (L.length && L[L.length - 1].text === text) return;
    await T.saveT(tid, { autoLog: [...L, { at: Date.now(), text }].slice(-15) });
  }
  const waitWhy = () => { const j = T.jobs.get(); return j && !j.done && !j.error ? `waiting for the running task: ${j.title}` : 'waiting for the running task'; };
  async function autoTick() {
    const D = T.data.D, tid = D.tid, st = T.tstate[tid] || {};
    if (!st.auto || autoBusy || !D.t || !D.isTD || (T.maxmp && T.maxmp.isMax(D))) return;   // (max match play: no rounds)
    if (T.jobs.active()) {   // item 164: say which task (and note it if it holds the round up)
      const s = waitWhy(); state(s);
      const r0 = T.data.latestRound(), j = T.jobs.get();
      if (r0 && String(r0.status) !== 'completed' && j && Date.now() - (j.startedAt || 0) > 60e3) await hist(tid, s);
      return;
    }
    if (D.t.status !== 'started') return state('tournament not in progress');
    const r = T.data.latestRound();
    const total = D.t.roundCount || D.t.duration || 0, last = !!total && D.rounds.length >= total;
    // the set number of rounds is done: nothing more to do (the TD completes the tournament on the Overview)
    if (r && String(r.status) === 'completed' && last) return state(`${r.name || 'Round ' + total} of ${total} done. Complete the tournament on the Overview when you're ready`);
    if (!r || String(r.status) === 'completed') return state('no round in progress');
    if (!(await lock(tid))) return state('running in another tab');
    autoBusy = true;
    try {
      const fresh = await T.data.roundGames(tid, r.roundId);
      const gs = fresh.filter(g => !g.bye);
      const open = gs.filter(g => !T.timing.isDone(g));
      if (!gs.length || open.length) {
        const pend = open.filter(g => T.timing.suggestState(g) !== 'none').length;
        return state(`${open.length} game${open.length === 1 ? '' : 's'} not approved yet${pend ? ` (${pend} with scores waiting)` : ''}`);
      }
      D.games = D.games.filter(g => g.roundId !== r.roundId).concat(fresh);
      const ft = T.finals.groupTies(D).filter(t => !t.tbDone);
      if (ft.length) { const s = ft[0].tbGame ? `waiting for Group ${ft[0].group}'s tiebreaker` : 'tie needs breaking first: ' + ft[0].why; await hist(tid, `${r.name}: all games approved - ${s}`); return state(s); }
      // item 101: Match Play itself (not this tab, which can lag a few seconds) says this round is still the newest and open
      const isOpen = async () => { const rs = await T.data.roundsNow(tid), x = rs[rs.length - 1]; return !!x && x.roundId === r.roundId && String(x.status) !== 'completed'; };
      if (!(await isOpen())) { T.data.refresh(true); return state('the round changed - checking again'); }
      await hist(tid, `${r.name}: all games approved - countdown`);
      // item 179: the status line agrees with the countdown; the countdown names the group (it stays up if you switch to another group)
      state('all games approved - closing the round');
      const who = D.split && T.split ? `${T.split.nameOf(D.split, tid, D.t)}: ` : '';
      const go = await T.panel.showCountdown(`${who}All games approved in ${r.name}. Closing the round${last ? '' : ' and starting the next one'} in`, 10, last ? 'Close now' : 'Start now');
      if (!go || !(T.tstate[tid] || {}).auto) { await hist(tid, `${r.name}: countdown cancelled`); return state('cancelled - will check again'); }
      if (T.jobs.active() || !(await isOpen())) { T.data.refresh(true); return state('the round changed - checking again'); }
      const steps = [{ tid, page: 'matches', op: 'closeRound', args: { tid, roundId: r.roundId, name: r.name }, label: `Closing ${r.name}` }];
      const stt = T.tstate[tid] || {}, banksOn = /bank/i.test(D.t.arenaAssignment || '');
      const type = T.rounds.typeOf(D), smart = type === 'smart' && !isFinals(D), assign = banksOn && (type === 'banks' || (!type && stt.autoAssign)) && !smart;
      const cat = !smart && !assign ? T.rounds.startValue(type) : null;   // a category / Any category / Don't draw
      if (!last && smart) {
        // "Any category (game time)": start without drawing arenas, set every game's arena, then publish
        steps.push({ tid, page: 'matches', op: 'startNextRound', args: { publish: false, category: '-1', after: r.roundId }, label: 'Starting the next round (not published yet)' });
        steps.push({ tid, page: 'matches', op: 'smartPlan', args: { tid, publish: true }, label: 'Working out the arenas by game time' });
      } else if (!last) {
        // Automatic assign (Matches tab): the round starts unpublished, gets its banks, then goes live
        steps.push({ tid, page: 'matches', op: 'startNextRound', args: { publish: !assign, category: cat, after: r.roundId }, label: assign ? 'Starting the next round (not published yet)' : 'Starting the next round' });
        if (assign) {
          steps.push({ tid, page: 'matches', op: 'assignRound', args: { tid }, label: 'Assigning a bank to each group' });
          steps.push({ tid, page: 'matches', op: 'publishRound', label: 'Publishing the round' });
        }
      }
      await T.jobs.start(last ? `Close ${r.name}` : `Close ${r.name} & start next round`, steps);
      await hist(tid, last ? `closed ${r.name} (the last round)` : `closed ${r.name} and started the next round`);
      state(last ? `closing ${r.name} - that was the last round` : `closing ${r.name} and starting the next round`);
    } catch (e) { const s = T.jobs.isBusyErr(e) ? waitWhy() : 'error: ' + (e.message || e); state(s); await hist(tid, s).catch(() => {}); }
    finally { autoBusy = false; }
  }

  // ---------- Assign banks: automatic option on the Matches tab (default off) ----------
  let assignBusy = false;
  // item 130: the automatic options take turns - one pass at a time, in this order; a change while a pass runs = one more
  // pass right after; and when a task finishes, a pass picks up whatever had to wait for it
  let autoRun = false, autoAgain = false;
  function autos() {
    if (autoRun) { autoAgain = true; return; }
    autoRun = true;
    autoTick().then(autoAssign).then(autoFill).then(() => T.smart.downCheck()).then(() => T.rounds.guard(lock)).then(() => T.maxmp && T.maxmp.tick(T.data.D)).then(() => T.split && T.split.syncCheck(T.data.D)).then(() => T.cutoffs && T.cutoffs.auto(T.data.D))
      .catch(e => T.warn('auto', e))
      .finally(() => { autoRun = false; if (autoAgain) { autoAgain = false; setTimeout(autos, 0); } });
  }
  // item 169: Match Play's Complete tournament window warns "N match(es) still in progress" - when those are only the
  // tiebreaker games of ties the TD accepted (B Finals and lower, item 168), that warning is hidden (nothing is missing)
  function completeNote() {
    const d = T.dialog(); if (!d || !/Complete tournament/.test(T.txt(d)) || !T.data.D.t || !T.finals) return;
    const w = [...d.querySelectorAll('div')].find(e => !e.children.length && /^Tournament has \d+ match/.test(T.txt(e))); if (!w) return;
    const box = w.closest('.border-l-4') || w.parentElement; if (!box || box.style.display === 'none') return;
    const D = T.data.D, skip = T.finals.acceptedTb(D); if (!skip.size) return;
    const open = (D.games || []).filter(g => !g.bye && !T.timing.isDone(g)), n = +(T.txt(w).match(/\d+/) || [0])[0];
    if (open.length && open.every(g => skip.has(g.gameId)) && n === open.length) box.style.display = 'none';
  }
  // item 164: while auto close is on and a round is in progress, look every 10 s (not only when Match Play's data changes)
  setInterval(() => {
    if (off() || T.dead) return;
    const D = T.data.D, st = D && D.tid ? T.tstate[D.tid] || {} : {}, r = D && D.t ? T.data.latestRound() : null;
    if (st.auto && D.isTD && D.t.status === 'started' && r && String(r.status) !== 'completed' && !autoBusy && !autoRun) autoTick().catch(e => T.warn('auto', e));
  }, 10e3);
  let jobWas = false;
  T.jobs.on(() => { const a = T.jobs.active(); if (jobWas && !a && !off() && T.data.D && T.data.D.t) setTimeout(autos, 1500); jobWas = a; });
  async function autoAssign() {
    const D = T.data.D, tid = D.tid, st = T.tstate[tid] || {};
    // rounds started with "Any category (game time)" get their arenas from that instead
    if (!st.autoAssign || (st.smartArenas && !isFinals(D)) || assignBusy || !D.t || !D.isTD || D.t.status !== 'started' || T.jobs.active()) return;
    const ctx = T.bankplan.context(D);
    if (!ctx.round || !ctx.groups.length || st.assignDoneRound === ctx.round.roundId) return;
    if (!(await lock(tid + ':assign'))) return;
    assignBusy = true;
    try {
      await T.data.ensureHistory(tid);   // (item 102: every earlier round counts)
      await T.bankplan.siblingBusy(D);   // (banks the other finals is playing right now are left out)
      const opts = T.bankplan.assignOptions(D);
      if (!opts.list.length) return;
      await T.jobs.start(`Assign banks for ${ctx.round.name}`, T.bankplan.assignSteps(D, opts.ctx, opts.list[0]));
      await T.saveT(tid, { assignDoneRound: ctx.round.roundId });   // once per round, even if the TD stops the task (only once it really started - item 130)
    } catch (e) { if (!T.jobs.isBusyErr(e)) T.panel.say('Assign banks: ' + (e.message || e), 'err'); }   // (another task running: tried again when it ends)
    finally { assignBusy = false; }
  }

  // ---------- Test tournaments: random results every round (Matches tab, default off) ----------
  let fillBusy = false;
  async function autoFill() {
    const D = T.data.D, tid = D.tid, st = T.tstate[tid] || {};
    if (!st.autoFill || fillBusy || !D.t || D.t.test !== true || !D.isTD || D.t.status !== 'started' || T.jobs.active()) return;
    const r = T.data.currentRound(); if (!r || String(r.status) === 'pending') return;   // unpublished rounds can't take results
    // once per round - and again when Matchplay adds a tiebreaker game to it
    const tried = new Set(st.fillTbTried || []);
    const skipTb = T.finals.acceptedTb(D), tbOpen = D.games.some(g => g.roundId === r.roundId && g.set === 9999 && !T.timing.isDone(g) && !tried.has(g.gameId) && !skipTb.has(g.gameId));   // (0.41.1: not an accepted tie's)
    if (st.fillDoneRound === r.roundId && !tbOpen) return;
    const gs = D.games.filter(g => g.roundId === r.roundId && !g.bye);
    if (!gs.length || gs.some(g => g.arenaId == null && g.set !== 9999)) return;   // wait until every game has its arena / bank (tiebreakers get one when filled)
    if (!gs.some(g => !T.timing.isDone(g))) return;
    if (!(await lock(tid + ':fill'))) return;
    fillBusy = true;
    try {
      const tbIds = D.games.filter(g => g.roundId === r.roundId && g.set === 9999).map(g => g.gameId);
      await T.jobs.start(`Random results for ${r.name || 'this round'}`, [{ tid, page: 'matches', op: 'fillResults', args: { tid, roundId: r.roundId }, label: 'Entering random results' }]);
      await T.saveT(tid, { fillDoneRound: r.roundId, fillTbTried: [...new Set([...(st.fillTbTried || []), ...tbIds])].slice(-50) });   // (only once it really started - item 130)
    } catch (e) { if (!T.jobs.isBusyErr(e)) T.panel.say('Random results: ' + (e.message || e), 'err'); }
    finally { fillBusy = false; }
  }

  // ---------- opened by the background watcher (minimized window, no tab of this tournament was open) ----------
  // Lets the automatic options do their work here, then reports back so the window can close.
  function bgRunner() {
    let on = false;
    try { if (location.hash === '#tdp-bg') sessionStorage.setItem('tdp-bg', '1'); on = sessionStorage.getItem('tdp-bg') === '1'; } catch (e) { /* no */ }
    if (!on || !(T.hasChrome && chrome.runtime && chrome.runtime.sendMessage)) return;   // eslint-disable-line no-undef
    const t0 = Date.now(), titles = [];
    let lastDone = 0, seen = null, sent = false;
    const send = (ok, text) => { if (sent) return; sent = true; try { sessionStorage.removeItem('tdp-bg'); } catch (e) { /* */ } chrome.runtime.sendMessage({ type: 'tdp-bg-done', tid: T.routeTid(), ok, text }); };   // eslint-disable-line no-undef
    const iv = setInterval(() => {
      const j = T.jobs.get();
      if (j && j.startedAt >= t0 && j.startedAt !== seen) { seen = j.startedAt; titles.push(j.title); }
      if (j && j.startedAt >= t0 && j.error) { clearInterval(iv); return send(false, `${j.title}: ${j.error}`); }
      if (j && j.startedAt >= t0 && j.done) lastDone = Math.max(lastDone, j.doneAt || Date.now());
      if (T.jobs.active()) return;
      // done: nothing new started for 30 s after the last task (auto close/start, then banks, can follow each other)
      if (lastDone && Date.now() - lastDone > 30000) { clearInterval(iv); return send(true, titles.join(' · ') + ' - done.'); }
      if (!titles.length && Date.now() - t0 > 3 * 60e3) { clearInterval(iv); return send(true, 'nothing needed doing after all.'); }
    }, 5000);
  }
})();
