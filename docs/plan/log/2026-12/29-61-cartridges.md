# 61-cartridges: declarative multi-panel Cartridge v2 SDK, Desk/Phone panels, and CG-L1 hardware mapping

Ships: none

Added the shared Visual Cartridge v2 TypeScript schema and 3-layer CG-L1 hardware mapping model
(`src/lib/cartridge.ts`), SSR-safe reactive shelf store (`src/app/cartridgeShelf.ts`), shared
desktop & phone multi-panel Cartridge UI (`src/components/CartridgesPanel.tsx`,
`src/components/phone/PhoneCartridges.tsx`, registered in `deskLayout.ts` & `DeskPanels.tsx`),
and the AI vibe-coding starter guide (`kit/CARTRIDGE.md`).

Supports up to 8 control panels and 64 controls per Cartridge across `knob`, `slider`, `tilt`,
`xy`, `toggle`, `button`, `choice`, `color`, and `palette`, named presets, and software-customizable
CG-L1 brass control overrides (User Per-Cartridge > User Global > Cartridge Creator Default w/
Input/Music guardrail > Profile > Factory).
