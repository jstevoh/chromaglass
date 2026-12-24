# 54r-1n-f: does WebContent still grow per look change on the native app?
Need: mac
Mac: mbp
Item: 54r-1n-f
Run: at this PR's merge commit, under maclock, `npm run nativesoak -- --minutes 20 --look-minutes 1`; WebContent footprint and WebKit Malloc every 2 min (`footprint`, never `heap` or `vmmap` during the run) into ~/cg-scratch/leak-looks/fix/
Waits: WebKit Malloc grows under 1 MB a look over the 20 looks (it grew about 11 MB a look at 4a9e799, 134 to 373 MB, in ~/cg-scratch/leak-looks/fast/); the no-look arm there (143 to 151 MB) is the floor
Added: 2026-12-24

The page plate, as the held cut ran it. If the stream can be left off for a second arm (the show
has no stream or recording), run that too and put it beside this one: what still grows with the
stream off is show-critical. If WebKit Malloc still climbs per look, keep the files and say by how
much: the next suspects are listed under 54r-1n-h in this PR's log.
