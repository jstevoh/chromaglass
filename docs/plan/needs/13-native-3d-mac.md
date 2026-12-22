# 13-native-3d: a real controller's name in both apps
Need: mac
Mac: any
Item: 13-native-3d
Run: echo 'Not run. This reading is taken by hand, see its need file.'; false
Waits: Gate A row 31's native proof: the controller chosen in the Electron app is the one chosen in the native app, with no pick made there
Added: 2026-12-19

By hand: with a controller plugged in, open the Electron app, choose it under Settings → MIDI as the input and the lights' output, quit, then open the native app on the same Mac and read the two pickers.

Gate A row 31 (PLAN 54n-A). The page now saves a chosen port's name beside its id and, when a
saved id is not among the ports the host lists, takes the one port of that name, once, and
saves its id (`src/lib/midiPorts.ts`, `npm run midiports`: 32 lines with a made Web MIDI across
a reload). Whether the two apps give one controller the same name is the Mac's to read.

What to write down. The name each app shows for the same port: Chromium's Web MIDI in the
Electron app and CoreMIDI's display name through the native bridge (`mac/README.md`, MIDI).
The rule matches the whole name after trimming and nothing looser, because a looser match
could wire the wrong one of two controllers. If the two differ only by a prefix (a maker's
name, "Port 1"), the fix is in how the native bridge names a port, not in the match.

Two cases the rule leaves alone on purpose, both proven in the check: two ports of the same
name (neither is taken; the pickers show none chosen) and a choice saved before this change,
which holds an id and no name. For the second, the Electron app must be opened once with the
controller plugged in, on a build that carries this change, before the hand-over; it saves the
name then. The native app shares Electron's stored settings only if the hand-over carries
them (rows 9, 29, 30), so this reading comes after those.

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): not taken. The batch wrote this need's hand step as a shell line; it needs a controller and a person.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: not taken; the steps need a person.
