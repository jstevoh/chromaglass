# 61c-2: allow Visual Cartridge schema & sample made.id in showkit NOT_STORES
Need: check
Item: 61c-2
Run: npm run showkit
Waits: PR #2685 going green on `npm run showkit`
Added: 2026-12-29

`scripts/showkit.mjs` scans `src/` for `chromaglass[-.:]...` literals and flags two non-store
strings in `src/lib/cartridge.ts`:

- `'chromaglass-cartridge'` — file format tag (`schema` field inside `.cgcart.json`, parallel to `'chromaglass-addon'` in `NOT_STORES`).
- `'chromaglass.phosphor-dish'` — built-in sample cartridge's `made.id` attribution string (never a `localStorage` key).

Please add both to `NOT_STORES` in `scripts/showkit.mjs`. The two real `localStorage` keys
(`chromaglass:cartridges:v2` and `chromaglass:cg-l1-hwmap:v1`) are already registered in `LEFT_OUT`
in `src/lib/showKit.ts`.
