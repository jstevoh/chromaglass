# 38w-3: register pourstreaks in scripts/checks.json
Need: check
Item: 38w-3b
Run: npm run pourstreaks -- --owed=streaks
Waits: a scripts/checks.json line for pourstreaks (the lane that owns checks.json this week)
Added: 2026-12-20

`npm run pourstreaks` (PLAN 38w-3) is a package.json script with no checks.json line, so main's
deploy never runs it and its owed fingers line (2) is checked only by hand. The 38w-3b feed brief
names it as the bar; register it (lab shard, PW_WEBGPU=1, about 2 minutes) so a fingers build that
lands is held to it on main, and its other lines (reach, release, none) guard the pour film.
