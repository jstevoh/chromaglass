# 35f-2: phone protocol for remote tempo and Record makes (optional)
Need: owner
Item: 35f-2
Waits: whether the remote should get tap tempo or `Record makes`; if so a phone `RemoteAction` in `src/lib/remoteProtocol.ts`, `src/app/useRemote.ts` and `server/remote-server.js`
Added: 2026-12-19 (the TapeReels check line landed 2026-12-22 in `npm run remotemix`)

`RemoteControl.tsx` has no tempo control, and `src/lib/remoteProtocol.ts` /
`server/remote-server.js` keep `assistant-tempo` and `assistant-record` in `ASSISTANT_ONLY` with
no phone-controller action for tap tempo or `Record makes`. The reels on `remote-record` are
held by `remotemix` (35f-2's check half).
