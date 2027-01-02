# Four lens checks made ready for shaders and noise that are kept

Ships: none

Checks only: nothing in `src/` changes. Reviewing the build of 34a-rev-3, 34a-rev-5 and 34a-rev-6 (PR 2794), four checks were run on that build and on main. Five lines were red for reasons of their own, and three faults of the build were not caught by any line.

**Lines that were red, and why.**

- **`npm run cartridgepasses`** said "fourteen places" and read fifteen on main: 34a-22a gave a cartridge's shader the plate's surface at place 14. The line now says fifteen.
- **`npm run cartridgepasses`** and **`npm run cartridge`** asked for the same text twice and counted a build each time. Once a built text is kept (34a-rev-3), the second asking builds nothing. Each case has a text of its own now. The count of pictures left after a pass is let go allows the one shared 256 by 256 noise, and a second pass is made and let go to show it stays one.
- **`npm run lensreal`**, group 7, reads the frame drawn before the next lens's shader is built, and left for a text it had built a few draws earlier. With that text kept there is no such frame: it read a difference of 4.85 where the bar is 0. It now leaves for a text never built before (`fresh` in `scripts/lab-lens.ts`) and reads 0 on main and on the build.
- **`npm run lenspass`**, line `half`, read Living Silk as 0 from the bare plate: the lens draws the liquid's own nematic field, and the lab's steps never told the liquid a nematic lens was on. They do now, and it stands 120 of 255 from the plate.

**Three new lines in `lenspass`.** All hold on main, and each was red on the build:

- No pass is given a place in the profiler and then left out of the frame. Under Fractal Tunnel the plate took its place and drew nothing, 15 times in the run, so the last true reading stood still and Auto quality went on adding it up.
- The picture the plate keeps between steps is let go under a lens, hidden or not. Under the tunnel it was held.
- On a 4K picture every lens is drawn from what was built ahead of the show. The half-size lens's mixing shader was built on its first frame.

| Check | Main before | Main now |
|---|---|---|
| `lenspass` | 12 passed, 4 owed | 15 passed, 4 owed |
| `cartridgepasses` | 22 passed, 1 failed, 11 owed | 23 passed, 11 owed |
| `cartridge` | 96 passed | 96 passed |
| `lensreal`, group 7 | 7 passed | 7 passed |

On the build with its three faults repaired, `lenspass` passes all 19 with nothing owed.

**The guard that could not ask.** `checkguard`, the first step of every pull request's CI job, asks GitHub's API for the pull request's commits. On 2027-01-02 GitHub refused it (HTTP 403) on this pull request, twice, and on #2305, and both went red with nothing wrong in them. All of a repository's jobs share one hourly allowance there. A refusal is answered from git now, which holds the same list: on this pull request, two commits deep as CI checks out and with the API refused, it reads the same commit and passes in under 5 s. Four lines in its self-test hold it, over a made repository with main merged into the branch; with the fallback taken out the self-test fails.

## Found

- **34a-rev-7** (S, open): the three new `lenspass` lines have no fault in `scripts/mutants.json` yet, because the code each fault would break (the skipped plate, the half-size mix) is not on main until PR 2794 merges. Add one for each after it.
