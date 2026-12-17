# 19ak-63 d: two oil checks that read area or per cell, where the oil itself is kept
Need: owner
Item: 19ak-63
Waits: `oilride --plate=old` line 3 and `filmhold` line 4 stay red until the owner chooses
Added: 2026-12-17

`oilride --plate=old` "oil's colour stays in the oil": 98.08% per cell against 98.5; the oil's own
share in cells over half full is 97.6% kept, its colour per unit of oil 100.5%. Read per unit of
oil, or keep per cell?

`filmhold` "the hold makes and loses no oil": counts Σc (area), 9377→9042, while the volume moves
+0.04%. Count volume, as `oilkept` does, or keep area?

Each is a change to a check's input, so it waits on the owner's word; no bar moves either way.
