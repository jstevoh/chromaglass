# 19ak-96c: the help the app links to is on the site
Ships: 19ak-96c

The "ChromaGlass needs WebGPU" screen, the page for pros, and Show Server Details in both Mac apps
sent people to `docs/guide.md` and `docs/osc.md` on this repository's pages. Those open for nobody
else once it is private, and the WebGPU one is read by somebody whose browser cannot start the plate.

`public/help.html` now carries the three pieces: turning WebGPU on, every OSC address with the
Resolume map and the TouchDesigner script, and Art-Net. `scripts/helppage.mjs` makes it from the docs,
so each is still written in one place; what only someone with the source can use stands between two
`repo` comments and is left out. `npm run helppage` is red if the page falls behind the docs, loses
an OSC address, names the source, or a link to it lands nowhere. On a phone the tables become stacks:
at 390 px wide the page is 390 px wide, where three columns had broken every address in the middle.

The Art-Net and `OSC_IN` examples were `npm run remote`, which nobody without the source can type. They
are now the Mac app opened from Terminal with `--env`; `ShowServer.swift` hands the app's own
environment on to its show server. Read in the code, not yet tried on a Mac.

## Found
- **19ak-96c** (S, done): this change.

## Notes
- **19ak-96c**: the reading of `open -a ChromaGlass --env ARTNET_HOST=…` on a Mac is
  `docs/plan/needs/19ak-96c-artnet-env.md`.
