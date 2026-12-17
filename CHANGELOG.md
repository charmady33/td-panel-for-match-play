# Changelog

All notable changes, newest first. Versions follow [semantic versioning](https://semver.org/): new features bump the middle number, fixes the last.

## 0.44.1 - 2026-12-16
- Add Video now shows on any tournament's Overview while you're signed in to Match Play - not only on tournaments you run. A streamer adds videos to events organized by others; Match Play itself checks your Streamed-by tag when the videos are added (item 185).

## 0.44.0 - 2026-12-16
- Overview: an **Add Video** button right above Share tournament (tournaments you run). Paste the stream's YouTube link and click **Scan**: the extension reads the video's chapters (the description needs timestamps starting at 0:00) and matches each one to a game of this tournament by round, machine and players - "Ghostbusters (Pro)" finds Ghostbusters, "Jack•Bot" finds Jack*Bot, "Karen Z." finds Karen Zach. A list shows each chapter with its game (or why it has none); untick any you don't want, then **Add N videos** adds the video to each game at its chapter time with Match Play's own Add video window (Match Play fills in the round, event name and your Streamed-by tag). A game that already shows this video is skipped (item 185).
- The extension now asks to read www.youtube.com (only the video page of the link you paste, to read its title and chapters). Chrome asks you to accept this once after the update.

## 0.43.0 - 2026-12-10
- Matches tab: when every round has been played, a green row says "All N rounds are done" with a **Complete tournament** button (asks first, then completes it with Match Play's own Complete tournament - Close open rounds stays ticked). No trip to the Overview (item 182).
- Finals check-in: **Check in all N** ticks every qualifier not marked Not playing, plus the backups marked Next for their spots. Untick the no-shows and Confirm (item 183).
- Switching to another group or the finals: the extension asks Match Play right away for that tournament's rounds and status, so the header no longer shows an old round (e.g. "Round 2 · Watching for new rounds" on a group whose Round 3 was already done in the hidden helper window) (item 184).

## 0.42.1 - 2026-12-10
Found running a split test event end to end (create, both groups on auto + random results, complete, check-in, remove):
- Finals check-in: after a player was removed (item 172), Match Play's own Players list kept showing them as Active until the page was loaded again - the page now reloads by itself after a removal (item 178).
- Auto close: the status line said "4 games not approved yet" while the countdown said all games were approved - it now says "all games approved - closing the round". With split qualifying the countdown names the group ("Late Group: All games approved in Round 2…"), since it stays up when you switch to the other group (item 179).
- "Updates done ✓" is a short message bottom left instead of a bar at the top of the page - the bar pushed the page down, so the next click landed on the wrong thing (item 180).
- Matches tab: the "Auto close history" fold sits under the Test row - turning auto close on no longer moves the Every round box from under your mouse (item 181).
- Removed test/t5.js (an old test from 0.12 that no longer matched the code).

## 0.42.0 - 2026-12-10
- Split qualifying: each group is linked only to the finals in Match Play's Linked arenas, no longer to the other groups - linked groups can't use a machine in use in the other group, so with Early and Late playing at once Match Play said "no arena available". For events already set up, the Split qualifying window (on a group) offers "Remove the group-to-group links" (the finals link stays) (item 170).
- Finals check-in: a finals that hasn't started - unticking a checked-in player (or Not playing on an Inactive one) removes them from the finals with Match Play's Remove player, instead of leaving them Inactive. A player moving up from B to A is removed from B the same way. Once the finals has started, check-in is locked as before (item 172).
- Finals check-in: the tie note says which spot it's for - "for the open spot", "for the last open spot (8 of 8)" or "for the last 2 of 8 open spots" (item 174).
- Finals check-in (split qualifying): a count per group next to the total ("Early: 12 / 16 · Late: 15 / 16"); once a group has all its spots filled, its other backups are greyed out with "Early is full (16 of 16)" (item 175).

## 0.41.8 - 2026-12-10
- Finals check-in: "Next for Early" counted every Not playing spot, even the ones a backup had already filled - so with several no-shows replaced, many more backups showed Next than there were open spots (and ticking one filled the finals). Spots already filled by a checked-in or ticked backup now count, so Next only marks the backups for the spots still open (item 177).

## 0.41.7 - 2026-12-10
- Finals check-in (split qualifying): the Early / Late filter now also hides the other group's "Added" players (backups already checked in) - Early showed "Added · Late" rows (item 176).

## 0.41.6 - 2026-12-09
- Finals check-in: a player you deactivate or remove yourself in Match Play (on the finals you're looking at) drops out of the check-in list straight away - before, it took a page refresh (the finals was only re-read once a minute) (item 173).

## 0.41.5 - 2026-12-09
- Finals check-in: when backups are tied for the next open spot and the tie isn't broken yet, they all show "Tied for next for Late" (amber) instead of one of them showing "Next for Late" next to the "tied - Break tie" note. On the qualifying Standings column: "Tied for next". Once the tie is broken, the first one shows Next again (item 171).

## 0.41.4 - 2026-12-09
- Split qualifying: after a setting change in one group was copied to the others, switching to another group copied it back again ("Keeping the groups the same - Early Group: Scoring"). Right after a switch Match Play's page can still show that group's old settings; before copying anything the extension now checks the group's current settings with Match Play, and only a real change in that group is copied.

## 0.41.3 - 2026-12-09
- Split qualifying: switching between the groups started "Keeping the groups the same" every time (e.g. "Late Group: Matches each round") although nothing had changed - a setting read as 2 in one place and "2" in another looked different. Values are now compared the same way (one more sync may run once after updating).

## 0.41.2 - 2026-12-09
- Complete tournament (B Finals with an accepted tie): Match Play's "Tournament has 1 match still in progress" warning is hidden when the only open matches are the tiebreaker games of ties you accepted (item 169).

## 0.41.1 - 2026-12-09
- After "Accept the tie" (B Finals): Match Play's own tiebreaker game for it no longer counts as "1 active" / an open game, and random results leave it alone. The "N of M still in" label goes away once the newest round is fully played.

## 0.41.0 - 2026-12-09
- Auto close round & start next round looks every 10 seconds while a round is in progress (not only when Match Play's data changes), and says which task it is waiting for (item 164).
- Auto close history: a small "Auto close history" fold on the Matches tab - turned on/off, all games approved, countdown, cancelled, closed and started, and why it waited (item 165).
- Play order / finish boxes (Assign Bank/Order, Match Play's Results and Change player order, tie windows): typing a number selects the next player without one - start with any player, it wraps to the top, and the last one fills itself (item 167).
- B Finals and lower: "Accept the tie" in the tie window for final places - no tiebreaker game, no warnings (Matches tab, tiebreaker card, auto close), and Submit to IFPA gives the players one shared place, with a line in the format notes; Undo in the same window (item 168).

## 0.40.3 - 2026-12-09
- Finals check-in: "… are tied on N points for the next spot" kept showing after the tie was broken in Match Play (Resolve ties). Backups only count as tied while Match Play still gives them the same place (split qualifying: the same place in their group).

## 0.40.2 - 2026-12-09
- Qualifying Standings check-in: Not playing (and the check-in box) for a B Finals player who is also on A Finals' backup list went to A Finals instead of B - the B Finals check-in didn't show it. A player's check-in now belongs to the finals they're picked for.

## 0.40.1 - 2026-12-09
- Changing cutoff lines in Match Play's own Manage cutoffs window (no IFPA rank cut set): "Cannot read properties of undefined (reading 'page')" and a stuck "Updating Matchplay… NaN%" card. With no eligibility labels to set there was an empty task; now nothing is started, and a stuck empty task is cleared when the page loads.

## 0.40.0 - 2026-11-24
Brings back 0.28.1 (items 105-109 there), which the 0.29.0-0.39.1 releases were not built on.
- Any category (game time): new rule order - no machine clash, no game twice in a round, no repeat of an earlier game unless nothing else fits, groups finish together, eras mixed, and equal plays per game last (only a tiebreaker). A 3rd play of the same game is blocked hardest; a back-to-back repeat stays the last resort; a group never waits more than about 5 minutes for a machine just to dodge a repeat; the group with the fewest fresh games picks first. Replaying test #282622: 26 repeats → about 21, no 3rd plays (item 159).
- Stats → Plays: the Games played row adds up each column (one per player per game); hover a number for how many matches it was (item 160).
- Stats → Rounds: Max est. counts the wait when two groups need the same machine, the way the planner does. Rounds saved before 0.40.0 are worked out once more (item 161).
- Stats → Rounds with one round picked: an Est. column with each game's estimated time; hover for its group's estimate and whether it was the longest (item 162). Older rounds' games are fetched when the page doesn't have them.
- Your finished events at the same location are loaded before any game times are used (Start round planner, Max est., banks), not only when the Arenas or Banks tab is opened, so a new or cloned event never starts on era guesses (item 163).

## 0.39.1 - 2026-11-23
- Organized tournaments: "Delete test tournaments" said "None" (button greyed out) for test tournaments made since you first opened that page in the tab - the list is read again on every visit and each minute.

## 0.39.0 - 2026-11-23
- Create new tournament: Split qualifying sits right under Match Play's Format (hidden for bracket / finals formats), 2 to 4 groups (item 157).
- Knockout formats (strikes, Amazing Race, single / double / group elimination, ladder): the header shows "18 of 32 still in" while the tournament runs - for strikes with "out at 10 strikes" (item 158).

## 0.38.1 - 2026-11-23
- Submit to IFPA, strikes: Match Play's own strike settings are used - number of strikes, strike type (Fair, Progressive, Traditional, Slow, Fast) and strikes in 3-player groups - so nothing to pick; the calculator link carries the exact strikes per place. A warning when the meaningful games go over IFPA's TGP cap.

## 0.38.0 - 2026-11-23
- Completed tournaments: the split-group settings sync never copies from or into a completed group (item 152).
- Old events never marked completed are left alone: copying arenas into a finals, turning a machine off/on across the event and moving games off a down machine only happen on an event that started, or had a game or round, in the last 3 days (item 153).
- Submit to IFPA with split qualifying (item 154): one submission for every group and the finals (button on each); results list every group's players below the finals, the same group place being a tie; the field and cut % count all groups; a warning if the groups' meaningful games differ; a check for a player in two groups; format notes start with the split and list a Match Play link for each group and the finals.
- Submit to IFPA, every event: players below the finals on the same qualifying points share a place - a tiebreaker only decides who makes the finals (item 154).
- Strikes meaningful games are worked out the way IFPA's strikes calculator does (10,000 simulated events), from players, group size, strikes and strike type - pick the strike type and strikes on the page; a "Check on the calculator" link opens gameboy9's calculator with the event filled in (item 155).
- Bracket meaningful games use the IFPA guide's full tables: single elimination up to 294 (best of 3) / 82 (best of 5) players, double elimination with a shorter losers bracket (best of 3/1, 5/1, 5/3) and up to 511-724 players; pick the losers bracket's best-of on the page (item 156).

## 0.37.0 - 2026-11-23
- Finals: "Any category (game time)" is a choice in Start next round → Limit arenas to… (item 151). Only when you pick it for a round - auto close/start works as before. On a finals: games the group's players haven't played yet in this finals (else the ones played longest ago), a different machine for each game of a group, machines being played right now in the other finals left out, groups finishing together.

## 0.36.1 - 2026-11-23
- "Watching for new rounds" in the header only shows while there's something to watch (qualifying and finals): not on a completed tournament, and not once its last round is done.
- A finished event stops listening for live updates, and a completed tournament is re-checked at most every 2 minutes.

## 0.36.0 - 2026-11-23
- TD and Scorekeeper labels are no longer added or fixed by the extension (labels already on players stay) (item 147).
- Eligibility labels only run on a qualifying with an IFPA rank cut, and only when its player list changes - no label checks on finals, tournaments without eligibility rules, or every page redraw (item 148).
- The list of rounds (to spot a round started on another device) is only kept when "New rounds use" is set (item 149).
- Back from sleep: the live connection is replaced and everything refreshes at once instead of waiting for the next check; the background watcher does the same (item 150).

## 0.35.1 - 2026-11-23
- Finals check-in on a split finals: Break tie (backups tied for the next spot) opens right there on the finals' Players tab instead of sending you to the group's Standings. Saving shows a message with the new order and the check-in list updates at once.

## 0.35.0 - 2026-11-23
- Split qualifying under Config looks like Match Play's own settings: "Split qualifying" with a clickable "No split" / "Split". It opens the window; when Match Play already ties the groups and finals together (Linked arenas, same-day names), the window opens filled in ("Found in Match Play: …") - just Save. The old badge and Use this / Not split buttons are gone (item 140).
- Leftover code removed: the old bank planner, an unused game-time estimate, the empty bank history, an unused round-times function (item 141).
- Finals check-in lists every eligible backup (it still stopped at 12) (item 142).
- Faster during live play: a change in a tournament only re-reads what changed (standings, or just that tournament) instead of the whole event from Match Play's API (item 143).
- Smoother pages on big events: the finals plan and standings order are worked out once per data change, and big page blocks are no longer read for Match Play's pop-ups (item 144).
- Game-timing data is saved only when it changed, so other open Match Play tabs aren't woken up every refresh (item 145).

## 0.34.3 - 2026-11-23
- Split qualifying: moving from a group to the finals no longer flashes "Qualifying" in the events row above the tabs (the saved copy drawn first didn't know about the split).

## 0.34.2 - 2026-11-23
- Break tie for backups (tied for the next spot after a Not playing): "Tie at position 17 not found under Unresolved ties". Match Play only has ties above the cut line, so the backup order is now kept by the extension: Save no longer starts a Match Play task, the next backup in line follows the order you set, and the tie warning goes away. A tie stuck "waiting for results" can be opened and saved again.

## 0.34.1 - 2026-11-23
- Finals check-in from a qualifying's Standings: "Couldn't find Add from qualifying" on a split finals. The check-in now looks at the finals page itself: no "Add from qualifying" there means Add players → Existing players, using the names sent with the step (the background window didn't know the finals was split).
- Add players is also found when Match Play shows it as "Add..." (narrow window).

## 0.34.0 - 2026-11-23
- Finals check-in: the seed and group stay on one line (S1 · Early) (item 135).
- Qualifying Standings tab: finals check-in is in the "Finals standings (eligibility applied)" table - a box, the status, Not playing / Undo, Confirm, and Break tie for backups tied for the next spot (item 136).
- Split qualifying: checking players in to a finals that Match Play doesn't link (no "Add from qualifying") adds them from Add players → Existing players by name; a missing or doubled name stops with who to add by hand (item 137).
- "Split qualifying" row under Config on every group's and finals' Overview: shows the groups and the finals, with Set up… / Change… (groups by ID or link, short names, order, an existing finals or Create the finals) and Unlink (item 138).
- Events built without the extension: when Match Play already ties tournaments together (Linked arenas, a playoffs link, same-day names like "… - Early Group" / "… - Late Group" / "… - Finals"), the row says "Looks like split qualifying" with Use this / Edit… / Not split. Linking also adds them to Match Play's Linked arenas, so it shows on any computer (item 139).

## 0.33.0 - 2026-11-23
- Automatic options take turns: one at a time, each counted as done only once its task has really started; if a task is already running they wait and try again when it ends - no more red "Another task is still running" popups, and nothing is skipped (assign banks, random results, round redo, games on/off in other events, new players' labels, split groups staying matched). A task also can't start while another Match Play tab is running one (item 130).
- Split qualifying: the finals' Bracket size is set to cutoff × groups (e.g. 16 + 16 = 32), and follows the groups' cutoff line (item 131).
- Finals check-in: every backup listed (no Show more); "Not playing" with Undo by each player; the next backup in line is marked (split: from the same group); backups tied for that spot get Break tie - split: within the group (items 132, 134).
- Split qualifying: the group by each seed - S1 · Late, S2 · Early, B1 · Early (item 133).

## 0.32.0 - 2026-11-22
- Fix: split qualifying from Create new tournament stopped at "Creating … Late Group" - its steps on the Create page opened a wrong address (item 125).
- Clearer progress card: what it's doing right now, how long the step has taken, a Details list of every step (done / now / to do), and a "Still waiting on…" line when nothing has moved for 30 s (item 126).
- Split qualifying test setup: players shared out evenly between the groups (none in two groups), the same games in every group (item 127).
- Split qualifying groups stay matched: change a setting, the cutoff line or the games in any group and the others follow automatically (a removed game is turned off in the others) (item 128). The groups are also linked in Match Play's own Linked arenas when they're created (item 129).
- A background update that stopped never shows up as an error; it puts a red "!" on the toolbar button and is listed in the popup (Open it / Dismiss) (item 123).
- While offline the extension doesn't try to reach Match Play's live feed (fewer messages in Chrome's error list); retries are up to 5 minutes apart (item 124).

## 0.31.0 - 2026-11-22
- Create new tournament (item 122): Split qualifying is its own option (no longer under "Cutoffs and finals"); the finals rows are always there - Format starts at "No finals", Name shows once a format is picked; the cutoff line is optional with its own checkbox, and Players above can stay empty (add the line later with Manage cutoffs - the finals is then created without a set size). Split qualifying: check-in waits until every group has its cutoff line.

## 0.30.0 - 2026-11-22
- Max match play: the Auto create box has its own full-width row under the Active games / Remaining games / Avg. cards (item 114).
- Dark mode everywhere: everything the extension adds follows Match Play's dark mode (it was never detected - Match Play marks it on the page body) and switches with it (item 115).
- Split qualifying (items 116, 118, 120): qualifying in groups (e.g. Early / Late) feeding one finals - set up on Create new tournament (the other groups and the finals are created for you) or linked later on the finals' Overview. Seeds alternate between groups (the group with the higher 1st place first), check-in lists every group (with a group filter) and opens once all groups are done, a player in two groups is flagged, and the row above the tabs lists every group and the finals.
- Finals check-in on the qualifying Standings tab: a box by each player, then Confirm - the same ticks as the finals' Players tab (item 117).
- Create new tournament: the Cutoffs and finals part is laid out like Match Play's own form - for each finals Format, then Name, then Cutoff (item 119).
- Every tiebreaker window has "Set order by hand": no game, type the order and save (item 121).
- Code review: removed the old IFPA rankings reader (Match Play dropped that list) and other unused code.

## 0.29.1 - 2026-11-22
- Max match play: the green "active" chip next to the title counts the matches being played (it always showed 0 - it looked for a round) (item 113).

## 0.29.0 - 2026-11-07
- Max match play: the round options (auto close/start, New rounds use, random results per round) are hidden (item 105).
- Auto create matches (off by default): when active games drop below the number under Active games, Match Play's own Create matches is clicked (No limit, All arenas, never the Emergency valve) - only when two waiting players haven't played each other; stops at the number under Remaining games. Runs in the background too (item 106, 112).
- "Waiting for…" note: who still has matches left once others are done, and who only has rematches left (item 107).
- Fill random results (Test tournaments) for a number of active games you choose (item 108).
- Progress "7 of 10" on the waiting list and in the Standings Games column (item 109).
- Machine down works in max match play: active matches on it get a recommended replacement, avoiding games either player already played (item 110).

## 0.28.0 - 2026-11-06
- Auto close & start never starts a round twice: before the countdown and before Start next round, Match Play itself is asked whether a newer round is already there; if so nothing is started (item 101).
- Picking games (game time, banks) always sees every earlier round - older rounds' games are fetched when the page doesn't have them - and a deleted round's games no longer count as played (item 102).
- A player never gets the same set of games as in an earlier round; repeats of single games still only when nothing else fits (item 103).
- The close/start countdown has a Start now (last round: Close now) button (item 104).

## 0.27.0 - 2026-11-02
- Submit to IFPA: a B (C, D…) finals with no restrictions (no IFPA rank cutoff, nobody with a "B Ineligible" label) is placed below the A finals, and the notes say "B Finals had no restrictions (open to every player who qualified for it)." Meaningful games still come from qualifying + A finals only (item 100).

## 0.26.0 - 2026-11-02
- Finals get game times right away, even before the qualifying starts: the qualifying's location is used when the finals has none, and the qualifying's Match Play IDs come along (item 97).
- Game times are 4-player times: a 2-player game counts ×2, 3-player ×4/3, 1-player ×4. Estimates stay 4-player. Times saved earlier are loaded again this way (item 98).
- The linked-events row reads Qualifying | A Finals | B Finals (item 99).

## 0.25.1 - 2026-11-02
- Completed tournaments are left alone: no automatic labels (eligibility, TD/Scorekeeper), no automatic down-machine fixes, arena copies or turning games on/off in them. Buttons you click yourself still work.

## 0.25.0 - 2026-11-02
- Submit to IFPA (items 85, 86): finals with byes use the TGP guide's **Effective Rounds** (rounds the winner is expected
  to play) × games × group bonus - e.g. 12 players, 4 with byes, 3 games: 2.5 rounds = 15 meaningful games, matching
  IFPA's chart. Places come from A finals + qualifying only (like Matchplay's IFPA Results); B finals don't change them.
- Bank Builder in finals (item 87): "Same banks there too" or "Unique banks for each (no clash with these)" for the
  other finals. Shared banks (item 88): a bank the other finals is playing right now is left out / greyed out
  ("in use · A Finals Group 2") in Assign banks, Assign Bank/Order and automatic assignment.
- Game times (item 89): your own finished events at the same location (newest 10, last 12 months) are used by
  themselves; the Game times window has a search for past events by name (any organizer). Replaces item 39.
- Down machines (items 90, 91, 96): a game turned off (or on) in qualifying, A or B is turned off (on) in the others;
  the replacement window opens before the event starts too, and for games waiting on / being played on the machine
  with or without banks - ★ Best (default), Random, or pick a game.
- Arenas (item 94): every active qualifying arena is copied into each finals by itself. Fixed: Matchplay renamed its
  "Add…" button to "Add arenas", which broke copying arenas.
- Banks (item 95): no more "Finals started: banks are locked" - banks can be changed any time (preview first).
- Put back (item 92): the button puts the game back one bank at a time and says exactly which bank failed and why.
- While a task runs (item 93): every Match Play tab is greyed out and can't be clicked; the progress card is bottom left.

## 0.24.2 - 2026-11-01
- Fix: eligibility labels stopped with "Set rank labels: next step did not open". Matchplay replaces its window with a
  new one for the "Set player labels" step; the extension kept looking in the old one. It now finds the new window
  (and waits up to 45 s while Matchplay refreshes IFPA data).

## 0.24.1 - 2026-11-01
- Fix: the Standings tab kept jumping back to the top when scrolling. The Cutoffs bar and the "Ties to break" box are
  placed at the same spot and kept swapping places - redrawing non-stop (hundreds of times a second). Our blocks now
  stay put once they're in place.

## 0.24.0 - 2026-11-01
- Arenas tab (item 84): the "Game times from" bar (it had ended up at the very top of the page) is replaced by one
  **Game times** button right after Matchplay's Add arenas, in the same button style ("Game times · 2 IDs" once loaded).
  Its window shows where the times come from, takes other Match Play tournament IDs (Load / Clear, each with its name
  and games), and on a finals has "Copy N arenas from qualifying".

## 0.23.2 - 2026-11-01
- Fix: switching tabs of the same event (Overview → Players → Arenas) made the linked-events row (A Finals…) disappear
  for ~2 seconds. The finals list was emptied while it reloaded from the API; now it's kept until the new one is ready,
  and a tab switch doesn't reload from the API at all when Matchplay's page data is there.
- Less flicker: TD Panel's parts are put back before the browser paints when Matchplay redraws a tab.

## 0.23.1 - 2026-11-01
- Fix: "Cutoffs and finals" on a new tournament stopped with "Couldn't find Add another cutoff" - Matchplay's cutoff
  window says **Add cutoff** while it has no lines yet. Both are handled now (also for the IFPA rank box), so the lines
  and then the finals are created. Create playoffs' "Other player count" box no longer picks up TD Panel's own boxes.

## 0.23.0 - 2026-11-01
- Create playoffs (item 81): Matchplay's Create playoffs window gets a "Cutoff line" choice - the first line without a
  finals is picked and fills Number of players and a name ("B Finals"); "+ New cutoff line" (players above, text, IFPA
  rank) adds the line to the cutoffs and labels players once the finals is created.
- Linked events row (items 82, 83): now above Matchplay's tabs, and the qualifying event is always listed (selected when
  you're on it). A linked event already open in another tab or window is shown there instead of changing this tab.
- Chrome Web Store ready (item 80): no GitHub update bar when installed from the store (Chrome updates it); the unused
  activeTab permission is gone; PRIVACY.md and docs/store-listing.md (listing text, permission reasons, data answers).

## 0.22.0 - 2026-11-01
- Manage cutoffs (item 72): one window (Players tab bar, Standings tab) with every cutoff line - players above, line
  text and an IFPA rank cut for B, C… finals; Matchplay's own Manage cutoffs window gets an "IFPA rank" box too. Saving
  labels everyone with Matchplay's own **Set rank labels** (its IFPA data, refreshed): ranks 1-1000 "B/C Ineligible",
  1001-3000 "C Ineligible"… New players - from any device, the phone app included - get theirs automatically (the
  background watcher opens its window when no tab is open). Matchplay's old IFPA rankings table is gone, so the old
  eligibility window and "Load IFPA ranks" are replaced.
- Number boxes (items 73, 75): 1, 2, 3, 4 boxes in Matchplay's Results window (between the names and the circles - they
  follow each other), in Matchplay's Change player order window (box, gray P1…, name - typing moves the player; Clear
  goes back), and in the tiebreaker results grid. Last place fills itself; Tab moves on; nothing is saved until Save.
- Matches tab (item 74): groups show just "Est. 26 min"; game timers without the clock icon.
- API token setup (item 77): a full-width section with every step, a wide box, show/hide, and a check ("Connected as …");
  the toolbar button has the same steps and check.
- Linked events (item 78): a row under Matchplay's tabs, in its tab style - finals on a qualifying event; qualifying and
  the other finals on a finals event. Same page there, same tab (or the tab where it's already open); else Overview.
- TD / Scorekeeper labels (item 76): organizer and managers = TD, scorekeepers = Scorekeeper (never both), by Match Play
  account, only for players in the event; kept with eligibility labels; ignored for standings and eligibility.
- Create new tournament (items 72, 79): "Cutoffs and finals" - lines, IFPA ranks, and finals (name, format) created right
  after Create tournament with Matchplay's own Manage cutoffs and Create playoffs.

## 0.21.0 - 2026-10-31
- No more automatic Refresh clicks (item 70): Match Play's page updates itself, so the groups no longer redraw a few
  seconds after the page loads. Only without page data (API fallback) does a change the page should show make it
  fetch again - never in the first 20 s after a load, and compared in a fixed order so the same data never looks changed.
- Bank Builder era percentage (item 71): each era gets bank spots strictly by its share of the active games (no boost
  for rare eras); within an era the longest games are left out. Each era is spread evenly over the banks (counts
  differ by at most one), and bank times are evened out within that.
- Bank preview: the era mix (lineup % next to the banks), and a "Not in any bank" list with why each game was left out
  and an **Include** button (in for this build; the longest game of the same era comes out, shown) plus Clear includes.
  "Never use" games are listed too and can be included once.
- A machine is never twice in the same bank, even when games have to repeat (too few games).
- Down machine: the best-fit replacement prefers the same era as the game that went down.

## 0.20.0 - 2026-10-31
- Reads Match Play's own page data first (item 69): the tournament, players, arenas, banks, rounds and games the page
  already loaded. Everything the extension adds (Assign Bank/Order, timers, Est., tie notes, bank bar, Matches bar…)
  draws as soon as the page does and redraws the moment the page changes - no waiting on the API.
- Tasks check each step against the page data (no API round trip per step).
- Who's the TD comes from the page (your user ID, the organizer and managers).
- Other open tabs share their event (and standings, when their page has them) - e.g. A Finals and B Finals tabs.
- The API is still used for anything the page doesn't have: standings before the Standings tab is opened, events not
  open in a tab, past events, Submit to IFPA, Delete test tournaments, the background watcher, and a once-a-minute check
  in hidden tabs with an automatic option on. If Match Play changes how its page keeps data, the API is used instead.
- Needs Chrome 111 or newer.

## 0.19.1 - 2026-10-31
- A game going down (item 68): the replacement takes only the broken game's spot. The bank keeps its play order and
  its other games. Best fit now avoids games already at that game number in another bank (or busy then); those
  still show in the list with a ⚠.
- Matches: games waiting on or being played on the broken machine move to the replacement; completed games never change.

## 0.19.0 - 2026-10-31
- **A machine in a bank goes down** (Deactivate on the Arenas tab): a window shows what will change - which banks have it (and at which game), the best-fit replacement for each (★, already picked), and lets the TD pick another game (clashes marked ⚠), with the new play order and the waiting games that move. Apply / Leave banks as they are. Deactivated from a phone with no tab open: best fit is applied automatically, as before.
- **Best fit** for a bank slot follows the bank-building rules: never a game already in the bank · the machine isn't busy in another bank then (same game number or overlapping time; re-ordering the bank is tried first) · the bank's total time stays close to the others · the era the bank is missing · games in no bank / the fewest banks.
- **Banks tab ⚠** when two banks have the same machine at the same game number (e.g. after editing banks by hand), with **Fix** (re-orders that bank if that's enough, else replaces the game with the best fit).
- Fixed: a finished game on a machine that another bank also had at the same game number showed "waiting". On a shared machine, a finished game now counts as having gone first, and a game with results never shows "waiting".

## 0.18.3 - 2026-10-31
- **Assign Bank/Order**: a **Clear order** button empties all the order boxes so a wrong order can be typed again (nothing changes in Matchplay until Save).

## 0.18.2 - 2026-10-31
- **Assign Bank/Order**: type a number and press Tab to go to the next player (Shift+Tab back). A box's list only shows the numbers still free. The bank dropdown shows each bank's games ("Bank 2 – Aztec, Cinema, Dune"), and the chosen bank's games are listed under it, one per row in bold.

## 0.18.1 - 2026-10-31
- **Assign Bank/Order** order boxes: click a box for a 1-2-3-4 list, or just type the number (only 1…N is accepted, and it replaces what was there). The player gets that number and the others shift to make room (A=1 B=2 C=3 D=4, A types 4 → A=4 D=3 C=2 B=1). Once all but one have a number, the last fills itself. Clicking away keeps the number.

## 0.18.0 - 2026-10-31
- **Assign Bank/Order** (bank events, e.g. finals with Arena banks (manual)): the group button opens one window - the bank as a dropdown (Random bank; banks other groups already have this round are greyed out) and the play order typed as 1, 2, 3, 4 next to each player (leave empty to keep Matchplay's order). Save assigns the bank and sets the order (Matchplay's Change player order). The button goes away once the group has its bank (it used to turn into "Change bank" and open the Actions menu).
- **Optional ties** open the same window as cut-line ties (IFPA draw + vote / Random game) - only the grey Optional tag differs - and show "Tiebreaker in progress: <game>" in Finals standings while being played.
- **One Save button** when entering tiebreaker results: places still empty = closes and keeps what you entered; all filled in = saves as before ("Cancel (results kept)" is gone).
- The "Assign arenas by game time" button no longer shows in bank events unless their default is game time.

## 0.17.1 - 2026-10-31
- Fixed: a round started on a phone was "left as it is (scores already entered)" even though nobody had played - Matchplay lists an unplayed game's finishing places as empty slots, which were counted as scores. Now only a filled-in place, a completed game or a suggestion counts.
- **Assign arenas by game time** button on the Matches tab (newest open round): the same as the automatic redo, as a fallback. Games with a score are never changed; asks first if some games already have arenas.

## 0.17.0 - 2026-10-31
- **New rounds use** (Matches tab): pick each tournament's default - Any category (game time), Any category, EM / SS / DMD, labels A-E, Banks, or Don't draw arenas. The Start next round window opens with it, and Auto close/start uses it.
- **Rounds started on a phone** (or another device) with something different are redone with the default within seconds - game time: every game gets its arena in place; a category: Matchplay's round Actions → Clear all arenas + Assign arenas with that category; banks: Assign banks. Only while nobody has entered or suggested a score and the round is under 10 minutes old; otherwise it's left alone with a note. Rounds started from this computer are never redone.
- **Real-time updates**: Matchplay's (experimental) real-time events. Open tournament pages update within a second or two of a change (new round, scores from phones, arena changes) instead of every 15 s; with no tab open, the background watcher listens to every in-progress tournament you run and acts within seconds (30 s check as a fallback).
- **Quick test setup fixes**: waits for Matchplay's Add players / Add arenas lists to load before deciding they're empty (the "No arenas in your Existing arenas list" error). A task that stops part way now refreshes the page so what it already did shows (the 42 players).

## 0.16.0 - 2026-10-31
- **Quick test setup**: on Matchplay's Create new tournament page, picking **Test tournament** shows Players / Arenas / Arena mix (remembered). After Create tournament the extension adds that many of your existing players (random) - any shortfall as "Test Player N" (made once, reused next time) - and that many of your existing arenas, spread over EM / SS / DMD or random. Only for a new Test tournament.
- **No more locked pages after an update**: a tab that was open while the extension was updated now lifts its cover and shows "TD Panel was updated - reload this page (F5) to carry on" (a running task continues after the reload). This was why Delete test tournaments looked stuck.
- **Finals eligibility window**: the cut boxes line up, the grey notes are gone, and "must be bigger than the B cut" is only checked when you leave the box (or Enter / Apply) - not while you're typing.

## 0.15.1 - 2026-10-31
- **Even round lengths** with Any category (game time): each round takes its share of each era (long modern games spread over the night instead of bunched into every other round), and every group aims at the same length (a long game paired with a short one). Every game is still played equally (within 1). Simulated on "test new games" (43 games, 12 groups × 2, 8 rounds): Max est. went from 21/34/21/34/29/26/29/26 to 26-29 every round.
- The group **Est.** on the Matches tab says "(era guess)" when none of its games has a measured time yet.

## 0.15.0 - 2026-10-31
- **On/off switch** in the toolbar button (where the API token goes): off = nothing on Matchplay's pages and no automatic options, in every tab at once; the icon shows OFF. Settings are kept. A task already running finishes first.
- **Matches tab timers**: each group shows **Est. 34 min** (its games' estimated times added up, worked out once when the round starts and never changed) plus its time so far; over the estimate turns amber. Each game shows a live ⏱ timer from when it really started (waiting until the group / machine is free), stopping at its final time ✓ when done.
- **Stats → Rounds**: a **Max est.** column next to Duration - the longest group estimate of each round (Total and Average too). Rounds from before this version get theirs worked out once, then kept.
- **Any category (game time)**: a forced repeat is never a game the player had in the round just before (only if nothing else is free, with a note); otherwise the repeat they played longest ago. Moving games off a down machine follows the same rule.
- **Bank building** no longer remembers which games shared a bank before (left over from per-round banks).
- **Ties to break before finals** lists only ties that matter; optional ties keep their grey "tied · optional" tags in the finals standings.

## 0.14.0 - 2026-10-31
- **Stats → Plays** (new sub-tab next to Rounds / Arenas / Players / Points/round): who played which game and how many times - one row per player, one column per game, plus Total, Different and Repeats. Click any column to sort (again to reverse). 2+ plays shaded; hover a number for the rounds. Filters: round, completed games only, active players only, count tiebreakers.
- **Last round**: with a set number of rounds, Auto close/start stops after the last one ("Round 6 of 6 done. Complete the tournament on the Overview when you're ready") and never completes the tournament. A round Matchplay already closed itself counts as done instead of an error.
- **Finals standings**: a tie that matters and isn't broken shares one seed (A7-T for all of them); a player in a cut-off tie is listed once, in that finals, with one line in the next finals for "whoever loses the A cut-off tie" (no more listing them twice).
- **Optional ties**: ties that don't change the finals can be broken too - listed under "Optional ties" with a grey **Break tie (optional)** button (grey "tied · optional" tags on the finals standings, a grey note on the Resolve ties page). Ties that matter keep the strong buttons.
- **Finals eligibility**: a **C cut** is always offered (and B), even before Matchplay has that cut line.
- **IFPA draw + vote**: each drawn game has a **Change…** list (that era's games first, then the rest; disabled machines left out), ✕ to leave one out, **+ Add a game…**, and **Set my own games** to skip the draw. The result notes "games set by the TD".
- **Tiebreaker results** use the same layout as Matchplay's Results window: "Results for <game>", 1st / 2nd / 3rd… circles, tap names or circles, the last place fills itself, Save.

## 0.13.0 - 2026-10-31
- **Any category (game time)**: a new choice in Matchplay's **Start next round → Limit arenas to…**. The round starts without Matchplay drawing arenas, then the extension gives every game its arena straight away (and publishes the round if "Publish round immediately" was ticked). Rules, most important first: no machine used by two groups at the same time (from each game's estimated time and its place in the group's order), nobody plays a game twice in a round, every game played equally across the night, groups finish at about the same time, eras mixed. A game a player already played is a last resort; when it can't be avoided it goes to the player with the fewest repeats so far. The choice is remembered per tournament and works with Auto close/start (and the background window). Separate from Assign banks, which stays.
- **Banks are built once**, like finals: the qualifying **Rebuild banks every round** option is gone, and banks lock when the event starts.
- **A machine goes down** (Deactivate on the Arenas tab): every bank holding it gets a replacement automatically - a working game not already in that bank, close in game time, same era if possible, in the fewest banks; placed so it isn't busy in another bank at that time. Only those banks change. Games of the current round still waiting on it move to the replacement. When it works again, the Banks tab offers **Put it back in its banks** (never on its own).

## 0.12.0 - 2026-10-31
- Renamed to **TD Panel for Match Play**. Published on GitHub.
- **Update available** notice: the extension checks GitHub Releases (at most every 6 hours) and the toolbar button
  and tournament pages link to the new version, with how to update.

## 0.11.2
- Updates never spin forever: each step has a time limit (2.5 min) and stops with where it was; the helper sends a heartbeat during long waits, so a slow Matchplay isn't mistaken for a stuck helper; if nothing happens for a minute the update stops with a message.
- **Update stopped** banners now also show on the page you started from (e.g. the Organized page), with **Details** (the step-by-step log).
- Deleting shows each sub-step in the progress card (Opening More…, Matchplay's delete window, deleting, checking).

## 0.11.1
- **Delete test tournaments now deletes**: it clicks Matchplay's **Delete tournament permanently** (0.11.0 looked for a button called just "Delete" and cancelled each one). Each delete is counted only when Matchplay says "Tournament deleted" and the tournament is gone from the API.
- A result card on the Organized page after a run: Deleted / Skipped / Failed, each tournament with the reason, **Retry** for failed ones, Dismiss.
- A task can carry on from any page (e.g. after Matchplay moves to your tournament list).

## 0.11.0
- **Toolbar button**: your events - each qualifying with its A/B/C finals underneath (planned finals too), status, current round, an **Auto** tag, and Overview · Matches · Players · Standings links (switches to the tab if it's open). The icon shows how many are in progress. Token box with **Create an API token ↗**.
- **Works with no tab open**: while Chrome is open, the extension checks your in-progress tournaments about once a minute. One with an automatic option on that needs something (a round started on a phone needs banks, a finished round to close/start) and has no tab open is opened in its own minimized window, handled there, and closed; a Chrome notification says what happened (an error leaves the window open with Retry). An open tab in the background keeps checking every 30 s. The header chip says **Watching for new rounds** when this is armed. Needs Chrome running (on Windows: Settings → System → Continue running background apps) and the PC awake. New permissions: alarms, notifications.
- **Finals check-in**: tick several players, then **Confirm** (a bar sticks to the top: "3 changes: check in … · Clear / Confirm"). Waiting ticks show "Will check in" and are saved: other tabs, pages, reloads keep them; a reminder shows on the event's other pages. Ticks Matchplay already matches drop off.
- **Bracket ties**: Matchplay adds its own tiebreaker game when a bracket group ends tied. Its card is labelled ("Tiebreaker · Group 1 · Final · for 1st/2nd"); **Pick tiebreaker game** (IFPA draw + vote, or random) sets that game as its arena; the group's note follows it (playing / done with the order). The extension's own record is only a fallback when Matchplay adds no game. Auto close waits for it.
- **Test tournaments**: Fill random results also fills tiebreaker games (a random arena first) and reads the round fresh, so its count matches the page. **Organized page → Delete test tournaments**: lists only Test tournaments you organize, untick to keep, type DELETE; finals are deleted before their qualifying, each one re-checked first.
- **Submit to IFPA** is one page: checks, results (Copy), meaningful games, notes (Copy), what to do at IFPA, with **Submit results at IFPA ↗** (ifpapinball.com/tournaments/manage/) and **Done** in the header. The Overview note links there too.
- **Bank preview**: the replacement list is a wide popover with full game names (details on a second line); long names wrap in the bank cards.
- Fixed: a cut line named just "FINALS CUTOFF" was read as an "F" division, so its tie didn't show in the A list. A forced re-read (after a change) now always gets the open round's games fresh from the API.

## 0.10.0
- **No page reloads**: after a change, Matchplay fetches the tournament again in place (its Refresh button, or a quick in-app hop behind a still copy of the screen). Tasks that move between tournaments switch inside Matchplay's app too.
- **Live sync**: the extension checks the API every 15 s; when something changed (a score from a phone, an approval, a new round, players), Matchplay's page updates by itself, unless you're busy with it (a dialog open, typing, clicked in the last few seconds).
- **No sidebar**: a status chip next to the tournament name (round, active games, pending approvals); toasts for messages and the auto-round countdown (fixed 10 s, Cancel). API token: first-run box on the page, or the toolbar button (which also clears saved data). Label colors are fixed (B rose, C orange, D purple). One page watcher replaces the old polling timers; Matchplay's Logs are read only on the Arenas and Banks tabs.
- **Finals check-in**:
  - the status changes the moment the task finishes (no wait for the API), and this finals' players are re-read first
  - capped at the finals' bracket size (else its cut line): once full, unticked boxes grey out with "A Finals is full (8 of 8). Untick a player to check someone else in."; more than full says "9 of 8 active: take one out"
  - a loading card while players load; first visits use the saved data of the other tournaments in the set
  - once a finals has started, check-in is locked with a note saying to use Matchplay's Activate / Deactivate
- **Banks**:
  - finals: no "Rebuild banks every round"; once the finals has started, Refresh / Add are locked ("Finals started: banks are locked")
  - every preview (Generate / Refresh / Add) shows the most optimized arrangement first, scored on bank times, eras, repeats and machines shared between banks; Another arrangement = next best
  - click any game in the preview to change it: replacements best first (type, average time, swaps with which bank, ⚠); picks are pinned 📌, kept by Another arrangement; Clear my changes
  - Matches tab: an **Assign bank** / **Change bank** button next to each group's name opens Matchplay's own Assign bank dialog; the status line counts only groups still without a bank
- **Ties**:
  - Finals standings (eligibility applied): the whole tie at a cut-off shows in that division (e.g. 3 tied for 1 spot), then the cut line; a lower division whose list depends on it says "May change: depends on the A cut-off tie (…)" and marks players "(if they lose that tie)"
  - a lower division's tie window says "Break the A cut-off tie first" with a link to it
  - tied players who can't play the division a tie decides (ineligible, or not in it) are greyed and don't play; they go after the others in Matchplay's order. Lower-division cut-line ties count eligible players only
  - tie window options are full-width cards; the window scrolls inside, so buttons stay on screen
  - bracket finals: every tie in a group is listed (e.g. tied for 1st and for 3rd); **Break tie** plays a tiebreaker (IFPA draw + vote or random game) and records it; the result shows by the group and Submit to IFPA uses it
- Fixed: Matchplay's game drawer close button was under the extension's strip (the strip is gone; the progress card keeps clear of drawers).

## 0.9.0
- **Changes run in a hidden helper frame**: Matchplay's pages are worked on out of sight while you keep using your tab. A small "Updating Matchplay…" card shows progress, with **Show me** and **Stop**; tables on the page being changed are greyed until it's done, then the page refreshes in place. If the helper stops responding for 25 s, it falls back to the frozen-screen cover.
- **Rebuild banks every round** (Banks tab) and **Assign banks · Automatic** (Matches tab) can both be on. Auto close/start: close the round → rebuild banks (if on) → start the next round (unpublished when Automatic assign is on) → assign banks → publish.
- **Matches tab** status: "N groups in Round X need a bank", "All N groups have banks", or "No banks yet". The per-group "x of y new" line is gone.
- **Ties that don't matter** show plain "tied" text on the Finals standings table (no color, no "Other ties" list). Matchplay's Ties column ("-" / "Manual") is hidden. Click a decimal points value to see how that tie was resolved.
- **Finals check-in**:
  - columns In / Seed / Name / Status, with "Checking in…" showing right away
  - 3 backups, then **Show more (N)** / **Show less**
  - a player checked in to a higher division drops off the lower division's list and everyone moves up; you're asked first if they're already checked in lower down
  - seeds are only set when the finals uses manual seeding (fixes "Couldn't find 'Update seeds'")
- **Loads with the page**: the last data for each tournament is kept, so the extension's parts show together with Matchplay's instead of a moment later.

## 0.8.1
- Settings save safely: each save changes only that setting, so another open tab of the same tournament can't put an old value back; changes show in every open tab right away.
- With **Rebuild banks every round** on, the Matches tab shows a note instead of the Automatic checkbox (it can't switch Rebuild off any more).
- The eligibility window reopens after **Load / Reload IFPA ranks**, with your cuts kept.

## 0.8
- **Ties**: only ties that change the finals are flagged - a cut line (who makes A/B/C, incl. eligibility), a bye line (from each finals' bracket size) or a game-pick line (top seed in each group picks). Others are listed under "Other ties". Resolved ties never show. The **Unresolved tie** tags are on the *Finals standings (eligibility applied)* table; clicking one opens one window: why it matters, who's tied (points, IFPA rank, head-to-head) and how to resolve it (cut lines: IFPA draw + vote or random game; byes/picks: head-to-head then IFPA rank, or play a game).
- **Eligibility** (qualifying Players tab): **Add eligibility** - a B cut, then **+ Add another cut** for C, D… (as many as Matchplay's finals cut lines). Labels say what a player can't play: "B/C Ineligible", "C Ineligible"; eligible everywhere = no label. Only A finals = nothing needed. Other labels are kept.
- **Finals Arenas tab**: **Copy N arenas from <qualifying>** (Matchplay's own "Add from qualifying" can show "Unknown · 0 arenas").
- **Finals check-in** shows even before any players are added.
- **Rebuild banks every round** is on the Banks tab. With Auto close/start on: close the round → rebuild banks → start the next round unpublished → assign a bank to each group → publish. Only one automatic bank option can be on (this, or Matches → Assign banks · Automatic).
- **Assign banks** never gives a bank to two groups while free banks are left; banks already used this round (also by hand) and groups that already have a bank are skipped.
- **Faster**: fixed pauses replaced by "wait until Matchplay is done" checks (a 3-bank Refresh went from about 18 s to 6 s in testing). Matchplay's page is refreshed before the frozen screen lifts, and you're put back where you were scrolled.
- Rounds are always read oldest first (Matchplay sends newest first) - this fixes auto close/start not firing. Tournament details reload when you switch tabs and when Matchplay says a round/tournament started.

## 0.1.0 – 0.7.x
Earlier versions (0.1.0 to 0.7.3): the first TD panel, finals divisions and eligibility, IFPA ranks, check-in, tie
alerts, game timers, Bank Builder on Match Play's Banks tab, Submit to IFPA, auto close/start round. Their zips are
attached to the matching releases.
