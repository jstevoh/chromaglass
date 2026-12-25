# The helper that draws the native plate no longer dies of a buffer let go of while its map waits

Ships: 13-native-9e

What was reported. In the native Mac app the plate is drawn by a helper, a Node process running the
engine on Dawn. On the MacBook Pro it ended by itself with signal 11 in most app runs since 12-21. A
show that meets it loses its plate, and the page then lets go of the Mac's sound as well.

What was found. Twenty of the Mac's twenty-one crash reports of 12-21 to 12-25 are one crash, 5 to 70
seconds after the start: Dawn's Node binding rejecting a promise that Node had already freed. (The other
is a Metal abort, fixed by #2103.) It comes in three steps.

1. A buffer is destroyed or unmapped while its `mapAsync` still waits. The binding rejects the promise
   there and then, as WebGPU asks.
2. Nobody holds a settled promise, so the next garbage collection takes it, and the promise's finalizer
   deletes the C++ state behind it.
3. Dawn's own callback for that map arrives on a later turn with a bare pointer to that state. It reads
   freed memory, and when the bytes there happen to say "pending" it rejects a promise that is gone.

It needs a collection between the first step and the third, which is why it came and went. The fault is
in the published `webgpu` 0.6.2 on every platform, so it was reproduced in the cloud, on Linux, with no
part of our engine: `scripts/dawnmaps.mjs`.

What changed. `mac/dawn/apply.mjs`, which already patches Dawn's binding for the IOSurface import, now
makes the promise's state shared: the finalizer gives up JavaScript's share and the last C++ copy frees
it, so the late callback reads "rejected" and returns, as its own code meant to. The same callback also
wrote into the buffer's wrapper after that was collected (valgrind found it); it now asks first whether
the wrapper lives. The engine is unchanged: letting go of a buffer whose map waits is allowed.

What it measured.

| | unrepaired | repaired |
|---|---|---|
| cloud, runs that destroy or unmap mid-map (300 turns of 8 buffers) | 9 of 10 died | 0 of 10 died |
| cloud, runs that drop the buffer object, its map waiting | 0 of 5 died | 0 of 5 died |
| cloud, runs that only read | 0 of 5 died | 0 of 5 died |
| valgrind, bad reads or writes: destroy, unmap | 1, 1 | 0, 0 |
| MacBook Pro, app runs of 75 s with the page driving | MBP-PENDING | MBP-PENDING |

The dropped-buffer row looks idle and is not: a build with the promise repaired and the wrapper's guard
taken out died in 5 of 5 of those runs and in none of the others, so that row is what holds the second
half of the repair. The cloud runs overwrite freed memory, so that a bad read shows and is not luck.

Checks. `npm run dawnmaps` fails the day the published package stops dying (then the patch can go), and
with `CG_DAWN_NODE` it also asks that the built one lives through all four arms. `mac/dawn/build.sh`
ends with it, so a build that lost the repair does not finish. `npm run helperlives` (a Mac, in the
app) launches the real app over and over with the built helper, beside an unrepaired one
(`--control`), or says that it ran without one (`--no-control`).
`npm run surfaceports` reads that the patch lands whole on Dawn's text and once only.

## Found

- **13-native-9e-1** (S, before the show): the repair lives in `dawn.node`, not in the page, so an
  installed app keeps the crash until a native release is built from a commit with this in it. The
  release run builds `dawn.node` itself. Nothing before that release has it.
- **13-native-9e-2** (S): the same binding keeps a bare pointer to its instance, and aborts if the `GPU`
  object is collected while work waits. `scripts/dawnplate-host.mjs` holds its own for the process's
  life, so the app cannot meet it; a new script on Dawn in Node must hold it too.
- **13-native-9e-3** (S): both faults are upstream's. Report them to Dawn with `scripts/dawnmaps.mjs`'s
  few lines, on the owner's word, and drop our patch when a release carries a repair.
- **13-native-9e-4** (S): 9e also said a take asked for in HDR without `--from-page` came out H.264
  bt709 (still so on 12-24). That is another fault, not read here.
