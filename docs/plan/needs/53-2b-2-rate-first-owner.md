# 53-2b-2: should Auto give up resolution before it gives up sixty steps a second?
Need: owner
Item: 53-2b-2
Run: none
Waits: the owner's answer; nothing is built until then
Added: 2026-12-25

Today a machine that cannot keep up halves the step rate first (sixty to thirty) and only then
gives up resolution. That order was right when thirty steps cost half of sixty. It is no longer
always so: at thirty a step covers twice the time, so on a busy plate it carries and levels about
twice as much and the saving is small. Since 53-2b-1 the governor measures that ratio on the
machine.

The question: on a plate where thirty is measured to save nothing, should Auto step the resolution
down and keep sixty steps a second (smoother motion, softer picture), or keep today's order (full
resolution, motion at thirty)? "Keep the MacBook Pro at top resolution" (2026-12-11) points at
today's order; the smoothness rule for the shows points the other way. The checks that hold today's
order (`npm run rungs`, `npm run carrycap`) change only on the owner's answer.
