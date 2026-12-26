# 53-21: the owner's eyes on the darker foam cells and on a foam that ages
Need: owner
Item: 53-21a 53-21g
Waits: the owner's judgment of two things, neither holding a merge. First, Foam Light with its cells darker: `GROUND_RADIANCE` went from 0.22 to 0.05, which puts the middle of a cell at 0.027 of white where the owner's reference film has it at 0.022 (it was 0.10). Does the foam now read as gas cells behind bright films, or too dark on the wall? Second, Foam Coarsening (Chemistry, under Film Hold; 0 by default) turned up on Foam Cells: the few-sided cells shrink away and the rest grow, as a wet foam ages (four-sided shrink fast, five slowly, six and over grow; the top of the dial is thousands of times a real froth's pace). Is that the motion the owner wants from a foam, and at what dial?
Added: 2026-12-25

Before and after pictures of Foam Light from the lab are in the project's shared files (`foam-53-21/foam-light-before-after.png`, side by side). The judging list's note 165 names darker cells as still missing; this is that change. A film on the Mac of Foam Cells with the dial up is the next step once the projector is back on.

A third thing is the owner's to answer (PLAN 53-21c): the reference film's cells are darker still, 0.022 of white, which is `GROUND_RADIANCE` 0.04. At 0.04 `npm run foamoptics` goes red on its line that a cell must read as lit azure glass (it counts a cell from an 8-bit luma of 40 up, and at 0.04 a cell draws at 38: 21.6% of the frame counted against a bar of 40%; at 0.05 a cell draws at 42 and 66.6% counts). A check's bar moves only on the owner's word, so 0.05 ships. May that line count a cell from the film's own level, so the ground can go to 0.04?
