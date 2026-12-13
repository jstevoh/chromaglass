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

- ~~**55-2**~~ **Shipped (PR #1543)** *(S, Antigravity; 32)* *An on-air light in the desk's header, and "Live" means
  one thing.* The header's dots show Rec but never the broadcast (`DeskHeader.tsx:196-256`); the
  broadcast's state is only inside the Live Show panel, which may be docked off screen (55-5).
  Meanwhile the plate bar's Live | Preview switch (`Desk.tsx:539`) uses "Live" for the plate's
  target, so "am I live?" has two answers on one screen. **Fix:** an "On air m:ss" pill in the
  header in the live tone while any destination is sending, red when one is retrying or refused,
  pressing it opens the Live Show panel; rename the plate switch Wall | Preview on the desk,
  the phone and in the guide. Pass mark: `npm run liveshow`, `npm run layout`, `npm run phone`
  and `npm run guidenames` green. (`OnAirPill.tsx`, `DeskHeader.tsx`, `Desk.tsx`, `GuidePanel.tsx`,
  `docs/guide.md`.)
- **55-3** *(S, Antigravity; 27)* *The phone's Looks sheet opens on its looks.* It opens on
  Random look and Save, then Lamp Ground, two Moiré sheet pickers, Moiré Sheets, Turn, Spin,
  Two Projectors, the projectors' Focus, Dye Index Boost and Heat, and only then the 48 looks
  (read from the sheet's markup, 2026-12-05). Picking a look, the sheet's whole purpose, is a
  scroll past nine controls. **Fix:** the looks first, as large named chips; Random and Save
  beside them; the rest folded under "Look controls". Pass mark: `npm run phone` green, and the
  first look chip inside the first screen of the sheet at 390×844.
- **55-4** *(S, Antigravity; 27)* *The desk's first visit says how to play and how to turn
  sound on.* The phone teaches "tap drops, drag streaks" for its first three visits
  (`PhonePlay.tsx:64`); the desk teaches nothing, and opens on 205 visible controls in 12 panels
  (counted at 1440×900). Sound is off at open by the owner's rule, and the only cue is a 6 px
  grey dot whose words are a hover tip (`DeskHeader.tsx:199-205`), so a touch screen never shows
  them. **Fix:** a one-time, three-line hint over the plate on the desk's first visit (drag on
  the plate to pour, pick a look, Space sends it), gone at the first stroke; and while the
  source is Silent a visible "No sound · pick a source" chip in the header that opens Sound.
  Pass mark: `npm run intro`, `npm run layout` and `npm run readable` green.
- **55-5** *(S, Antigravity; 18)* *A docked panel lands where it can be seen.* Docking the
  Live Show from the panel browser at 1440×900 put it at x 2955, y 646: two screens to the
  right of the window and below its foot, with only the status bar's "13 panels" to say it
  arrived. **Fix:** a newly docked panel scrolls into view and flashes its title once; if the
  deck is full, it docks as the first panel of the visible row. Pass mark: `npm run desklayout`
  and `npm run panel` green, with a line reading the new panel's box inside the viewport.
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
- **55-8** *(S, Antigravity; 18)* *The phone remote speaks the phone's words, and Randomise
  stands apart.* The remote (`?remote`) has Draw · Controls · Songs and four tools, while the
  phone layout has Looks · Sound · Motion · Mix · More and ten tools: one person holding a phone
  meets two different instruments. On the remote's thumb row Randomise, Freeze and Blackout are
  three equal buttons side by side (screenshot `remote-row.jpg`): the plate-wiping one is next
  to the one a performer reaches for in a hurry. **Fix:** name the remote's tabs and tools as
  the phone does, add the phone's six missing tools, and put Randomise in the Controls tab with
  Blackout alone and widest on the thumb row. Pass mark: `npm run remotemix`, `npm run phone`
  green. (Making the remote and the phone layout one surface is 55-35, left for later.)
- **55-9** *(S, Claude; 16)* *Quitting asks while the show is out.* Closing the show window
  quits either app (`desktop/main.js:1089-1103`; `mac/…/ShowWindow.swift:313-321` exits), so
  ⌘W or ⌘Q ends a stream, a recording and the wall with no question. **Fix:** a confirm only
  while live, recording, on a wall or sending NDI, naming what will stop; `npm run desktop`
  gains the line, and the native app's own test the same.
- **55-10** *(M, Antigravity; 16)* *Previewing sees the wall, and sending is a labelled
  button.* In Preview the desk shows the copy being built, and nothing shows what the wall is
  showing; the send itself is a click on the header's 6 px "Wall" dot, which in Live does
  something else (brings the wall window forward; `DeskHeader.tsx:214-221`). Every VJ tool the
  buyers know shows program beside preview and has a labelled Take. Chosen by the owner on
  2026-12-05 ("All three"), which reverses the 2026-10-29 call of no Send to wall on the plate
  bar. **Fix:** in Preview only, a small live thumbnail of the wall above the plate and a
  labelled "Send to wall ⌘⏎" beside it; in Live neither shows. The Wall dot goes back to status
  only. The phone's Preview, where it has one, gets the same button. Pass mark: `npm run desk`
  finds the thumbnail and the button in Preview with a wall up and neither in Live, and ⌘⏎ still
  sends. *(Left open by PR #1543: blocked by `scripts/panel.mjs:1709-1710` asserting `/onWall=\{p\.onSendToWall\}/` and `!/send-to-wall/` in `Desk.tsx` until Claude updates the check; check owed when implemented.)*
- **55-11** *(M, Antigravity; 13.5)* *Cue chips say their names and are hard to fire by
  slip.* The Cues panel draws the set as 48 unlabelled 40 px circles; the name is a hover tip
  (`DeskPanels.tsx:255-300`), so a touch laptop or an iPad never shows it, and dark looks are
  told apart by a few dark pixels. A double-click sends the look at once, and a hover-revealed
  "remove from the set" × sits on each chip's corner, inside the same hand movement as a click.
  **Fix:** the name under each chip at 12 px (or a list view the panel remembers); the × only
  in the set's edit mode; double-click to send kept, but with the chip's ring filling over the
  fade so a mis-send is seen and Back undoes it. Pass mark: `npm run desk`, `npm run readable`,
  `npm run switches` green.
- **55-12** *(M, Antigravity; 13.5)* *Changing a setting leaves the plate in view.* The
  phone's sheets cover about two thirds of the plate with no half-height stop (screenshots
  `phone-looks.jpg`, `phone-sound.jpg`), and the desk's Settings is a modal that dims and blurs
  the plate (`settings-modal.jpg`). A performer adjusting Sound Drive or a chemistry dial cannot
  see what it does. **Fix:** phone sheets get a half-height stop and open there for sliders;
  the desk's Settings becomes a drawer at the side with no dim and no blur over the plate.
  Pass mark: `npm run phone`, `npm run layout`, `npm run readable` green.
- **55-13** *(M, Antigravity; 13.5)* *No label is cut at 1440×900 or 1280×800.* After 49b,
  at 1440×900 the bottle names still cut (Plankto, Alcoho, Silicon, Glyceri, Ferroflu, BZ
  Activat), Recipe's knob names break mid-word (Bubble/s, Saturati/on, Iridesc/ence), values
  are clipped at the foot (Lamp Warmth's 6500 K, Cell Size's 12%) and the Cues title reads
  "Cu…"; at 1280×800 the Bottles panel drops its names altogether, leaving 18 bottle outlines
  told apart only by a small tint (`bottles-1280.jpg`). **Fix:** names wrap at word breaks, two
  lines allowed, before any cut; bottles keep a name at every width (a two-column list when
  narrow). Pass mark: `npm run layout` and 55-13b green.
  - **55-13b** *(S, Claude)* *A check that nothing is cut.* `npm run readable` gains a clipped
    test (scrollWidth past clientWidth, or an ellipsis on a label) over the desk at 1440×900 and
    1280×800 and the phone at 390×844, proved red on today's main.
- **55-14** *(S, Antigravity; 12)* *One name for one thing, the rest of it.* The desk's sound
  sources are Silent, Microphone, Another tab, DAW, Your file, The plate and A band in a box,
  in capitals (`SoundPanel.tsx:40-55`); the phone's are Silent, Microphone, A band in a box,
  The shelf, Your file and a "Light show" tile that starts the automatic show
  (`PhoneStage.tsx:1137-1210`). "Light show" also names a look group and a picture style. The
  phone's Sound sheet has an "Open Sound" button inside Sound (the Score's empty text, reused).
  **Fix:** the same sources with the same names and icons on both, in sentence case; the auto
  show named "Auto show" and moved to Motion; the Score's empty text on the phone says what to
  press there. Pass mark: `npm run phone`, `npm run guidenames`, `npm run panel` green.
- **55-15** *(S, Antigravity; 12)* *Status that reads at a glance in the dark.* Sound,
  Video, Wall and MIDI are 6 px dots (`ui/index.tsx` StatusDot, h-1.5) over 11 px words, lit by
  colour alone. A spot that small falls below the size where hue is reliably told in a glance
  (small-field tritanopia), and the same dots are buttons that open modals or, in Preview, send
  the wall. **Fix:** pills that carry their state in words and shape ("Mic" with a level bar,
  "Wall on", the MIDI board's name, "No sound" in the attention tone), at least 12 px and 24 px
  tall. Pass mark: `npm run layout`, `npm run readable` green.
- **55-16** *(S, Antigravity; 12)* *A desk dimmer for a dark room.* The desk runs at full
  brightness: white primary buttons (Save, the Score's Open Sound), bright saturated look chips
  and dye swatches. In a dark room they pull the eye's adaptation away from a dim wall the
  performer is judging, and lighting desks have a screen dimmer for this. **Fix:** a Desk
  brightness setting (100% to 25%, default 100%) that dims the chrome but never the plate,
  reachable from the command palette and a MIDI learn; its own key on the phone. Pass mark:
  `npm run panel`, `npm run desk` green and the setting-auditor agent's rules.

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
- **55-20** *(S, Claude; 9)* *After a long GPU loss, the screen talks to a performer.*
  After eight tries (about two minutes, `engine/start.ts:186-193`) the plate falls to the
  first-run "ChromaGlass needs WebGPU… runs in Chrome or Edge" page, which offers "Be the
  laptop's remote" on the laptop itself; the crash chip says "The plate stopped" even when it
  recovered (`CrashReportButton.tsx:83`). **Fix:** a mid-show page ("The GPU stopped. Try again
  or reload; your set is kept") with Try again and Reload, and the chip saying "recovered" when
  it did. `npm run crashlog` (or the crash-triage skill's check) gains the line.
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
- **55-23** *(M, Claude; 8)* *The native app keeps the plate up when its helper fails.*
  After five failed restarts of the show server it shows a modal and quits
  (`AppDelegate.swift:55-57,86-97`); a crashed page reloads silently, closing the Metal wall
  and leaving the stream helper running (`ShowWindow.swift:227-231,392-398`). **Fix:** a banner
  and continued retries instead of quitting; a "Show reloaded" line, and the stream ended or
  reattached on a reload. Native tests gain both.

## Smaller, all surfaces

- **55-24** *(S, Antigravity; 8)* *The phone's clean-screen hint fits and says the right
  thing.* "Esc — or hold a finger down — brings the controls back" (`App.tsx:2329`) is 11 px
  capitals at 60% with no wrap, cut off at both ends on a 390 px phone (`phone-hint.jpg`),
  names a key a phone has not got, and asks for a held finger, which on the plate is also a
  stroke. **Fix:** on touch, "Two-finger tap brings the controls back" (or the hold, if it is
  kept, on the screen's edge only), wrapped, at 12 px and 80%. Pass mark: `npm run phone` green.
- **55-25** *(S, Antigravity; 8)* *Blackout's badge does not sit on the tabs.* With
  Blackout on, its "BLACKOUT · B" badge is drawn over the Perform · Sequence · Setup switch
  (`blackout-overlap.jpg`). And Blackout writes the Dimmer to 0%, so the Rides panel reads
  "Dimmer 0%" and the two can be confused. **Fix:** the badge in the plate's own frame; Blackout
  its own state beside the Dimmer, the Dimmer ride showing its value greyed. Pass mark:
  `npm run layout`, `npm run switches` green.
- **55-26** *(S, Antigravity; 8)* *Settings' Ri / Re chips say what they are.* Each setting
  in the Settings sheet has two 22 px chips, "Ri" and "Re" (pin to Rides, pin to Recipe;
  `settings/controls.tsx:66`), explained only by a hover tip. **Fix:** a pin icon with a small
  menu (Rides, Recipe) or the full words. Pass mark: `npm run panel`, `npm run readable` green.
- **55-27** *(S, Antigravity; 8)* *One look menu in the header, with New kept apart.* The
  header has "Look ▾" and, beside it, the look's name with a different chevron "⌄"; the second
  opens a two-item menu whose first item is "New — an empty plate" (`look-menus.jpg`). **Fix:**
  one menu under the look's name (Looks grid, Save, Save as new), with New at the foot under a
  rule. Pass mark: `npm run desk`, `npm run looksgrid` green.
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
- **55-31** *(S, Antigravity; 2)* *The Sequence tab has no empty hole.* Two thirds of its
  bottom row is a dashed "+ Panel here" (`sequence.jpg`). **Fix:** the Score and Sequences
  panels fill it by default; the placeholder appears only once a panel has been taken off the tab. Pass mark:
  `npm run desklayout` green.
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

- **55-36** *(S, Antigravity; 27)* *The plate and its bar stay put when the tab changes.* At
  1440×833 the plate's left edge sits at 288, 288 and 358 px on Perform, Sequence and Setup, and
  its right edge at 1111, 1020 and 1111; Save jumps from x 1080 to 989 and Record from 664 to 572.
  Each side column takes the width of its widest panel (`Desk.tsx:68-69`; Songs asks 420,
  `deskLayout.ts:135`; Sound in 340, `deskLayout.ts:158`), so each tab draws a different frame
  and the hand that learnt where Live and Save are misses after a tab change. **Fix:** one left
  and one right width for a window size, the same on every tab (the widest a default tab
  needs, capped as now at 28%), panels fitting the column. Pass mark: the plate's box and the
  Save button's box read the same to the pixel on all three tabs at 1440×900 and 1280×800.
- **55-37** *(S, Antigravity; 27)* *The controller readout never sits on a panel.* It is fixed
  at the bottom left above everything (`MidiActivity.tsx:100`, `fixed bottom-10 left-4 z-20`),
  so on Perform its "Controller · Nothing yet…" line sat over Dyes'
  Palette row and its "Palette from a picture or video…" button, text over text that neither
  reads; on Setup it sits under a Controller panel of the same name. **Fix:** the last message
  goes in the footer beside the sound readout, the list in the MIDI panel, and nothing shows
  until something has come in. Pass mark: no other element under its box on any default tab at
  1440×900 and 1280×800.
- **55-38** *(S, Antigravity; 27)* *The Cues panel gives the running order the height.* On Perform at
  1440×833 the cue list shows 2 of its 44 rows: "Your saved looks" opens by default
  (`DeskPanels.tsx:171`, `useState(true)`, up to 22vh) and takes the rest of the column above
  Fade and Go. The set is what a performer reads in the dark; the library is for building.
  **Fix:** saved looks folded by default where Cues sits in a side column, the choice
  remembered. Pass mark: at least six cue rows in view at 1440×833 with saved looks present.
- **55-39** *(S, Antigravity; 27)* *The deck's order follows the show, and names what is off
  screen.* Perform's deck runs Dyes, Tools, Recipe, Macro, Fluid Physics, Squish, Camera, Video,
  Patches (`deskTabs.ts:68`). Four fit at 1440, so Patches, the music's hands and a show-time
  panel, is last and hidden, behind a 28 px arrow, while two building panels of knobs hold the
  middle. **Fix:** Tools, Dyes and Patches first, the building knobs after; and a row of the
  deck panels' names along its top edge (the folded strip already names all nine) so any panel
  is one click away. Pass mark: every deck panel's name in view at 1280×800.
- **55-40** *(M, Antigravity; 13.5)* *The show's actions in one group; Save apart and quieter.*
  Blackout is a plain button in the far top-right corner, Record at the left of the plate bar,
  Live | Preview in its middle, and Save, the desk's one white primary button
  (`Desk.tsx:556`, `variant="primary"`), right beside Live. The brightest thing on the desk is a
  building action and the panic action is grey; "+ Panel" and the tab pencil, both layout
  edits, sit between the tabs and the status dots. **Fix:** one show group at the plate bar's
  right, always in this order: Live | Preview, Record, Blackout (Blackout with a red edge, the
  same place on every tab); Save in the default style at the left, beside the look's name it
  saves; + Panel and the pencil together as the desk's edit group. Goes with 55-2's on-air light
  and with 55-10. Pass mark: `npm run desk` green and the three show actions
  inside one 400 px span at 1280×800. *(Left open by PR #1543: blocked by `scripts/panel.mjs:1710` asserting `header?.includes('blackout-button')` until Claude updates the check; baseline span measured at 528.6 × 86.5 px at 1280×800.)*
- **55-41** *(S, Antigravity; 12)* *A panel's header shows its grip and fold until asked for
  more.* Every panel header carries six targets of about 20 px: grip, the … menu, open in a
  window, float, fold and close (`ui/index.tsx:925-980`). Perform's twelve panels make about 70
  of its ~200 visible controls window chrome (55-4 counted 205). **Fix:** grip and fold always;
  the menu, window, float and close on hover and in the pencil's edit mode. Pass mark: the
  first-visit count at 1440×900 falls by at least 40.
- **55-42** *(S, Antigravity; 8)* *Scrolling the deck and folding it are not neighbours.* At
  the deck's right edge "Scroll deck right" and "Fold the deck" are two 28 px columns side by
  side (`Desk.tsx:663-672`); aiming at the arrow on the Mac folded the whole deck away.
  **Fix:** folding goes to a grab bar on the edge between plate and deck (drag to size it,
  click to fold), and the arrow keeps the deck's full height to itself.
- **55-43** *(S, Antigravity; 8)* *Deck panels fill their row.* On Setup the Live Show panel is
  held to 340 px with its destination and rate rows cut off below, beside an empty 340 px
  "+ Panel here"; Sequence's lone Score leaves two thirds of its row empty (55-31). **Fix:** the
  last panel in a deck row grows into spare width up to twice its own deck width, and
  "+ Panel here" shows only in the pencil's edit mode. Covers 55-31.
- **55-44** *(M, Antigravity; 2)* *A panel keeps its home spot across tabs.* In a tab of the
  owner's own, Bottles sat bottom right in the deck while Perform keeps it top right, and Rides
  came first instead of second; nothing ties a panel to one place. **Fix:** a new tab starts
  from Perform's places, and the edit mode shows a panel's place on Perform as a ghost it snaps
  to.
- **55-45** *(S, Antigravity; 1)* *One case for labels.* The MIDI panel's factory map buttons
  (APC40 MKII, LAUNCHPAD…) and the "Output" and "Controller" headings are set in spaced capitals
  where every other label is in sentence case. **Fix:** sentence case, the maker's own spelling
  for model names.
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
