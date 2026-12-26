# 55. The UI red-teamed by a performer and a researcher (asked 2026-12-05)

*Asked 2026-12-05: "really dig through the whole UI and red team it. There are still some
weird things about it. Go deep." Walked as a liquid light show performer (live, in the dark,
hands busy) and as a UX researcher, after §49's twelve items had all shipped. The web desk at
1440×900, 1280×800, 1024×768 and 900×700, the phone layout and the phone remote at 390×844 and
the Live Show panel were driven in Playwright on main at c2ec910 (software WebGPU in a cloud
session); the Electron and native Mac apps, the tier locks, the first run and the assistant
were read in the code, and those items say "verify on the Mac" where a claim was not seen
running. The screenshots and the ranked page are in the owner's project files
(`ui-redteam-2026-12-05/`).*

**How it is ranked.** Severity on Nielsen's scale (4 can stop a show or lose a buyer, 1
cosmetic), squared so that one show-stopper outranks several nuisances, times how often it
bites (3 every show or every new visitor, 2 some shows, 1 rare), divided by effort (S 1, M 2,
L 3). The score is in each item's brackets. Each item names its lane: **Antigravity** for desk
and phone work with a clear pass mark, **Claude** for the Mac apps, checks, the engine and
anything near the store, the sign-in or the licence. A fix ships its phone version in the same
PR, as every item does.

**What §49 left half done** (read 2026-12-05, so not reopened as new items but carried into
55-13, 55-14, 55-3 and 55-24): 49b's Rides footer now fits at 1440 and 1280, but labels still
truncate and the deck still runs off the right edge; 49d's renames landed, yet the sound
sources and "Light show" still differ between desk and phone; 49h's phone sheets reach every
feature, but the Looks sheet now opens on nine controls before the first look; 49i's floor
holds on what `npm run readable` walks, and the phone's clean-screen hint (11 px, 60%, cut off
at both ends) is a state it does not reach. 49a, 49c, 49e, 49f, 49g, 49j and 49l read as
shipped. 49k's Mac menus were not seen running.

**Already decided by the owner, not reopened:** no Close-up button, one kind of control per
panel and Source None when the web app opens. On 2026-12-05 the owner chose all three of this
section's direction changes: 55-10 (a labelled Send to wall in Preview, reversing 2026-10-29),
55-33 (a starter desk) and 55-34 (play before the sign-in, reversing 2026-10-11's free site
behind a sign-in).

**Where the items sit in the plan's order** (the owner, 2026-12-05: "added to the plan in
reasonable places so they can be picked up as relevant", not as a block at the front). Each
id is named beside the work it belongs with, in PLAN.md's "Next in" and "The order from here",
and the section it touches points here: show safety in stage R (§54r), the Mac apps in stage M
(§54n), the first visit beside 54i-10, the tier locks and the assistant in stage L, and the
desk and phone polish in the line that runs beside the stages, taken by whichever thread or
Antigravity job next touches that desk or phone file. The full text stays in this file.

## Show safety and what the performer sees (ranked)

- **55-3b** (S, open): Update `scripts/phone.mjs:799,825` to open `phone-look-controls-toggle` before reading `phone-ben-day` and `phone-projector-focus`, and add a 390×844 pass-mark line checking that the first look chip sits inside the first screen of `phone-sheet-looks`.
- **55-4a** (S, open): add a permanent check line for `55-4` asserting the desk's three-line `desk-plate-hint` on first visit (gone at first canvas stroke and on reload) and the visible `No sound · pick a source` header chip opening Sound (`docs/plan/needs/55-4a-deskintro-check.md`).
  - 2026-12-22, #1937: already shipped in `#1706` (`scripts/deskreachDeck.mjs:180-266`), which deleted `docs/plan/needs/55-4a-deskintro-check.md`; `docs/plan/55-ui-red-team.md` still lists it open.
  - 2026-12-22, #2006: already shipped in `#1706` (`scripts/deskreachDeck.mjs:180-266`), which deleted `docs/plan/needs/55-4a-deskintro-check.md`; `docs/plan/55-ui-red-team.md` still lists it open.
  - 2026-12-22, #2097: already shipped in `#1706` (`scripts/deskreachDeck.mjs:180-266`), which deleted `docs/plan/needs/55-4a-deskintro-check.md`; `docs/plan/55-ui-red-team.md` still lists it open.
  - 2026-12-22, #2332: already shipped in `#1706` (`scripts/deskreachDeck.mjs:180-266`), which deleted `docs/plan/needs/55-4a-deskintro-check.md`; `docs/plan/55-ui-red-team.md` still lists it open.
  - 2026-12-24, #2332: the desk hint's line is in `scripts/deskreachDeck.mjs` (run by `npm run deskreach`): drawn inside the preview, gone at the first press, drawn again on starts 2 and 3, gone on the 4th.
  - 2026-12-22, #2035: already shipped in `#1706` (`scripts/deskreachDeck.mjs:180-266`), which deleted `docs/plan/needs/55-4a-deskintro-check.md`; `docs/plan/55-ui-red-team.md` still lists it open.
  - 2026-12-24, #2125: the desk hint's line is in `scripts/deskreachDeck.mjs` (run by `npm run deskreach`): drawn inside the preview, gone at the first press, drawn again on starts 2 and 3, gone on the 4th.
- **55-6** *(S, Claude; 18)* *No upgrade card over the desk during a show.* The run-locally
  card rises over the desk when the frame governor steps down, for any tier below Pro on the
  hosted site (`RunLocallyCard.tsx:46-48`, mounted at `App.tsx:2562`). That is mid-set, the
  moment the performer is busiest, and its pitch is wrong for the case it fires on: a slow GPU
  does not get faster with the Pro grid. Its own type is 10 px capitals (49i-guard-3 lists it).
  **Fix:** hold it until the set ends (no stroke, cue or Go for five minutes) or show it only
  on the next open, and say "this machine is stepping down to hold the frame rate; the Mac app
  runs it faster". The tier gates' check (`npm run tiers`) gains a line that it
  never draws while a look is live within the last five minutes.
- **55-7** *(S, Claude; 18)* *WebGPU is asked before the sign-in, not after.* Neither
  `Landing.tsx` nor `SignInScreen.tsx` tests `navigator.gpu`: a visitor on Firefox for the Mac
  or an old Safari makes an account and then meets "ChromaGlass needs WebGPU". **Fix:** the
  landing page's Play asks for an adapter first and shows the browser list before the sign-in;
  `npm run signin` gains the line.
- **55-9** *(S, Claude; 16)* *Quitting asks while the show is out.* Closing the show window
  quits either app (`desktop/main.js:1089-1103`; `mac/…/ShowWindow.swift:313-321` exits), so
  ⌘W or ⌘Q ends a stream, a recording and the wall with no question. **Fix:** a confirm only
  while live, recording, on a wall or sending NDI, naming what will stop; `npm run desktop`
  gains the line, and the native app's own test the same.
- **55-11b** (S, open): Update `scripts/qa.mjs:2012` to toggle `set-edit` before clicking `cue-remove-*`, remove the at-rest hover-reveal `MUSTS` entry at `scripts/readable.mjs:494-497` (since `55-11` moves `cue-remove-*` to edit mode and `55-38` folds `perform-saved-list` by default), and add assertions for `set-edit`, `data-fade-progress` ring fill on double-click, and `Back` restoring the previous cue.
## The Mac apps (read in the code; verify on the Mac)

- **55-17** *(M, Claude; 9)* *Pick the wall's screen, and confirm a new one.* Auto sends
  the show to the first external screen with no click (`useProjector.ts:53-57,136-141`; native
  `Screens.swift:132-135`), so a desk monitor, a Sidecar iPad or an AirPlay screen can take the
  show. **Fix:** Show → Send to Display ▸ listing the screens in both apps, and a confirm the
  first time a screen the app has not seen is chosen. `npm run desktop` gains the menu line.
- **55-18** *(S, Claude; 9)* *A take that cannot be saved says so.* The native app's save
  failure goes to the log only (`Saver.swift:26-28,45-49`); Electron has no download handler,
  so a stopped recording may raise a Save dialog over the desk (verify on the Mac). **Fix:** save
  to a known folder in both apps and report a failure on the desk. (Writing the take to disk as
  it goes is 13-recmem, already in "Next in".)
- **55-19** *(S, Claude; 9)* *An update never installs at the next quit unasked.* A
  downloaded update installs on quit even with automatic updates off (`desktop/updates.js:181`),
  so quitting after soundcheck opens an untried version at the gig; Restart to Update asks only
  with a projector open or a stream live (`desktop/main.js:631-636`), not while recording, on
  NDI or with a TV linked. **Fix:** ask at quit ("install now, or keep this version for
  tonight"), and count recording, NDI and TVs as a show. `npm run updates` gains both lines.
- **55-20a** (S, open): "Rebuilding the plate…" is still a developer's caption. While the ladder runs, and for two more minutes after a Try again with the GPU still gone, the performer sees the old caption and no count of how long is left. The mid-show page could come back at once on a retry that fails its first ask, or the caption could say "trying again, about two minutes". [S]

- **55-20b** (S, open): A first load whose GPU request times out (10 s, `src/gpu/device.ts`) gets the first-run page with no ladder. A performer who reloads onto a GPU that is still coming back is told about browsers. The stored crash log knows the load before drew; the page could use that. [S]

- **55-20c** (S, open): `isComeback` takes any `recovery`-source line, and `standBy()` (`engine/start.ts`) writes two of them ("the stand-by card on…", "…off: the plate held"). Both follow a new device today, so the words are not wrong, but a stand-by line written at any other time would turn the chip to "recovered". A level or a tag on the real comeback line would close it; no check covers it. [S]

- **55-20e** (S, open): `crash.mjs` reads two lines red, not skipped, with no WebGPU at all: "a line said where the engine runs… lands in the page's log, with the engine's snapshot" (the snapshot's engine is "none") and "it names the engine's GPU, wherever the engine runs" (null). Before and after this change alike. On the Mac they have an engine and pass; in a cloud session they are a standing red that a reader has to know to ignore. They want a skip with the reason, as their neighbours have. [S, checks]

- **55-20f** (S, open): `crash.mjs` cannot run whole on software WebGPU that presents. A frame takes about three seconds there, the panel-fault lines' 5 s waits and the recovery's 15 s wait time out, and one timeout is uncaught and ends the run. Its `'the plate draws'` gate is also Mac-only, so with `PW_PRESENT=1` a plate that never draws skips the old device-loss sections where the new ones fail by name. [M, checks]
  - 2026-12-26, #2390: (2026-12-26, no code changed): blocked on the check-authoring lane (`AGENTS.md`, `docs/handoff.md`, and `feed-COMMON.txt` keep writing and changing checks with Claude Code, and `55-20f` at `docs/plan/55-ui-red-team.md:99` touches only `scripts/crash.mjs`, registered in `scripts/checks.json:9188-9224` as `"The black box"` and `"The black box with the engine in its worker"`, with no `src/` change). Still open on `origin/main` (`6343bede8`), untouched by #2246, #2254, and #2352: line 154 gates `'the plate draws'` on `black || process.platform === 'darwin'` rather than `mustDraw` (line 695: `darwin` or `PW_WEBGPU && PW_PRESENT`), while lines 212/228/229 (`5000` ms panel-fault waits, caught), line 281 (`15_000` ms recovery wait, caught), and unguarded `waitForFunction`/`click` waits (`130`, `529`, `536`, `544`, `563`, `733`, `770`, `854`) still stand. Cleared by Claude Code adjusting `scripts/crash.mjs`'s waits, handling the uncaught timeout, and aligning line 154 with `mustDraw` (with `check-skeptic` control runs); real-GPU Mac readings for `55-20` remain tracked in `docs/plan/needs/55-20-crash-mac.md`.

- **55-20g** (S, open): The report has no picture on a slow plate. Its screenshot gets two seconds; at one frame in three seconds it is always null (fourteen reports over 108 s, none with a picture). A report from a machine that is crawling, which is when one is sent, carries no frame. [S]
- **55-21** *(M, Claude guard; 9)* *Tier locks from one table.* Prices are typed in about 14
  places (`Landing.tsx`, `AccountSheet.tsx:436-463`, `AppLicenceGate.tsx:319,328`,
  `RunLocallyCard.tsx:107`, `MoirePackBuy.tsx`, `TierLock.tsx:45` and the static pages); a
  Pro-only lock (mapping, own liquids) offers Home first at equal weight
  (`AccountSheet.tsx:443-466`); the Pro card lists four features where the landing page lists
  nine; the licence screen says "Sign in or enter your license key" and offers only the key
  (`LicenseGate.tsx:49`); the lock buttons read five ways ("See unlock options →", "Unlock…",
  "Get Pro", "Upgrade to Pro", "Get Home or Pro →"). **Fix:** one price and feature table beside
  the checkout links, built into every card; a Pro-only lock shows Pro only; one button wording
  with its price. Lands with or after 54p-1's store move, so the links change once.
  `npm run tiers` gains the lines.
- **55-22** *(M, Claude; 8)* *Unplugging the projector in Electron leaves the desk in
  view.* Nothing in `desktop/` listens for a display going away, so macOS moves the full-screen
  projector over the desk; the native app parks it in a corner (`Projectors.swift:228-243`).
  **Fix:** port the parking to `screen.on('display-removed')`; `npm run desktop` gains the line
  where its display stub allows.
  - 2026-12-19, #1794: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-19, #1792: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-19, #1822: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-19, #1937: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-19, #2006: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-19, #2097: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-24, #2097: Electron only (the desk stays in view when the projector is unplugged). With the   shows on the native app its reading moves to 54r-0e; it leaves the set with the groups   below.
  - 2026-12-19, #2332: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-24, #2332: Electron only (the desk stays in view when the projector is unplugged). With the   shows on the native app its reading moves to 54r-0e; it leaves the set with the groups   below.
  - 2026-12-19, #2035: Electron-only; stays in S until the 12-30 rehearsal, then leaves the set.
  - 2026-12-24, #2089: Electron only (the desk stays in view when the projector is unplugged). With the   shows on the native app its reading moves to 54r-0e; it leaves the set with the groups   below.
- **55-23** *(M, Claude; 8)* *The native app keeps the plate up when its helper fails.*
  After five failed restarts of the show server it shows a modal and quits
  (`AppDelegate.swift:55-57,86-97`); a crashed page reloads silently, closing the Metal wall
  and leaving the stream helper running (`ShowWindow.swift:227-231,392-398`). **Fix:** a banner
  and continued retries instead of quitting; a "Show reloaded" line, and the stream ended or
  reattached on a reload. Native tests gain both.

## Smaller, all surfaces

- **55-25b** the Blackout checks read the app's side of the gain (the dimmer setting kept, the chip, the `capBlackout` multiply in `src/app/useWallLook.ts`), not the plate's: no check hook reads the dimmer the plate actually draws with during a blackout. A hook that reports the plate's effective dimmer, and a `layout` line that it reads 0 while the chip shows and the saved value after lights-up, would close it (owed, not this PR's territory).
- **55-26a** (S, open): `npm run readable` on the MacBook Pro: after the two self-test lines, `reset()`
  (`scripts/readable.mjs:372`, from `walkClosed` at :261 and :377) times out at 60 s waiting for
  `getByTestId('perform-desk')` to be visible after the reload. Seen only with the screen locked;
  take it unlocked before treating it as a bug in readable's reload.
- **55-28** *(M, Claude; 4.5)* *The performer sees the assistant.* An assistant's changes
  arrive like a phone's, with no attribution (`app/useRemote.ts:734-737`), and only it can undo
  them (`server/assistant.js:409-440`). **Fix:** an "Assistant" pill while one is connected,
  a toast naming each change it makes, and an Undo for its last change on the desk. §44's
  `npm run assistant` check gains the lines.
- **55-29** *(S, Claude guard; 4)* *The moiré trial fades out, and a locked look is locked
  everywhere.* "Try for 60 s" ends in a one-frame cut on the wall (`hooks/useMoirePreview.ts:28,33`);
  pack-locked looks are locked in the Looks grid but play from Cues, Go and ⌘K
  (`app/useLookFades.ts:263-284`). **Fix:** a two-second fade at the trial's end, and the tier
  gates read once in `cueLook`. `npm run tiers` gains both lines.
- **55-30** *(S, Claude; 4)* *The Mac permission prompts say what is true.* The microphone
  prompts promise the sound is "never recorded or sent anywhere"
  (`desktop/electron-builder.config.cjs:103-104`, native `Info.plist:315,319`), while Record and
  Live carry it; Electron's system audio raises macOS's screen-recording prompt with no warning,
  and a refusal gives silence with no message (`desktop/main.js:330-353`). **Fix:** "analysed on
  this Mac; a recording or a stream carries it only when you start one", the same words in both
  apps, and "System audio was refused" on the desk. `npm run desktop` reads the strings.
- **55-32** *(S, Claude; 1)* *A Help menu in both Mac apps.* Neither app has one, so the
  shortcut sheet (?) and the guide have no menu route; the native Show Server Details opens a
  new panel on every press (`ShowHost.swift:184-203`). **Fix:** Help → Keyboard Shortcuts and
  Help → Guide in both; one Server Details panel. `npm run desktop` gains the line.

## Where the controls sit (seen on the Mac, 2026-12-05)

*Asked 2026-12-05: "use the actual Mac and look at controls spatially and how they're
organized." The Electron app was driven on the always-on Mac at 1440×833 through each tab
(Perform, Sequence, Setup and a tab of the owner's own), the deck scrolled and folded. The app
was one release behind (an update to 1.3.2199 was waiting), so every item below was read again
in main's code before it was written, and the file and line are main's. The phone has its own
layout and no deck, so none of these owes a phone half. Screenshots: `ui-redteam-2026-12-05/mac/`
in the owner's project files.*

What a performer's hand needs from a desk is places that do not change: the same control under
the same spot on every tab, the show's actions in one group, and what is used during the show
nearest the plate. The desk mostly keeps Cues as its one anchor and lets everything else drift.

- **55-38b** (S, open): Update `scripts/saves.mjs:207-230` to open `perform-saved-toggle` before reading `perform-saved-*` on Sequence (where Cues sits in `left`), and add a `1440×833` check line verifying saved looks defaults folded in a side column, remembers the toggle choice, and keeps at least six cues in view with saved looks present.
- **55-42** *(S, Antigravity; 8)* *Scrolling the deck and folding it are not neighbours.* At
  the deck's right edge "Scroll deck right" and "Fold the deck" are two 28 px columns side by
  side (`Desk.tsx:663-672`); aiming at the arrow on the Mac folded the whole deck away.
  **Fix:** folding goes to a grab bar on the edge between plate and deck (drag to size it,
  click to fold), and the arrow keeps the deck's full height to itself.
- **55-44b** (S, Claude, open): the home ghosts measure "away" against the
  shipped Perform (`homeGhostsForLayout` and `snapToPerformHome` default to it),
  while a new tab now copies the owner's live Perform. A tab made from an edited
  Perform therefore shows ghosts for panels it holds where the owner put them.
  Passing the live Perform to the ghosts changes DeskProps between the app and
  the desks, so it waits for the owner's word on that export.

- **55-44c** (S, Claude, open): `npm run layout` is red on main at 4644a63 on two
  lines not touched here ("zoomed in on perform/sequence at 1024, the zoom chip
  sits on the plate", chip 192 px below the plate), and `npm run phone` on
  "portrait: the plate … keeps 67%" (66%) and a 60 s tap timeout. Same reds on
  this branch; worth a thread if no other has them.
- **55-46** *(M, Claude; 13-native-touch)* *Controls a fingertip can hit on the touch-screen
  Mac.* The owner's 14-inch MacBook Pro takes touch on its screen (13-native-touch), and the
  desks were sized for a mouse pointer: a fingertip's contact is about 7 to 10 mm across, and
  Apple's floor for a touch target is 44 points. Asked by the owner 2026-12-08. **Fix:** every
  control on every desk tab measured in points at the owner's window size (`layoutProbe`), each
  under 44 given a hit area of 44 without moving its neighbours where it can, or a larger drawn
  size where it cannot; nothing for a mouse gets worse. Pass mark: a check names every control
  under 44 points on the native app's desks, and the list is empty or written down as owed.

## Chosen on 2026-12-05, and what is parked

- **55-33** *(M, Antigravity)* *A starter desk on the first visit.* 205 controls in 12 panels on
  a new visitor's first screen is a visual search problem before it is a learning problem.
  Chosen by the owner on 2026-12-05. **Fix:** a Starter tab in `deskTabs.ts` (Cues, Tools, Dyes
  and five Rides: Dimmer, Speed, Turbulence, Beat Squeeze, Plate Rock; about 40 controls) that a
  first visit opens on, grown with "+ Panel", the full Perform tab one press away and named
  beside it; a returning visitor's own tabs and last tab untouched. The phone already opens on
  its short layout, so it needs only the same five Rides first. Pass mark: a fresh profile at
  1440×900 lands on Starter with at most 45 visible controls (55-4's count), and a profile with
  saved tabs lands where it left off.
  *Audit on `origin/main` (`e5498ba4`, 2026-12-12; no code changed):* `DEFAULT_TABS` lives in
  `src/lib/deskTabs.ts:67-71` (`perform`, `sequence`, `setup`; `tabForStored(defaultTabs(), null)`
  returns `'perform'`). `DEFAULT_RIDES` in `src/lib/deskPins.ts:474-476` already puts the five
  rides first (`dimmer`, `globalSpeed`, `turbulenceScale`, `beatSqueeze`, `plateRock`, followed by
  `surfactantFlow`, `macroZoom`, `automateRate`), while the phone's short layout
  (`src/components/phone/PhonePlay.tsx:560-571`) renders six sliders (`globalSpeed`,
  `turbulenceScale`, `vorticityConfinement`, `surfactantFlow`, `macroZoom`, `automateRate`).
  Measured on `origin/main` (`e5498ba4`) at `1440×900` via Playwright (`button, input, select,
  [role="slider"]`, visible and enabled inside `[data-panel]`): a fresh profile lands on
  `perform` (`12` panels, `288` total / `228` body / `166` in-viewport visible controls: `cues`
  `62` (`57` body), `bottles` `23` (`18`), `rides` `18` (`13`), `dyes` `34` (`29` body / `32`
  viewport), `tools` `18` (`13`), `recipe` `7` (`2`), `macro` `6` (`1`), `physics` `6` (`1`),
  `squish` `6` (`1`), `camera` `7` (`2`), `film` `20` (`15`), `patches` `81` (`76`)), and a
  returning profile with saved `chromaglass-desk-tabs` and `chromaglass-desk-mode: 'setup'` lands
  on `setup` (`6` panels, `102` controls). Blocked on: (1) **Claude Code check ownership** —
  `scripts/desklayout.mjs:83-84,98-105,119-120,144,152,162,172,179,190` (in `shards.pr` `logic`
  and `npm run quick`) asserts `DEFAULT_TABS` is strictly `perform:Perform,sequence:Sequence,setup:Setup`
  and `tabForStored(defaultTabs(), null) === 'perform'`; `scripts/layout.mjs:172-174`,
  `scripts/readable.mjs:344`, `scripts/saves.mjs:103,106,180,246`, `scripts/deskreach.mjs:256,317,347`,
  and `scripts/qa.mjs:1213` open a fresh profile and require `perform-desk` (plus `Recipe` in
  `saves.mjs`, `>= 8` Rides and `Macro` in `deskreach.mjs`); and `scripts/phone.mjs:1223-1228,1332,1357`
  requires `PhonePlay`'s sheet to hold `['speed', 'turbulence', 'swirl', 'soap', 'zoom', 'evolve']`
  (`play-slider-soap` and `play-slider-swirl` by name) and fit on `390×844` without scrolling
  (on `origin/main` `e5498ba4`, `npm run phone` also failed `Play: a drag streaks — press` and
  threw at `scripts/phone.mjs:1548`); (2) **<= 45 control-count gap** — `CuesBody`
  (`DeskPanels.tsx:294-330`) renders 48 `LookChip` buttons plus set/fade/Go controls (`62` total /
  `57` body), `DyesBody` renders `34` (`29` body / `32` viewport), `ToolsBody` renders `18` (`13`
  body), and a 5-ride `RidesBody` renders `15` (`10` body), so `Cues + Tools + Dyes + 5 Rides`
  already totals `129` visible controls (`127` in viewport, `109` body) without collapsing or
  capping look chips/swatches (owner/Claude design call needed on Starter's target count vs chip
  folding).
- **55-34** *(S, Claude guard)* *Play before the sign-in.* Landing's "Play free" leads to "Sign
  in to enter the studio" (`main.tsx:357-375`), which the README's "no permission to show you
  what it is" contradicts. Chosen by the owner on 2026-12-05, reversing 2026-10-11's free site
  behind a sign-in (PLAN 7.5's accounts stay; only the order changes). **Fix:** "Play free" opens
  the desk for two minutes of play on the web with no account; the sign-in sheet then appears
  over the plate, and saving a look, the phone link and anything a tier gates ask for it at
  once. The licence and tier gates do not change: a visitor without an account is treated as
  Free. Pass mark: `npm run signin` passes both ways (fresh visitor reaches the plate
  without an account; save asks for sign-in), and `tierGates` reads the same.
- **55-35** *(L, parked)* *One phone surface.* The remote and the phone layout become one
  instrument (the phone layout's sheets driving the laptop when linked). Parked until 55-8 has
  aligned their words and buyers say the split matters.

- **55-2b**: the on-air slot at 1024 is a red box and dot without words; the owner's eyes on
  a real show whether that reads as on air from the plate (docs/plan/needs/55-2b-onair-eyes.md).

- **55-47e** (S, ag-ui): the plan asked 55-47c for the show controls within one frame as well as
  400 ms; `doherty` holds 400 ms only. A frame bar needs the Mac's real frame clock, and the
  cloud's software plate takes 59 ms where Metal takes a few.

- **55-13d** (S, Claude, open): fold `55-13c`'s four fixed places into `TARGET` in `scripts/readable.mjs` (and add soft hyphen `\u00ad` with per-character rect checks to `brokenWord` in `scripts/readable.mjs` so `55-47d`'s syllable-broken phone pad captions pass), wire `npm run clippedcuts` into `scripts/checks.json` if desired, and address the two newer non-target cuts `readable.mjs` noted on `main` (`looks-grid-stack-ferro-garden` 223×20 in 205×20 in Looks grid, and `remote-desk-address` 101×16 in 81×16 in remote Draw).

- **55-4d** (S, open): a way to bring the how-to-press hints back on purpose (Help or Settings), for a person who missed them or hands the machine to someone new.
