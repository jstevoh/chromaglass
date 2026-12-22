# The empty bead list bound at a sixth of a bead (13-native-6b-23)

Ships: 13-native-6b-23

The MacBook Pro's readings of 2026-12-22 (`22-mbp-readings.md`) found every page-engine run
reporting `[Buffer "bead list"] bound with size 16, requires at least 96 bytes`, from the
bead-rings compute pass and the display, and the frame's command buffer invalid after it. The
cause is in `src/gpu/beadMask.ts`: its `Grown` storage buffers are floored at 16 bytes, which
covers the walls (`vec4f`) and the tiles (`u32`), but the shaders read the list as
`array<Bead>`, and a bead is `BEAD_FLOATS` (24) floats, 96 bytes. A runtime-sized array binds
only if the buffer holds one element, so a field with no beads in it (cleared, or opened before
the first bead) bound a 16-byte list and failed validation. An invalid command buffer draws
nothing, so the whole frame was lost, not only the beads.

`Grown` now takes the smallest binding its shaders will take, and the list's is one bead.
Nothing exported changes. Every surface (web, phone, Electron, the Mac's page engine) draws
through the same `BeadMask`, so there is no phone half to this fix.

The check is a new line in `npm run beadmask`'s lab half: a field with no beads, set as rings
and as drops, drawn through the plate inside a validation error scope with the device's
uncaptured errors counted too, and a control that draws a full list. The cloud lab's software
WebGPU raises the same error the MacBook Pro's Dawn did. On `origin/main` it reads `rings 1,
drops 1, control 0` (FAIL, first error the MacBook Pro's own text); with the fix `0, 0, 0`, and
the harness 26 of 26.

## Notes

- **13-native-6b-22**: the slow from-page pace (about 4.5 fps on about 7 Hz, the plate still on
  "Starting the graphics · 0 s" at 15 s) was read beside this error on every run. Whether this
  fix was its cause is the MacBook Pro's to say: the reading is
  `docs/plan/needs/13-native-6b-22-bead-list-mbp.md`, taken from this thread if the Mac is free.
