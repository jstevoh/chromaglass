# 13-native-6b-13 + 13-native-6b-11: the Metal helper opens again on the same surfaces, and imports them again after a lost device

Ships: 13-native-6b-11, 13-native-6b-13

**13-native-6b-13.** A page rebuild (a reload, a GPU-loss retry that remounts) sends the Mac
app a second `open`, and the app refused it with a `fault`: the helper took one engine a run.
Now the app forwards a second `open` re-targeted at the same surfaces (`DawnPlate.swift` counts
`reopens`) and forwards `close` too (`closes`); the helper's `open` closes the engine it already
has (`AppHost.close()`: the engine's own close, then the host's sends and queue go quiet) before it
mounts the next, and its `close` no longer ends the process. While no engine is mounted, a draw
answers `{drew:false, kept:true}`, and the app's wall keeps what it shows instead of pushing a
stale surface (`kept` in its report). The app stops ticking until the new engine says `ready`.

**13-native-6b-11.** After a lost device the engine remounts on a fresh device, but the surfaces
were imported on the old one. The host now records which device its surfaces belong to and
watches that device's `lost`; a draw on a lost device answers `kept`, and the first draw after
the app's device has changed imports the same ids (or makes its own textures) again on the new
one. `AppHost` exposes the live `device` and the list of `devices` it has run on, and raises a
`gpuError` fault if a later device configures a format other than the first's. The helper takes
`{lose:true}` to destroy its device, for the check.

`npm run enginehelper` has two new cases on llvmpipe: a second open after a close (8 frames drawn
after it in 4.8 s, the 2 draws asked with no engine answered `kept`, opens 2, closes 1, the new
engine's own count 10 of the helper's 20 against a bar of 12, nothing late to the closed host, a
look before and after, no faults), and a device lost mid-run (8 frames drawn after it in 7.8 s, all
on the new device and none on the dead one, 1 kept while no device and 12 undrawn while the new one
built, devices 2, surfaces imported again once, a look after, one `deviceLost` fault and no other).
Each session now ends with a `close` before stdin ends. `npm run enginewire` reads the host's open
(close before mount, a close that keeps the process) and the Swift app's open and close, with
controls that must fail (101/101).

The closed host counts what still reaches it (`late`): the first run found one message, the crash
log's half-second frame count. The crash log is one per process and workerHost points its carry at
the engine's post; a browser worker ends with its engine, so it never showed there. The host's
`close()` now points the carry at nothing until the next engine points it at its own post, and the
reopen case reads `late` empty. Also fixed: the frame lane's own `open` (the untyped line) called
`openSurfaces` without its device argument (never reached, every caller opens through the engine lane).

## Found
- **13-native-6b-17** (S, open): on a lost device the engine's frame loop draws once more before it
  remounts and throws `Cannot read properties of null (reading 'createView')` (the stage's target is
  gone); it logs "a frame threw (1 in a row)" and carries on. Harmless, but the stage could skip a
  frame on a lost device rather than throw (src/gpu, not this lane's files).
- **13-native-6b-18** (S, open): `npm run enginehelper`'s Speed ×5 line reads the bare run's dt,
  which software Vulkan ramps when frames are slow: with another check running beside it the bare dt
  doubled (0.00118 against 0.00059) and the ratio halved. It passes alone; in a cloud session run it
  alone, or make the line read the step's dt against its own run's rather than the bare one's.

## Notes
- **13-native-6b-13**: built and run on the MacBook Pro is in docs/plan/needs (the Swift edits do
  not build in the cloud): a page reload in page mode, and the two enginehelper cases on Metal.
- **13-native-6b-11**: same needs file; on Metal the import is IOSurface's, so the reimport is the
  part llvmpipe cannot show.
