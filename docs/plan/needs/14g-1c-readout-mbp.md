# 14g-1c: the input readout on a real interface in the native app
Need: mac
Mac: mbp
Item: 14g-1c
Run: by hand, with the interface plugged in and a build of the native app that has 14g-1c
Waits: the two readings below
Added: 2026-12-25

The cloud checks use Chromium and a stand-in input. Only the hardware and WebKit can answer these.
Read them in the same sitting as 14g-1-interface-mac.md.

1. **The line.** Source on Audio input, the interface picked, the Sound panel open. Wanted:
   "Input: 48 kHz, 2 channels". "rate not reported" or "channels not reported" means WebKit leaves
   it out of the track's settings; say which.
2. **The warning.** Turn the input gain up until the interface's own clip light shows. Wanted: the
   clipping warning, gone about 3 s after the gain comes down. No warning with the light on means
   the signal is cut ahead of the computer or arrives resampled; note the gain position.
