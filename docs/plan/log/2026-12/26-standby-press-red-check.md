# A red check for the second press of Stand by
Ships: none

54r-0c-2e was found by reading. `npm run standbypress` presses the app's own three buttons (the
controller pad, Load-in's bar, the Live Show panel) twice, 120 ms apart, with the clip served half a
second late, and it is real on all three: the card ends up, over the show. A press once the card is up
takes it down, so the harness can see one that works.

It showed two more in the same function. The card left up is a still: both plays come good together,
the older ask sees that it is not the newest and that the card is not up yet, and pauses the clip the
newer one then calls up. "On" asked twice by name does it too. And a clip that failed to load once
never plays again in that page.

Tried in a copy and taken back: the buttons ask for the opposite of what was last asked for, the older
ask pauses only when the card is no longer wanted, and a failed element loads again. All 16 lines pass;
with the first of the three alone, the other two stay red.

## Found
- **54r-0c-2f** (S): "on" asked twice while the card is starting (a phone that repeats itself, the
  engine's recovery after a press) leaves the card up with its clip paused: a still on the wall and no
  music on the stream. Check: `npm run standbypress` (`frozen`). [S]
- **54r-0c-2g** (S): a stand-by clip that failed to load once never plays again until the page is
  reloaded, whatever is pressed: the kept video element refuses every play until it is told to load
  again. Check: `npm run standbypress` (`retry`). [S]

## Notes
- **54r-0c-2e**: reproduced, check written, `npm run standbypress -- --owed=pad,bar,panel,frozen,retry`.
  One fix can take 2f and 2g with it. Not covered: the phone's own pill, which asks for on or off by
  name from what it last heard.
