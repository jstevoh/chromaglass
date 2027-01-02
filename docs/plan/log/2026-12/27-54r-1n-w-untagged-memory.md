# 54r-1n-w: the page's untagged memory growth is JavaScriptCore's SequesteredArenaAllocator

Ships: 54r-1n-w

Measured on a 16 GB Apple M4 Mac running macOS 27.2.1 against `origin/main` `ff610969e`, using the
native app's page plate in show mode (`CG_METAL_PLATE=0`, no stream, no recorder,
`--look-minutes 1`, runs not meant to pass) driven by a scratch harness reusing `pageQuestion`
(`scripts/nativesoakPage.mjs`) and `appWebKit` (`scripts/nativesoakOwn.mjs`). No app code and no
check changed.

**How stacks were captured.** Passing `MallocStackLogging=lite` alone to `ChromaGlassNative`
recorded stacks for the host process only (`malloc_history` on `com.apple.WebKit.WebContent`
returned `The target process has no stack logs`). Passing `__XPC_MallocStackLogging=lite` alongside
it propagated stack logging into `com.apple.WebKit.WebContent`, allowing `malloc_history <wcPid>`
on the exact `Untagged` VM region start addresses reported by `vmmap -v <wcPid>`. Under
`__XPC_MallocStackLogging=lite`, WebKit routes its heap through system `Malloc Small` instead of
`WebKit Malloc` (`0.30`–`0.34 MB` in `WebKit Malloc`, `236.06`–`438.25 MB` in `Malloc Small`). A
10-minute control run without `MallocStackLogging` therefore confirmed the same `Untagged` region
growth under normal `WebKit Malloc`.

**What holds the growth.** All 48 surviving new plain `Untagged` regions between minute 1 and
minute 15 in the stack-logged run are `512K rw-/rwx SM=PRV` anonymous `mmap` granules allocated by
`WTF::SequesteredArenaAllocator::Arena::addGranule` on `JSC::JITWorklistThread::work()`:

- 43 of 48 (`DFG::Plan::compileInThreadImpl()` -> `DFG::Graph::Graph`):
  ```
  JSC::JITWorklistThread::work()
   -> JSC::DFG::Plan::compileInThreadImpl()
   -> JSC::DFG::Graph::Graph(JSC::VM&, JSC::DFG::Plan&)
   -> void* WTF::SequesteredArenaAllocator::Arena::allocateImplSlowPath<(WTF::SequesteredGranuleProvider::AllocationFailureMode)0>(unsigned long)
   -> WTF::GranuleHeader* WTF::SequesteredArenaAllocator::Arena::addGranule<(WTF::SequesteredGranuleProvider::AllocationFailureMode)0>(unsigned long)
   -> mmap
  ```
- 4 of 48 (`DFG::Plan::compileInThreadImpl()` -> `FTL::compile` / `FTL::lowerDFGToB3`):
  ```
  JSC::JITWorklistThread::work()
   -> JSC::DFG::Plan::compileInThreadImpl()
   -> JSC::FTL::compile(JSC::FTL::State&, JSC::Safepoint::Result&)
   -> JSC::B3::prepareForGeneration(JSC::B3::Procedure&)
   -> JSC::B3::generateToAir(JSC::B3::Procedure&)
   -> JSC::B3::duplicateTails|fixSSA|lowerToAir(...)
   -> void* WTF::SequesteredArenaAllocator::Arena::allocateImplSlowPath<(WTF::SequesteredGranuleProvider::AllocationFailureMode)0>(unsigned long)
   -> WTF::GranuleHeader* WTF::SequesteredArenaAllocator::Arena::addGranule<(WTF::SequesteredGranuleProvider::AllocationFailureMode)0>(unsigned long)
   -> mmap
  ```
  (One of the four entered via `JSC::FTL::lowerDFGToB3` -> `LowerDFGToB3::compileNode` ->
  `Output::add` instead of `FTL::compile`.)
- 1 of 48 (`BaselineJITPlan::compileInThreadImpl`):
  ```
  JSC::JITWorklistThread::work()
   -> JSC::BaselineJITPlan::compileInThreadImpl(JSC::JITCompilationEffort)
   -> JSC::JIT::compileAndLinkWithoutFinalizing(JSC::JITCompilationEffort)
   -> JSC::JIT::privateCompileMainPass()
   -> JSC::JIT::emit_op_get_by_id(JSC::BaseInstruction<JSC::JSOpcodeTraits> const*)
   -> void* WTF::SequesteredArenaAllocator::Arena::allocateImplSlowPath<(WTF::SequesteredGranuleProvider::AllocationFailureMode)0>(unsigned long)
   -> WTF::GranuleHeader* WTF::SequesteredArenaAllocator::Arena::addGranule<(WTF::SequesteredGranuleProvider::AllocationFailureMode)0>(unsigned long)
   -> mmap
  ```

Across those 48 surviving `512K` granules (`24 MB` virtual), `vmmap -v` at minute 15 recorded
`16K`–`496K` dirty+swapped per granule (median `96K`, mean `155.3K`, total `7456K` / `7.28 MB`).
Five `512K` regions unmapped between snapshots (`m001`->`m003`, `m003`->`m006`, two in
`m009`->`m012`, and `m012`->`m015`): the four caught by earlier `malloc_history` snapshots were all
FTL/B3 (`GreedyAllocator::run`, `Output::store`, `Output::patchpoint`, `lowerToAir`), and the
fifth (`154980000-154a00000`) reported `no stack logs found for 0x154980000` at `m009`, while the
`DFG::Graph::Graph` granules persisted throughout the run. `Untagged (media)` stayed at `0.52 MB`
(one `528K` `ConsumerSharedCARingBuffer::map` region replaced an earlier `528K` region), and
`Untagged (graphics)` stayed at `3.30`–`3.27 MB`.

**15-minute run with `__XPC_MallocStackLogging=lite` (`--look-minutes 1`).** Minute readings from
`footprint -f bytes` (and `512K rw-/rwx SM=PRV` counts from the `vmmap -v` snapshot taken just after
each minute's `footprint`):

| minute | `Untagged` MB (`fp`) | `512K rw-/rwx` regions | `JS JIT Generated Code` MB | `Malloc Small` MB | `Untagged (media)` MB | `Untagged (graphics)` MB |
|---|---|---|---|---|---|---|
| 1 | 12.09 | 7 | 18.98 | 236.06 | 0.52 | 3.30 |
| 3 | 13.53 | 13 | 22.19 | 271.14 | 0.52 | 3.30 |
| 6 | 15.36 | 25 | 23.31 | 260.75 | 0.52 | 3.30 |
| 9 | 17.09 | 35 | 23.48 | 266.17 | 0.52 | 3.27 |
| 12 | 18.17 | 43 | 23.89 | 295.27 | 0.52 | 3.27 |
| 15 | 19.72 | 54 | 25.72 | 438.25 | 0.52 | 3.27 |

Seconds after `fp-m015.txt`, `snap-m015` `footprint.json` read `21.98 MB` (`99` regions,
`13.41 MB` swapped subset). Even between minutes 6 and 13, when `JS JIT Generated Code` moved only
`0.67 MB` (`23.31` to `23.98 MB`), `Untagged` climbed `3.09 MB` (`15.36` to `18.45 MB`).

**10-minute control without `MallocStackLogging` (`--look-minutes 1`).** Confirmed the same climb
under normal `WebKit Malloc` (`11.97 MB` at min 1 to `15.97 MB` at min 10, `+4.00 MB` in 9 min):

| minute | `Untagged` MB (`fp`) | `512K rw-/rwx` regions | `JS JIT Generated Code` MB | `WebKit Malloc` MB | `WebAssembly Memory` MB |
|---|---|---|---|---|---|
| 1 | 11.97 | 7 | 19.14 | 155.66 | 22.55 |
| 3 | 12.95 | 16 | 23.11 | 189.64 | 25.91 |
| 6 | 14.61 | 29 | 25.50 | 232.67 | 29.41 |
| 10 | 15.97 | 43 | 26.19 | 254.17 | 39.31 |

Between `m001` and `m010` in the control, `37` new `512K rw-/rwx SM=PRV` regions appeared
(`448K` dirty + `3696K` swapped = `4144K`), `1` `512K` region left (`304K`), and `1` `528K`
`Untagged (media)` region replaced `1` gone `528K` region. Net `+3840K` (`3.75 MB`) matches the
`+4.00 MB` `Untagged` climb.

**What the ~12 MB minute-1 baseline holds** (from the stack-logged run at `m001`):

- `20x` `r--/r-- SM=PRV` read-only tables (`3104K` dirty + `2304K` swap = `5408K`, unchanged all run).
- `SharedMemory::allocate` (`mach_vm_allocate`): `2064K` (`RemoteRenderingBackendProxy::ensureGPUProcessConnection`),
  `2064K` (`RemoteGPUProxy::create`), `1040K` (`RemoteAudioDestinationProxy::connection` /
  `ProducerSharedCARingBuffer::allocate`), `144K` (`WebProcess::platformInitializeWebProcess`),
  `16K` (`RemoteAudioDestinationProxy::startRendering`).
- `6x` `512K` `WTF::SequesteredArenaAllocator::Arena::addGranule` (`1296K` dirty + `176K` swap).
- `1x` `512K` `WTF::SequesteredImmortalAllocator::allocateImplSlowPath` (`16K`).
- `2x` `16K` `caulk::alloc::page_cache_monitor::enable_preallocation` (`32K` swap).

**Limits of this measurement.** Both runs were short (`15` and `10` minutes) at `--look-minutes 1`
(not a 3-hour soak at `--look-minutes 6`), and the app was stopped at the final minute before
`pageQuestion`'s trailing `+90 s` wait so no `page-result.json` was written. This names what drove
the entire untagged rise in those windows; it does not rule out a second slower source appearing
only past minute 15, nor confirm from WebKit source why `DFG::Graph` granules persisted while
FTL/B3 granules were unmapped.

## Found

- **54r-1n-w2** (S, open, after the shows): `JSC::DFG::Graph::Graph` allocations in
  `WTF::SequesteredArenaAllocator` kept adding `512K rw-/rwx SM=PRV` `mmap` granules on macOS
  27.2.1 (`7` to `54` in 15 min with stacks; `7` to `43` in 10 min without) even when
  `JS JIT Generated Code` barely moved (`23.31` to `23.98 MB` over minutes 6–13). Check in a
  longer run at `--look-minutes 6` (with `vmmap -v` snapshots, no MSL needed to verify the region
  kind) whether those granules are the whole 3-hour `12` to `44 MB` climb, and whether the cause is
  an upstream WebKit/JSC `SequesteredArenaAllocator` retention bug or repeated DFG compilation of
  new code from the app.

## Notes

- **13-native-11**: In the 10-minute no-MSL control (`--look-minutes 1`), `WebKit Malloc` rose
  `155.66` to `254.17 MB` and `WebAssembly Memory` varied `22.55` to `64.69` to `39.31 MB`; neither
  was stack-logged here. The `Untagged` growth (`11.97` to `15.97 MB`) is WebKit/JSC's own
  `SequesteredArenaAllocator`, not an app-side buffer or audio-ring leak (`Untagged (media)` stayed
  flat at `0.52 MB`).
