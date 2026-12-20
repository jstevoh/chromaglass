# 38w-3: register pourstreaks in the manifest, and a milk pour on the Mac
Need: mac
Mac: any
Item: 38w-3
Run: npm run pourstreaks -- --owed=streaks
Waits: an entry for `pourstreaks` in scripts/checks.json once #1651 (which holds that file) merges; then one Metal run to read lines 1, 3 and 4 at the Mac's step rate, and a filmed milk pour on Classic for the owner's eyes
Added: 2026-12-19

The check was written and measured on SwiftShader in the lab (reach ×6.19, release 15.99 s → 0, none 0 for syrup, Ink, alcohol and soap). Line 2 (radial streaks) is owed until 38w-3b gives the film a thickness; pass `--owed=streaks` until then, and drop it when 38w-3b lands.
