# 63-1: automated check for live Stage Lights WS config, Rig Ceiling, and Locate
Need: check
Item: 63-1
Waits: permanent regression checks in `scripts/lights.mjs` for `createLightsOut`, `lightsHost`, `lights-out-config`, `ceiling` scaling, `lights-out-locate` auto-clear, and `lightsOut.ts` parity
Added: 2026-12-27

PR for `63-1` kept `scripts/lights.mjs` untouched (per `docs/handoff.md`, checks are written by Claude Code) and proved the live WebSocket + UDP Art-Net path with an ad-hoc socket run (`init(off, ceiling 0.75)` → `ceiling 0.5` red `128,0,0,0` → RGBW Locate `0,0,0,128` → `off(stopped)`). Add permanent assertions in `scripts/lights.mjs` covering `lightsHost` parity with `src/lib/lightsOut.ts`, `createLightsOut` live toggle/ceiling/locate/error handling, and `RELAY_ONLY` refusal of spoofed `lights-out` from a phone.
