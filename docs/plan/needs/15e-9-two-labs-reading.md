# 15e-9: two lab checks started together finishing with main readings
Need: mac
Mac: any
Item: 15e-9
Run: LAB_ALL=1 npm run glarelight & LAB_ALL=1 npm run sensornoise & wait
Waits: both lab checks finishing past launchChromium with their main readings and distinct bundle paths
Added: 2026-12-18

During the 2026-12-18 branch run, `glarelight` (`node_modules/.cache/lab-page-26085-1.js`) and `sensornoise` (`node_modules/.cache/lab-page-26082-1.js`) built separate bundles without colliding, then waited >15 min (900 s) behind `owner-mac` deploy `50282679655` and two queued `maclock` jobs. Re-run once the Mac queue is clear to confirm both finish with their readings and clean up their `.js` / `.meta.json` files on `close()`.
