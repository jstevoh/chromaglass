# 63-7: Stage Lights let go of the rig, and the review's other lights faults

Ships: 63-7, 63-rev-cmy

The review of the week's merges (2027-01-01) found six faults in Stage Lights. Each is fixed
here with a line in `npm run lights` (section 15, `scripts/lightsRelease.mjs`, 28 lines; the
check reads 98/98, it was 70/70).

- **The room stayed lit.** A lighting node holds the last frame it heard, and the sender only
  ever stopped sending. Now whatever the show stops driving gets one dark frame first
  (`server/lightsRelease.js`): Stage Lights off, a new protocol, address or port (the old node),
  a universe a rig edit took away, Pro lost, and the server or the Mac app quitting. Dark is
  every level and colour at zero, colour flags with no dimmer fully in, a moving head left
  pointing where it was, and `fixed` channels and `hold` groups (the hazer, the house lights)
  kept. On sACN three Stream_Terminated packets follow. Dark frames after each, main then
  here: off 0 then 1, old node 0 then 1, old universe 0 then 1, Pro gone 0 then 1, `stop()` 0
  then 1; sACN off 0 packets then 8 for two universes, 6 of them terminated. On a real socket
  the last frame after `stop()` was dark in 0 of 20 rounds, now 20 of 20. The real server told
  to end by SIGTERM left red 255 as its last frame and now leaves 0, still ending by SIGTERM;
  the Mac app's helper, ended by its closed stdin, leaves 0 and is gone in about 5 ms of the
  app's two seconds.
- **Why the socket is closed in a callback.** Node hands a datagram to the system a tick after
  `send()`, so a `close()` beside it drops the packet: 0 of 20 arrived, 20 of 20 with the close
  in the send's callback. A recording socket cannot see this, so the check reads real ones.
- **The display closed and its last colours were resent for good.** The server kept the last
  plate it was told. With no display left it now takes an empty plate at master 0, so the rig
  fades to black at its own Fade: last frame red 255 then 0.
- **Blinders fired at full through a blackout fade.** An accent's gain left the master out.
  Halfway through a 1.5 s fade, wash 255 to 130 and blinder 255 to 255; now both 255 to 130.
- **A colour-mixing head with no dimmer went to open white at blackout.** Its flags carried
  hue only, and 0 0 0 is open. With no dimmer the flags now carry the level: at blackout
  0 0 0 then 255 255 255, red at half 0 255 255 then 127 255 255. A head with a dimmer is
  unchanged (d 128, flags 0 255 255).
- **sACN universes 0 and 1 landed on the same universe.** Each was clamped to 1 on its own. A
  rig that names universe 0 is counted from 0 and now goes out one higher as a whole
  (`sacnShift`): wire universes "1" then "1, 2". A rig that starts at 1 goes out as written,
  and a single universe 0 or 1 still reaches sACN 1, so nothing moves for a setup that worked.
- **The patch editor blanked the rig the server echoed.** The echo carries slots as the
  engine's objects and was stored raw (`useShowFeed`). It is read back through
  `rigFromEcho`: groups that read back in the editor 0 of 5 then 5 of 5, and the rig's name,
  which the server dropped, is kept.

The new module is on the list both Mac apps pack the server from
(`desktop/electron-builder.config.cjs`); the review pass found it missing, which would have
left the packed server unable to start, so a line now walks the server's imports against
that list (37 modules, none missing; red with the module taken off).

`npm run lights` now starts the real server and the Mac app's `serve.mjs` helper and reads a
real UDP socket, and `docs/checks-map.md` has a Stage Lights row.

Shortcut, said plainly: none of this is fluid physics; the dark frame is an instant cut, not
the rig's Fade (63-7c).

The colour-mixing fix is also the review brief 63-rev-cmy, whose check landed on main while this
was in review: `npm run reviewfaults` read its `cmy` line as passing on this branch (master 0 gives
255 255 255, black gives 255 255 255, white at master 0.5 gives 127 127 127), so `cmy` is taken out
of that check's `--owed=` list here and the line now holds the fix. The brief does not need building.

## Found
- **63-7** (S): **Stage Lights let go of the rig.** The six faults above, from the review of 2027-01-01. Check: `npm run lights`, section 15.
- **63-7b** (S, open): **The spare Electron app quits without the dark frame.** `desktop/main.js` runs the server in its own process and leaves by `app.exit(0)` from `will-quit`, which never reaches `stopLights`. Call `showServer.stopLights(done)` there before the exit. Not done here because a cloud session cannot run the packed app's quit; the native app and `npm run remote` are covered. Check: the `desktop` harness reads the last frame on a UDP socket after the app quits.
- **63-7c** (S, open): **Off is a cut, not a fade.** Turning Stage Lights off or quitting sends the dark frame at once, whatever Fade is set to. Walk the master down over Fade (capped at about half a second on a quit) before the dark frame. Check: the frames between off and dark fall in step.
- **63-7d** (S, open): **A display reload dips the rig to black.** With no display connected the server now takes an empty plate, so a reload of the only display fades the rig out until the display sends its plate again. Hold the last plate for a few seconds after the last display leaves before fading. Check: a display gone for 2 s and back leaves no dark frame; gone for 10 s does.
- **63-7e** (S, open): **The shutter stays open at blackout.** `shutter` is always the group's open value while the show drives the rig; a discharge head leaks light past a closed dimmer. Close it when the group's level is 0 for longer than a beat (the dark frame already does). Check: a `d, shutter` group at master 0 reads shutter 0.
- **63-7f** (S, open): **The Stage Lights line does not say which sACN universes a rig is on.** The server's own status says "universes 1, 2"; the label in Settings shows the single-universe number only. Show the wire universes beside the rig's name, desk and phone. Check: `lightsOutLine` with a two-universe rig on sACN names both.
- **63-7g** (S, open): **A rig's sACN numbering is read from the rig, so one edit can move it.** A rig that names universe 0 goes out one higher as a whole. Delete its universe 0 group and the rest stop being shifted: what was sACN 2 goes dark and its fixtures' data moves to sACN 1 (and the reverse when a universe 0 group is added to a rig that started at 1). Make the base a setting of the rig ("sACN universes count from 0 / from 1"), defaulted from the rig as it is today, on the desk and the phone. Check: deleting the universe 0 group of a two-universe rig leaves the other group on its sACN universe.
- **63-7h** (S, open): **A node named by host name can miss the dark frame.** Each send to a name does a lookup; if it takes over a quarter second the socket closes first. Resolve the name once when the socket opens and send to the address. Check: a stand-in lookup of 400 ms still ends with the dark frame on the wire.
