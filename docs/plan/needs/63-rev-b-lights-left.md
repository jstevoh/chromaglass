# 63-rev-b: the stage lights' smaller faults that have no check yet
Need: check

Item: 63-rev-b
Run: none yet
Waits: Antigravity's builds of these. The checks wait on the stage lights' own fix merging (it rewrites the same lines of `server/artnet.js`, `server/sacn.js`, `server/remote-server.js` and `src/app/useShowFeed.ts`), and most need the server driven whole rather than a function called
Added: 2027-01-02

From the review of the week of 2026-12-27. Each was read in the code, not run. None is in a
brief until its check is written and shown red on main.

- **The plate is never cleared when the display closes** (`server/remote-server.js:1412`): the
  last colours are sent to the lights for ever. Check: close the display's socket in a server
  harness and read the next frames (they fall to black over the fade, then stop).
- **Only blackout feeds the master** (`src/app/useShowFeed.ts`): the dimmer does not dim the
  lights. Whether it should is the owner's call (a room's lights and the plate's dimmer may
  be wanted apart); ask before a check is written.
- **Discovery cannot hear a reply** (`server/artnet.js:478`): the listener is on the output
  socket's own port, not 6454, and `scripts/lights.mjs` hides it behind a mock socket. Check:
  two real sockets on loopback, one playing a node.
- **The Art-Net-in loop guard looks at one universe** (`server/remote-server.js:1537`,
  `server/artnet.js:589`): with two universes out, the second can be read back in.
- **sACN's sender id is new on every start, and multicast names no interface**: a desk sees a
  new source after each restart, and on a machine with two networks the packets may leave by
  the wrong one. The second needs a real two-network Mac to show.
- **OSC query's VALUE is always 0 in the running server** (`server/remote-server.js:252-262`
  calls `oscQueryRespond` with no live values; the function itself answers rightly when given
  them, which `npm run reviewfaults` holds as a control).
- **An MPE bend is always read as 48 semitones** (`src/sim/noteVoicesStep.ts:63`,
  `MPE_DEFAULT_BEND_SEMITONES`): a plain keyboard's wheel, which means 2 semitones, bends two
  octaves. The design to build: plain MIDI channels bend 2 semitones, MPE member channels 48,
  and a pitch bend range message (RPN 0) sets either.
- **The speed items**: the plate feed is sent every 50 ms with Stage Lights off; a rig fader
  sends the whole rig, saves it and broadcasts it again on every step; zones and motion are
  computed whenever any listener is on; the DMX tick normalises the rig twice; a MIDI bend
  does up to four array finds a message. Each wants a count (messages a second, calls a tick)
  as its check.
