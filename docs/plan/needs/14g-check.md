# 14g: checks for knocked audio cable, knocked projector HDMI, and songMap decode close
Need: check
Item: 14g
Waits: automated regression coverage for 14g (audio + projector) and the remaining 14s `probeCtx` close in `songMap.ts` (for 24.2)
Added: 2026-12-22

`npm run inputpick` and `npm run secondsong` cover the shipped halves of `14s`. The three
behaviours added for `24.2` (`14g` and `14s`'s `songMap.ts` close) have no manifest check
yet:

1. **Audio knocked cable (`14g`, `14ad-1`).** With the microphone open on a specific device
   id, end its track (`track.onended`) and remove it from `enumerateDevices`. Verify the
   desk shows `input-lost-chip` and `sound-input-lost` (and phone shows
   `phone-input-lost-chip` and `phone-sound-input-lost`), the source drops to `none`,
   putting the device back and firing `devicechange` reopens it by id and clears the
   warning, and picking another source clears the warning without reopening.
2. **Projector knocked HDMI (`14g`).** With a popup cast window open and a stubbed
   `getScreenDetails`, fire `screenschange` with the second screen removed (no move), then
   with the second screen back (`moveTo` and `resizeTo` called with the projector's
   `availLeft`, `availTop`, `availWidth`, `availHeight`).
3. **`songMap.ts` failed decode (`14s`).** Stub `AudioContext` so `decodeAudioData`
   rejects; verify `close()` is called once.
