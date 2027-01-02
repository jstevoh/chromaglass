# 63-1: live Stage Lights (Art-Net out) control in Settings → Stage and phone

Ships: 63-1

Replaced the launch-only `ARTNET_HOST` loop in `server/remote-server.js` with `createLightsOut` in `server/artnet.js`, keeping `ARTNET_*` environment variables as initial defaults (with `ceiling: 1` when seeded from env, `0.75` default otherwise) while allowing live WebSocket configuration (`lights-out`, `lights-out-config`, `lights-out-locate`), Rig Ceiling brightness scaling to keep house lights from washing out the projection, and two-second 50% white Locate flashes for small-club load-in patching.

Added `src/lib/lightsOut.ts` (shared types, IPv4 `lightsHost` validator, status formatter, localStorage persistence), `src/app/lightsNow.ts` (module-level external store so `App.tsx` and `PhoneStage.tsx` stay within their size ceilings), `useShowFeed.ts` wiring (enabling `motion` and frame-accurate `beat` reporting whenever Stage Lights are active), and `src/components/ui/LightsOutRow.tsx` mounted in `ProjectorsSection` (`src/components/settings/StageSections.tsx`) so desktop Settings → Stage → Wall, the Stage sheet, the Wall desk panel, and the phone Wall & Mapping sheet (`touch` 44 px targets) all share one control block.

Measured: `npm run lights` 31/31, `npm run panel` 287/287, `npm run panelkinds` 21/21, `npm run readmes` 0 drift, `npm run sizes` all passed, `npm run lint` ok, `npm run oscout` ok, and a live WebSocket + UDP socket check confirmed `lights-out` init, `ceiling: 0.5` scaling (`#ff0000` → `128, 0, 0, 0`), RGBW Locate (`0, 0, 0, 128`), and `stopped: true` on off.
