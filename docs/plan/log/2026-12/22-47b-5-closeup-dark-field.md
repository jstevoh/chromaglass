# 47b-5: the closeup's dark field

Ships: none

Implemented dark-field and Rheinberg lighting on the camera's derived edge path and the closeup's traced bubble wall so zooming past `dropCam` no longer crosses back to bright field:

- `src/gpu/wgsl/plate/derive.ts`: when `isCamera && U.darkField > 0.001 && U.cameraOn <= 1`, fall through to the projector's optical-path Gaussian stencil so `oplGrad` lands in `derived.z` while `camPath` stays in `derived.w` for `camLap`. `DERIVE_WORDS` picks up `U.darkField` and `U.cameraOn` automatically from `DERIVE_WGSL`. Bright field (`U.darkField <= 0.001`) and physical camera height (`U.cameraOn > 1`) take the unchanged early return.
- `src/gpu/wgsl/plate/phaseChem.ts`: under Dark Field on the camera's derived path (`isCamera && U.derivedOn > 0.5 && U.darkField > 0.001 && U.cameraOn <= 1`), ease out bright field's `1 - 0.55 * rim` oil-rim darkening and multiply `outColor` by `mix(fieldLight(1.0, oplTheta(near0.z, near0.xy, normal0) / DROP_NA), vec3f(1.0), phaseCover)`.
- `src/gpu/wgsl/plate/detail.ts`: in `macroDetail`, ease bright field's `edgePass(..., 1.0)` attenuation toward `1.0` by `U.darkField` when `U.derivedOn > 0.5 && U.cameraOn <= 1` so steep cell walls are not pre-darkened before `phaseChem` lights them with the ring.
- `src/gpu/wgsl/closeupDepth.ts`: add `WallDark`, `airWallDark`, `airWallDarkAt`, and `airWallDarkSeen`, tracing Snell refraction, Fresnel reflectance, and total internal reflection against `darkLight(bend)` instead of `padLight`.
- `src/gpu/wgsl/plate/bubblesDrops.ts`: when `dropCam > 0.001 && U.darkField > 0.001`, mix `airWallSeen`'s scalar `through`/`bounced` with `airWallDarkSeen`'s RGB values by `U.darkField`, and on the lamp ground draw the bubble whole (`camMix` blended to `opac` by `U.darkField * U.lampGround`) so zooming across `dropCam` does not dim the ring.

Left to measure: the Mac GPU queue (`reelreader-mac` run `51116069259`, then deploy `51132801600` on `owner-mac`) held `scripts/runnerhold.mjs` past the 15-minute wait limit, so `node scripts/darkfield.mjs` and the Macro Zoom 3 run (`scratch/darkfield-closeup.mjs`) did not reach the GPU in this session. Only the 5 node-law checks ran (`ok`). `Ships:` stays `none` until both GPU runs finish green.

## Found
- **47b-5b** (S, open): physical camera height (`U.cameraOn > 1`) still shares `derived.z` with `shMm`, so the closeup's dark-field `oplGrad` skips that combination and keeps the camera's bright-field edges when a physical camera lens is active.

## Notes
- **47b-5**: `npm run lint`, `npm run sizes`, and `npm run build` passed. `node scripts/darkfield.mjs` passed its 5 node-law lines before waiting on `scripts/runnerhold.mjs` for 15 minutes. Waiting on GPU measurement for `npm run darkfield` and Macro Zoom 3 (`scratch/darkfield-closeup.mjs`), plus a repo check (`check owed`) mirroring `npm run darkfield` at Macro Zoom 3.
