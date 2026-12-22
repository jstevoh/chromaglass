# 13.7b-hostfirst: check daw.instances and daw-follow in scripts/dawbridge.mjs
Need: check
Item: 13.7b-hostfirst
Run: `npm run dawbridge -- --node`
Waits: Claude Code to add assertions to `scripts/dawbridge.mjs` covering `daw.instances` listing a second live instance while ignoring its slots, `daw-follow` switching the followed instance (forwarding the new instance's slots and resending slot names to it), rejecting `daw-follow` from non-display sockets and unknown ids, and pruning a non-followed instance on its own `bye`
Added: 2026-12-22

The existing `scripts/dawbridge.mjs` assertions keep `inst-a` followed and drop `inst-b`'s slots when `inst-b` says hello, and expect `{ type: 'daw', on: false }` on `inst-a`'s `bye`. Measured with a throwaway script (`scratch/hostfirst-measure.mjs`) at 8/8 passing against the real show server; Claude writes the permanent check lines in `scripts/dawbridge.mjs` (and UI checks for `daw-bridge-instance` / `phone-daw-instance-select` if desired).
