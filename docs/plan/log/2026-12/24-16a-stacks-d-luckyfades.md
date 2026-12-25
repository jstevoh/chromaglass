# 16a-stacks-d: Randomise fades through the look fades and releases plate 1's back look

Ships: 16a-stacks-d

Rolling off a two-plate stack with Randomise (`useLucky`) called `setSettings(next)` directly
instead of going through `useLookFades`. That snapped the front look in one tick, left
`stackBack`, `backLook`, `backLookRef`, `backDyesRef`, and any pending `backHandoffRef` on
plate 1, and made `setSeedCount`'s pours onto plate 1 use the old back look's dyes, styles,
and liquids.

`useLucky` now takes `fadeSettingsTo`, `fadeSeconds`, and `backFollowsFront` from
`useLookFades` (in place of `setSettings`). On Randomise, it calls `backFollowsFront()`
before `fadeSettingsTo(next, fadeSeconds)` and `setSeedCount(prev => prev + 1)`:

- `backFollowsFront()` clears `stackBack`, cancels any pending back-plate dissolve or deck
  glide, clears `backDyesRef` and `backHandoffRef` immediately so the new seed pours on plate
  1 use the rolled look's harmony/styles/liquids, starts fading `backLookRef` toward the
  front's live fading settings, and holds `backLook` as `leaving: true` so `stageLayers`
  stays `2` until the fade lands.
- `fadeSettingsTo(next, fadeSeconds)` walks the settings over `fadeSeconds` with no ring
  dip (matching unattended changes in `scripts/rowfade.mjs`), stopping any pending front
  fade or dissolve.
- Phone (`PhoneStage` `phone-lucky`, `PhonePlay` `play-shuffle`), Desk (`DeskPanels`
  `randomise-button`), Remote (`RemoteControl` `remote-lucky`), and Command Palette all
  route through `luckyPlate` -> `triggerLucky`, so the phone gets the exact same path.

`src/App.tsx` stayed under its existing byte ceiling by tightening one orphaned comment.

## Found

- **16a-stacks-d** (S): Randomise (`useLucky`) now fades through `useLookFades` and releases
  the back plate's look before seeding, measured by `npm run luckyfades`.

## Notes

- **16a-stacks-d**: `npm run luckyfades` runs the real `useLucky`, `useLookFades`, `makeEngineState`,
  `makeInbox`, `makePlate`, `makeActs`, `BackLook`, and `PatchBay` on the fixed show clock.
- **16a-stacks-d**: On `origin/main` before the fix: `10/27 checks passed` (front snapped `56/56`, `49/49`,
  `46/46`; `backCurve=0/24`, `0/23`, `0/21`; `backDyes` stayed `moire-garden` / `moire-star`;
  `leakedKeys=24/58`, `23/58`, `21/58`). With the fix: `27/27 checks passed`.
