# 59-33: Dawn-in-Node path for lookstills

Ships: 59-33

`scripts/lookstills.mjs` can now render plate stills under Dawn in Node (`webgpu` 0.6.2 installed on
first use into `node_modules/.cache/dawnplate/npm-0.6.2`, matching `scripts/dawnplate.mjs`). On
Linux it defaults to Dawn and re-execs once with `ulimit -s unlimited` before loading Dawn so
compiling the plate shader does not overflow the default 8 MB thread stack; on macOS it still
defaults to Chromium on Metal, and `--dawn` / `--chromium` pick either path explicitly.

Because Node has no `OffscreenCanvas`, `scripts/lookstills-entry.ts` delegates WebP encoding to a
host encoder (`globalThis.__cgEncodeWebp`) when `OffscreenCanvas` is absent, and
`scripts/lookstills.mjs` provides one backed by `cwebp` (PAM over stdin), else `ffmpeg` with
`libwebp`, else a 2D-only headless Chromium page (`--disable-gpu`, no WebGPU).

Measured on macOS (Metal): `npm run lookstills -- --only classic` (Chromium) rendered
`240x150 7230 B q=0.88`, and `npm run lookstills -- --dawn --only classic` (Dawn in Node, `cwebp`)
rendered `240x150 6458 B q=0.88` (mean RGB difference `6.58`, same drop layout and colours; both
`34.8–34.9` away from the older checked-in `public/looks/classic.webp`).

## Notes
- **59-33**: Tested end to end on macOS (`apple metal-3` + `cwebp`); the Linux `ulimit -s unlimited`
  re-exec and Mesa software Vulkan path should be exercised in a cloud session when next redrawing
  stills.
