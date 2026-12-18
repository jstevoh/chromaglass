# 55-15: check line owed for StatusDot pill sizing, tone, and state shape
Need: check
Item: 55-15
Waits: add `scripts/layout.mjs` assertions for `StatusDot` pills (>= 24 px tall, >= 12 px font, no 6 px dot, dashed off vs solid active, attention tone on No sound) and finish `DeskHeader.tsx` sound pill wiring (`55-15b`)
Added: 2026-12-18

`StatusDot` in `src/components/ui/index.tsx` now renders 24 px (`h-6`) 12 px pills with dashed hollow off state, solid tinted active state (`Wall on`, `Video on`, MIDI board's name, optional `level` bar), and warn attention tone on `No sound`.
1. Add a check line in `scripts/layout.mjs` verifying each `dot-*` pill is at least 24 px tall and 12 px font size with no 6 px (`h-1.5 w-1.5`) dot, and verify `npm run layout` and `npm run readable` pass on the live branch once `owner-mac`'s deploy queue clears.
