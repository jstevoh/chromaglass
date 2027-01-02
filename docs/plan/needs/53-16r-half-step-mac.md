# 53-16r: does the doubled step at thirty hold on a Mac GPU, and what does it cost?
Need: mac
Mac: mbp
Item: 53-16r
Run: npm run filmrate
Run: npm run joinpace
Waits: 53-16r, on #2650's branch (`antigravity/38h-16cy-6d`) once its review's changes are in, not on main. From `filmrate`: every line, above all "Classic's flow keeps its pace when the step rate halves", which is red on main. From `joinpace`: every line with its seconds. And the solver's ms a step at thirty with the doubling on and off, Classic and a poured Oil and Water at 256, 384 and 512 squared
Added: 2027-01-02

#2650 runs the oil's stages twice for half the step when the engine is at thirty steps a second
with live poured oil in an open thin gap. Its author read it on Metal; the review read it only
on software WebGPU in the cloud, where `joinpace` gave 5 of 6 (line 5, which the review
replaced) and no pass timing exists. Nobody but the author has read `filmrate` on it.

This waits behind the show work on the same Mac. It is a reading, not a build: run it once the
pull request has its second head, under the Mac lock, one command at a time.

How to read it:

- **`filmrate` all ok and `joinpace` all ok**: the change does what it says on Metal. Put the
  lines in the pull request's review and this need is done.
- **`filmrate`'s Classic line still red**: the doubling does not reach what holds Classic's
  pace; the numbers go back to #2650 before it merges.
- **The cost**: the author measured 1.69 times at 256 squared and 1.33 times at 384 squared for
  Classic. If a step at thirty with the doubling on takes longer than 33 ms on this Mac at any
  of the three grids, say so in the review: a machine already at thirty has no room for it.
