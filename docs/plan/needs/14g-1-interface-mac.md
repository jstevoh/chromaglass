# 14g-1: a real USB audio interface into the native app
Need: mac
Mac: mbp
Item: 14g-1
Run: by hand, with the interface plugged in and a build of the native app that has 14g-1
Waits: the four readings below
Added: 2026-12-24

The cloud checks use a stand-in for the interface, so they prove what the app asks for and what it
does with the answer. Only the hardware can say what WebKit gives it.

1. **Both inputs.** A signal in input 1 alone, then input 2 alone. Wanted: the plate moves for
   both. In the Web Inspector, the open track's `getSettings()`: `channelCount`, `sampleRate`.
2. **A restart.** Quit on the interface and open again. Wanted: Source on Audio input, listening on
   the interface, with no question asked by the app or by macOS.
3. **The cable.** Pull it and put it back in the same socket, then in another. Wanted: Input lost
   with its name, then sound again within about five seconds each time. Then open the app with
   it unplugged, and plug it in.
4. **The delay** from a hit to the plate, against System audio's.
