# 54r-1n-s6: does the ear hear a shelf song in the native app, and if not, where does the sound stop?
Need: mac
Mac: mbp
Item: 54r-1n-s6
Run: npm run nativesoak -- --show --minutes 10
Waits: why the ear read 0 for three hours. From page.json's rows: `heard.peak`, `road` and `sound` of each minute, whether `song.t` stays under `sound.element.d`, and the sound mark's PASS or FAIL
Added: 2026-12-25

Under maclock, on a build at or after the commit that brought `server/sendFile.js`. The projector
is not needed.

How to read a row. `heard.peak` above 0: the ear hears, and the server's answers were the cause.
Still 0 with `road` above 0: the song reaches its own node and is lost between the stream
destination and the ear (`sound.road.track`, `sound.ear.stream`, `sound.ear.same`). `road` 0: the
element gives its graph nothing (`sound.element.muted`, `.volume`, `.error`). `road` null
with a `sound.road.state` that is not `running` is a suspended context. `sound.element.d` reading
`endless`, or a clock past it, is a player that never learned the song's length, and a set that never
moves on: say so even if the ear hears. The before-reading, if it is wanted, is the parent commit with
`scratch/ear-probe.js` from commit 0830cbd (`--check-eval`): it compares the song from the server
with the same bytes from a blob, which tells the server from the graph in one run.

The same run answers most of `14s-2-mac.md` (the second and third song heard in WebKit).
