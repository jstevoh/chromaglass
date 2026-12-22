# 14ae-1: owner decision on Song film's one home
Need: owner
Item: 14ae-1
Run: none
Waits: owner decision on `docs/judging.md` §71 (line 1645): keep only the music player's film icon (`render-song`), keep only the Record panel's Song film row (`record-song-film`), or keep both intentionally
Added: 2026-12-22

`docs/plan/14-show-at-the-gig-2.md:435-437` (`14ae-1`) defers the choice to Phase 3 of the Clear Controls audit ("decides which stays"). All of `35c-1`–`35c-7` are archived in `docs/plan/archive/35-clear-controls.md` with no decision recorded for Song film.

On `origin/main` (`2d2c85ff5`), both entry points open the same `RenderPanel` sheet and each is pinned by a check:
- `src/App.tsx:2181-2189` (`data-testid="render-song"`), pinned by `scripts/tiersRender.mjs:31`.
- `src/components/RecordPanel.tsx:542-567` (`data-testid="record-song-film"`), pinned by `scripts/record.mjs:60-61`.

If one entry is removed, the corresponding check pin will need to move to the surviving entry in the same change.
