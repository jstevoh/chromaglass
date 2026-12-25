# 59-19c: a Trap button and the phone pad as the camera's tiller

Ships: 59-19c

Added Video Feedback's Trap / Release button and camera tiller pad (docs/filters-plan.md E1)
across the desk, the phone's Looks and Motion sheets, and the remote. Trap cuts the live plate
out by setting Loop Key to 1 (matching the shader's `step(abs(U.key), 0.999)`) and Release
restores the key it replaced; no new setting or GPU pass is needed. The tiller maps a square
pad's horizontal drag to Loop Turn (−180° to +180°) and vertical drag to Loop Zoom (0.6 to 1.25)
with a signed-quadratic curve centred on a still camera (100%, 0°) so spirals and mazes sit in
the gentle middle while edges reach full range; double-tap or Home/0 centres it, and unlike the
Tip pad it stays where it is left.
