# The phone's seven other tab panels and the automation lanes have checks

Ships: none

Two features were live with a check owed: the desk-own panels that open in place in the phone's
`More › Tabs` (only the bottles had a line), and the automation lanes, drawn on the desk and shown
on the phone (only the model had lines). Both work as they stand: every new line is green on `main`,
so there is no app fault to hand on and no `--owed` line.

- `npm run phone`, portrait (`tabPanelLines` in `scripts/phoneTabs.mjs`): cues, rides, tools, dyes,
  recipe, mixer and score each draw inside their own panel, with every control 44 px or taller, and
  one touch does its job on the one thing touched. They run in their own page, ahead of the
  "Full layout" stop that has the harness red (8-tabs-b-2), so they are read today.
- `npm run remotesongs` (`scripts/remoteLanes.mjs`, 16 to 22 lines): a lane added and drawn on the
  desk is stored on the song as drawn, shown on the phone as a picture with a 44 px switch, switched
  from the phone at the desk and in the database, brought back by a reload, cleared and removed.
- `npm run score` (29 to 31): the song map the phone is sent is now built by an exported function,
  `remoteScoreMapOf` in `src/lib/songScore.ts` (a pure move out of `useSongScore`), so its lanes are
  read after a real JSON round trip.

Every line was seen red on a fault put in for it, seventeen in all, among them the phone drawing
the desk's version, a switch that flips every lane, lanes not saved, lanes dropped or thinned on the
wire, a Clear that empties every lane, a stroke that never ends, sliders that move together or snap
back, controls at 24 px, and a nudge that goes the wrong way.

## Notes
- **8-tabs-b** the phone lines it owed are in; its needs file is settled.
- **34e** the browser and wire checks it owed are in; its needs file is settled.
- **8-tabs-b-2** unchanged by this: `npm run phone` still fails the 67% portrait plate line (66%) and
  still stops at the "Full layout" step.
