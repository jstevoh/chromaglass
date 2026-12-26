# 38g-2s: the closeup draws again after the shared walls

Ships: 38g-2s

Since the shared walls between pressed pockets landed (38g-2, `83df0f7`), `npm run stillcloseup` drew no picture on software WebGPU inside its 8 minutes, so "The closeup of a still plate is still, and lit from beneath" was red on main.

**It was the compile and the draw, from one cause.** A shader compiler pastes a function in at every call site. The walls were written unrolled: `airWallEdge` twice in a packed word, the word eight times in `airDiscN`, that three times in `airHere`, and `airHere` at five places in the plate, which makes 240 copies of the wall solve. The closeup at zoom 6 in a cloud session, a plate with no bubble on it:

| | before the walls | main | this change |
|---|---|---|---|
| first picture (compile and 256 pixels) | 6.2 s | 75.7 s | 6.3 s |
| a 384 px draw, twice | 1.3, 1.3 s | 11.0, 10.2 s | 1.3, 1.6 s |

`src/gpu/wgsl/bubbleShape.ts` now has one `airWallEdge` call in `airDiscN` and one `airDiscN` call in `airHere`, each inside a loop. The physics, the neighbour lists and the exports are unchanged: ten pictures of pressed pockets (five plates, flat and closeup, up to fourteen neighbours round one pocket) match main's byte for byte, 0 of 4,096,000 bytes differ.

`npm run stillcloseup`: no line in 9 min before, every line ok in 2 min 49 s after. `npm run bubbleraft`: 10/10, as before. The check's bar and input are untouched.

Read again on main at `0b68727`, with the closeup's lens-depth lines of 38q-2 in the check: 39 of 39 in 3 min 11 s, as it read at `11bae14` before the walls. That answers `docs/plan/needs/38g-2s-stillcloseup-stalls.md`, which landed while this was in review, so its file is gone.

## Found
- **38g-2s** (S, GPU): the closeup's compile and draw stalled by the unrolled shared walls; fixed here.
- **38g-2t** (S, check): nothing at pull request time sees a shader grow like this, because the browser and lab checks run on main only. A node check could count each WGSL function's pasted copies through the call graph (240 for `airWallEdge` on `83df0f7`) and fail a function past a set number.

## Notes
- **38g-2**: what the walls cost a real GPU's compiler now is not read (`docs/plan/needs/38g-2s-walls-cost-mac.md`).
