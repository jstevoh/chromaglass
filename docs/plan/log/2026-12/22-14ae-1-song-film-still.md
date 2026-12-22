# 14ae-1: Song film's one home (audit, no code changed)

Ships: none

**14ae-1 audit (2026-12-22, no code changed)**: blocked on an owner decision — Phase 3 of the Clear Controls audit (`35c-1`–`35c-7`, all archived) never decided whether Song film's one home is the music player icon (`render-song`) or the Record panel row (`record-song-film`), and `docs/judging.md:1645` (§71) still leaves that question to the owner; an owner decision naming which entry stays (or confirming both stay) would clear it.

## Found
(none)

## Notes
- **14ae-1**: Checked on `origin/main` (`2d2c85ff5`) and PR history (#463 shipped `14ae` leaving `14ae-1` open; no open PR touches `14ae-1`).
  - Music player icon: `src/App.tsx:2181-2189` (`data-testid="render-song"`), pinned by `scripts/tiersRender.mjs:31`.
  - Record panel row: `src/components/RecordPanel.tsx:542-567` (`data-testid="record-song-film"`, wired at `src/App.tsx:2592`), pinned by `scripts/record.mjs:60-61`.
  - Both entry points open the same `RenderPanel` sheet (`setRenderOpen(true)` and `setLibraryOpen(false)`).
  - Tracked in `docs/plan/needs/14ae-1-song-film-home.md`.
