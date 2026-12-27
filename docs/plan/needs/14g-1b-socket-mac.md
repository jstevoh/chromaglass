# 14g-1b: audio interface moved to another USB socket at launch on a real Mac
Need: mac
Mac: any
Item: 14g-1b
Run: by hand, in the native Mac app with an audio interface that has no serial number (or confirm the behaviour while a reading is taken for 14g-1)
Waits: a reading on real WebKit confirming that unlocking once with the default input exposes names, stops immediately without driving the plate or raising a notice, and switches to a uniquely matching interface in another USB socket (at launch and when plugged in later)
Added: 2026-12-26

`npm run inputsocket` proves the logic in Chromium over a stand-in for WebKit's blank device list (no hardware, no macOS TCC/CoreAudio behaviour). The owner's own interface carries a serial number and keeps its id across sockets (`docs/plan/needs/14g-1-interface-mac.md` covers that hardware reading).

Still wanted on a real Mac with an interface that has no serial number:

1. **Moved while closed.** Quit the app on the interface, move it to a different USB socket, and relaunch. Wanted: the default input opens once and stops immediately (no room microphone driving the plate, no extra notice), the interface's new id is opened and kept in `chromaglass-audio-input`, and Input lost clears.
2. **Unplugged at launch, moved later.** Launch with the interface out, wait past the first look round, then plug it into a different USB socket. Wanted: the default input opens once at most (not every three seconds), and once plugged in the interface is opened by name and its new id is kept.
3. **Two of the same model.** With two inputs sharing the lost one's name present at launch, neither is picked automatically and the Input lost warning stays up for the operator.
