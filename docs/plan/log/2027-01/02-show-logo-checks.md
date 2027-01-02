# The sharp pour, the Logo Stencil and the saved logos get their checks

Ships: 50l-4f, 37x-12e-k

PR 2716 added three things the January show uses, and none had a check that would notice it gone: the sharp picture laid over a poured logo or still (`src/gpu/pourMapPass.ts`), the black card cut to the loaded logo (the Logo Stencil look), and the shelf of saved logos. `npm run enginehelper -- --reveal-only` passes with the sharp picture taken out of the frame, because the dye under it changes the plate as much. Nothing was found broken. Each check below was shown red on faults put back one at a time, and those faults are in `scripts/mutants.json` for the weekly mutation run.

| Check (`scripts/checks.json` name, shard) | Command | Today | With the fault back |
|---|---|---|---|
| "A poured logo or picture is sharp, and goes when it should" (fifth) | `npm run showlogo -- --part=pour` | stripes two and a half screen pixels wide read -192 levels for a still and -206 for a logo, the four corners within 18 levels of what was sent | the same engine without the pass reads -0.1 and 10.1: the dye alone |
| "A kept logo stays sharp until the next look" (fifth) | `-- --part=kept` | with Logo keep on, -206.2 at the press and -208.7 twenty seconds of show later | the pass fades it out from 17.7 s |
| "The black card is cut to the logo that is loaded" (fifth) | `-- --part=stencil` | the plate shows through the logo's shape at 190 and the card beside it reads 5 | see the mutants |
| "A logo loaded once stays on the shelf" (browser4) | `npm run logoshelf` | 24 of 24 lines, with the browser's database and without it | see the mutants |

What they hold. A poured still and a logo land the right way up, in place and on a dish turned to any angle; a new look, Clear and the drain each take the picture away, all of it (0 pixels of its colours left anywhere, 4848 where it is whole); a logo keeps still while it is held and is carried off by the liquid once let go (the stripes gone to 6 levels, its colours still there). The stencil cuts to the loaded logo the right way up, reads a logo on a white ground as it reads a clear one, colours the light where the logo is coloured, goes out of focus with Lift, is the same through the camera, and is a star when no logo is loaded. A loaded logo is still on the shelf after a restart, one click puts that very picture on the plate, the same file is kept once, a new version under the old name is kept beside it, a removed one stays removed, and the free tier keeps nothing.

All three run the app's own code: the two on the plate go through the Mac app's helper (`scripts/dawnplate-host.mjs`) as the app talks to it, the shelf is the app's own panel in Chromium. The pictures are made in the scripts: no client's art. The three `showlogo` parts sit on the Mac shard `fifth`, because GitHub's Linux runners have no Vulkan driver; in a cloud session on Mesa's they take 80, 80 and 35 seconds, and the shelf 9.

One review pass looked for ways to pass while measuring nothing. Eight were found and closed. The worst: a new look turns the dish as it lays and a sharp picture left behind turns with it, so reading only the places it was poured to called a whole picture "gone"; and an app that never used the browser's database passed every shelf line from the small second store.

Not held: how any of it looks on Metal or on the wall (`docs/plan/needs/37x-12e-mbp.md`), the boxes and edges of the pour (`npm run pouredge`), and what the first press costs (37x-12e-n).

## Notes

- **37x-12e-k**: done, as `showlogo`'s `pour` and `kept` parts.
- **50l-1**: twenty-three more faults for the mutation run, all from PR 2716's features.
- **37x-12e**: what the Mac still has to say is unchanged; nothing here stands for a reading on Metal. For the night itself: the app's storage goes by port (`13-vj-software-5.md`, found building step 1), and the saved logos are now part of it. If port 3000 is taken when the app opens, it moves to 3001 and the shelf there is empty, the client's logo with it. Before doors: one copy of the app running and no `npm run show`, then look for the logo on the shelf.
