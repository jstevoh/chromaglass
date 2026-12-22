# 14m-guest: guest key, role filtering, protocol shape, and showkey guest check
Need: check
Item: 14m-guest
Waits: Claude Code to add the guest key/role filtering in `server/remote-server.js`, define the `src/lib/remoteProtocol.ts` wire shape (guest role, level, kill, chosen plate), and add the guest-key `patch`-dropped check to `scripts/showkey.mjs`
Added: 2026-12-22

1. **Claude Code domain (keys/roles/security):** `14m-guest` adds a guest key and a restricted `guest` WebSocket role in `server/remote-server.js` (only `drop`, `blow`, and `finger`, rate-limited, palette dyes only, onto a chosen plate, plus kill control and key exposure rules on `/remote-info.json`). `docs/handoff.md`, `.agents/rules/server.md`, and the feed rules reserve auth, keys, and server security changes for Claude Code (`Review owed: before-merge`).
2. **Check does not exist yet:** `scripts/showkey.mjs` (`npm run showkey`) currently has no guest-key test and no assertion that a guest socket's `patch` message is dropped; its only use of the word `guest` (lines 248–251) is a regular `controller` socket using `SHOW_KEY`.
3. **Cross-domain wire shape:** `src/lib/remoteProtocol.ts` (`RemoteMessage` `hello.role`, state/kill/plate messages) and `/remote-info.json` between `server/` and `src/` need their new shape defined before desk and phone Guests controls can be built safely.
