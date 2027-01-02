# tv-ear: the check the phone's TV page owed

Ships: none

`npm run tvear` (`scripts/tvear.mjs`, shard `browser`, about twenty seconds) renders the phone's page that listens for a TV (`src/components/phone/PhoneTvEar.tsx`, rules in `src/lib/tvNear.ts`, listening in `src/lib/tvEarListen.ts`) in Chromium at a phone's size and presses it by its test ids. Two things are stood in and nothing between them: the native plugin, at `window.__tvNear`, by one that opens real TCP and UDP sockets on loopback, and the TV, by a small one written from the link's rules in words that writes down every line and datagram it is sent with the time. The microphone is Chromium's pretend one, so listening is the real path (getUserMedia, the worklet, the ear, the sender). Thirty-three lines in nine scenarios that run side by side.

Measured on the page as it was first sent for review: 30 of 33 pass, and the three red lines were faults in the page, not in the check. On the repaired page, now on `main`: 33 of 33. Listening: 92 datagrams of twelve bytes, 30.0 a second, 89 of 89 counted one after the last, level 0 to 218. Twenty-five taps at once: 11 asks, 10 in the first 0.9 s. A silent TV: closed after 15.4 s.

One `check-skeptic` pass (ten faults put into a copy of the page, twelve findings). All twelve are answered in the check; the faults it found uncaught and the ones the new lines were written for were then put in again: the ask cap removed (25 asks in 0.9 s, red), every state after the hello ignored (three lines red), the first token kept after "Take it back" (10 of 10 datagrams with the old token, red), "no TV" said after two seconds (red), a locked look drawn pressed at once (red), a locked look never asked (red).

## Found

Three faults in the page as it was first sent for review, each a red line of this check then, each repaired in the page's own pull request (#2621, merged as d9ef94b) and each now a known fault in `scripts/mutants.json`. Put back one at a time on today's `main`, each turns exactly its own line red (32 of 33):

Listen, Stop, Listen while the phone still asks about the microphone left a microphone open after Stop: 1 of 2 tracks still open and 37 datagrams still sent (`tv-ear-mic-left-open`).

A first link try that failed late ended the second try. Android gives a connection eight seconds on one thread; the page gives up at five and lets the person tap again; the first try's failure was taken for the second's (`tv-ear-late-failure-ends-second-try`).

After a linked TV was switched off, the page said it had gone but never said that no TV is on this Wi-Fi, because the three-second wait was only started by a list that arrived, not by the link ending (`tv-ear-no-tv-never-said`).

Two smaller faults the review of #2621 left open, neither seen by this check, both being built with the work on listening with the screen off: on Android a resolve that fails is tried again only when the search next reports a service, so a home's only TV stays off the list until the person taps "look again" (`TvNearPlugin.java`; a timed second try closes it); and the failed-start handler in `PhoneTvEar.tsx` does not compare the start's number, so a start that fails late after Listen, Stop, Listen can stop the newer one.

Holes this check cannot close, already filed by the page's own pull request: the two native plugins themselves (`docs/plan/needs/tv-ear-android-compile.md`) and a real phone beside a real TV (`docs/plan/needs/tv-ear-real-devices.md`).

An observer of the document set before the page has a body was never told of later changes in this harness (the "no TV" time stayed empty); the check looks fifty times a second on the page's own clock instead. Worth knowing before another check times a first appearance that way.

## Notes

The check reads 33 of 33 on `main` now that the page is merged, in about twenty seconds; on the page's merged head it read 33 of 33 twice before the merge.

The stand-in plugin makes connections one at a time, as Android's does, because that is the harder of the two for the page; the iPhone's ends a waiting connection at the next `link`.
