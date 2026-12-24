# Lane C's new macshell lines on a real Mac: ambient TV's caps, the projector's kept choice, the Privacy button's wire
Need: mac
Mac: any
Item: 54n-12, 13-native-6g-3, 13-native-3a-3
Run: cd mac && swift build && cd .. && npm run macshell
Waits: the lines "ambient TV: in the native app, caps the solver at 30 steps/s and the display at 60 Hz, holds the opening rung, and is 60 again when off", the 11 "projector:" core lines, and the bridge's call list covering open-system-audio-settings
Added: 2026-12-23

The cloud has no Swift, so the core lines were not run here (CI's Linux shard builds the core
and runs `macshell -- --core`). The ambient line drives the app's own View > Ambient TV item
through the check-menu door and reads the page's governor and draw gate; its bar is proven on
known answers. Then once by hand: pick the Privacy button on the silent note in a refused app and
see System Settings open on Screen & System Audio Recording.
