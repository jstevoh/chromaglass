# The APC40 plays Decks: the check, before the build

Ships: none

51c-5 had waited since 2026-12-19 on a check nobody had written, and five audits said the same
thing. This writes it, so the build can go to a lane that only has to make it green.

- **51c-5** `npm run apcdecks` (new, logic shard, about ten seconds): the app's own `useMidi` runs
  in node on a made APC40, is sent the bytes a hand sends, and is read by the bytes its lights are
  sent. Six lines are owed, each red until it is built: **[cross]** one more pad layout lends the
  crossfader to the A/B crossfade, on every bank; **[back]** off that layout it is Tilt again, or
  whatever the operator had learned there, also after the app was closed on the layout and opened;
  **[pad]** a pad turns Decks on and off, whoever changed it last, and moves nothing else;
  **[led]** the pad is lit with Decks on and differently with it off, and no pad stays lit from
  the last layout; **[dark]** a light follows the dark deck; **[readout]** the projector bank says
  which projector is dark, on the desk and the phone, and says nothing with one projector.
  On `main` it reads 11 of 11 with the six owed. Held today: none of the four layouts takes the
  crossfader from Tilt, or from a job the operator taught it.
- **Controls.** A trial build of the whole item, kept out of the tree, passes 17 of 17 with nothing
  owed. Twenty-five wrong builds of it (a stash held only in memory, a toggle that forgets a change
  made on the screen, lights on the wrong side, a layout picked twice, a layout seated first, and so
  on) are each red on the line written for them. One skeptic review found eight holes in the first
  version; all eight are closed and each is one of the twenty-five.
- **51h, 30c-5** The same layout is where 51h's shutters go. `npm run padhits` now holds every layout
  that lays liquid pads, not the first three by position, so a fifth layout is read as it is built.
  If 51h ships first, `cross` and `back` come out of `--owed` with it.

## Found

- **30c-7** (S, open) A pad learned to a setting does nothing on `main`. `useMidi` sends a note's
  setting to the top of its range, and the pickup rule, on by default, refuses it as a fader that has
  not met the value yet, which a pad can never do; with pickup off it goes to the top and never comes
  back. Its light is never written either. **[pad]** and **[led]** hold the Decks pad to the toggle
  51c-5 needs; 51h's shutter pads, and any pad an operator learns to a switch, want the same.
- **30c-8** (S, open) Stepping to a layout that binds fewer pads leaves the last layout's lights on:
  only bound pads are sent a colour, so nothing puts the others out. The four layouts of today
  hide it while the library fills the Looks pads. **[led]** holds it for the new layout.

## Notes

- **51c-5** no longer waits on a check: its needs file is gone and the build is briefed. What it
  must build is what the six lines ask, plus their ids taken out of `--owed` in `scripts/checks.json`.
