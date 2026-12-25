# The native app switches MIDI on and lays out an APC40 by itself

Ships:

The owner asked whether MIDI turns on automatically when the APC40 mkII is connected. It
did not, the first time: MIDI starts off (`chromaglass-midi-enabled` unset) and the APC40
layout is loaded only by pressing its button under Settings → Feed → Controller. Both are
saved, so it was a one-time step, but a step that is easy to miss on a show day on a
machine that has never had it done.

In a browser that is right, because switching MIDI on raises a permission prompt. The
native app's `requestMIDIAccess` is the app's own door over CoreMIDI and asks nothing, so
`useMidiAutoSetup` now does both steps there when an APC40 mkII is among the inputs, at
launch or on hot-plug. The rule (`src/lib/midiAutoSetup.ts`): MIDI switched off by hand
stays off; a mapping that holds anything is kept (MIDI still comes on); the layout is
offered once, so a map cleared afterwards stays cleared; another controller alone changes
nothing; a browser is never asked. The first time, the pad lights are also aimed at the
APC40 if the ports were never chosen, since "auto" would light whatever device is listed
first. A saved mapping that cannot be read counts as held and is not written over, and
switching MIDI on by hand later in the run loads the layout then.

`npm run midiautosetup` drives the built page with a stand-in for the CoreMIDI wire and the
app's real `midi.js`: 23 of 23 pass; with the hook's one call removed, 13 of 23 (ten lines
of the built app's cases go red).

Not tried on the real controller. The native app carries its own build of the page, so the
installed app gets this with its next release.

Only the APC40 mkII is set up this way; the other four factory maps still take the button.
