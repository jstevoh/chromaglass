# 53-2b-5: what a step costs at thirty over sixty, read on the Air
Need: mac
Mac: air
Item: 53-2b-5
Run: npm run framecost -- --looks classic --seconds 60
Waits: the step's GPU time at thirty and at sixty on the same grid, from the governor's timeline in the run's output
Added: 2026-12-25

53-2b-1 lets the governor learn, on the machine, how much dearer a step is at thirty than at
sixty. Its replays in `npm run rungs` use made ratios of 1.45, 1.6 and 2. The Air is the machine
that drops to thirty on Classic, so one unpinned run there says what the ratio really is: read the
step's milliseconds in the timeline line either side of a rate change on the same grid. Under 1.35
or so and the old code already coped; near 2 and thirty buys nothing there, which is the evidence
53-2b-2 wants.
