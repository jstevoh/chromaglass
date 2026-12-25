# 52-9b-4: what the camera's shutter costs a frame at 4K, and how it looks on the wall
Need: mac
Mac: mbp
Item: 52-9b-4
Run: `npm run framecost -- --looks classic,chemical-clock --display native --query "set=cameraShutter=0.25"` and the same with `set=cameraShutter=0`, under maclock, on a build of main that carries 52-9b; with the projector on, the same two on the wall and a film of a turning plate at Shutter 0, 1/48 s and 0.25 s
Waits: the GPU's milliseconds a frame with the shutter open against shut, on a turning plate (a still one runs no pass): Classic's canvas is 8 bits, where each of the 32 taps is four loads, so it pays the most. Over about 2 ms, take fewer taps for a short arc
Added: 2026-12-25

The cloud's software GPU draws the right picture (`npm run shutter`) but its milliseconds say nothing about a Mac's.
