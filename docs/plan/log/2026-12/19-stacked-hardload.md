# 16a-stacks-e: a stacked look laid at once sends its back plate too

Ships: 16a-stacks-e

Filming the two stacked looks of 16a-stacks on the Mac (main at d55ba07, the dev app under
maclock), the MCP's `play_look_now` of Lava Lamp over Moiré Star drew the lava alone: no
moiré behind it, Layers 2 and Two Projectors on, the back plate following the front. A hand
sending Moiré Star to the back plate then drew the look as meant. `play_look_now`, the
remote's look list, a MIDI pad and a sound cue all lay a look at once on clean glass through
App's `applyPreset`, which never went through `sendLook`, and only `sendLook` sent a stacked
look's back. Every check was green, because none looked at that road.

`useLookFades` now returns `stackOnLay`, which App's `applyPreset` and `applyUserPreset` call
right after the front is laid: a stacked look sends its back look over the look being laid
(not the last one, still in `settingsRef` until the render), with no fade; any other look
takes back a back plate the last stack sent, and leaves one the operator sent, as a Go does.
App.tsx is over 100 KB, so three of its comments were shortened to keep it from growing
(147,441 bytes before, 147,438 after).

`npm run backplate`: 35/35 before; with five new checks, 37/40 against the old source (the
three that read `stackOnLay` fail) and 40/40 with it.

## Found

- **16a-stacks-e** (S): a stacked look laid at once (remote, MCP, MIDI pad, sound cue) drew
  its front alone; it now sends its back look too.
- **16a-stacks-f** (S): `backplate`'s stack checks read App's source text; none runs a hard
  load. Move stackOnLay's decision into a pure function in `src/lib/stackedLook.ts` and check
  in node that Lava Star sends `moire-star` with no fade, over Lava's own keys.

## Notes

- **16a-stacks-d**: Randomise (`useLucky`) lays its look through neither road, so it is still
  open.
