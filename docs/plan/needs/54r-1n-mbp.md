# 54r-1n: three hours of the native app with the stream on, its sound heard every minute
Need: mac
Mac: mbp
Item: 54r-1n
Run: npm run nativesoak -- --minutes 180
Waits: report.json `pass` true, every mark ok (frames, gaps, sound opened/decoded/loud, lit plate, no reconnect, memory within 25%)
Added: 2026-12-23

Run at the release's commit, under the film lock (the script takes it). Before PR 2035 (59-24a)
merges, the sound mark should fail with "the header does not open": that is the before number.

Reading 2026-12-23 on the MacBook Pro at `2e5ac5a` (the held native 1.3.3247; plan log `docs/plan/log/2026-12/23-mbp-readings.md`), 14:10 to 17:12 PT, page plate, the stream on to a local listener: `pass` false. Real FAILs two: sound silent (-200 dBFS) in 179 of 179 minutes, because WebKit has no audio MediaStreamTrackProcessor and the stream kept its silent track (fixed after this cut by 13-native-9c-sound, b5a99fc); memory +63% (2185 MB to 3568 MB, bar 25%). The frame and gap FAILs at minutes 75, 90 and 178 were our own heap and vmmap probes pausing WebContent (54r-1n-e), not the app. The stream held 2 to 10 Mbps with 0 dropped. Memory by process (footprint): the GPU process flat near 1.1 GB; WebContent 633 MB at minute 40 to 1075 MB at minute 177, about 190 MB an hour, nearly all bmalloc. Heap census of WebContent from 15:40 to 17:08: +8.30 M untyped allocations of about 27 B (+222 MB; the typed classes explain under 9 MB), CFData buffers of about 114 KB +52, WebCore::DataCue +468 (about 5 a minute). Run it again, with no probes, on the next native cut (at or after b5a99fc and the leak fix).
