# 25h-3: back-plate area cords, read once on the Mac's lab
Need: mac
Mac: any
Run: npm run areacords
Item: 25h-3
Waits: one `npm run areacords` on the Mac (its lab half), which timed out at 15+ min waiting on `owner-mac`'s deploy shard
Added: 2026-12-19 (the check line landed 2026-12-22: `npm run areacords -- --node`, section 2b)

The node half of `npm run areacords` now holds that a back plate's own area cords (`layer: 1`)
act on plate 1's areas and leave plate 0 alone, and that the front look's unpinned cords never
reach the back plate's own areas (`routeHandCords`, src/lib/areaCords.ts). Its lab half has not
been read on the Mac since: run `npm run areacords` there once the shard clears, and delete this
file when it is green.
