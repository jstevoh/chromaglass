# 54r-1n-s9: the soak's `songs` list records changes the app makes by itself

Ships: 54r-1n-s9

The native soak's `pageQuestion` (`scripts/nativesoakPage.mjs`) previously pushed to `out.songs` only
at `t = 0` and inside the branch that called `window.chromaglassMusic` when `el.ended` or
`(el.paused && el.currentTime > 0)`. Because the app's own `<audio>` `onEnded` handler
(`src/App.tsx:2088-2094`, with `musicLoop` on by default) switches to the next shelf track before the
soak's 5-second pass wakes, `out.songs` stopped at the first track while `rows[].song.src` moved on.

`pageQuestion` now watches `el.currentSrc` on every 5-second pass using the same basename comparison
as `rows[].song.src` (`el.currentSrc.split('/').pop()`), recording any change in `out.songs` as the
URL's pathname (matching the shape of entries written when `chromaglassMusic` is called). While
waiting for `el.load()` to replace `el.currentSrc` after a `chromaglassMusic` call, `prevSrc` holds
the prior URL so the old track is not logged again before the swap lands.

Measured with a throwaway Node harness under `scratch/` against the stand-in page:

- Auto-advance 10 min (`ambisphere-c.mp3` 386 s -> `ambisphere-d.mp3`): before
  `songs=[{"t":0,"song":"/music/ambisphere-c.mp3"}]` against
  `rows=["ambisphere-c.mp3","ambisphere-d.mp3"]`; after
  `songs=[{"t":0,"song":"/music/ambisphere-c.mp3"},{"t":390,"song":"/music/ambisphere-d.mp3"}]`.
- Auto-advance 25 min (`ambisphere-c.mp3` -> `ambisphere-d.mp3` -> `ambisphere-e.mp3` ->
  `rainy-days.mp3`): before 1 song; after all 4 songs at `t` 0, 390, 820, 1225.
- `npm run nativesoakpage`: passed.
- `npm run nativesoakprobe`: 112 native soak probe checks passed.
- `npm run macshell -- --core`: 656 of 656 passed.

## Notes

- **54r-1n-s9**: Check owed in `scripts/nativesoakpagetest.mjs`: run a stand-in whose `<audio>` element advances on end before the 5 s poll (matching `App.tsx`'s `onEnded` with `musicLoop` on) and assert `out.songs` matches the consecutive unique tracks seen in `rows[].song.src` without duplicates.
