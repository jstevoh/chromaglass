# 13-native-6c: the page does none of a plate's work while Metal draws it

Ships: 13-native-6c

The wall. With View → Plate Drawn by Metal on, the Mac app's helper runs the engine and
draws the plate under a transparent page (13-native-6b-14). The page's own engine already
stayed unmounted there (`engineInWorker` is true under the app's door, so the plate's canvas
never takes a context), but the page still did a plate's work around it, all of it thrown
away at the door. Measured on the built page in Chromium with a stand-in door, before this
change: one `navigator.gpu.requestAdapter` as the page started, for a device nothing would
use; 138 `createImageBitmap` calls, 112 of them in three seconds of a playing film and a
poured video (a copy of every decoded frame, made and then dropped by `wireOf`, with the
mark and a poured still beside them); and the projector's frame ask
(`window.__chromaglassFrame`) offered, each call of it pumping those copies and posting a
`draw` the door also drops.

Now, under the door:
- `src/main.tsx` asks for no GPU as it starts (`macDrawsPlate()` in `src/lib/macApp.ts`,
  the door being on the window, which the app's user script puts there before the page's
  first script).
- `makePagePictures` takes `bitmaps` (whether this thread can take one) and `without` (told
  what was skipped); for the Mac's thread the film's frames, a poured video's frames, a
  poured still and the mark are never made. The film's kind still crosses. The thread says
  once per kind what the page went without, where it used to say once what stayed behind.
- Poured words with a logo pour the words alone (the logo was a bitmap).
- The frame ask is not offered, so nothing on the page can ask a helper-drawn plate for a
  page-drawn frame.

After: 0 adapter asks, 0 bitmaps, no `picture`, `pour` or `draw` posted or kept, the frame
ask undefined; the same page without the door (the control, `?engine=worker`) still makes
its 1 ask and 110 bitmaps in three seconds, posts the film's and the pour's frames, the
still and the mark to its thread, and posts a `draw` for each call of its frame ask.

Checks: new `npm run metalpage` (shard `browser`, no GPU: nine lines, four of them red on
the code before this, each door line against the same page without the door; the one
reviewer pass on it took out a line about the plate canvas's context that could not fail
and added the control for the frame ask and the `draw`) and three new
lines in `npm run enginewire` (`makePagePictures` with stand-in videos: 8 bitmaps and 8
posts for a thread that takes them, none for one that does not, the film's kind crossing
either way, all four skips told). The reading in the app's own WebKit, and what the saved
work is worth in the WebContent process, is `docs/plan/needs/13-native-6c-mbp.md`. No phone
change: this is the Mac app alone, and it stays behind View → Plate Drawn by Metal (off).

## Found
- **13-native-6c** (M, shipped by this entry): the wall. While Plate Drawn by Metal is on, the
  page does none of a plate's work of its own. Named in the Metal week's lane brief and
  13-native-6b-14's entry, with no row of its own until now.
- **13-native-6c-2** (M, open): the Design desk's Preview (the draft plate) still mounts the
  page's own WebGPU engine with Metal on, an opaque second plate in a box over the Metal
  layer, and the one place the page still asks for a GPU there. It wants its own helper
  plate, or a view of the wall's.
- **13-native-6c-3** (S, open): a film and a poured video still decode on the page with Metal
  on though no frame of them is read. Stop the page's playback once the surface lane
  (13-native-6b-3) plays the desk's file, keeping the element only for its clock and sound.
- **13-native-6c-4** (M, open): a poured still, the mark and poured words' logo cannot reach
  the helper: `PictureRef`'s `pixels` kind is declared in `src/engine/messages.ts` and read by
  no engine. The client's logo reveal needs it (or the surface kind) before it can play on
  Metal.
- **13-native-6c-5** (S, open): the thread under the door still posts the small words the
  door drops (`resize`, `frame`, `calls`, `visibility`, `license`), one JSON test each. Free
  beside what this item stopped, but they are a plate's work too.
- **13-native-6c-6** (S, open): under `?engine=worker` in a browser the page's early GPU ask
  may be wasted the same way (the worker asks for its own device). Not measured here.

## Notes
- **13-native-1h**: with Metal on the projector's page gets no frames at all now (its ask is
  not offered, where before it was offered and answered by nothing); the second screen under
  Metal is this item's to draw from the helper.
- **13-native-6b-3**: the page no longer copies film frames under the door, so the desk's
  film on the Metal plate is wholly this lane's: the page still posts the film's kind and
  plays the element.
- **13-native-6**: the wall is in; the switch can go on by default (6g) once 6c-2 has an
  answer for Preview.
