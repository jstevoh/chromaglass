# 14m-guest: blocked on server keys/roles domain and missing showkey guest check

Ships: none

No source, server, or check code changed. `14m-guest` was verified against `origin/main` (`ef82e313d`), `docs/plan/14-show-at-the-gig.md`, `docs/plan/36-analog-operators.md`, `server/remote-server.js`, `src/lib/remoteProtocol.ts`, and `scripts/showkey.mjs`; it has not shipped and has no open PR.

## Notes
- **14m-guest** audit (2026-12-22, no code changed): blocked on (1) `server/remote-server.js` keys, auth, roles, and security filtering belonging to Claude Code (`docs/handoff.md`, `.agents/rules/server.md`, and feed rules keep Antigravity out of auth, keys, and server security); (2) the named check (`npm run showkey`, `scripts/showkey.mjs`) having no guest-key case or `patch`-dropped assertion yet (only regular `controller` sockets using `SHOW_KEY`); and (3) wire/protocol shape changes in `src/lib/remoteProtocol.ts` and `/remote-info.json` between `server/` and `src/` for a `guest` role, guest key, chosen plate, Guests level, and kill control. Tracked in `docs/plan/needs/14m-guest-key-and-check.md`. A Claude Code implementation of the server role/key, protocol shape, and `scripts/showkey.mjs` guest check (or splitting the desk/phone UI once those land on `main`) clears `14m-guest`.
