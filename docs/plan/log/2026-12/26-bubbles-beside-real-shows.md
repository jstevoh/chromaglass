# 38h-16al: the quieter bubbles, read beside real shows

Ships: none

The owner asked for reelreader to find in real shows what would make our bubbles better.
reelreader 0.11.0 has that reading (`npx reelreader bubbles <clip> <show> ...`). This is its
first use on the looks as 33q-6 left them: Classic (Lava Pop), Oil & Water and Clock Glass at
Bubbles 0.2, zoom 1, on a real GPU, against seven clips of real dishes and a soap bubble.
The clips are other people's footage and stay out of the repository.

Ours were read from stills, three per take (10, 30 and 55 s), before 33q-6 and after. So this
says nothing about movement: how fast bodies go and how often many are thrown at once are not
in the table. "Bodies" are whatever has an edge all round it, so oil, dye and air count alike,
and in the real clips most are oil or dye. By eye the reading misses some of our plain drops
and most of the thin circles below, so our counts are low by some. The same stills at 640
pixels wide read the same within a few bodies, so the picture's size is not the cause.

| | Real clips, middle (range) | Classic, before to after | Oil & Water | Clock Glass |
|---|---|---|---|---|
| bodies in a picture | 333 (83 to 1600) | 42 to 37 | 13 to 7 | 44 to 68 |
| of the picture covered | 15% (3 to 34) | 4 to 5% | 0 to 0% | 4 to 3% |
| widest body | 13.5% (8.0 to 28.1) | 7.2 to 8.7% | 2.2 to 3.9% | 7.2 to 7.3% |
| bodies that are flat white discs | 4% (0 to 22) | 12 to 2% | 27 to 0% | 0 to 0% |
| contrast held, over area held | 1.4 (1.0 to 1.5) | 2.5 to 1.7 | 3.7 to 2.5 | 2.2 to 2.2 |

33q-6 did what it was for: the white discs are gone, and in two looks of three the bodies hold
less of the picture's contrast than they did. What is left, largest first:

1. **The crowd.** Real dishes are packed with drops in the liquid's own colors, many sizes side
   by side. Ours have a fifth as many bodies at the most. The owner wants fewer and quieter
   air bubbles, so the crowd has to be oil and dye, not air.
2. **Our drops are flat.** A real drop is shaded like a dome from its middle to its edge. Most
   of ours are one color to a sharp edge, like cut paper.
3. **What is left still draws the eye**, 1.7 to 2.5 times its size where real bodies draw 1.0
   to 1.5. By eye that is thin empty circles, an even line with the same color inside as out,
   in all three looks before and after alike, and torn pale scraps in Classic.

## Found

- **38h-16bp** (M, open): our oil and dye drops read as flat discs where real ones are shaded like domes. In a real dish the color deepens and the light bends smoothly from a drop's middle to its edge; in stills of Classic, Oil & Water and Clock Glass most are one color right to a sharp edge. By eye, and no cause looked for. Measure first how the light falls from middle to edge, ours and the real clips', then see whether the drop's thickness is flat across it, or is domed and the dye does not follow it. The fix is the real thickness, never a painted shade.
- **38h-16bq** (S, open): thin empty circles stand on the plate in Classic, Oil & Water and Clock Glass: an even line with nothing inside it. Likely, from reading the code and not from a render, they are the oil beads: `beads` is 0.18 by default and `beadDrops` 0, which draws each bead as clear oil with an edge and no dye of its own. Test it first with a still at Oil Beads 0. If it is so, a real show's drops are dyed, so give the looks' beads their dye and see them beside the real clips; that changes the looks, so it wants a before and after film.

## Notes

- **38h-16al**: read again with reelreader after 33q-6, from stills: 7 to 68 bodies a picture against 83 to 1600 in the real clips, 0 to 5% covered against a middle of 15%, widest 3.9 to 8.7% against 13.5%. The largest gap of all. The crowd should come from oil and dye in the liquid's colors, not from more air: the owner asked for fewer and quieter air bubbles.
- **38h-16am**: by eye many of the real clips' big drops carry smaller bright ones inside. It should follow from the crowd (38h-16al).
- **38h-16ao**: `npx reelreader bubbles` now measures sizes and cover from a film or a still, so what is left here is a check of our own that a change cannot pass by unseen.
- **38h-16aw**: the torn pale patches show at zoom 1 in Classic too, not only in the close up, and are part of what still draws the eye.
- **33q-6**: filmed on a real GPU, one 60 s take per look and build under the same music and seed. Bubbles on the plate on average, before to after: Classic 6.0 to 2.5, Oil & Water 6.0 to 2.6, Clock Glass 6.5 to 2.0. Widest: 5.8 to 1.7 mm, 5.4 to 1.5, 4.5 to 1.4. No white disc is left in any of the three. The film is with the owner; whether it is quiet enough is not answered yet.
