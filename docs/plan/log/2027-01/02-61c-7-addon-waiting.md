# 61c-7: an add-on held off a dial says so

Ships: 61c-7

After a look change, a reload or a hand on a dial, the show guard keeps that dial for the performer for ten seconds and refuses an add-on that asks for it. Only the add-on was told. One turned on just then did nothing for ten seconds and looked broken.

Its row now says "Waiting for your hand to leave Spin Rate (up to 10 s).", on the desk's Add-ons panel and the phone's. The line goes the moment the dial is let through, when the add-on is turned off, or by a clock for an add-on that asked once and never asks again. It is a line of its own (`addon-waiting`): `addon-words` still says only why one ended.

Built in #2670 and carried here with its check. Two things changed on the way: the guard answers a program and says `spinRpm`, so the line now has the desk's own name for the dial; and "waiting for your hand on" read as if a hand were wanted, so it is "to leave".

`npm run addonpanel` has six new lines on each layout. One hand on one dial, and three add-ons under it: one that goes on asking and is told yes about its other dial all the while, one that asks once, one turned off while it waits. Measured: on the desk the line is up 0.5 s after the hand, there in 100 of 100 looks over the next 8 s, and gone at 10.8 s; on the phone 0.2 s, 109 of 109, 10.7 s. With one rule at a time taken out, one line failed each time: any yes clears it (missing in 7 of 45 looks), a yes never clears it (gone at 19.8 s), no clock (up for as long as the check looked, 27 s).

## Notes
- **61c-7**: the other half of the idea, a guard that tells a look change from a hand and so has nothing to wait for, stays with 61a-10.
