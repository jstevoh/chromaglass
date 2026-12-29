# 45a-2: update tiers.mjs and presskit.mjs for Moiré Pack included in Home + Pro
Need: check
Item: 45a-2
Run: npm run tiers && npm run presskit
Waits: updating the $15 Home add-on assertions in `scripts/tiers.mjs` and `scripts/presskit.mjs` so Home keys unlock Moiré without a separate `packs: ['moire']` add-on
Added: 2026-12-29

On 2026-12-29 the owner decided to include the Moiré Pack in both Home and Pro (eliminating the
separate $15 add-on SKU) and include ChromaGlass Pro with ChromaGlass Lamp hardware. Per AGENTS.md,
check scripts are updated by Claude Code rather than Antigravity; `antigravity/moire-in-home-and-lamp-pro`
carries `review-owed` and awaits Claude Code review + check updates before merge.
