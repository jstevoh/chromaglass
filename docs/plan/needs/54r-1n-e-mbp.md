# 54r-1n-e: does a heap or a vmmap on WebContent still fail the native soak?
Need: mac
Mac: mbp
Item: 54r-1n-e
Run: at this PR's merge commit or later, under maclock, `npm run nativesoak -- --minutes 12 --out <dir>`; from another shell run `heap <WebContent pid>` at about minute 4, `vmmap <WebContent pid>` at about minute 7 and `sudo heap <WebContent pid>` at about minute 10 (the pid: the newest `com.apple.WebKit.WebContent` in `ps -axo pid,lstart,args`). Then the same 12 minutes with no probe, and once with `--show`
Waits: lifting "never probe a soak meant to pass" for the 12-30 cut's soak. From the probed run: PASS, the three minutes printed and stamped `probe` in minutes.jsonl, three holds in probes.json each with its tool and seconds, the probe mark true; the root probe seen too (if not, say so: 54r-1n-e4). From the clean run: no `probe` on any row, probes.json empty, the same verdict as before this PR. From each hold: the seconds the tool ran against the frames the minute lost, and the longest hold in probes.json against the 20 s one probe may hold, so the tools list, the 5% cap and the 20 s cap can be set (54r-1n-e2)
Added: 2026-12-25

The soak looks at the process list once a second for a memory tool aimed at the app or its WebKit
page and GPU processes, and judges frames, the gap, the plate's pace and the stall on the time outside it. The
cloud proved the sums on made soaks and on stand-in processes (`npm run nativesoakprobe`); only a
Mac can show that `ps` there sees a real `heap`, that the hold it records covers the page's pause,
and that a probed soak now passes.
