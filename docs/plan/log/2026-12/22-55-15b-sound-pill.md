# 55-15b: live earView level on the Sound pill and warn attention tone on no-sound-chip

Ships: 55-15b

The `audioSource` short label (`Sound: Mic`, `Sound: Band`, `Tab`/`System`, `File`, `Plate`, `DAW`) and device/file tooltip were already wired in `DeskHeader.tsx` by 14ae-4 (#1922). This entry finishes the remaining two parts of 55-15b without touching `App.tsx` (at its size ceiling) or re-rendering `DeskHeader` on audio ticks:

- `src/app/earNow.ts` and `src/app/useCastFeed.ts`: expose the existing `earView` store through `setEarView`, `subscribeEarView`, `readEarView`, and `useEarViewStore`, matching `setLiveAudioReader`/`readLiveAudio`.
- `src/components/ui/index.tsx`: export `AttentionGlyph` (shared by `StatusDot` and the phone's `No sound` chip), add optional `labelTestId` to `StatusDot` (rendering a single span with that `data-testid` when `smallLabel === fullLabel` so there is no duplicate id across breakpoints), and add `data-level` to `StatusDot`'s level bar wrapper.
- `src/components/desk/DeskHeader.tsx`: `SoundStatusDot` / `EarStatusDot` subscribes to `earView` only while sound is on, quantizing `AudioData.volume` (0..100) to 5% steps in `0..1` and passing `level` to `StatusDot`. The Silent `no-sound-chip` button now renders via `StatusDot` with `tone="attention"`, `label="No sound · pick a source"`, and `labelTestId="no-sound-chip"` (24 px tall, 12 px text, solid warn border, exclamation triangle glyph, no 6 px dot).
- `src/components/phone/PhoneStage.tsx`: `phone-no-sound-chip` adopts the same warn attention tone and `AttentionGlyph` inside its existing 32 px pill / 48 px touch target.

## Notes
- **55-15b**: `scripts/layout.mjs:337` still filters out `dot-sound` from the 1440×900 pill check with a comment saying to drop that filter once 55-15b ships; left untouched per check rules (`check move owed`).
- **55-15b**: A check asserting `dot-sound`'s live `data-level` bar moves with `earView` volume while sound is on, and that `DeskHeader` does not re-render on audio ticks, is owed.
