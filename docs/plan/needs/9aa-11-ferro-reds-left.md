# 9aa-11: the ferrofluid lines still red after the magnet's fix
Need: check
Item: 9aa-11
Waits: longer readings on a Mac (standing, ferropress, fingers), then the owner's answer on the bars
Added: 2027-01-02

Five checks keep a red line on Metal with the solver fixed. What was traced is in
`docs/plan/log/2027-01/02-9aa-ferro-red-group.md`. No bar or input moves without the owner's answer.

1. `ferropour`, the whole-plate line: its control reads 77% against under 70%.
2. `ferrodye`, lines 1 and 3: 49% against 30%, 89% against 90% (the water column, 29b).
3. `ferropress`, line 3: 0.041 against 0.03. Reading owed: 900 and 1800 steps back, to see whether the
   two pools meet given time.
4. `standing`, line 4: peak 1.24 against 1.2. Readings owed: either side of 160e4552, and four and
   eight times the settling.
5. `fingers`, line 3: gaps 13% against 33%. Reading owed: the gap samples split by how much ferrofluid
   they hold, either side of 448ea2db (real absorption). A bare dyed plate reads 31%, under the bar.
