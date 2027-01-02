# 34a-rev-7: the lens pass's three review fixes each have a fault that turns the check red

Ships: 34a-rev-7

PR 2794 made the lens pass cheaper at 4K and its review found three things the first version got wrong. `npm run lenspass` got a line for each (PR 2799), but a line nobody has seen fail is only a hope. So `scripts/mutants.json` now puts each one back, and the nightly mutation run keeps trying them.

| Fault put back | What it does to a show | `lenspass` with it in |
|---|---|---|
| `lens-hidden-plate-keeps-its-place` | the plate that Fractal Tunnel hides still holds its place in the profiler, so Auto quality adds up a time that no longer happens | red |
| `lens-hidden-plate-holds-its-picture` | a whole 4K picture of graphics memory is kept for a plate nobody draws | red |
| `lens-half-size-mix-built-on-the-frame` | the first lens picked on a 4K projector compiles a shader on its frame | red |

Measured with `npm run mutate -- --only <the three>` on PR 2794's code before it merged: 3 caught, 0 missed, about a minute each.
