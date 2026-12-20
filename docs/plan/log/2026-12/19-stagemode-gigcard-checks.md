# 54i-11, 54i-12: Stage mode and gig card checks

Ships: 54i-11, 54i-12

Both items had shipped their code and waited only on check lines (their needs files said so).
Each line is now a measure on the built app, red on a broken fixture and green on main.

**54i-11** `node scripts/stagemode.mjs` (`npm run stagemode`, checks.json shard browser4), 24/24:
- Room light: mean luminance of the desk outside the plate at 1440×900, Stage mode off 0.0383,
  on 0.0099 (0.260 of off, bar < 1/3), off again 0.0384. Phone (390×844): off 0.0098, on
  0.0013 (0.130), both read after the same open-More/close path with the sheet checked gone.
  Control: the switch pressed with the theme never applied reads 1.013 of off on the desk and
  0.927 on the phone, and each is read as a fault by the light, not by the attribute.
- One status strip: the desk strip sits at 356,60, 665×28 on Perform, Sequence and Setup (same
  box on every tab); the phone's Stage and Play screens each carry one strip with its 5 slots.
  Slots are read only inside the drawn strip, and only with a box. Controls: the strip hidden
  on Sequence, and on Stage (desk), and on Play (phone) are each read as faults.
- Live against next: they differ in shape (solid against dashed, with the ▸ mark) and place
  (slot order, badge corner) on the desk and phone strips, the look chips and the plate bar.
  Controls, one fault at a time: Armed's border solid, Armed moved first (live at x 589,
  armed at 365), the ▸ hidden; the plate bar filled for both; the next chip's outline solid
  with its badge top-left; the live chip given an idle chip's ring: each is read as a fault.

**54i-12** lines 5 to 5c of `node scripts/offline.mjs` (scripts/offlineGuide.mjs), 12/12:
- 5 desk, offline: ⌘K → Guide → Gig card tab: page 1 has 5 items (1283 chars), page 2 has 5
  items (1213 chars), 10 symptom rows, and no `npm run` text anywhere in the Guide.
- 5b phone, offline: More → Guide, the same numbers.
- Each offline line first proves the page was reloaded offline (a marker set before going
  offline is gone), the worker controls it and /remote-info.json fails to fetch.
- 5c controls: `npm run dev` written into page 2, `npm run build` written into a symptom row,
  and page 2 removed: each is flagged.
- The check-skeptic pass found nine ways the first draft could pass blind (theme judged by the
  attribute, a combined slot fault, a hidden ▸ read through textContent, the first match read
  with no size, the More sheet still up during the phone reading, the reload never proved);
  each now has its control. The phone's first reading had taken in a bright start moment
  (0.0428, so the theme control read 0.21): the symmetric open-More path fixed it.

## Found
- **54i-12b** (S, open): the readable and guidenames lines and the Mac phone/layout run, in
  docs/plan/needs/54i-12b-guide-readable.md.
- **54i-11b** (S, open): `CueRow` (src/components/ui/index.tsx) carries the live/next shape
  cues but is rendered nowhere, so no check can see it: use it or remove it.

## Notes
- **54i-11**: the owner's call on whether `stageMode` should survive Back without a
  `laterWrites` stamp is in the 54i-12b needs file.
- **19l**: under Playwright's offline switch, after a reload, `navigator.onLine` read true while
  every fetch failed (12-19). Offline lines judge by a failed fetch, as offline.mjs line 0b
  already did, not by `onLine`.
