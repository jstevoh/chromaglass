# 19ak-30q: which question the engine's worker stops answering in the black box check
Need: mac
Mac: any
Item: 19ak-30q
Run: npm run crash -- --worker
Waits: the line that starts "engineSide: the engine's worker took a question and did not answer it", with the question it names and whether the page still answered; or the check green to its end
Added: 2027-01-02

It stopped at its 12-minute timeout on 2026-12-27 and 2027-01-01 with nothing printed after the
pipeline or the GPU request lines. Since 19ak-30p each question has a minute, so the run ends
there and names it. Main's Mac tools shard runs this check ("The black box with the engine in
its worker"): read that shard's log on the first full run after this merges before taking a Mac.
A cloud session cannot make it happen: no GPU there presents from a worker.
