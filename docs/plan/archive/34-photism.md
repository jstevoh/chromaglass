# Archive: 34. What Photism showed: the page and the app (asked 2026-10-22)

The closed items of [`docs/plan/34-photism.md`](../34-photism.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **34a. A landing page before the sign-in wall.** *Shipped (2026-10-22), first version*: `Landing.tsx` before the sign-in, `npm run signin` holding it; the owner's look is `docs/judging.md` §62. Story in `docs/plan-shipped.md` §34a (moved 2026-10-29, 19m-2).
- **34a-7a. OSC and Art-Net are Pro.** *Shipped (2026-10-30, the owner's yes on the card of
  2026-10-29; story in `docs/plan-shipped.md` §34a-7a).* `npm run tiers` 4b and 4c.
- **34a-7f. The rig's wires, checked without the rig.** **Shipped** (`npm run rig`, `scripts/rig.mjs`):
  the real show server with a Pro key; every OSC address on `/pro`, sent as Resolume, TouchDesigner
  and Max send it, arrives as the message the page acts on; the page's `lights` leaves as an
  ArtDmx universe at the set rate; a desk's universe arrives as settings; and in the built app an
  OSC setting, a desk fader, a MIDI fader (past soft takeover) and a DAW's 120 BPM clock move the
  page, and an OSC setting lights the controller's ring. All 33 lines green: no
  claim on `/pro` was found broken. The plate's colours on the fixture and the blackout on the rig
  need a plate that reports its dye, so they run on the Mac (`RIG_PLATE=1` elsewhere). The
  programs themselves are `docs/judging.md` §93, one sitting with free versions.
- **34a-6a. The channel's ids.** *Shipped (2026-11-08): all six on the channel, Public, ids
  in `siteFilms.ts`; story in `docs/plan-shipped.md` §34a-6.*
- **34a-8. The YouTube channel, linked from the landing page.** *Shipped (2026-11-08, the owner's ask;
  story in `docs/plan-shipped.md` §34a-8).* `npm run signin` 11b.
- **34a-8a. The films themselves on the page.** *Shipped with 34a-6 (PR #679, carried from #729): the row
  "Six records from the 1920s" sits under the looks, and each card opens its film from the
  channel on the page itself.*
- ~~**34a-6b. Later:** the hero could cross-fade the loops instead of the stills.~~ *Shipped as 34a-2's filmed loop (2026-11-21).*
- ~~**34a-7d. Network displays cannot start over the Wi-Fi.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). The show server now serves them over
  https (14m-https, shipped); "more screens on other computers" can be sold once the owner has seen
  a TV or a second computer take it (judging §136).
- ~~**34a-7g. Resolume sends its own OSC addresses.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). **Page half shipped** (`/pro`'s "OSC in" card and
  `docs/guide.md` § OSC, "From Resolume"). Resolume's manual allows what was needed: its OSC output
  mirrors its own address space (`/composition/layers/1/video/opacity`), and a custom output address per
  control is set in Shortcuts → Edit OSC ("Custom OSC Messages",
  <https://resolume.com/support/en/osc#custom-osc-messages>), with the destination (Localhost, outgoing
  port 9000) in Preferences → OSC. No bridge is needed. Both texts give the five steps and one address,
  `/chromaglass/setting/audioImpact`. Ranges (`src/lib/deskPins.ts`, which the sanitizer clamps to): a
  slider's 0 to 1 is one to one for `audioImpact`, `dimmer`, `bloom`, `turbulenceScale`, `plateRock`,
  `automateRate`; `globalSpeed` (0 to 0.3) tops out at 30% of the slider and `macroZoom` (1 to 16) stays at 1.
  Not yet tried in Resolume itself (`docs/judging.md` §93 step 2).
- ~~**34f-5.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). *(S; the owner's Mac.)* Instagram and TikTok take the MP4 from the share sheet:
  whether they accept Chromium's and Safari's own H.264 mux is judged by posting one
  (`docs/judging.md` §133), not by a check.
- ~~**34a-6d**~~ **Shipped (#909).** **The films to modern ambient music.** *(The owner, 2026-11-21: "we need to move
  all of the demo videos off of the old recordings. The quality is just too low.")*
  **Shipped (2026-11-22):** the webpage's six loops, the TV samples (release `tv-films-1`)
  and four of their channel copies on Scott Buckley's CC BY 4.0 library, each on the look its
  record had. `public/landing/films/SOURCES.md` has each page, licence line and checksum.
  The 1920s films stay on the channel and 34a-6c's disputes stand.
- ~~**34a-7b**~~ **Shipped (#1165): the Terms now name what Pro ships and say planned features are not part of a purchase until they ship.** **The Terms' Pro line promises what does not ship.** `public/terms.html` lists
  multi-projector edge blending, Syphon, Spout, NDI and MIDI out under Pro. Legal text, so the
  owner's words: make it name what ships and say the rest arrives as updates.
- **34a-9b. The store itself closed too.** *Done (2026-12-09, the owner's OK):* the four live
  products (Home, Home to Pro, Moiré Pack, Pro) were unpublished to Draft in the store's
  dashboard, so an old checkout link or bookmark now opens the store's 404 (Home and Pro checked).
  Reopening: publish the four again, then set `SALES_OPEN` true.
