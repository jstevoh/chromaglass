# 14ag-10: owner call on LED Rotation Speed access from the Video panel
Need: owner
Item: 14ag-10
Run: none
Waits: the owner turning `LED Rotation Speed` with `filmRing` on in a show and choosing between a "Spin" link or a pinned speed control (plus a check for it)
Added: 2026-12-21

`docs/plan/14-show-at-the-gig-3.md` gates `14ag-10` on "once the owner has turned it in a show"
and leaves open two designs: a "Spin" link or the ring's speed as a pin (a second slider in Video
would put two controls of one setting under one test id in the sheet, breaking `npm run layout`).

Two facts from `origin/main` (`d473522cc`) matter when answering:
- `LED Rotation Speed` (`ledSpeed`) is in **Plates & LED** (`id: 'layers'`,
  `src/components/settings/StageSections.tsx:434-441`), not **Lamp & Light** (`id: 'lamp'`).
- It is only rendered when `settings.ledPlatform` is true (`StageSections.tsx:404`), even though
  `videoRing` (`src/gpu/wgsl/plateLamp.ts:96,128`) rotates by `U.ledAngle` whenever `U.filmRing != 0`.
  `ledSpeed` is already pinnable via `src/lib/deskPins.ts:384`.
