# 28j-5: the plate's turn across a rotation-route change, read on a GPU
Need: check
Item: 28j-5
Waits: a check line, then one GPU run, reading the plate's angle rate through a one-second Go from a look turning with the bass to one with rotation 'none'
Added: 2026-12-19

`npm run desk` holds the fade's weights and a mirror of `house.ts`'s formula, not a frame: the
road from the fade to the frame (setSettings, never `sanitizePatch`, which drops `rotationFade`)
is not measured in a cloud session, and no script reads it yet. Write one (beside `desk` or in the
lab) that, on the Mac with `PW_WEBGPU=1`, Goes from a look with
`audioMappings.rotation: 'bass'` to the same look with `'none'` under steady bass and reads the
layers' turn per frame: it should ease to still over the second with no jump at the middle
(on the old switch it dropped in one frame at 0.5). Delete this file once it reads green there.
