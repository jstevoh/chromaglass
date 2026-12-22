# 13.7b-hostfirst: show which DAW bridge instance is followed and switch instances

Ships: 13.7b-hostfirst

`server/dawBridge.js` now tracks every live bridge instance that says hello in a bounded map (up to 16), pruning each on its own `bye` or after 3 s quiet, while still forwarding slots, transport and PCM only from the followed instance. `daw` status messages include `instances`, and displays can send `{ type: 'daw-follow', instance }` over `/remote-ws` (`server/remote-server.js`, `src/lib/remoteProtocol.ts`, `src/app/dawNow.ts`, `src/app/useRemote.ts`) to switch to another live instance and resend slot names (clearing queued throttled slots/transport from the previous instance).

On the desk (`src/components/settings/SoundSection.tsx`), the MIDI panel (`src/components/MidiPanel.tsx`) and the phone's More sheet (`src/components/phone/PhoneDawBridge.tsx`), the bridge row now shows the followed instance via the shared `dawInstanceLabel` helper (`src/lib/dawBridge.ts`) and renders a switcher when multiple instances are live (or while a non-followed instance is waiting after the followed one says bye).

## Notes
- **13.7b-hostfirst**: check owed (`docs/plan/needs/13-7b-hostfirst-check.md`) for `daw.instances` listing a second live instance while ignoring its slots, `daw-follow` switching the followed instance (forwarding the new instance's slots and resending slot names to it), and non-display sockets being refused `daw-follow`.
