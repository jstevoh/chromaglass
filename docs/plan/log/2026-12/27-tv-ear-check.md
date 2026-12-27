# tv-ear: the check the phone's TV page owed

Ships: none

`npm run tvear` (`scripts/tvear.mjs`, shard `browser`, about twenty seconds) renders the phone's page that listens for a TV (`src/components/phone/PhoneTvEar.tsx`, rules in `src/lib/tvNear.ts`, listening in `src/lib/tvEarListen.ts`) in Chromium at a phone's size and presses it by its test ids. Two things are stood in and nothing between them: the native plugin, at `window.__tvNear`, by one that opens real TCP and UDP sockets on loopback, and the TV, by a small one written from the link's rules in words that writes down every line and datagram it is sent with the time. The microphone is Chromium's pretend one, so listening is the real path (getUserMedia, the worklet, the ear, the sender). Thirty-three lines in nine scenarios that run side by side.

Measured on the page as it was first sent for review: 30 of 33 pass, and the three red lines are faults in the page, not in the check (with an eight-line repair of the page in a throwaway copy, 33 of 33, twice). Listening: 92 datagrams of twelve bytes, 30.0 a second, 89 of 89 counted one after the last, level 0 to 218. Twenty-five taps at once: 11 asks, 10 in the first 0.9 s. A silent TV: closed after 15.4 s.

One `check-skeptic` pass (ten faults put into a copy of the page, twelve findings). All twelve are answered in the check; the faults it found uncaught and the ones the new lines were written for were then put in again: the ask cap removed (25 asks in 0.9 s, red), every state after the hello ignored (three lines red), the first token kept after "Take it back" (10 of 10 datagrams with the old token, red), "no TV" said after two seconds (red), a locked look drawn pressed at once (red), a locked look never asked (red).

## Found

Three faults in the page, each a red line of this check until the page is repaired:

Listen, Stop, Listen while the phone still asks about the microphone leaves a microphone open after Stop: 1 of 2 tracks still open and 36 datagrams still sent. The second start overwrites the first one's handle (`PhoneTvEar.tsx`, the Listen handler).

A first link try that fails late ends the second try. Android gives a connection eight seconds on one thread; the page gives up at five and lets the person tap again; when the first try's failure arrives it is taken for the second's (`src/lib/tvNear.ts`, the catch in `link`, which compares the phase and the TV's id but not which try it was).

After a linked TV is switched off, the page says it has gone but never says that no TV is on this Wi-Fi, because the three-second wait is only started by a list that arrives, not by the link ending (`src/lib/tvNear.ts`).


Holes this check cannot close, already filed by the page's own pull request: the two native plugins themselves (`docs/plan/needs/tv-ear-android-compile.md`) and a real phone beside a real TV (`docs/plan/needs/tv-ear-real-devices.md`).

An observer of the document set before the page has a body was never told of later changes in this harness (the "no TV" time stayed empty); the check looks fifty times a second on the page's own clock instead. Worth knowing before another check times a first appearance that way.

## Notes

The three faults go into `scripts/mutants.json` once the repair has a commit to name (each entry needs the `fixed` sha).

The stand-in plugin makes connections one at a time, as Android's does, because that is the harder of the two for the page; the iPhone's ends a waiting connection at the next `link`.
