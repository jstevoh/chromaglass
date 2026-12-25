# src/lib/show

The show night's own plain TypeScript: what a performer reads before the doors open. The first
folder under `src/lib` with a README of its own. `../README.md` passed the 100 KB a file may be
(`npm run sizes`) on 2026-12-25, so a new show-night module and its words go here, and
`npm run readmes` holds this folder's exports to this file, as it does for any folder that has one.
The older show modules (`setList` and the rest) are still in `src/lib`,
described under **Show.** in `../README.md`, until that file is split (PLAN 54r-6g).

## Files

- `showReady.ts`: the "Ready for the show" list as a pure function (PLAN 54r-6). `showReady(signals)`
  turns one page's readings (`ReadySignals`) into a `ReadyReport`: a verdict, a headline and seven
  `ReadyLine`s (sound, projector, wall, awake, cache, MIDI, GPU), each a `ReadyState` and, when it is
  not fine, the thing to press. `readyCache(facts)` reads the offline copy (`ReadyCache`,
  `ReadyCacheFacts`); `soundMoving(reads)` is the level's four-read rule (`READY_SOUND_READS`);
  `READY_SLOW_STEPS` is the pace bar. A reading nobody could take is `unknown`, never invented and
  never read as passed.
- `wallFill.ts`: whether the wall window fills its screen, carried from `hooks/useCastSession` to
  the Ready list, which is drawn with no props: `publishWallFill`, `readWallFill`,
  `subscribeWallFill`. It is here and not in `src/app/` because a hook may not import the app's
  domain (`docs/architecture.md`).

## Contracts

- Pure: no components, no hooks, no `window`. Imports only types from `../platform` and
  `../remoteProtocol`.
- The live readings are gathered in `src/app/readyNow.ts`; nothing there decides what is ready, and
  nothing here reads the page.
- Drawn by `src/components/ReadyPanel.tsx` (the desk's own panel `ready`) and
  `src/components/phone/PhoneReady.tsx` (the phone's More sheet), and by
  `src/components/RemoteReady.tsx` on the remote controller page, which hold no rule and no sentence.
  One drawing, `src/components/ReadyList.tsx`.

## Checks

`npm run showready`: a good night reads ready, and each fault planted one at a time turns its own
line and no other (229 cases, shard `logic`).
