# 50d-5e-3c: the song render's check, with the engine in its worker

Ships: 50d-5e-3c

**What was wrong.** Since 50d-5e-3b a song can be rendered off a plate that draws in a web
worker, and nothing drove one on a GPU: `npm run render-app` rendered off the page's own plate
and had no word for the worker. Giving it one showed a fault in the lane first. The worker's
half of a render (`engine/renderLane.ts`) asked for the plate again at every act. A GPU lost in
the middle of a render rebuilds the plate, so the next step went to the new one, which had no
render running, and the settle after a lost frame could be answered by a plate that had drawn
none of the song. On the page the renderer holds one plate from `begin` to `end` and hears that
the GPU was lost.

**What changed.** The lane keeps the plate a render began on. A step and a settle go to that one,
so a lost GPU fails the render in the plate's own words, as it does on the page; the `end` goes
to the plate that is up, since that is the one to give back; a step with no render begun is
refused. `render-app` takes `-- --worker`, the same lines on the same renders with
`?engine=worker`, and `scripts/checks.json` has it on the Mac show shard beside the page's ("A
song rendered in the app, with the engine in its worker"). It reads the engine where the engine
is (`scripts/engineside.mjs`): the frame count, the beat and the seed come from the worker, after
it has answered that it let go of the render (the page only posts the `end`), and the canvas's
size is read once the live show has drawn, because the page's canvas takes the worker's size with
its next picture. Three lines are tighter on both paths: the lost GPU and the late fade are placed
by the film's own frame number and have to have landed inside their renders, with the fade seen
running (they went by a count of frames drawn, which the live show adds to while the song is still
being decoded); the beat clock's line fails when no beat was read at all; and a new one holds the
engine to the wall's clock after every render, because a plate left on the film's clock goes on
drawing. Two are the worker's alone: the engine measured is the worker's, and it answered after
every render. The review of the check found that the first of those would have failed on every
Mac: it asked for a global with no `document`, and the worker is given one. It asks what kind of
global it is now.

**What it measured.** `npm run renderwire`, with six new lines about a GPU lost mid-render: 5 of
the 6 red on the lane as it was, all green after. Six faults planted one at a time in copies of
the tree, 6 of 6 red (57 of 57 with the ones before). Not measured: `render-app` itself, on
either path. In the cloud both stop at the first line, "the GPU solver is the one being
measured", because software WebGPU reads no frame back, so every line after it is first read by
main's Mac show shard. The page's path changed too (the beat, the seed and the canvas's size are
read a little later than they were), so both entries want reading there after this merges.

## Notes
- **50d-5e-3b** the needs file stays, narrowed: the run is a command now, and what it does not
  read is the Smooth row while the worker plays live and whether the worker's render of a song
  is the same look as the page's.
