# 14g-1c: the Sound panel says the input's rate and channels, and when it clips

Ships: 14g-1c

What was missing. With Source on Audio input, nothing on the desk or the phone said what the
computer was actually getting: the sample rate, one channel or two, or whether the signal was
hitting full scale. On a show day those are the set-up check before the room fills.

What ships. Under the input picker, on the desk's Sound panel and the phone's sound sheet, one line
such as "Input: 48 kHz, 2 channels", read from the open track's own settings (not the audio
context's rate, which is the computer's and not the interface's). Under it, only while it is true,
"Clipping: the input is hitting full scale. Turn down the player or the input gain." The warning
is three samples in a row at full scale on either side, and it stands 3 s after the last of them.
What a browser leaves out of the track's settings is said to be "not reported".

Proof. `npm run earsides` (the rule: driven tones are caught, a tone at -0.09 dBFS, the whole test
band turned up to 0.99, one- and two-sample spikes are not) and `npm run inputpick` (the built app:
the desk and phone lines match the track, input 2 alone driven over full scale warns, turning it
down on the same stream clears it, a track reporting 96 kHz mono is read as that). With three
faults planted (the warning never clearing, only the left side judged, a fixed rate) each check
went red: inputpick 20/23, earsides 4 lines.

## Found

- **14ae-4b** (S, Claude, open) `npm run soundwords` is red on main (971c002, 15/16): its click on
  Record options is taken by the open settings panel, so the run stops there and the checks after
  it never run.

## Notes

- **14g-1c**: clipping below full scale, in a preamp or the player ahead of the input, leaves no
  flat top at full scale and is not seen. The rule also assumes the samples arrive unresampled; a
  flat top resampled to another rate may ripple and be missed.
- **14g-1c**: Chromium's fake microphone beeps at full scale (peak 1.000, 2872 samples there in
  4 s), so the warning on it is correct and a check's quiet control has to be its own tone.
- **14g-1**: what WebKit puts in the track's settings on the native app is unread
  (docs/plan/needs/14g-1c-readout-mbp.md).
