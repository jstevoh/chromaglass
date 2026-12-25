# 38g-2: stretched pockets, necks and the Plateau border's width in the raft check
Need: check
Item: 38g-2
Run: `npm run bubbleraft -- --owed=facet,arc,raft`
Waits: Antigravity's fix for the shared walls (`facet`, `arc`, `raft`) to land; then Claude Code to add the stretch, neck and border-width lines
Added: 2026-12-22

1. **Written 2026-12-25:** `npm run bubbleraft` measures the shared wall of pressed pockets (straight between equals, the arc of curvature `1/R_s − 1/R_b` between unequal ones, a hexagon in the middle of seven) and is red on `main`. The walls need nothing new through `setBubbles`: centre and radius already reach `src/gpu/air.ts`, and the arc follows from them, so the export keeps its shape.
2. **Still unwritten:** a pocket stretched by the flow (`packedShape`'s ellipse, `src/lib/bubbles.ts`), the neck at `SPLIT_D` (`src/lib/bubbleStep.ts`), and the liquid border's own width between two pockets. These do need more per pocket than `setBubbles` carries (axis and angle). Settle that shape when the walls have landed, since both change `airDisc`.
