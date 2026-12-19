# 34f-3: render-app's portrait film lines (8a, 8b) read on a Mac
Need: mac
Mac: any
Item: 34f-3
Run: npm run render-app
Waits: `8a.` (a Portrait 720 render is a 720x1280 film, the plate drew 720x1280, no frame marked) and `8b.` (the free site turns a Portrait 1080 request into a 720x1280 film, the plate drew 720x1280, all 30 frames marked) ok on the app's own frames
Added: 2026-12-19

The lines are in `scripts/renderPortrait.mjs`, called from `scripts/render-app.mjs` as item 8. A cloud session cannot render the app (SwiftShader loses the device, "Instance dropped in popErrorScope", and the render says the plate is not up), so the lines were shown red and green there only on render results fed to them (scratch driver, real ffmpeg films at each size). render-app already runs on main's deploy on the Mac; the first green run there settles this file. If `8b.` says "the free page came up on" with no engine, the free page needs longer than render-app's 9 s settle: poll for the engine rather than loosen the line.
