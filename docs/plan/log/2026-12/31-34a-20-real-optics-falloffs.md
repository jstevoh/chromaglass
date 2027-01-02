Ships: 34a-20

## Found

- **34a-20** Real-physics 3D optics, forward chromatic photon caustics, dipole subsurface scattering, and spatial field falloffs (`src/lib/opticFX.ts`, `src/gpu/wgsl/opticsFX.ts`, `src/gpu/opticsPass.ts`): lazy `WebGPUOpticsPass` inside `WebGPUPostChain` implementing bilateral mean-curvature-flow SSFR 3D droplets (Snell refraction, Beer-Lambert depth absorption, Schlick Fresnel and GGX specular), 65,536-ray energy-conserving Cauchy RGB forward atomic photon splatting, wavelength-separated dipole subsurface scattering, and five optical bench spatial falloff envelopes (Whole Dish, Condenser Iris, Audio Ring, Shear Meniscus, Knife Split). Full controls wired in `DarkFieldSection.tsx`, `RemoteThinGap.tsx`, `controlHelp.ts`, `deskPins.ts`, `panelLearnable.ts`, `lookFade.ts`, `sanitizeSettings.ts`, and `settingGate.ts`; upgraded `glass-pearls` and `oobleck-drop` and added `mercury-dew`, `xenon-caustics`, and `opal-milk`.
