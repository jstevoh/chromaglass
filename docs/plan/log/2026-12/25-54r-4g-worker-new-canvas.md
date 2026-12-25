# 54r-4g: a plate drawn from the worker comes back after the GPU process crashes

Ships: 54r-4g

With the engine in its worker (`?engine=worker`), a crash of the browser's GPU process left the
plate black for good, while the crash log said it had come back. Shows run the engine on the page,
which recovers, so nothing on a wall was at risk; it had to be closed before the worker can become
the way everybody runs.

**What happens.** After the crash the worker gets a new device and lays its liquid on it, and its
timers and messages carry on, but `requestAnimationFrame` never fires in it again. It is the
browser's doing: a page with none of our code, one canvas handed to a worker and cleared to a
colour every frame, stopped at 151 frames and had drawn no more 11 s later. A device that is only
destroyed does not do it, nor does a canvas the page draws itself.

**What did not help.** Drawing from a timer (the frames are drawn and never reach the screen),
resizing the canvas, and `unconfigure()` when the loss arrives. A second canvas handed to the same
worker drew at once: 148 frames at the crash, then 472, 970 and 1450.

**What changed.** After a loss the worker asks the page for a canvas (`canvasAsk`) in place of
mounting again on the one it has. A canvas can be handed over only once, so the page makes a new
element, moves the pointer's listeners and the size watch to it, and sends it (`canvas`); the worker
mounts on that one. The worker itself is kept, and its liquid with it. It asks on every try
of the ladder, eight at most, since the page cannot tell which kind of loss it was. A rebuild that
follows no loss keeps its canvas, and the Mac's helper, which draws on the app's surfaces, mounts in
place as before.

**Measured** with `scripts/crash.mjs --worker`, section 8, which crashes the process
(`PW_WEBGPU=1 PW_PRESENT=1`, software WebGPU):

| | before | after |
|---|---|---|
| comes back with its liquid and goes on drawing | no, the loop never turned again | yes, 1 layer at 256², 5 fields |
| without the "GPU stopped" page | not read, it never came back | yes |
| a press on the plate reaches the engine | not read | yes |
| on a new canvas the page gave it | line not written yet | yes |
| lines | 4 of 7 | 8 of 8, and one skip |

The press is a new line: the new element has none of the old one's listeners, so a plate could come
back and take no hand. The skip is "painted": this bench's report carries no picture while the plate
is drawing. A screenshot taken there shows the plate lit, and the Mac reads the line itself
(`docs/plan/needs/54r-4b-dark-seconds-mac.md`). With the engine on the page the section stays green.
`npm run seamwords` holds each link of the ask in the source, `npm run enginewire` the new word.

**A hand on the glass at that moment.** Review found that the listeners moving to the new canvas left
a held chord's tool behind: three fingers down lend Blow, and with the listeners gone the lift gave
nothing back, so the desk stayed on Blow. A five-finger grab kept its turn and its tip the same way.
`src/engine/pointer.ts` gives both back as it lets go of a canvas. `npm run nativefingers`: three of
its new lines red before, all green after.

`npm run engineworker` needs a real GPU and was not read here.

The phone draws the same engine through the same component, so it has the same recovery, touch
included; nothing on its desk changes.

## Found

- **54r-4h** A recording made on the page with the engine in its worker holds the canvas it started on (`src/app/useRecording.ts` takes `#liquid-canvas` once, for its capture track). After a crash the plate moves to a new canvas and the take goes on filming the old one, still. It was frozen before this too, with the plate. Give the recorder the new canvas's track, or end the take and say so.
- **54r-4i** While the plate is dark after a crash in worker mode, the output panel's small preview takes the new canvas's unset size and reads 2:1 until the first frame (`OutputPanel.tsx`). Cosmetic.

## Notes

- **54r-4c** Unchanged: what the projector's window and the Mac app's Metal wall show during the dark.
