# The polymer lens's field shares a place, so a cartridge can still have passes and pictures

Ships: none

**What was wrong.** A shader may read sixteen textures at once on the devices the app runs on. A
cartridge's share of them was spoken for: ten of the app's own, four for a cartridge's own passes
(34a-30) and two for a performer's pictures (34a-33). The Polymer lens (34a-22-polymer) added an
eleventh of the app's, at place 15 of a group that every cartridge and every lens is built behind.
Nothing broke on the day, since neither of those features is built yet. But on a trial build of both,
a cartridge with four passes and two pictures, which the checks ask for, was refused by the GPU
("Invalid PipelineLayout") and drew nothing. `npm run cartridgepasses` said so first: its line
"sits behind one group of fifteen places" read sixteen.

**What changed.** Only the Polymer lens reads that field, and the Active Nematic lens is the only one
that reads the nematic's. A lens may now name a field of its own (`ownField`, in
`wgsl/physicsCartridges.ts`), and the pass puts it where the nematic's field stands for as long as
that lens is the one drawn. Both can be live at once (the Active Nematic dial up under the Polymer
lens), so the choice goes by the lens on the screen and not by the one picked: while a picked lens is
still being built the last one goes on drawing, and must go on being handed its own. Place 15 is gone.
No sum in any lens changed.

**What it measured.**

| Check | Main before | Now |
|---|---|---|
| `cartridgepasses` | 22 passed, 1 failed (sixteen places) | 23 passed (fifteen) |
| `polymerstress` | 25 passed | 25 passed, and the 5 new lines of `share` |
| `cartridgepictures` | 1 passed, 3 failed | 4 passed |
| `cartridgescript` | 3 passed, 1 failed | 4 passed |
| `lensreal` / `lensnematics` (1, 2, 3, 7) / `lenspass` | | 43 / 29 / 19 passed |

`share` holds both fields live and draws each lens with the other's field there and taken away: no
pixel differs, and without its own each is another picture. Handing every lens the nematic's field,
always handing the Polymer's, and choosing by the lens picked each turn it red.

**The picture and script checks.** `cartridgepictures` built one shader text three times and wanted three
builds, and counted the one small noise every pass shares as left behind. Since 34a-rev-3 a built text
is kept and the noise is one per GPU, so three of its four lines were red with nothing wrong. The
owner chose to update it. Each of the three cases has a text of its own, and one shared noise is
allowed once a second pass has been made and let go to show it stays one. Planted one at a time, a
noise made by every pass, a cartridge with no list of pictures built differently, one with an empty list built
differently, a spare texture left, and a pass that never lets go each turn it red. `cartridgescript` built one text twice for the same reason, and the owner chose
the same for it: its two cases have a text of their own, and either one built differently turns it red.

## Found

- **34a-33**: no texture can be added to the group every cartridge is built behind (`@group(0)`,
  `cartridgePass.ts`). A lens that needs a field of its own takes a place no lens of its kind reads,
  through `ownField`.

## Notes

- **34a-33**: the line about fourteen places that waited for the owner is settled. It says fifteen, and holds.
