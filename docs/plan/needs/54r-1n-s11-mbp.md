# 54r-1n-s11: the own-process filter in a long native soak
Need: mac
Mac: mbp
Item: 54r-1n-s11
Run: npm run nativesoak -- --show --minutes 180
Waits: the run's report.json: the "app's own WebKit page and GPU processes" mark ok in every judged minute, and what the memory mark's line says about replaced processes (54r-1n-s12)
Added: 2026-12-25

Run at a commit with 54r-1n-s13 in it, under the film lock, with no probes. The same run can answer the
show-soak reading in `54r-1n-s-mbp.md`. If the probe watcher reports blind looks, or `launchctl print
pid/<pid>` on the soak's `caffeinate` or helper process exits with something other than 0 or 125, say so.
