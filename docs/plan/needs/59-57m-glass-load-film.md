# 59-57m: Lava Pop's white disc and torn colour, before and after
Need: mac
Mac: mbp
Item: 59-57m
Run: `npm run appfilm` on the native app: Lava Pop, seed 7, Closest Viewers Far, 1920x1080, 60 fps, grid 512, the kick track; once at 4b00a6c3 and once with this fix
Waits: whether the white disc stays away past frame 61, and whether the torn colour (59-57l) goes with it
Added: 2026-12-26

Before the fix the near-white share of the frame went from 0.13% at frame 61 to 2.39% at 82 and 30% at
466. Seed 11, Closest Viewers at Middle, and Beat Squeeze at 0 were all clean, so none of those shows
anything. Use 4b00a6c3 for the before, not an older commit: the kick's cord changed there and older
takes are not comparable.
