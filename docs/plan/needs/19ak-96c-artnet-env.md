# 19ak-96c: does the Mac app take Art-Net's settings from Terminal, as the help page says?
Need: mac
Mac: any
Item: 19ak-96c
Run: open -a ChromaGlass --env ARTNET_HOST=127.0.0.1
Waits: 19ak-96c. With the app quit first and a Pro sign-in, whether UDP 6454 on this Mac receives Art-Net frames within ten seconds of the show opening
Added: 2026-12-26

The help page tells a person to open the app from Terminal with `--env ARTNET_HOST=…`. That follows
from the code: `ShowServer.swift` starts the show server with the app's own environment, and
`server/artnet.js` reads its settings there. Nobody has watched the packets leave.
