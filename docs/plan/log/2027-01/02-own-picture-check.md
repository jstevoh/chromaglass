# 34a-33: a check for a performer's own picture or video in a cartridge

Ships: none

Checks and docs only. Nothing in `src/` changes, so no look draws or starts differently. 34a-33 itself stays open: it is Antigravity's to build, after 34a-30 and 34a-31, which touch the same files.

**What it holds today** (`npm run cartridgepictures`, about 14 s on software WebGPU, 17 lines, four of them already true). A cartridge that asks for no picture reads as it did, is compiled from the same text, stays behind one group with the same five textures, and asks the device for nothing while it runs.

**What it waits for** (thirteen owed lines, 34a-33): `file`, `studio`, `docs`, `reads`, `empty`, `cost`, `late`, `sixteen`, `pick`, `film`, `carried`, `wired`, `panel`, each explained at the top of `scripts/cartridgepictures.mjs`. An owed line that misses in any other way than it does with nothing built fails, and so does one that passes.

**How it was proved.** A trial build of the whole feature, with the passes of 34a-30 under it, was made outside the branch and thrown away: 17 of 17 lines pass on it. Eighty-six faults planted in it one at a time each turn a line red, and nine right builds written another way (frames by a timer or by the page's own clock, a label in place of a button, a size rounded down, a bitmap closed a moment later) pass. Twelve kinds of fault came from a review of the first version, which passed on all of them: among those a pick button that does nothing, a film that plays on unseen when its cartridge is taken away by anything but Stop, a film taken off that comes back, a large photo that is not turned, and a pick kept in the browser's own database. One fault cannot be told apart here: the option that asks the browser not to turn a photo does nothing in this browser, which turns it all the same.

## Found

- **34a-33**: the design, as the check now holds it. In the file, `"pictures": [{ "name": "Poster" }]`, one or two; a name and nothing else, so a file can never carry an address to fetch. In the shader, `cg_picture(i, uv)`, `cg_picked(i)` (1 once something is picked) and `cg_shape(i)` (width over height). Transparent outside itself and while nothing is picked, colour already multiplied by alpha, the right way up. A picture is held to 2048 on its long side and a video to 1280, never made larger. What is picked stays on the device, for this sitting only: it is not uploaded, not kept in the browser and not written into the file.
- **34a-33**: with four passes, `prevFrame` and two pictures a cartridge reads exactly sixteen textures, which is all a shader may on the devices the app runs on. Nothing else can be added to a cartridge as a texture without taking one away.
- **34a-33**, traps the trial fell in: the row that hears a compile has failed must stop the film before it forgets what was playing, or the film plays on with nobody to stop it; the app's blank texture is black and not clear, so an empty place needs a zero pixel of its own; pixels sent to the Mac app are not multiplied by alpha on the way in, as a bitmap is.
- **34a-33b** (S, open, after 34a-33): a video in the Mac app. Its engine runs in a helper that takes stills as pixels over a wire, and thirty frames a second of that is too much, so a picked video is refused there in a sentence. Shared surfaces are the road.
- **34a-33c** (idea): a picture shrunk far down shimmers, since it is read at one size only. Smaller copies of it (mipmaps) would end that, at a third more memory.

## Notes

- **34a-30**: in `scripts/cartridgepasses.mjs` the owed line `level` takes any level from 2 up, where it took 2 alone. Each of 34a-30, 34a-31 and 34a-33 raises the level by one as it lands, and 34a-30's own line would have gone red at the second of them. Nothing else of it moved: a newer file is still refused, and today's level still opens.
- **34a-30**: the kept-count line `sits behind one group of fourteen places` reads fifteen on main since a fifteenth place was added beside it. It fails on main today and is not touched here; its number waits for the owner.
