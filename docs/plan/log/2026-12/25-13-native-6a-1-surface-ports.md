# 13-native-6a-1: the plate's surfaces handed to the helper as mach ports (behind a word)

Ships: 13-native-6a-1a

The Dawn plate's IOSurfaces crossed from the app to its Node helper by number: the app made
them `kIOSurfaceIsGlobal`, wrote their ids in the `open` line, and the helper's dawn.node
called `IOSurfaceLookup`. Apple calls the flag deprecated, and a global surface can be opened by
any process on the Mac that guesses a small number. This PR builds the other road and leaves it
off until the show Mac has read it.

With `CG_SURFACE_PORTS=1` in the app's environment the app checks a name in with the bootstrap
server (`art.chromaglass.plate.<pid>.<random>.<n>`), tells the helper the name in
`CG_SURFACE_SERVICE`, and makes its surfaces without the global flag. The JSON lines do not
change: an `open` or a `resize` still names ids. For each id the helper's dawn.node
(`importIOSurfaceByPort`, built by `mac/dawn/build.sh`) sends one mach message to that name
and gets the surface's port back (`IOSurfaceCreateMachPort`, `IOSurfaceLookupFromMachPort`).
The app answers only its own helper: the asker's pid is read from the kernel's audit trailer on
the message, not from anything the asker wrote, and compared with the child's. Without the
word nothing changes: the surfaces are global, the helper looks them up by number, and a
helper whose dawn.node is older than this PR (no `importIOSurfaceByPort`) keeps to numbers and
says so in its `ready` (`by`) and on stderr.

The pieces: `mac/Sources/CGSurfacePorts/` (C, the message, the server, the client as a
`static inline` the add-on compiles in, and a two-process check), `PlateSurfacePorts.swift`,
three lines in `DawnPlate.swift`, `ImportIOSurfaceByPort` in `mac/dawn/DawnIOSurface.cpp` with
its edits in `apply.mjs` and `build.sh`, `scripts/dawnplate-surfaces.mjs` (the helper's choice).

Measured:
- `npm run surfaceports` (new, logic shard): 30 lines ok. The helper's choice over five
  environments, the real `apply.mjs` run on made Dawn trees (fresh, already patched, patched by
  the older edit and ending on the fresh tree's bytes, an anchor missing), the app's lines and
  the check's second process as code with the comments taken out, and the reader of the app's
  check line against 16 wrong answers, each failed by its own number. One skeptic read of the
  first draft (27 lines) planted 13 faults and all 13 stayed green, most by leaving the old
  sentence in a comment beside a changed line; planted again on this draft with four more,
  16 of 16 are red (the pid guard gone or `|| true`, the flag back to `true`, the word's guard
  gone, the port function importing by number, the second process's lookups turned or its
  bits never raised, the surface made without the flag, macpack passing its line whatever the
  verdict, the reader not reading `drawn`, `local` or the status, the host importing itself).
- `npm run macshell -- --core`: 336 of 336 (it read 335 of 336 on the first draft, which
  found the asked-for surface by reading the hold of named sets; the count of uses of that hold
  is pinned at four, so the lookup now goes by number inside the app and the hold is untouched).
  With main brought in (the split of `DawnPlate.swift` and six more merges): 350 of 350.
- The two-process proof runs only on a Mac, in the PR's `Native Mac app` job and on every
  packed app after it (`node scripts/macpack.mjs --check`, the line "a second process is handed
  a surface that is not global by mach port, and cannot find it by number"): the packed binary makes a non-global surface
  and a global one, spawns itself as a child, and the child must fail to find the first by
  number, find the control by number, get the first by port, draw into it, be refused an id
  the app never made, and the parent must read the child's pixels back.
- What no automated run reads: the app's own answer. The two-process run answers with the
  check's own block, so `PlateSurfacePorts.swift`, the pid guard in `DawnPlate.swift` and
  dawn.node's `importIOSurfaceByPort` are held as text here and run for the first time on the
  owner's Mac (`docs/plan/needs/13-native-6a-1-ports-mbp.md`). And a pull request's packed app
  is signed ad hoc without the hardened runtime: the release run's `macpack --check` is the
  first reading of the new line under a Developer ID signature and the hardened runtime. If
  that line is red there it holds a release, though the road is off by default; the fix is in
  the check's two processes (or an entitlement), not in the bar.

## Found
- **13-native-6a-1a** (S): the port road itself, built and checked, taken only with
  `CG_SURFACE_PORTS=1`. Shipped here.
- **13-native-6a-1b** (S, open): film frames still cross by number (`FilmFrames.swift` makes
  global surfaces, `scripts/dawnplate-film.mjs` calls `dawn.importIOSurface`). Give them the
  same road: the plate's answer is a lookup by number inside the app, which finds a film
  frame as it finds a plate surface, so it is the helper's film import and the flag in
  `FilmFrames.swift`.
- **13-native-6a-1c** (S, open): make ports the default and drop `kIOSurfaceIsGlobal` from the
  plate, after the reading in `docs/plan/needs/13-native-6a-1-ports-mbp.md` and after a release
  build has carried a dawn.node with `importIOSurfaceByPort`. Until then a release whose
  dawn.node is older would open nothing with the word on, which is why the word is off.
- **13-native-6a-1d** (S, open): `macpack --check` proves the message and the surface between
  two copies of the app's binary, not through Node and dawn.node. On the release Mac, where the
  packed app carries the helper, add a line that runs the packed helper with
  `CG_SURFACE_SERVICE` set and reads `by: port` from its `ready`. That would also be the
  first automated run of the app's own answer, if the service is the app's and not the check's.

## Notes
- **13-native-6a-1**: stays open for 6a-1b and 6a-1c. With the word on and `CG_METAL_PLATE=1`
  forcing the plate, a helper that cannot open by port writes no refusal (a forced run never
  does), so the first reading should be taken without the force as well.
- **13-native-6a-2b**: not built, and not only for want of a Mac. The plan says it is worth it
  only if 6a-2a's paint to light shows the round trip, and the readings on file (57 ms at 512
  squared on the wall clock, 2026-12-22) do not split the helper's `drawn` line out of that
  figure. The public way to hand an `MTLSharedEvent` across processes is an
  `MTLSharedEventHandle` in an XPC coder, and the app and its Node helper share a pipe and now
  a mach name, not an XPC connection; a handle's mach port is not public API. So the order is:
  time the `drawn` round trip alone on the show Mac (sent-to-drawn against the GPU's own
  completion), and only if it costs a refresh build a small XPC listener beside the surface
  ports for the one handle.
