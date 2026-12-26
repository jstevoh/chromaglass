# Two red checks for the show that lost its GPU
Ships: none

Antigravity builds from a named check that is red on main, and the open items on the way back from a
lost GPU had none. Two now do, both run without a Mac, and nothing in the app changed.

`npm run gpuladder` runs the engine's own `startDevice` on a made clock and a made GPU. It reads what
was worked out by hand for 54r-4f: after one old loss the asks end at 121.0 s, after two young ones at
120.0 s, and Chrome's refusal lasts 120.2 s, so the second show ends on the "GPU stopped" page. With
nine asks (tried and taken back) it comes back at 150.0 s and the line passes; with fourteen the
page never comes and the other line fails. A GPU that never answers, not refused, takes 211.0 and
190.0 s to reach the page today, since each ask costs its own 10 s; that is a line of its own (270 s).

`npm run gpugone` opens the built app on software WebGPU, takes its GPU away once it has drawn, and
reads the screen. Main: 62 of 62 readings of the caption carry no time; 11.6 s after Try again there is
still only the caption; a reload is told "ChromaGlass needs WebGPU" at 10.2 s with the GPU silent and at
1.2 s with it refused. A trial fix (taken back) passed all ten lines: 115 s to 85 s over 31 s, off
by 1 s at most.

## Found
- **55-20h** (S, open): the "GPU stopped" page comes up with other words printed across it. The
  "rebuilding the plate…" caption is never taken down when the page goes up, so it runs through the
  middle of the instructions, and on a desk that still shows its first tips the "Drag on the plate to
  pour" card sits on Try again and Reload. The page has no ground of its own, so what is under it shows
  too. Seen in the picture `gpugone` takes, 1280x800. Check: `npm run gpugone` (`--owed=over`).

## Notes
- **55-20a**: check written, `npm run gpugone -- --owed=count,retry`. The time left is the whole ladder's,
  not the next ask's; a caption may say both.
- **55-20b**: check written, `npm run gpugone -- --owed=reload`. A trap for the fix: the crash log's
  `previous()` is the last 40 lines of the load before, and in three runs of five more than forty lines
  (a failed build for each pipeline still waiting) came after "device lost". The first trial fix read it
  there and stayed red; reading the whole stored log passed. Not covered: a second reload in a row,
  when the load before is one that never drew.
- **54r-4f**: check written, `npm run gpuladder -- --owed=last`. It asks for 5 s to spare, because 120.2 s is one
  reading on one machine.
