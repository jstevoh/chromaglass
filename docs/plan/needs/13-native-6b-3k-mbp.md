# 13-native-6b-3k: a camera faster than 60 a second, slowed at the device
Need: mac
Mac: mbp
Item: 13-native-6b-3k
Run: under maclock, the debug app with the Metal plate and Film set to a camera that offers more than 60 frames a second (an iPhone through Continuity Camera or a USB camera with a 120 Hz mode; the built-in camera is the control), read from the film's state
Waits: `cameraRate`'s `was` (above 60), `asked` and `held` (the rate the camera kept, within 1% of `asked`), and the film's `taken` per second over ten seconds, which should be near `held` and not near `was`. On the built-in camera (30 a second) `asked` is null, `held` equals `was`, and the frames a second are what they were; `cameraRate` itself null means no camera was opened. Then Film off and the same camera opened in another app: it runs at its own rate again
Added: 2026-12-25

The cloud's check is `npm run macshell -- --core`: which rate is asked for, over known and made
cameras, and that the source asks it under the device's lock before the session runs. No camera
is opened there, so whether a real one keeps the rate is owed.
