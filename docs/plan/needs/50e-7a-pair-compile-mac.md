# 50e-7a: do two display pipelines compile at once on a Mac?
Need: mac
Mac: air
Item: 50e-7
Run: npm run wgsl -- --time
Waits: 50e-7 (whether the display's two-pass split is written at all)
Added: 2026-12-17

The last line of `--time` now prints the median of the pair over the one: two salted copies of
Classic's stripped lean display built at once against one built alone. 2 means Metal's builds
queue and the split cannot win by parallel compile; near 1 means they run side by side, and the
halves are worth writing if the predicted share (pair over two) is under 0.6. Three runs; the
MacBook Pro's 50e-4b run of the same command prints the same line, so both rows come from it.
