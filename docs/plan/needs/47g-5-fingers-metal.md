# 47g-5: the heaped drop's ripple on a 0.1 mm cell
Need: mac
Mac: any
Item: 47g-5
Run: npm run layerpull -- --fingers --n=512
Waits: line 4 of `layerpull` at 512 cells across the 50 mm dish (a 0.098 mm cell), which a software GPU cannot reach (100 s of plate time is 32,000 steps there, run twice, with and without oil: hours in the cloud, minutes on Metal). Run it without `--owed`: at 512 the line must pass, and a miss is the reading. Wanted from its one printed line: the ripple at 100 s against the bar of 0.1, the no-oil ripple beside it, the strongest mode and its spacing in millimetres and in cells (the bar is six cells), and the grid's own modes. At 128 the same line reads 0.016 at 2.8 mm (7 cells); a CPU strip reads 1.7 mm on a 0.39 mm cell and 1.1 mm on a 0.20 mm cell, so the spacing follows the cell. If 512 reads the same count of cells (a spacing near 0.5 mm), the model has no cut-off of its own and 47g-18 is what fingers wait on; if it reads the same millimetres as 256 (`--n=256`, worth the second run), the spacing is physical and 47g-5 can be built on. Lines 1 and 2 of the same run are 47g-10's and read as they do on main.
Added: 2026-12-25
