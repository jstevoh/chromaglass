# 50d-5b-1: a fader's ride on a real worker page and under the Mac app's door
Need: mac
Mac: mbp
Item: 50d-5b-1
Run: under maclock, the web app at `?engine=worker` and then the debug native app with the Metal plate; ride one fader (Heat or Flow) up and down for ten seconds, then set Input Delay to 200 ms and ride it again; then load a look and load another
Waits: the plate follows the fader with no step back to the old value when the hand stops, with and without Input Delay, on both; with the delay the plate moves 200 ms after the hand and never before; the helper's log shows `settings` lines with `source: 'ride'` as the fader moves and no fault; a look change draws as on the page's own plate
Added: 2026-12-25

The cloud's check is `npm run ridewire`: the real ride, the real sender and the real inbox,
every message through JSON, on a stand-in clock (one part on the real one). It proves when the
messages leave and what the engine's settings read after each. It cannot move a fader on a real
page, because the browser checks have no hook for a ride's write (50d-5b-1e), and it cannot run
the Mac app. The same reading covers `gone` (50d-5b-2) under the door, though no look takes a
setting away today, so that half shows nothing unless one is made to.
This thread had no Mac linked, so the reading is owed rather than taken.
