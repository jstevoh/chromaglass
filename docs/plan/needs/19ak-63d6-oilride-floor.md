# 19ak-63 d-6: should oilride bound the oil that leaves the cells over half oil?
Need: owner
Item: 19ak-63
Waits: a new line (a new bar) in `oilride`; nothing is red meanwhile
Added: 2026-12-17

Line 3 now reads the oil's colour per unit of oil (the owner's choice, 2026-12-17). That reading no
longer notices oil moving out of the cells over half oil into the thin films (0.05-0.5) together with
its colour: the whole share (line 2), the open water (line 5) and the oil total all stay put.
A floor on the oil kept over half would close it (the old plate reads 97.6% kept). Add it, and at
what bar, or leave the films uncounted?
