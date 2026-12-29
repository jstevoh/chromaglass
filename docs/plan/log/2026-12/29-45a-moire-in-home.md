# 45a-2: include the Moiré pack in ChromaGlass Home as well as Pro

Ships: none

Following the owner's 2026-12-29 decision to include the Moiré Pack in both Home and Pro
(retiring the separate $15 add-on SKU) and simplify the platform lineup:
- Updated `canUseMoirePack()` in `src/lib/tierGates.ts` to unlock for all Home and Pro keys.
- Updated `src/components/settings/MoireSection.tsx`, `src/components/phone/PhoneMoire.tsx`,
  and `src/components/MoirePackBuy.tsx` (desk & phone parity).
- Updated `public/pro.html` tier table (Moiré Pack + Visual Cartridges included in Home and Pro;
  free companion apps; ChromaGlass Lamp hardware includes Pro).
- Filed `docs/plan/needs/45a-moire-in-home-check.md` for Claude Code to update `scripts/tiers.mjs`
  and `scripts/presskit.mjs` (leaving checks untouched per `AGENTS.md`).
