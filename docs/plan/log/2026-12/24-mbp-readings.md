# 13-native-film-1b, 19ak-66j: the MacBook Pro's readings of the night of 12-23

Ships: 13-native-film-1b

The owed MacBook Pro readings (Apple M5 Max, Metal), at `main` `3ca62bb`, 23:09 to 00:45 PT, all 19
pieces run under maclock. The screen was on throughout: screenshots at the start and before each app
piece show the desktop with the app's window in front, and the lock flag was off. GPU load before the
app pieces was 0 to 22%.

**Answered, need deleted or narrowed.** `nativefilm` exit 0: the stepped film kept 600 of 600 frames
with 0 held, the take appended 600 and dropped 0, `ffprobe` reads 600 frames at 60/1, HEVC, HLG,
bt2020, and `watch` finds no hitch and jitter 0 (13-native-film-1b). `stutter` 6 ok, 3 FAIL, which
answers the question 19ak-66j asked of a Mac. Lane C's macshell lines and the desk film's Swift side
passed; only their steps by hand are left in their need files.

**What the night shows beyond single needs.**
- Every `--from-page` plate run is still slow with the screen on: 4.2 to 4.5 fps at a 7 Hz refresh,
  the page still on "Starting the graphics" at 20 s, and each ran past `--seconds` until stopped at
  60 s more. Runs without `--from-page` draw 119 fps at 120 Hz and end on time. A lock screen is not
  the cause; the page-driven path is.
- The helper still ends with code 11: in the `--sdr` grab after 111 frames and in the page take after
  66.
- Takes filmed with the engine in the worker come out 0.1 to 0.3 s long and silent.

Every other need read tonight keeps its file, with the numbers appended to it. Not read: the needs
that want hands, eyes or a device (a projector, an NDI receiver, Wi-Fi off, an installed signed
release, test stream keys).

## Found

- **50c-2m** (S, Claude, open): with `--worker`, `film` takes come out 0.3 s of the 120 asked and
  silent (6 of 6 tried), and `moving`'s take 0.1 s of 30 with no sound, on the MacBook Pro. Without
  takes that run their length, the film harnesses cannot judge the worker path.

## Notes

- **19ak-66j**: on the MacBook Pro the opening no longer stutters for poster-1969 (10840 frames in
  181 s, no two-step) or neon-coral-reef (none; the Air had 47 and 40, all in the opening). The frame
  after a rung change still does: classic had 9 late two-steps (4 at 11.0 s, 5 at 104.3 s), failing
  "come singly", and a new FAIL, "no climb undone within 10 s", showed on classic at 10.1 s and
  103.5 s and on neon-coral-reef at 10.1 s.
- **13-native-6b-22**: still slow with the screen on and the window in front, on the page-driven path
  only.
- **13-native-9e**: two more exits with code 11; the HDR take is still H.264 bt709.
- **13-native-6b-14l**: `--under-page` wrote no report again, so 6c and 6c-2 are unread.
- **50c-2g**: `jitter --worker`'s clean control had 89 hitches (179 a minute, worst 30.8 ms) at
  120.5 Hz, so its page misses (soap-film 75, oil-and-water 50, chemical-clock 45, classic 11,
  lava 0, ferro 0) cannot be trusted.
- **53-12d-5**: `startup` on the MacBook Pro fails 3 lines: the show waited for 77 of the 89
  pipelines the old way built.
- **46j-4b**: the same 2 `bubbles` FAILs as on the Air.
