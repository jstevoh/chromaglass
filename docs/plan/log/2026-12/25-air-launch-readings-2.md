# The Air's launch readings, second run: the warm-up question read, levelling's start timed

Ships: none

The Air (M4, 60 Hz), 2026-12-25, main at `a2406fc2e`, which is before PR 2262, after a restart
and with load 6 to 11, so cold times may read a little slow. All three runs exited 0. The look
is Lava Pop (`look=classic`), cold meaning the shader cache was emptied first.

`openingtime -- --cold --runs 3 --variants ""`, then the same warm. Medians:

| | cold | warm |
|---|---|---|
| device given | about 2.6 s | 0.07 s |
| first step, from load | 7.52 s | 0.76 s |
| first step, from the device | 4.86 s | 0.69 s |
| building the 71 pipelines ahead | 4.80 s | 0.24 s |
| lean display compile | 1.25 s | 0.07 s |
| longest wait for a frame | 1.45 s (worst 1.52) | 0.10 s (worst 0.12) |

**What it says for 50e-5.** A warm-up that builds only each look's lean display would take about
1.2 s off a first opening after an install or update. The rest of the cold cost, about 5.6 s, is
the other pipelines and a device that arrives 2.5 s later, which only a warm-up that opens the
look, or builds everything it asks for, could pay ahead. `openingtime` cannot warm one display
alone, so this compares a cold cache with a warm one.

The gated starts, three cold openings, read from `pipelines().ledger.gated`:

| | runs |
|---|---|
| first step | 6.86, 7.35, 7.92 s |
| `fluid/slump` (3 kernels) starts after it | 0.57, 0.59, 0.62 s |
| `surfaceHeight/` (9 kernels) starts after it | 1.18, 1.26, 1.36 s |
| longest frame gap in the second after levelling starts | 16.8 ms in each, 61 frames, none dropped |

Levelling starts about where 53-12d-4 estimated (about a second) and costs no frame. Each run
has one 167 ms gap about 0.04 s after the first step, before either part starts.

## Notes
- **50e-5**: read, and its need is closed. Building the warm-up is still open.
- **53-12d-4**: slump's and levelling's starts and the frame gap are read. `filmDrain`,
  `capFace`, `mixPour`, `heatPack` and `dyeDisperse` start when built only from PR 2262, which
  this build did not have; their starts, the two films and `startup` parts 2 and 5 on the
  51-pipeline opening stay in `docs/plan/needs/53-12d-4-opening-mac.md`.
