# TD Panel for Match Play — notes for Claude

Chrome MV3 extension for pinball tournament directors on app.matchplay.events. Tools are built into Matchplay's own
pages (no sidebar). Current version: **0.44.1** (see README.md for what each version added).

## How the maintainer (Clark) wants to work
- **Propose a plan first, then wait for "code it".** Don't change code until he says so. Number each proposed item
  (the next free number is **186**; 35 is agreed and waiting — see docs/PENDING.md).
- Edit files in place with targeted changes; don't rewrite whole files.
- Explain in plain language; he's a TD, not a developer. Keep messages short and concrete.
- Each release: bump `manifest.json` "version", `TDP.VERSION` in `src/util.js` and `package.json`; add the version at
  the top of CHANGELOG.md; run `node scripts/build.js` (makes `dist/td-panel-for-match-play-x.y.z.zip`); commit,
  tag `vx.y.z`, push, and create a GitHub Release with that zip (the extension's update check reads the latest release).
- Version numbers: bug-fix only = patch (0.11.**3**), new features = minor (0.**12**.0).

## Settings worth knowing
- `T.dead`: the extension was updated while the tab was open (chrome.runtime.id gone) - main.js lifts the cover
  and shows a reload bar; everything else stops.
- `T.settings.off` (toolbar switch): main.js tears down and skips everything; bg.js shows OFF and watches nothing.

## Hard rules
- **Never edit tournaments Clark actually ran.** Only his test tournaments (marked Test) or test tournaments you create.
  "Timing test (extension)" (#280212) is one of ours; "test tuesday" (#280207) and its finals are his test events.
- **Never ship or embed an API token.** Each TD pastes their own (toolbar button or first-run box).
- Matchplay's official API (api.matchplay.events) is **read-only**: use it for reads. All changes are made by
  driving Matchplay's own UI (src/mpui.js). Don't call Matchplay's internal write endpoints.
- Never click a final permanent delete yourself while testing (Delete test tournaments): Clark does that click.

## Layout
- `manifest.json` — content scripts (`src/early.js` at document_start; the rest at document_idle with
  `all_frames: true`, order matters), `bg.js` service worker, `popup/` toolbar button.
- All content scripts share one global namespace `TDP` (`T` inside modules). UI lives in Shadow DOM using copies of
  Matchplay's Tailwind look (`T.panel.CSS`).
- Key modules:
  - `util.js` storage (chrome.storage.local, localStorage fallback for tests), settings, per-tournament state
    `T.tstate[tid]` via `T.saveT` (merge-on-save, cross-tab sync), DOM helpers (`findBtn` ignores our own
    `[data-tdp]` buttons — keep it that way).
  - `page.js` (MAIN world, own content-script entry) finds Match Play's Redux store through the React root (`#app`
    `__reactContainer$…` fiber → `memoizedProps.store`), builds API-shaped data for the tournament in the URL and posts it
    (`{__tdp:'page'}`) on every store change; `{__tdp:'pageReq'}` asks for it now. `pagedata.js` (`T.page`) validates it
    (else null → API), `get(tid)`, `fresh()`, `shared(tid)` (other tabs' copies in storage key `pageShare`).
  - `api.js` rate-limited official API client (queue, ~1 req / 0.65 s, `prio` to jump the queue).
  - `data.js` loads the tournament family (qualifying + linked finals), rounds, games, standings; cache per
    tournament; change signature → `T.sync.auto()`.
  - `jobs.js` multi-step tasks run in a hidden same-tab iframe (`worker.js`, name `tdp-worker`), falling back to the
    tab itself behind a frozen screen (`busy.js`). Steps: `{tid, page, op, args, label}`; ops are in jobs.js.
    Each step has a 150 s limit; a heartbeat every 5 s; `note()` records sub-steps shown in the progress card.
  - `mpui.js` drivers for Matchplay's UI (labels, players, banks, rounds, results, arenas, delete…).
  - `sync.js` refreshes Matchplay's page in place (its Refresh button, or an in-app route hop) — no reloads. Automatic
    use only without page data (item 70); tasks still use `soft()`.
  - `finals.js` divisions from cut lines, eligibility, plan/backups, ties that matter (cut/boundary/bye/pick),
    straddles, bracket group ties (incl. Matchplay's own tiebreaker games, set 9999).
  - `ties.js` tiebreaker windows; `inpage.js` Standings / Matches / reminders / group buttons; `embed.js` finals
    check-in; `cutoffs.js` Manage cutoffs + IFPA rank cuts (labels via Matchplay's Set rank labels; new players labelled by `cutoffs.auto` in `autos()` - only a qualifying with an IFPA rank cut, only when its player list changed, item 148; no TD/Scorekeeper labels since item 147),
    Create-page cutoffs/finals (item 157: the Split qualifying row is its own block `tdp-split-create` right after Match Play's Format row, hidden for finals formats, 2-4 groups); `orderbox.js` 1-2-3-4 boxes (Results, Change player order, tie grid); `links.js` linked-events
    row above the tabs; `videos.js` Overview **Add Video** above Share tournament (item 185: YouTube chapters -> games by round/machine/players; bg.js `tdp-yt` reads the watch page's title + shortDescription; `T.mp.addVideo` drives the game side panel's Add video window, `/matches/{gameId}` opens the panel by route, older rounds too); PRIVACY.md + docs/store-listing.md for the Chrome Web Store; `bankbar.js` + `bankplan.js` + `banks.js` Bank Builder;
    `arenatab.js` game times + categories (Game times button after Add arenas); `timing.js` game timing rules; `ifpa.js` Submit to IFPA page (split qualifying = one event via `loadSplit`, below-finals ties by points / group place, item 154; strikes by `strikesim.js` - a port (MIT) of gameboy9's knockout calculator, checked against it within 0.2%, item 155; full guide bracket tables incl. double elim winners/losers best-of, item 156);
    `split.js` split qualifying (groups → one finals: tstate `split`, alternating seeds, stand-in qualifying for the finals view, Link groups on a finals' Overview); `maxmp.js` max match play (auto create matches, Waiting for note, progress, fill N); `smart.js` "Any category (game time)" round option (planner + Start round window; on a finals too since item 151 - only when the TD picks it for a round, nothing saved, auto close/start unchanged, the other finals' machines in play left out via `siblingArenas`) and down-machine bank fixes;
    `plays.js` Stats → Plays sub-tab; `timers.js` Matches group Est. + game timers, Stats Rounds Max est.; `quicktest.js` Quick test setup on Create new tournament; `rounds.js` "New rounds use" default + redo of rounds started elsewhere; `live.js` real-time socket for open tabs (bg.js has its own); `deltest.js` Delete test tournaments; `panel.js` header chip (item 158: "N of M still in" on knockout formats - strikes from standings' `strikeCount` < `knockoutStrikeCount`, others from who is in the latest round), toasts, token prompt; `main.js` wiring,
    one MutationObserver page watcher, auto close/start, auto banks/assign/fill, background-window runner.
  - Speed (items 143-145): a live event for this tournament with page data only refreshes standings (Match Play's page
    updates the rest); another tournament of the event -> `T.data.refreshOther(tid)` (just that one); a split group seen
    from its finals or no page data -> full refresh. `finals.plan`/`order` are memoized on their inputs (identity of
    D.standings, D.qual, D.finals[*].t, the qualifying's tstate) - replace those objects, never mutate them in place.
    `fullSeen` is saved only when it changed. Item 146 (tabs sharing bg.js's live socket) was skipped: the service worker
    can sleep, and every tab would lose live updates with it.
  - Automatic options (main.js `autos()`): one pass at a time in a fixed order; each marks its round/player/change as handled
    only after `T.jobs.start` succeeded; a refused start (`T.jobs.isBusyErr`) is silent and retried when the task ends (item 130).
  - Completed / old events (items 152-153): nothing changes in Match Play by itself on a completed tournament (split sync
    skips completed groups); arena copies / on-off across the event / down-machine moves only when `T.isRecent(D)` (planned
    or in progress and started, or had a game or round, in the last 3 days).
  - Sleep (item 150): main.js notices a 3+ minute gap between its 15 s ticks -> `T.live.wake()` (new socket) + full refresh;
    bg.js replaces a socket silent for a minute and checks at once. `rounds.guard` only runs with a "New rounds use" type (149).
  - `bg.js` background watcher (alarms, ~1/min): opens a minimized window for tournaments with automatic options
    when no tab is open; badge; notifications. `popup/` lists the TD's events (qualifying + finals) and the token.

## Matchplay facts worth knowing
- SPA (React + Redux). Its store (players/tournamentPlayers `tid-pid`, arenas/tournamentArenas `tid-aid`, banks, rounds,
  games, standings/tournamentStandings, linkedTournaments, bootData.currentUserId) holds API-shaped records and is
  updated by Match Play's own real-time feed (~9 s after a change made elsewhere, at once for changes made in that tab;
  hidden tabs too). Standings only after the Standings tab loads. Rounds API returns newest first
  (we sort ascending). Group Actions menu items wrap the real button.
- Start next round modal: "Publish round immediately (recommended)". Unpublished round = "Pending" + Publish.
- Delete: More… → Delete tournament → window "Delete tournament" with button **"Delete tournament permanently"**
  (only allowed for test tournaments); toast "Tournament deleted".
- Bracket ties: Matchplay adds its own tiebreaker game (set 9999, "No arena", Assign arena).
- Arena dialog (Change/Assign arena) is a `<select>` with arena names + Save.
- Start next round window: `select#categoryId` (0 Any category, -1 Don't draw arenas, 1-3 EM/SS/DMD, 4-8 labels).
  A game's cell on the Matches tab has an **Arena** button + `a[href$=/matches/{gameId}]` (Details → side panel →
  Change arena); the arena window's `<select>` values are arena ids. A deactivated arena = `tournamentArena.status: inactive`.
- A round's own **Actions** menu (Matches tab): Print sheets, Assign arenas (select automatic / category_id_1-8, + greedy),
  Add group…, Activity log, Open arenas, Clear all arenas (type "clear arenas" → Remove arena assignments), Delete….
- An unplayed game's `resultPositions` is `[null, null, …]` - use `T.timing.hasScore(g)`, never `.length`.
- Group Actions → **Change player order**: rows P1… (name, "Seed: n"); click a player, then "Move to player N"; Save / Cancel / Flip order.
- Final round: Matchplay may close it itself (no Close round button) — see item 37.
- Its page store only holds the **newest round's games** (`games.games`): older rounds come from the API (`T.data.ensureHistory` before
  picking games, item 102). A tab can lag ~10 s behind changes made in the worker: check rounds with `T.data.roundsNow` (API) before
  starting one (item 101; on 11/03 a stale tab started round 3 right after round 2).
- **Max match play** (`type: max_matchplay`): no rounds (games have `roundId: 0`); `maxMatchplayDuration` = matches per player,
  2 players a match. Matches tab: Active games / Remaining games cards (`dl > dt`), **Create matches** → window with
  `select#gameLimit` (0 = No limit), `select#categoryId` (0 = All arenas), "Emergency valve" checkbox; Match Play never pairs two
  players who already played each other ("No games created … Okay" popup). Store slice `maxMatchplay` {details[tid].remainingGames,
  players[tid]: gameCount (incl. the active match), allOpponents, completedTime}; the store's games = active matches only.
  Waiting list rows: `li > div > a[href*=/players/]` + `div.text-xs` ("Currently playing" / "Last match … ago"). API `/games` = all.
- **Dark mode**: Match Play puts class `dark` on `<body>` (not `<html>`) - use `T.isDark()`. main.js redraws on a switch.
- Create new tournament form: `#name`, `select#format`, `#startDate`, `#startTime`, radios `#test-enabled` / `#test-disabled`,
  button "Create tournament" → `/tournaments/{id}`. Edit details: `/tournaments/{id}/edit`, `#name`, "Update tournament".
- Overview settings: each value under Config is a button → window "Update <setting>" with radios (`name=option`, values like
  random / balanced / ifpa…; some behind "Show N additional options") or a select (Number of rounds 0-35, Matches each round 1-10),
  then **Update**. Fields: seeding, pairing, duration, playerOrder, playerOrderOpen, arenaAssignment, gamesPerRound, pointsMap
  (Scoring), tiebreaker, suggestions. Linked arenas: button "Manage tournaments" → window (Close / Add) → list of your
  tournaments, each with Add. Drivers: `T.mp.readSetting / setSetting / linkArenas`.
- Split qualifying (item 116): Match Play links a finals to one qualifying only - groups and their finals are not linked there.
  The extension's link is per computer (tstate `split`); Match Play's Linked arenas + same-day names make it visible anywhere
  (Config row "Split qualifying" - a real `<dl>` like Match Play's (each Config setting is its own `dl` in a grid), value
  "No split" / "Split", the window pre-filled "Found in Match Play: …" - item 140). A split finals has no "Add from qualifying": Add players → Existing players (decided on the page; check-in steps carry the names, 0.34.1).
  Ties below the last cut line (backups) aren't ties in Match Play (not under Unresolved ties): their order is kept in tstate `tb`
  (kind 'backup', status done) and `T.ties.backupOrder` orders the backups (0.34.2).
  Space City 2026 (#266106 / #266107 → #278290): seeds strictly alternate, the group with the higher 1st place first; ties were
  broken outside Match Play (standings still tied).
- Real time API (experimental): Pusher web socket wss://ws.app.matchplay.events/app/tnrxzkahdeullnwje83e?protocol=7&client=js&version=8.5.0&flash=false,
  channel tournaments.{ID}; events RoundCreatedOrUpdated, GameCreatedOrUpdated, RoundsDeleted, … (see item 59).
- Strikes (checked on #285519): `type` knockout / group_knockout; `knockoutStrikeCount` = out at; `knockoutFourPlayerStrikes`
  101 Fair (4P 0/1/1/2, 3P 0/1/2), 100 Progressive (0/1/2/3, 3P 0/1/2), 2 Traditional (two strikes a group), 1 Slow (one),
  3 Fast (three); `knockoutThreePlayerStrikes` (only for 1/2/3): 0 = two strikes in 3P groups, 1 = one. `T.strikesim.fromMatchPlay`.
- More in docs/matchplay-reference.md.

## Game timing rules (verified live 2026-10-26 on #280212: within 1 s)
- Start = latest of round start, end of the group's previous game, end of the previous game on the same machine.
- End = earliest of approval (startedAt + duration), first full set of suggested scores, Logs "Suggestion created".
- Only 2 min – 2 h games count (real time); per-machine median; drop > 3× median; tiebreakers/byes excluded.
- Every time is a 4-player game's time (item 98): 2 players ×2, 3 players ×4/3, 1 player ×4. Estimates stay 4-player.

## Testing
- `test/` — Playwright scripts that inject the bundle into mock Matchplay pages (API mocked with `page.route`), plus
  unit scripts. Run with `node test/<file>.js [outDir]`. Useful ones: `v040_ui.js` (Max est. with machine waits, per-game Est., Plays column sums), `unique159_unit.js` (replay of #282622: fewer repeats, no 3rd plays), `split2_ui.js` (Config row like Match Play's, window pre-filled from Match Play, Save, change order; addExisting), `newpage_ui.js` (a step on Create new tournament opens /tournaments/new), `split_ui.js` (split qualifying: seeds, links row, check-in + group filter, Standings check-in, two-group warning, Create card), `max_ui.js` (max match play: box, auto create, Waiting for, progress, fill count, down window, Create matches driver), `backuptie_unit.js` (backup tie order kept by the extension), `labels_unit.js` (eligibility labels only with a rank cut, no TD/Scorekeeper), `smart151_ui.js` (game-time option on a finals), `ifpa154_unit.js` (split IFPA results/notes/MG, below-finals ties, strikes sim, bracket tables), `recent_unit.js` (item 153), `stillin_unit.js` (item 158), `round101_ui.js` (auto close/start never twice, Start now, ensureHistory), `tuesday_unit.js` (replay of #281484: no back-to-back, no same set of games), `p4_unit.js` (4-player game times), `finloc_unit.js` (finals: qualifying's location + IDs), `down2_ui.js` (down machine under a game, no banks: Best/Random/pick), `ranklab_ui.js` (Set rank labels driver, new window for step 2), `loop_ui.js` (Standings: blocks at the same spot settle, no redraw loop), `gt_ui.js` (Arenas tab Game times button/window), `flicker_ui.js` (tab switch: links row in every painted frame), `cutdrv_ui.js` (setCutoffs driver, empty + existing window), `v022_ui.js` (links row, Manage cutoffs, IFPA box, Results/order boxes, token), `cutoffs_unit.js`, `v021_ui.js` (bank preview era mix, Not in any bank, Include), `eramix_unit.js` (era share/spread), `v020_ui.js` (page data first; NOSTORE=1 = API fallback), `v019_ui.js` (down-machine window, bank clash Fix), `v016_ui.js` (New rounds use, redo, live events), `v0152_ui.js` (quick test box, update bar), `even_unit.js` (round lengths), `v015_ui.js` (timers, Max est., on/off), `v014_ui.js` (Plays tab, optional ties, vote Change…, results grid), `smart_unit.js` (game-time planner), `down_unit.js`
  (down machine in banks), `dup_unit.js` (bank duplicates),
  `sched_unit.js`, `gt.js` (bracket ties), `cascade.js` (finals standings ties), `embed_ui.js`
  (check-in; env CAP=1 / DONEJOB=1 / MOVEUP=1), `t6.js` (bank refresh via worker frame; PICK=1 picker),
  `del2.js`/`del3.js` (delete flow), `grp.js` (group Assign bank), `t5.js <out> 280051 arenas|overview|matches`,
  `ext.js` (loads the real unpacked extension in Chromium: service worker, popup, background window).
- Needs `npm i playwright` and Chromium (`npx playwright install chromium`); `ext.js` uses `channel: 'chromium'`.
- `test/fixtures.js` = qualifying #280051 with A/B finals #280073/#280074 (data snapshot).
