# 44c-3: get_settings' `info` read through the real MCP link
Need: check
Item: 44c-3
Waits: a line in `npm run assistant` that asks get_settings for a ranged key and reads its `info`
Added: 2026-12-22

`npm run assistantsettings` holds `mcp/assistant-settings.json` to the app's own tables
(every pinnable setting, its travel and help), and `npm run assistant` still passes with
`info` in the answer (its "get_settings splits look from room" line). No line yet reads
`info` itself: that `get_settings { keys: ['dimmer'] }` answers dimmer's `min`, `max` and
help through the server the assistant talks to. `scripts/assistant.mjs` is 102 KB, over the
100 KB limit, so the line goes in a module beside it (`npm run sizes`), not in the file.
