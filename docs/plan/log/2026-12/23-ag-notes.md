# Antigravity notes 2026-12-23
Ships: none

## Notes
- **19ak-72c** (2026-12-23, no code changed): blocked on editing a check (`scripts/planlog.mjs` is in `scripts/checks.json`, shard `logic`, `always: true`, and Antigravity never writes or edits checks; `npm run planlog` passes with no duplicate-id check) and deciding the rule over 24 existing duplicate `## Found` ids across 304 log entries on `origin/main` (14 cross-file: `46j-3`, `19ak-65b`, `19ak-65c`, `19ak-65d`, `8g-1`, `55-4`, `50j-3c`, `38w-3e`, `19ak-67e`, `38c-1a`, `50c-2i`, `50c-2j`, `19ak-70d`, `13-native-film-1`; 10 same-file). A Claude Code PR adding the duplicate-id check to `scripts/planlog.mjs` (choosing cross-file vs. same-file rules and how to grandfather or clean up the 24 existing duplicates) clears it.
