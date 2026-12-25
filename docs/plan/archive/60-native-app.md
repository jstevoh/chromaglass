# Archive: 60. The native Mac app: one home for tier N

The closed items of [`docs/plan/60-native-app.md`](../60-native-app.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Risk 2: the projector on Metal is unread

- **13-native-1h** — **Shipped** 2026-12-24, #2118 (`docs/plan/log/2026-12/24-13-native-1h-plate-feeds-wall.md`). *(S, before Gate A)*: the projector the launch show uses. The Metal
  projector against the web view's own on the MacBook Pro and the show's projector (4K at
  60): frames presented a second, paint to light, frames dropped (with 13-native-1c, -1e,
  -1g). The show takes whichever measures better; until 13-native-6 the Metal one pays a read
  through the CPU each frame.
  - 2026-12-19, #1812: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1822: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #1937: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #2006: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-19, #2097: with Metal on the projector's page gets no frames at all now (its ask is   not offered, where before it was offered and answered by nothing); the second screen under   Metal is this item's to draw from the helper.
  - 2026-12-24, #2132: its in-app size line asked for surfaces within two pixels of the plate's box, and was   read green on the show Mac at that bar; the bar is now the wall's own drawable size, with a second line   for the size the engine drew. Read green at the new bar on the show Mac in this entry's second reading   (surfaces and canvas 3840 x 2160, 573 presented in 10 seconds).
  - 2026-12-24, #2118: the second screen under Metal is now drawn from the helper (what its notes asked for),   read lit on the projector and with every `plate walls` line green on the show Mac (above). What it left   is in the rows above: sharpness first (13-native-1h-2), the laptop's own plate beside the wall   (13-native-1h-13), and the mode change, HDR and the eye beside the web view's wall, still unread.
  - 2026-12-24, #2111: the wall (the projector window, the web view's or Metal's) is painted by the   page's present step alone (`present.ts` to `__chromaglassMirror`); nothing feeds it from the   helper's surfaces. So after this change's take-back the wall should light again with the   plate (read from the source; the needs file asks for it on the laptop in both kinds of wall),   and a helper's plate that opens well still leaves the wall black until 1h is built.
  - 2026-12-24, #2097: the projector on Metal is now due before 12-30, not before the go or no-go,   because the rehearsal plays through it. It needs the projector plugged into the new Mac.
  - 2026-12-24, #2103: the wall was not read after this fix: a projector was attached during the   reading, but the job read the plate's reports only. The projector reading at the commit before   this fix found a black plate and a black wall from this same fault; the wall after the merge is   that reading's to take.
  - 2026-12-24, #2122: the comparison it asks for has its first half: the Metal wall beat the web view's   on the page's plate at 30 Hz, and at 60 Hz it presented 59 new frames a second (above). The black   wall at default settings is three faults, each in its own pull request: the helper cannot open the   plate (13-native-6b-27), nothing gives the plate back when it cannot (13-native-6b-29), and nothing   feeds the wall from the helper (this item). Still to read: the plate-fed wall, and true 4K.

- **13-native-1h-2** — **Shipped** 2026-12-24, #2132 (`docs/plan/log/2026-12/24-13-native-1h-2-plate-at-wall-size.md`). (M, next, the owner's first complaint): the wall shows the plate at the size and
  shape of the laptop's canvas box, fitted inside the projector's screen. Written before the reading as
  "more pixels than 1080p"; read on the show Mac it is fewer: 1326 x 684 in a 1440 x 830 point window,
  enlarged 2.9 times to 3840 x 1981 with bars above and below, soft to the eye. A second target in the
  helper, drawn at the wall's own size from the same engine state, is the real 4K wall; it costs a second
  plate pass each frame (or the one pass at the wall's size, shown smaller on the laptop), so it wants its
  own reading at 4K. Until it lands, a larger plate box on the laptop is a larger source on the wall
  (unread).
  - 2026-12-24, #2132: shipped. The wall is fed its own 3840 x 2160 pixels on the show Mac and holds them   (second reading: 90 seconds, 57.9 presented a second of 60). The second target its note offered was not   built: one pass at the wall's size, shown smaller on the laptop.

## Risk 3: the plate driven from the page is slow

- **13-native-6b-22c** — **Shipped** 2026-12-25, #2161 (`docs/plan/log/2026-12/25-dawnplate-split.md`). (S, done here): `DawnPlate.swift` is at the repository's limit for one file;
  split it as a pure move. The same item #2093's entry names.
