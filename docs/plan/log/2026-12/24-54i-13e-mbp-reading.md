# 54i-13e on the MacBook Pro: the tap's sound is 53 ms old, down from 212

Ships: 54i-13e-mbp

The MacBook Pro reading after 54i-13e (12-24, 6:30 to 6:52 AM PT, under maclock, screen unlocked and
confirmed after each run, the 54i-13a method, 48 kHz debug build). Before, main at 3ca62bb: `tapAge`
min 210.97, median 212.5, p95 212.4 to 217.8 ms (n 3900, 60 s steady after the first 10 s), earHop
median 1.14 ms; the play queue (`nextTime - currentTime`, every 10 s) sat 189 to 211 ms ahead for
all 160 s. After, b265b16 (merged as c57840d): `tapAge` min 52.19, median 52.8, p95 53.85 ms (n 334),
earHop median 1.93 ms; the queue 25 to 52 ms ahead. The simulation said 56 to 61 ms. `tapAge` reads
12 to 15 ms above the queue's lead in both builds (the packet and the bridge). On main the lead
depends on the start-up burst: one run there held 68 to 87 ms for the whole 160 s, so 212 is common
but not fixed; with `tapLead` it no longer depends on it.

Only one steady 5 s window of `tapAge` was read after, because the Dawn helper died about 15 s in on
both after runs (the window before, still draining, read 56.1 and 60.5 ms); the page kept running,
so the lead's numbers cover the full 160 s. `lead` from `systemTap`'s stats (a local print, not
committed), two runs: `clockStep` 16.0 ms (768 frames) in one and 10.67 ms (512 frames) in the other,
same Mac and build; 1 packet dropped per run, both in the first 5 s; 0 underruns; 0 stretched;
squeezed 168 and 335, all within the first 65 s; `removed` 32.1 and 42.7 ms; `excess` held between
-0.7 and +2.0 ms. Raw logs, run.sh and analyse.mjs: ~/cg-scratch/tapage-54i-13e/ on the MBP.

## Notes

- **54i-13e**: the Mac's audio clock steps 10.7 to 16 ms between packets (512 or 768 frames, not the
  128 the page's render quantum suggests), so the guard there is 21 to 26 ms; `npm run taplead`
  already runs 512 and 1024-frame clocks. A 40 ms stall every 10 s, the one known limit
  (54i-13e-stalls), was not seen: 0 underruns in 320 s.
- **13-native-9e**: the Dawn helper's SIGSEGV is not the lock screen's doing. It hit 3 of 5 app runs
  12-24 with the screen unlocked, 10 to 15 s in, exit 11, the same stack (dawn.node
  `AsyncRunner::Reject` → `Promise::Deferred::Reject` → `ConcludeDeferred`); reports on the MBP in
  ~/Library/Logs/DiagnosticReports (node-2026-12-24-063529, -064618, -064947 .ips).
- **54i-13f**: a reading of `tapAge` in a fresh worktree also needs the helper's bundle,
  node_modules/.cache/dawnplate/plate.mjs (made by `npm run enginehop`, or bundled from
  scripts/dawnplate-entry.ts); without it the app runs with no helper and no `tapAge`.
