# 54r-1n: three hours of the native app with the stream on, its sound heard every minute
Need: mac
Mac: mbp
Item: 54r-1n
Run: npm run nativesoak -- --minutes 180
Waits: report.json `pass` true, every mark ok (frames, gaps, sound opened/decoded/loud, lit plate, no reconnect, memory within 25%)
Added: 2026-12-23

Run at the release's commit, under the film lock (the script takes it). Before PR 2035 (59-24a)
merges, the sound mark should fail with "the header does not open": that is the before number.
