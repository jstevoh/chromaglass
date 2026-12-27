# 53-16o and 53-16p: the two drop checks stop passing by luck

Ships: 53-16o, 53-16p

A check that passes by where its drops sit, or by one kick, hides faults and invents them.

- **`filmwait` (53-16p).** It laid two pairs once, and the large pair joined at 18.4 s as laid and near 22.1 s
  half a cell across, against a bar of 22. Each size is now laid at four places within a cell, all eight pairs
  on one plate. Every pair must still join inside 22 s. The R² ratio is of the two sizes' median waits, and
  three of the four places must hold it by themselves. The oil bar is a quarter of what it was (0.125%),
  because the plate holds four times the oil. On main, SwiftShader: 6 of 6 before and after; the ratio read
  4.21 laid once, and 3.93 now (3.93 / 4.00 / 4.21 / 3.93 by place).
- **`filmrate` (53-16o).** It weighed one kick, whose ratio moves by 0.4 when the kick is scaled by a part in
  a hundred thousand. Each side is now five kicks on five fresh plates, held by the mean ratio, with the
  spread and standard error printed. The first kick is the old one. The 2.4 bar is unmoved. A single kick
  over it no longer fails by itself, unless it caps.
  Read on SwiftShader, 512²: line 1 passes on a mean of 2.23 times (2.01 to 2.66, ± 0.13; last four steps
  2.29), no step capped. The control's first three kicks read 2.45, 2.83 and 2.78 times with 8 or 9 steps
  capped each, so line 2 sees the fault. Ten kicks take over two hours here; the Mac's time is in needs.

## Notes

- **53-16o** Before this change, on main (SwiftShader, 512²), the one kick `filmrate` weighed already read its
  last four steps at 2.47 against 2.4, so line 1 was red there. Whether that is the plate or the kick is what
  the mean is for.
- **53-16o** `docs/checks-map.md` still calls `filmwait`'s drops "two held pairs"; they are eight. Left, as an
  open PR edits that line.
- **53-16p** A lab plate with no dish still has a round glass: large drops laid about 0.48 of the plate from
  the middle lost 5.8% of the oil in the first quarter second. A check that lays drops near a corner should
  keep inside it.
