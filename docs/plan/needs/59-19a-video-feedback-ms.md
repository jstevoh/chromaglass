# 59-19a: what the video feedback loop costs a frame
Need: mac
Mac: air
Item: 59-19a
Run: npm run videoloop
Waits: the frame rate of Howlround, Screen Maze and Mirror Loop against their house looks (Galaxy, Neon Coral Reef) in the app
Added: 2026-12-23

`npm run videoloop` proves what the loop draws on software WebGPU; what two more passes and thirteen
texture reads a pixel (26 with the half mirror) cost at the wall's size only a real GPU can say. Read
the frame rate in the app with `?debug` on each look and its house look.
