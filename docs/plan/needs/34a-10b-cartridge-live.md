# 34a-10b: Fractal Tunnel switched on in the app itself, on a real GPU
Need: mac
Mac: any
Item: 34a-10b
Run: npm run cartridge -- --live
Waits: the cartridge's picture in the live app. The reading opens the built app, switches Fractal Tunnel on from the desk's Add-ons panel and from the phone's More sheet, picks the third look, and switches it off; it judges that the row reaches `playing`, that the tunnel's picture stands apart from the plate alone over the same six seconds on both, that the third look moves its dials, and that the page keeps its GPU device. Pictures land in `node_modules/.cache/cartridge-live-*.png`: look at the desk's `2-tunnel` and `3-octagon-vault`.
Added: 2027-01-02

`npm run cartridge` draws the tunnel in the app's own cartridge pass on a bare device, and that is green
in the cloud (every look a picture, every dial moves it, sound moves the portal and nothing outside it).
The whole app is read there too since 19ak-a9b was fixed (`PW_WEBGPU=1 npm run cartridge -- --live`, 13 ok,
0 failed), at a small size and a frame every two seconds. What is still a Mac's is the picture at full
size on Metal.

If a line is red on a Mac, it is a fault of 34a-10b: say which line and attach the two pictures.
