/* global chrome */
// Background watcher: runs while Chrome is open, even with no Matchplay tab.
// About once a minute: your in-progress tournaments (official API, your own token). For one with an automatic
// option on (Auto close/start, Assign banks · Automatic) that needs something done and
// has no tab open, the tournament opens in its own minimized window; the extension there does the work (slowly,
// Chrome slows hidden windows) and the window closes when it's done. A Chrome notification says what happened.
// Also keeps the toolbar badge = number of your tournaments in progress.

const API = 'https://api.matchplay.events/api';
// where new versions are published (GitHub Releases): the toolbar button and tournament pages say when one is out
const REPO = 'charmady33/td-panel-for-match-play';
const APP = 'https://app.matchplay.events';
const store = {
  get: async (k, d = null) => { const o = await chrome.storage.local.get(k); return o[k] === undefined ? d : o[k]; },
  set: (k, v) => chrome.storage.local.set({ [k]: v }),
};
async function api(path) {
  const { settings = {} } = await chrome.storage.local.get('settings');
  if (!settings.token) throw new Error('NO_TOKEN');
  const r = await fetch(API + path, { headers: { Authorization: 'Bearer ' + settings.token, Accept: 'application/json' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return j;
}
const rows = j => Array.isArray(j) ? j : (j && Array.isArray(j.data) ? j.data : []);
const one = j => (j && j.data && !Array.isArray(j.data) ? j.data : j);
async function me() {
  const c = await store.get('bg:me');
  if (c && Date.now() - c.at < 6 * 3600e3) return c.u;
  const u = one(await api('/users/profile'));
  await store.set('bg:me', { at: Date.now(), u });
  return u;
}

function setup() { chrome.alarms.create('watch', { periodInMinutes: 0.5 }); }   // (Chrome's fastest; real-time events do the quick part)
chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'watch') tick().catch(e => console.warn('[TD Panel bg]', e)); });

const tabsOf = async tid => (await chrome.tabs.query({ url: `${APP}/tournaments/${tid}*` }));

// ---------- new version on GitHub? (at most every 6 hours) ----------
const newer = (a, b) => { const x = String(a).replace(/^v/, '').split('.').map(Number), y = String(b).replace(/^v/, '').split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function checkUpdate(force) {
  // installed from the Chrome Web Store (item 80): Chrome updates it by itself - no GitHub update bar
  if (chrome.runtime.getManifest().update_url) { await store.set('update', null); return; }
  const last = await store.get('bg:updateAt', 0);
  if (!force && Date.now() - last < 6 * 3600e3) return;
  await store.set('bg:updateAt', Date.now());
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    const j = await r.json(), mine = chrome.runtime.getManifest().version;
    const zip = (j.assets || []).find(a => /\.zip$/i.test(a.name));
    await store.set('update', newer(j.tag_name, mine) ? { version: String(j.tag_name).replace(/^v/, ''), page: j.html_url, zip: zip ? zip.browser_download_url : j.html_url, notes: String(j.body || '').slice(0, 600) } : null);
  } catch (e) { /* offline: try again later */ }
}
chrome.runtime.onMessage.addListener(m => { if (m && m.type === 'tdp-check-update') checkUpdate(true); if (m && m.type === 'tdp-onoff') tick().catch(() => {}); });

async function tick() {
  const { settings: sx = {} } = await chrome.storage.local.get('settings');
  if (sx.off) { wsWant = new Set(); try { if (ws) ws.close(); } catch (e) { /* */ } chrome.action.setBadgeText({ text: 'OFF' }); chrome.action.setBadgeBackgroundColor({ color: '#6b7280' }); return; }   // switched off: watch nothing
  checkUpdate(false);
  let u; try { u = await me(); } catch (e) { chrome.action.setBadgeText({ text: '' }); return; }
  const started = rows(await api(`/tournaments?owner=${u.userId}&status=started&limit=50`));
  liveWatch(started.map(t => t.tournamentId));
  const halted = await store.get('bg:stopped', []);   // (item 123: a stopped background task keeps the red "!")
  chrome.action.setBadgeText({ text: halted.length ? '!' : started.length ? String(started.length) : '' });
  chrome.action.setBadgeBackgroundColor({ color: halted.length ? '#e11d48' : '#4f46e5' });
  const runs = await store.get('bg:runs', {});
  // (item 72: events with IFPA rank cuts are watched for new players too - also before they start)
  let planned = []; try { planned = rows(await api(`/tournaments?owner=${u.userId}&status=planned&limit=50`)); } catch (e) { /* next time */ }
  for (const t of [...started, ...planned]) {
    const tid = t.tournamentId, st = await store.get('t:' + tid, {});
    if (!(st.auto || st.autoAssign || st.roundType || st.smartArenas || st.maxAuto || labelsOn(st))) continue;
    const run = runs[tid];
    if (run && run.windowId) {   // already working on it: give up waiting after 20 min and tell the TD
      const alive = await chrome.windows.get(run.windowId).then(() => true, () => false);
      if (alive && Date.now() - run.at > 20 * 60e3 && !run.warned) { run.warned = true; await store.set('bg:runs', runs); note(tid, `${t.name}: the background update is taking a long time - open its window to check.`, run.windowId); }
      if (alive) continue;
      delete runs[tid]; await store.set('bg:runs', runs);
    }
    if ((await tabsOf(tid)).length) continue;   // a tab of it is open: that tab does the work
    const need = t.type === 'max_matchplay' ? await maxNeeds(tid, st) : await needs(tid, st);
    if (!need) continue;
    // the same need isn't handled twice in 10 minutes (e.g. auto close waiting on a tie)
    if (run && run.sig === need.sig && Date.now() - run.at < 10 * 60e3) continue;
    const w = await chrome.windows.create({ url: `${APP}/tournaments/${tid}/matches#tdp-bg`, state: 'minimized', focused: false });
    runs[tid] = { windowId: w.id, at: Date.now(), sig: need.sig, what: need.what, name: t.name };
    await store.set('bg:runs', runs);
  }
}

// item 112: max match play with Auto create matches on - active games below the TD's number, games left above the stop
// number, and two waiting players who haven't played each other: the tournament's page creates the matches
async function maxNeeds(tid, st) {
  if (!st.maxAuto) return null;
  const t = one(await api(`/tournaments/${tid}?includePlayers=1`)) || {};
  const dur = +t.maxMatchplayDuration || 0; if (!dur) return null;
  const ids = (t.players || []).filter(p => !p.tournamentPlayer || p.tournamentPlayer.status !== 'inactive').map(p => p.playerId);
  const games = rows(await api(`/tournaments/${tid}/games`)).filter(g => !g.bye);
  const active = games.filter(g => String(g.status) === 'started'), playing = new Set(active.flatMap(g => g.playerIds || []));
  const count = {}, opp = {}; ids.forEach(id => { count[id] = 0; opp[id] = new Set(); });
  for (const g of games) for (const id of g.playerIds || []) { if (!(id in count)) continue; count[id]++; (g.playerIds || []).forEach(q => { if (q !== id) opp[id].add(q); }); }
  const remaining = Math.ceil(ids.reduce((s, id) => s + Math.max(0, dur - count[id]), 0) / 2);
  const below = +st.maxBelow > 0 ? +st.maxBelow : Math.max(1, Math.floor(ids.length / 2)), stop = Math.max(0, +st.maxStop || 0);
  if (remaining <= stop || active.length >= below) return null;
  const waiting = ids.filter(id => !playing.has(id) && count[id] < dur);
  const pair = waiting.some((a, i) => waiting.slice(i + 1).some(b => !opp[a].has(b)));
  return pair ? { sig: `max:${games.length}:${active.length}`, what: 'Max match play: matches to create' } : null;
}

// does this tournament need the automatic options right now?
const labelsOn = st => Array.isArray(st.knownPlayers) && Object.values(st.divs || {}).some(v => v && +v.cutoff > 0);
async function needs(tid, st) {
  // players added on another device (the phone app…): the tournament's page gives them their labels
  if (labelsOn(st)) {
    const ids = ((one(await api(`/tournaments/${tid}?includePlayers=1`)) || {}).players || []).map(p => p.playerId);
    if (ids.some(id => !st.knownPlayers.includes(id))) return { sig: `players:${ids.length}`, what: 'New players need their eligibility labels' };
  }
  const rounds = rows(await api(`/tournaments/${tid}/rounds`)).sort((a, b) => (a.index ?? a.roundId) - (b.index ?? b.roundId));
  const r = rounds[rounds.length - 1]; if (!r || String(r.status) === 'completed') return null;
  const games = rows(await api(`/tournaments/${tid}/games?round=${r.roundId}`)).filter(g => !g.bye);
  // a round started somewhere else (a phone) while "New rounds use" is set: the tournament's page redoes it
  const type = st.roundType || (st.smartArenas ? 'smart' : '');
  if (type && type !== 'none' && st.knownRounds && !st.knownRounds.includes(r.roundId) && !(st.localStartAt && Date.now() - st.localStartAt < 120e3))
    return { sig: `guard:${r.roundId}`, what: `${r.name || 'A new round'} was started on another device` };
  if (!games.length) return null;
  const noBank = games.some(g => g.set !== 9999 && g.arenaId == null && g.bankId == null);
  if (st.autoAssign && !st.smartArenas && noBank && st.assignDoneRound !== r.roundId && st.banksDoneRound !== r.roundId)
    return { sig: `banks:${r.roundId}`, what: `${r.name || 'A new round'} needs banks` };
  if (st.auto && games.every(g => String(g.status) === 'completed'))
    return { sig: `close:${r.roundId}`, what: `${r.name || 'The round'} is done` };
  return null;
}

// item 123: Chrome may refuse a notification (Windows notifications off, Focus / Do not disturb): never an error -
// a stopped task also shows a red "!" on the toolbar button and is listed in the popup
function note(tid, message, windowId) {
  try { const p = chrome.notifications.create('tdp:' + tid + ':' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title: 'TD Panel for Match Play', message, priority: 1 }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* refused: the badge / popup still show it */ }
  if (windowId) noteWin[tid] = windowId;
}
async function stopped(tid, message, windowId) {
  const list = (await store.get('bg:stopped', [])).filter(x => x.tid !== tid).concat([{ tid, message, windowId: windowId || null, at: Date.now() }]).slice(-10);
  await store.set('bg:stopped', list);
  try { chrome.action.setBadgeText({ text: '!' }); chrome.action.setBadgeBackgroundColor({ color: '#e11d48' }); } catch (e) { /* */ }
}
const noteWin = {};
chrome.notifications.onClicked.addListener(id => {
  const tid = id.split(':')[1], w = noteWin[tid];
  if (w) chrome.windows.update(w, { focused: true, state: 'normal' }).catch(() => {});
  else chrome.tabs.create({ url: `${APP}/tournaments/${tid}/matches` });
});

// item 78: a linked-event link was clicked - that event already open in another tab? show that tab on the same page
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || m.type !== 'tdp-show-tournament') return;
  (async () => {
    const tabs = await chrome.tabs.query({ url: `${APP}/tournaments/${m.tid}*` });
    const t = tabs.find(x => x.id !== (sender.tab && sender.tab.id) && !/#tdp-bg/.test(x.url || '') && new RegExp(`/tournaments/${m.tid}(/|$|\\?|#)`).test(x.url || ''));
    if (!t) return reply(false);
    await chrome.tabs.update(t.id, { active: true });
    await chrome.windows.update(t.windowId, { focused: true }).catch(() => {});
    chrome.tabs.sendMessage(t.id, { type: 'tdp-go', path: m.path }).catch(() => chrome.tabs.update(t.id, { url: APP + m.path }));
    reply(true);
  })().catch(() => reply(false));
  return true;
});

// the minimized window reports back when it's finished
chrome.runtime.onMessage.addListener((m, sender) => {
  if (!m || m.type !== 'tdp-bg-done') return;
  (async () => {
    const runs = await store.get('bg:runs', {}), run = runs[m.tid];
    if (m.ok) { const l = (await store.get('bg:stopped', [])).filter(x => x.tid !== m.tid); await store.set('bg:stopped', l); }
    const name = (run && run.name) || ('Tournament ' + m.tid);
    if (m.ok) {
      if (!/^nothing/.test(m.text || '')) note(m.tid, `${name}: ${m.text || 'automatic update done.'}`);
      if (sender.tab) chrome.windows.remove(sender.tab.windowId).catch(() => {});
      if (run) { run.windowId = null; run.at = Date.now(); await store.set('bg:runs', runs); }
    } else {
      // leave the window (with the error and Retry) for the TD
      note(m.tid, `${name}: ${m.text || 'the automatic update stopped'} - click to open it.`, sender.tab && sender.tab.windowId);
      await stopped(m.tid, `${name}: ${m.text || 'the automatic update stopped'}`, sender.tab && sender.tab.windowId);
      if (run) { run.at = Date.now(); await store.set('bg:runs', runs); }
    }
  })().catch(() => {});
});

// ---------- Matchplay's real-time events (experimental Real time API, Pusher web socket) ----------
// One connection for every in-progress tournament you run: a round started on a phone (or a game finished) is acted
// on within seconds instead of at the next check. Pings keep it (and this background part) awake.
const WS_URL = 'wss://ws.app.matchplay.events/app/tnrxzkahdeullnwje83e?protocol=7&client=js&version=8.5.0&flash=false';
let ws = null, wsOk = false, wsWant = new Set(), wsSub = new Set(), wsRetry = 0, wsLast = 0, kick = null;
function liveWatch(ids) { wsWant = new Set(ids); if (!wsWant.size) return; if (!ws || ws.readyState > 1) liveConnect(); else liveSync(); }
addEventListener('online', () => { wsRetry = 0; if (wsWant.size && (!ws || ws.readyState > 1)) liveConnect(); });
function liveSend(o) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) { /* */ } }
function liveSync() {
  if (!wsOk) return;
  for (const t of wsWant) if (!wsSub.has(t)) { liveSend({ event: 'pusher:subscribe', data: { auth: '', channel: 'tournaments.' + t } }); wsSub.add(t); }
  for (const t of [...wsSub]) if (!wsWant.has(t)) { liveSend({ event: 'pusher:unsubscribe', data: { channel: 'tournaments.' + t } }); wsSub.delete(t); }
}
function liveConnect() {
  if (navigator.onLine === false) return;   // item 124: offline - the 'online' event reconnects (no failed tries logged)
  try { ws = new WebSocket(WS_URL); } catch (e) { return; }
  ws.onmessage = m => {
    wsLast = Date.now();
    let d; try { d = JSON.parse(m.data); } catch (e) { return; }
    if (d.event === 'pusher:connection_established') { wsOk = true; wsRetry = 0; wsSub.clear(); liveSync(); return; }
    if (d.event === 'pusher:ping') return liveSend({ event: 'pusher:pong', data: {} });
    if (!d.channel || /^pusher/.test(d.event)) return;
    // a new / changed round: check now; a game result: check soon (auto close)
    const round = /Round/.test(d.event);
    clearTimeout(kick); kick = setTimeout(() => tick().catch(() => {}), round ? 1500 : 5000);
  };
  ws.onclose = () => { wsOk = false; wsSub.clear(); setTimeout(() => { if (wsWant.size) liveConnect(); }, Math.min(300e3, 2000 * Math.pow(2, wsRetry++))); };   // (up to 5 min apart - item 124)
  ws.onerror = () => { try { ws.close(); } catch (e) { /* */ } };
}
setInterval(() => {
  // item 150: no answer for a minute (the computer slept): that connection is dead - a new one, and check now
  if (ws && wsLast && Date.now() - wsLast > 60000 && wsWant.size) { wsRetry = 0; const old = ws; ws = null; wsOk = false; wsSub.clear(); old.onclose = null; try { old.close(); } catch (e) { /* */ } wsLast = Date.now(); liveConnect(); tick().catch(() => {}); return; }
  if (wsOk && Date.now() - wsLast > 20000) liveSend({ event: 'pusher:ping', data: {} });
}, 10000);

// a fresh install / update: start watching straight away
setup(); tick().catch(() => {});

// item 185: Add Video reads the YouTube video's title and description (its chapters) for the Match Play page
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || m.type !== 'tdp-yt') return;
  (async () => {
    if (!/^[\w-]{11}$/.test(String(m.id || ''))) throw new Error('Not a YouTube video id.');
    const r = await fetch(`https://www.youtube.com/watch?v=${m.id}&hl=en`, { credentials: 'omit' });
    if (!r.ok) throw new Error(`YouTube answered ${r.status}.`);
    const html = await r.text();
    const str = re => { const x = html.match(re); if (!x) return null; try { return JSON.parse('"' + x[1] + '"'); } catch (e) { return null; } };
    const description = str(/"shortDescription":"((?:\\.|[^"\\])*)"/);
    const title = str(/"videoDetails":\{"videoId":"[\w-]{11}","title":"((?:\\.|[^"\\])*)"/);
    if (description == null) throw new Error('YouTube did not send the video\'s description - is the video public or unlisted?');
    reply({ ok: true, title, description });
  })().catch(e => reply({ ok: false, error: String(e.message || e) }));
  return true;
});
