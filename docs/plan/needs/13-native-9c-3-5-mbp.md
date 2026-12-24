# 13-native-9c-3, 9c-4: the stream lives through a take-back, and the stack is refused under Metal
Need: mac
Mac: mbp
Item: 13-native-9c-3
Run: the native app from this commit (debug `swift build` in mac/, under maclock), the wall on the Metal plate, a preset playing; Live Show → Test to the YouTube test destination and a local listener; after 30 s kill the plate's helper (`pkill -f dawnplate`) so the page takes the plate back; stream 60 s more; then, with the plate back on Metal, pick Mixer stack in the Live Show panel.
Waits: the listener's tracks and YouTube's player carry on after the kill with the picture moving again within 1 s (no long freeze, no repeated last frame), the sound never drops; `__cgLive.state()` reads `pictureBy: 'page'` with `pictureGapMs` under 1000 (how long the picture was held; `pictureBackMs` is when, on the stream's clock), and the picture after it the plate moving, not black (a re-mounting engine still compiling would start it black); YouTube shows no "stream ended" and its health page no new error at the config sent mid-stream (9c-3b); under Metal the Mixer stack option is greyed with its note, and a start forced from the console is refused with the panel's words.
Added: 2026-12-24

The cloud runs the page's half against a made app (`npm run liveappvideo`): the event, the
encoder's hand-back and the refusal. Only a Mac has the real helper to kill, the app's
SurfaceStreamer to stop, and YouTube's ingest to read a second AVC header mid-stream.
