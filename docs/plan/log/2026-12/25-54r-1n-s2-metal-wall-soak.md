# 54r-1n-s2: the native soak can play the Metal plate, with the projector wall up

Ships: 54r-1n-s2

A show is drawn by the Metal helper's plate, onto a projector wall. The soak that decides a native
cut (54r-1n-s, show mode) set `CG_METAL_PLATE=0` and played the page plate, because under the helper
the page draws nothing and its own frame count stays at 0: a passing show soak did not prove the
plate the show is drawn by, nor the wall, nor the helper's memory.

The app can now be asked. A core meter (`PlateMinute.swift`) counts the frames the app took from
the helper, how many went to a wall, and the longest gap between two, where the time since the last
frame is a gap too, so a helper that stopped reads a gap that grows. The app keeps one
(`PlateMinuteReport.swift`, two hook lines in `DawnPlate.swift`), adds the laptop wall's presented
count and the helper process's memory footprint, and the show's window answers a new bridge message,
`plate-minute`. The wall already answered for itself (`metalProjector.stats`).

`npm run nativesoak -- --metal` launches on the Metal plate and asks each minute; `--wall` also sends
the show to the wall from the palette and reads it each minute, and refuses to start on a Mac with
no second display, or one that mirrors the laptop. `--wall-size 3840x2160 --wall-hz 60` say what the
wall must hold. run.json names the plate, the wall's display, its pixels and its refresh. The marks:
the app was on the Metal plate every minute; the helper's frames at nine tenths of the rate asked;
no gap in them over 2 s; the wall presented at least 95% of its display's refreshes each minute; the
wall never drew under its size (a 20 s fall to 1920x1080 fails the minute); WebContent, the WebKit
GPU process and the helper each grew at most 50 MB an hour past minute 10; sound as show mode.

Checked in the cloud: `npm run nativesoakpage`, 87 lines (42 before), a stand-in app that answers
`plate-minute` and the wall's stats and fails each mark alone; `npm run macshell -- --core`, 347 of
347, with 14 new `plate minute` lines (7 known answers through `cgshell-probe plateminute`, 7 pins
on the app's wiring). The AppKit Swift compiles only in the Native Mac app job. Nothing here has run
on a Mac: the reading is `docs/plan/needs/54r-1n-s2-wall-mbp.md`, and waits for the projector.

## Found

- **54r-1n-s2** (M, Claude, shipped here) the soak's Metal arm and wall arm, and the app's minute
  report they read. Not yet read on a Mac.
- **54r-1n-s2a** (S, Claude, open) the sound mark under the helper is unread: it takes the level
  the page's ear hears, and whether the page keeps that level moving while the helper draws has
  not been seen on a Mac. The trial's page.json settles it; if the level is absent the mark must
  read the helper's ear, not be dropped.
- **54r-1n-s2b** (M, Mac, open, before the 12-30 show) the MacBook Pro's reading with the projector:
  a 20 minute trial, then 180 minutes of `--show --metal --wall`. `docs/plan/needs/54r-1n-s2-wall-mbp.md`.
- **54r-1n-s2c** (S, Claude, open) the new bars are not calibrated on a Mac. The wall read 57.9 and
  59.9 presented a second of 60 on 12-24, and the bar is 57: a run at 57.9 passes with little room,
  so the trial should report each minute's rate before the long run is trusted (13-native-1h-2n is
  the work on the missing refreshes). WebContent's footprint read +87 MB an hour, noisy, on the
  page-plate arm, over the 50 bar: if the Metal arm reads the same, that is a finding about the
  app, and the bar stays.
- **54r-1n-s2d** (S, Claude, open) the memory mark mixes two measures: WebContent and the WebKit GPU
  process by `ps`'s resident size, the helper by its footprint (what Activity Monitor shows).
  Resident size falls when macOS compresses memory, so a leak under pressure can read flat. The app
  could report the footprint of all three, or the soak could read `footprint` for the two WebKit
  processes once a minute if that is shown not to disturb them (heap and vmmap do).
- **54r-1n-s2e** (S, Claude, open) without `--wall-size` the size bar is the display's pixels as
  macOS reports them at the launch, so a projector that linked at 1920x1080 passes at 1920x1080;
  and with two displays besides the laptop's the soak cannot tell which carries the wall, starts
  only if `--wall-size` is given (it has no display to take a size from), and names neither in
  run.json. The app's wall stats could name its screen.
- **54r-1n-s2h** (S, Mac, open) the memory mark fails a process that was read first and is gone
  later, which is right for the page's own WebContent and for the helper, but WebKit also keeps
  spare WebContent processes and retires them, and whether one of those is among the processes
  the soak lists past minute 10 is unread. The trial's minute rows carry `webContentIds` and
  `webGpuIds`: read them before the three hours, and if a spare comes and goes, count only the
  process that holds the page.
- **54r-1n-s2f** (S, Claude, open) no check on a Mac asks `plate-minute` of the real app: the
  counting is held on known answers and the wiring by its text. `macshell`'s part that opens the
  app under the helper (`wallInTheApp`) could ask it after ten seconds and want about 600 frames.
- **54r-1n-s2g** (S, Claude, open) `--wall` sets `CHROMAGLASS_WALL=1`, which no app on main reads
  today: 13-native-1i's open PR keeps a launch that carries a check's question off the projector
  unless the command sets it. If that work lands under another name the soak's wall will not
  open and the run stops in its first minute, saying the wall did not open.

## Notes

- **54r-1n-s2** a reviewing pass, before any Mac had run the new marks, found nine ways they
  passed while measuring nothing, and each is closed here with a known answer that fails
  without its fix (104 lines in `npm run nativesoakpage`, 87 before; removing any one of
  seventeen guards turns a line red): memory readings that stop at minute 45 of 180 (now
  nine tenths of the minutes are owed); a process replaced each hour, hiding 200 MB an hour
  (now the process read first must last); a display falling from 60 Hz to 30 with no
  `--wall-hz` (the bar is the launch's refresh or the highest seen); minutes never counted, and
  one fourteen-minute reading passing on its average (the minutes asked are owed, a reading
  over 90 s is not a minute); a wall presenting with none of the plate's surfaces (the count is
  the fewer of presented and surfaces); a size bar that vanished on an unreadable size (it
  fails, and `--wall` refuses with no size); `--metal` without `--show` passing a silent show
  (sound is judged in every Metal run); and `--fps` 30 letting a helper at 27 of its 60 pass
  (60 under `--metal`).

- **54r-1n-s5** the same hole stands on the Metal arm: the count is of frames the helper handed
  over, not of what is in them, so a black plate that keeps arriving passes every mark here.
- **13-native-6b-22** the split of `DawnPlate.swift` (its 22c, a PR of its own) and this PR both touch the file: this one adds
  two lines (in `begin` and in `tookFrame`, each a call on `PlateMinuteMeter.shared`), which
  whichever merges second carries by hand. The pins in `scripts/macshell-plateminute.mjs` read
  every `DawnPlate*.swift` joined, so they hold after the split.
- **13-native-1h-2n** the wall's frames mark (95% of the refreshes, each minute) is the long-run
  reading of that item's fix.
