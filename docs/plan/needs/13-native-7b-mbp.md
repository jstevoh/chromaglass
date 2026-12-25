# 13-native-7b: does the engine's draw gate read the link's refresh on a Mac?
Need: mac
Mac: mbp
Item: 13-native-7b
Run: npm run dawnplate -- --app --page
Run: npm run dawnplate -- --app --page --clock view --no-build
Waits: the Mac line of 13-native-7b. From the first run: the two page-mode lines (the lane carried nine readings of the gate; the gate's refresh within 1% of the link's, no second frame turned down, the gate's own word agreeing with the once-an-image rule, and no more offers than the link made refreshes), with the text of the grade. From the control: whether its line holds (the refresh bar fails, or the gate's word is against the rule in most readings)
Added: 2026-12-25

`--page` opens the app a second time in page mode with `debug` in the helper's query, so the
lane's `read` carries `app.report()` and its `drawGate`: `refreshMs`, `lastDraw`, drawn and skipped
by source, `onceAnImage` and `stepRate`. The run keeps nine readings (the app asks the lane about every five
seconds, so about a minute and a half after the show opens) and grades them with
`scripts/dawnplate-gate.mjs`. A cloud session cannot build the Swift app, so the bars were set on
made frames (`npm run dawnplategate`, the real gate fed the frame clock's times at 60, 120 and
240 Hz) and have never met the real pipe.

What to read beside pass or fail:

- **On the built-in 120 Hz screen**: the gate should draw once an image (about half the offers
  turned down at sixty steps a second) with `refreshMs` 8.33 ms. On made frames 20 of 20 seeds
  passed; one reading alone misread the refresh in 4 of 60 runs, which is why the bar is on the
  middle of nine.
- **On a 60 Hz screen** (an outside display or the projector's link, when one is plugged in): one
  clock alone is never turned down there, so the skip bar cannot see scattered times; only the
  refresh bar speaks. Worth one run when a 60 Hz screen is on the Mac anyway; not worth plugging
  one in for.
- **The control is unmeasured on the real pipe.** On made frames the view clock's times of
  arrival read 4% to 7% off the link and fail the refresh bar every time. If the Mac's view link
  delivers steadier times than the made ones and the control passes both bars, write the numbers
  here and do not move the bar: a control that cannot fail is the owner's call (the bar would then
  need a rougher clock to fail, or the line has no control on a quiet Mac).
- **"Not graded" is a reading too.** The grade refuses a run whose step rate changed between
  readings (the rule's count cannot be worked out across it), one with under a quarter of the
  link's refreshes offered between the first reading and the last (the gate then answers with
  its default, not a measure), and one with no frame drawn between them. Run it again once; if
  it says the same, write the grade's text here: a step rate that will not hold still for a
  minute and a half, or a show that stalls, is a finding of its own.
- **The room in the rule's count.** Where the app passed refreshes by, the grade's text says how
  many second frames the count had room to hide. Write that number down with the pass: a large
  one means the skip bar said little in that run (13-native-7b-2 makes it a count).
- The slack on "none skipped as a second frame in one refresh" is the larger of 2 and 1% of the
  frames drawn: this PR's reading of the item's words, not a number the item gave.
