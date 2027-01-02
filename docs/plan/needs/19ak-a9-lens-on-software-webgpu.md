# 19ak-a9b: the lens's pass is timed, read on a real GPU
Need: mac
Mac: any
Item: 19ak-a9b
Run: npm run posttimed -- --only=lens
Waits: the lens line of `posttimed` (the review's A9), which no cloud session can judge
Added: 2027-01-02

`npm run posttimed` asks that every pass the week's new effects begin is timed. Four of its five
runs are judged on software WebGPU. The lens's is not: with the lens on, software WebGPU loses
its GPU within about a second and the `cartridge` pass is never begun (19ak-a9b), so in the
cloud the run prints "not judged here" and counts nothing. On a Mac (a real GPU, no
`PW_SOFTWARE`) the same command judges it: `classic` with the lens dial turned on must begin a
`cartridge` pass in the frame's encoder with `timestampWrites` at a place of its own.

Wanted back: the run's four lines. Green closes this need. Red with "never begun: cartridge"
means the lens does not draw on a real GPU either, which is 19ak-a9b and a show bug.
