// Item 185: Overview -> "Add Video" (right above Match Play's Share tournament) - for anyone signed in (a streamer
// adds videos to events run by others; Match Play itself checks the Streamed-by tag). Paste a YouTube link, Scan reads the
// video's chapters ("7:52 Round 1 · Deadpool (Pro) – Nicholas G., Carlos G., …"), matches each chapter to a game of
// this tournament (round + machine + players), and Add videos puts the video on each game at its chapter time with
// Match Play's own Add video window (game side panel -> Add video). The YouTube page is read by bg.js.
var TDP = window.TDP || (window.TDP = {});

TDP.videos = (() => {
  const T = TDP;
  const BTN = 'tdp-videos-btn';

  // ---------- reading the link and the chapters ----------
  function videoId(s) {
    s = String(s || '').trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|shorts\/|embed\/))([\w-]{11})/i);
    return m ? m[1] : null;
  }
  // YouTube's chapter rule: at least 3 timestamps, the first at 0:00, in order
  function chapters(desc) {
    const out = [];
    for (const line of String(desc || '').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:(\d+):)?(\d{1,2}):(\d{2})\s*[-–—:|]?\s*(.*?)\s*$/);
      if (!m) continue;
      out.push({ sec: (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]), text: m[4] || '' });
    }
    const ok = out.length >= 3 && out[0].sec === 0 && out.every((c, i) => !i || c.sec > out[i - 1].sec);
    return ok ? out : null;
  }
  const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/^the /, '').trim();
  // "Round 5 · Spy Hunter – Karen Z., Edward ⚓., Joan H." -> { round: 5, machine: 'Spy Hunter', players: [...] }
  function parseTitle(text) {
    const r = String(text).match(/\bRound\s*(\d+)\b/i);
    let rest = String(text).replace(/\bRound\s*\d+\b/i, ' ').replace(/^[\s·•|:\-–—]+/, '').trim();
    const cut = rest.search(/\s[–—-]\s/);
    const machine = (cut < 0 ? rest : rest.slice(0, cut)).replace(/[\s·•|:]+$/, '').trim();
    const players = cut < 0 ? [] : rest.slice(cut).replace(/^\s*[–—-]\s*/, '').split(/,|&|\band\b/).map(s => s.trim()).filter(s => norm(s));
    return { round: r ? +r[1] : null, machine, players };
  }
  // "Karen Z." matches "Karen Zimmer"; "Edward ⚓." matches "Edward Chavez ⚓️"
  function samePlayer(short, full) {
    const a = norm(short).split(' '), b = norm(full).split(' ');
    if (!a[0] || a[0] !== b[0]) return false;
    const init = a[1] && a[1][0];
    return !init || (a[1].length > 1 ? b.slice(1).includes(a[1]) : b.slice(1).some(x => x[0] === init));
  }
  function sameMachine(a, b) {
    a = norm(a); b = norm(b);
    return !!a && !!b && (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' '));
  }
  // every chapter -> { sec, text, game|null, why }
  function match(D, chs) {
    const pm = T.data.playerMap(D.t), am = T.data.arenaMap(D.t);
    const roundNo = {}; (D.rounds || []).forEach((r, i) => { const m = String(r.name || '').match(/(\d+)\s*$/); roundNo[r.roundId] = m ? +m[1] : i + 1; });
    const games = (D.games || []).filter(g => !g.bye && g.arenaId);
    const used = new Set();
    return chs.map(c => {
      const p = parseTitle(c.text), row = { sec: c.sec, text: c.text, game: null, why: '' };
      if (!p.machine && !p.players.length) { row.why = 'not a game'; return row; }
      const scored = games.filter(g => p.round == null || roundNo[g.roundId] === p.round).map(g => {
        const names = (g.playerIds || []).map(id => (pm[id] || {}).name || '');
        const free = [...names]; let hit = 0;
        for (const s of p.players) { const k = free.findIndex(n => samePlayer(s, n)); if (k >= 0) { hit++; free.splice(k, 1); } }
        const mach = sameMachine(p.machine, (am[g.arenaId] || {}).name);
        const ok = p.players.length ? (mach && hit >= Math.ceil(p.players.length / 2)) || (hit === p.players.length && hit === names.length && hit >= 2) : mach && p.round != null;
        return { g, ok, score: (mach ? 100 : 0) + hit, names };
      }).filter(x => x.ok).sort((a, b) => b.score - a.score);
      if (!scored.length) { row.why = p.round == null && !/round/i.test(c.text) ? 'not a game' : 'no matching game'; return row; }
      if (scored[1] && scored[1].score === scored[0].score) { row.why = 'more than one game fits'; return row; }
      const g = scored[0].g;
      if (used.has(g.gameId)) { row.why = 'same game as an earlier chapter'; return row; }
      used.add(g.gameId);
      row.game = { gameId: g.gameId, round: roundNo[g.roundId], machine: (am[g.arenaId] || {}).name || '', players: scored[0].names };
      return row;
    });
  }
  const hms = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

  // ---------- the button above Share tournament ----------
  function render(D) {
    let box = document.getElementById(BTN);
    const share = T.routePage() === 'overview' && D && D.t && D.me && !T.isFrame ? [...document.querySelectorAll('main button')].find(b => /^Share tournament$/i.test(T.txt(b)) && !b.closest('[data-tdp]')) : null;
    if (!share) { if (box) box.remove(); return; }
    const wrap = share.parentElement;   // <div class="mt-6"><span class="inline-flex …"><button>Share tournament
    if (!wrap || !wrap.parentElement) return;
    if (!box) {
      box = document.createElement('div'); box.id = BTN; box.dataset.tdp = 'videos'; box.style.marginBottom = '8px';
      box.innerHTML = '<span><button type="button">Add Video</button></span>';
      box.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openWin(); });
    }
    box.firstElementChild.className = wrap.className;
    box.querySelector('button').className = share.className;
    if (box.nextElementSibling !== wrap) wrap.before(box);   // in Share's own row, right above it
  }

  // ---------- the window ----------
  let host = null, S = { url: '' };
  function openWin() {
    if (!host) { host = document.createElement('div'); host.id = 'tdp-videos-dlg'; host.attachShadow({ mode: 'open' }); host.shadowRoot.addEventListener('click', onWin); host.shadowRoot.addEventListener('change', onWin); host.shadowRoot.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f === 'url') { e.preventDefault(); scan(); } }); document.documentElement.appendChild(host); }
    S = { url: '' }; draw();
    const i = host.shadowRoot.querySelector('[data-f=url]'); if (i) i.focus();
  }
  function closeWin() { if (host) host.remove(); host = null; }
  function draw() {
    if (!host) return;
    const rows = S.rows || [], picked = rows.filter(r => r.game && r.on).length, busy = T.jobs.active();
    const list = rows.length ? `<table class="small" style="margin-top:10px;width:100%;border-collapse:collapse">${rows.map((r, i) => `<tr>
      <td style="width:22px">${r.game ? `<input type="checkbox" data-i="${i}" ${r.on ? 'checked' : ''}>` : ''}</td>
      <td style="white-space:nowrap;font-variant-numeric:tabular-nums">${hms(r.sec)}</td>
      <td>${T.esc(r.text)}${r.game ? `<div style="color:var(--text)">✅ Round ${r.game.round} · ${T.esc(r.game.machine)} · ${T.esc(r.game.players.join(', '))}</div>` : `<div>${r.why === 'not a game' ? '–' : '⚠️'} ${T.esc(r.why)}</div>`}</td></tr>`).join('')}</table>` : '';
    host.shadowRoot.innerHTML = `<style>${T.panel.CSS}
:host{all:initial}.ov{position:fixed;inset:0;background:rgba(17,24,39,.5);z-index:2147483000;display:flex;align-items:flex-start;justify-content:center;padding:8vh 16px;overflow:auto}
.dlg{background:var(--card);border-radius:8px;box-shadow:0 20px 40px rgba(0,0,0,.25);width:640px;max-width:100%;font-family:ui-sans-serif,system-ui,sans-serif;font-size:14px;color:var(--text)}
.dh{padding:16px 20px 8px;font-size:18px;font-weight:500}.db{padding:4px 20px 16px;max-height:62vh;overflow:auto}.df{background:var(--head);padding:12px 20px;display:flex;justify-content:flex-end;gap:8px;border-radius:0 0 8px 8px}
td{vertical-align:top}</style>
      <div class="wrap${T.isDark() ? ' dark' : ''}"><div class="ov" data-act="bg"><div class="dlg">
      <div class="dh">Add Video</div><div class="db">
        <div class="lab mb">YouTube link</div>
        <div class="gap"><input type="text" data-f="url" value="${T.esc(S.url)}" placeholder="https://www.youtube.com/watch?v=…" style="flex:1;min-width:260px"><button class="btn sm" data-act="scan" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Scanning…' : 'Scan'}</button></div>
        <div class="small mt">The video's description needs chapters (timestamps starting at 0:00). Each chapter is matched to a game by round, machine and players.</div>
        ${S.err ? `<div class="callout err mt">${T.esc(S.err)}</div>` : ''}
        ${S.title ? `<div class="mt"><b>${T.esc(S.title)}</b> <span class="small">· ${rows.filter(r => r.game).length} of ${rows.length} chapters matched</span></div>` : ''}
        ${list}
        ${rows.length ? '<div class="small mt">A game that already has this video is skipped.</div>' : ''}
      </div><div class="df"><button class="btn sec" data-act="close">Cancel</button>${rows.length ? `<button class="btn" data-act="add" ${picked && !busy ? '' : 'disabled'} ${busy ? 'title="Waiting for the update that\'s running"' : ''}>Add ${picked} video${picked === 1 ? '' : 's'}</button>` : ''}</div></div></div></div>`;
  }
  async function scan() {
    const D = T.data.D, url = host.shadowRoot.querySelector('[data-f=url]').value.trim();
    S = { url };
    const id = videoId(url);
    if (!id) { S.err = 'That doesn\'t look like a YouTube video link.'; return draw(); }
    S.busy = true; draw();
    try {
      const yt = T.hasChrome ? await chrome.runtime.sendMessage({ type: 'tdp-yt', id }) : (T.ytTest ? await T.ytTest(id) : null);   // eslint-disable-line no-undef
      if (!yt || !yt.ok) throw new Error((yt && yt.error) || 'Could not read the video from YouTube.');
      const chs = chapters(yt.description);
      if (!chs) throw new Error('This video has no chapters. Its description needs at least 3 timestamps, starting at 0:00.');
      await T.data.ensureHistory(D.tid);   // every round's games, not only the newest
      const rows = match(T.data.D, chs).map(r => ({ ...r, on: !!r.game }));
      S = { url, id, title: yt.title || id, rows };
      if (!rows.some(r => r.game)) S.err = 'None of the chapters match a game in this tournament.';
    } catch (e) { S = { url, err: T.apiErrorText ? T.apiErrorText(e) : String(e.message || e) }; }
    draw();
  }
  async function onWin(e) {
    const a = e.target.closest('[data-act], input[type=checkbox][data-i]'); if (!a) return;
    if (e.type === 'change') { if (a.dataset.i != null && S.rows) { S.rows[+a.dataset.i].on = a.checked; draw(); } return; }
    if (a.dataset.act === 'bg' && e.target !== a) return;
    const act = a.dataset.act;
    if (act === 'bg' || act === 'close') return closeWin();
    if (act === 'scan') return scan();
    if (act === 'add') {
      const D = T.data.D, items = S.rows.filter(r => r.game && r.on).map(r => ({ gameId: r.game.gameId, ts: r.sec, label: `Round ${r.game.round} · ${r.game.machine}` }));
      if (!items.length) return;
      const steps = [];
      for (let k = 0; k < items.length; k += 8) {   // (each step has a time limit: 8 games a step)
        const part = items.slice(k, k + 8);
        steps.push({ tid: D.tid, page: 'matches', op: 'addVideos', args: { videoId: S.id, items: part }, label: `Adding videos ${k + 1}-${k + part.length} of ${items.length}` });
      }
      closeWin();
      try { await T.jobs.start(`Add ${items.length} video${items.length === 1 ? '' : 's'}`, steps); }
      catch (err) { T.panel.say(String(err.message || err), 'err'); }
    }
  }

  return { render, videoId, chapters, parseTitle, samePlayer, sameMachine, match };
})();
