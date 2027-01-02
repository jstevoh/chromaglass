# 34a-10b: Fractal Tunnel switched on in the app itself, on a real GPU
Need: mac
Mac: any
Item: 34a-10b
Run: npm run cartridge -- --live
Waits: the cartridge's picture in the live app. The reading opens the built app, switches Fractal Tunnel on from the desk's Add-ons panel and from the phone's More sheet, picks the third look, and switches it off; it judges that the row reaches `playing`, that on the desk the picture changes by at least twice the plate's own motion, and that the page keeps its GPU device. Pictures land in `node_modules/.cache/cartridge-live-*.png`: look at the desk's `2-tunnel` and `3-octagon-vault`.
Added: 2027-01-02

`npm run cartridge` draws the tunnel in the app's own cartridge pass on a bare device, and that is green
in the cloud (every look a picture, every dial moves it, sound moves the portal and nothing outside it).
What the cloud cannot show is the pass inside the running app. With the plate running, software WebGPU
loses its device while it builds the pipeline of any lens or cartridge (19ak-a9b): main's own tunnel
through the `fractal-tunnel` look, a four-line cartridge and this one all end the same way, on the desk
and on the phone, on the page's engine and the worker's. So in the cloud the reading above ends red at
"switched on, it plays", and the row shows the graphics card's words, which is the part that could be
seen there: the ask reaches the engine, the shader is compiled with no error, and the failure comes back
to the row.

On a Mac the same command is Metal. If a line is red there, it is a fault of 34a-10b and not of the
cloud's adapter: say which line and attach the two pictures.
