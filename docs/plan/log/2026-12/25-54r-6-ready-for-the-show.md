# 54r-6: a "ready for the show" list, on the desk and the phone

Ships: 54r-6

The plan's go or no-go on 12-30 and 01-19 is "by 54r-6's check", and no such check existed: the
pre-show questions (14k: is sound moving, is the projector found and full screen, is the screen
kept awake, is the offline copy complete, is the controller there, what is the GPU doing) were
each answered somewhere different, and the load-in card (R4-card: Live | Test pattern, Identify)
sat on Load-in's plate bar only. This PR gathers them into one list with one verdict.

`src/lib/show/showReady.ts` is the list as a pure function. `showReady(signals)` takes what one page
has read and returns seven lines (Sound, Projector, Wall, Awake, Offline copy, MIDI, Plate),
each `ok`, `warn`, `fail` or `unknown`, each with a sentence saying what it read and, when it is
not `ok`, the control to press, named as the app names it. The verdict is the worst line:
`not-ready` on any fail, `look` on a warning or an unread line, `ready` only when all seven read
`ok`. No bar in it is new: each rule is the rule the app already judges that reading by (the
deaf ear, the lost input, the wake lock's `held`, the engine's status and step rate). A reading
the page cannot make is `unknown` and says so; it is never counted as passed, and a headline
over unread lines names them ("Ready once you have looked at 1 thing; still reading 6.").

`src/app/readyNow.ts` gathers the live readings (`useShowReady`): the stores that already exist
(projector, outputs, sound, the lost input), three readings no store held (engine status, the
deaf ear, the wake lock, published by `useDeskHandlers`), the wall window's fill
(`src/lib/show/wallFill.ts`, published by `useCastSession`), the level sampled every 250 ms while a
list is on screen, and the offline copy counted from the worker's cache against the build's
manifest every 5 s until it is whole. `src/components/ReadyPanel.tsx` draws it: the Ready panel
on the desk (an own panel in the Stage group, found in the panel browser and by search), and
`src/components/phone/PhoneReady.tsx` puts the same component at the top of the phone's More
sheet with 44 px controls. The load-in card sits under the list whenever the wall's output is
running (it holds the test pattern and Identify whether or not a show window is open), the same
`askProjector` calls as `WallTestBar`.

Measured: `npm run showready`, new, 229 passed, 0 failed (a good night reads ready on the web
and in the app; 41 faults planted one at a time each turn their own line and no other, and each
names the thing to press for that fault; rule order; unread lines; the four-read sound rule; the
offline copy's count). One skeptic pass planted fourteen wrong models: seven went red, and the
four that stayed green at 208 (the drone read as the room's sound, a chosen controller that was
the only one, the wrong thing to press, a line under another line's name) now each turn it red
(4, 4, 1 and 1 failed). `npm run layout` 106 of 108 with `ready: 'ready'` named among the own
panels' bodies (105 before it; the two left are main's zoom chip lines, 55-44c). `npm run panelkinds`
21 of 21, `npm run panel` 284 of 284, `npm run desklayout` 78 of 78 with `ready` named among the
Stage panels (77 of 78 before the name was added; the six earlier ids are held as before).

## Found

- **54r-6** (S, shipped here): the Ready list and its check.
- **54r-6a** (S, open) the remote controller page has no Ready list. It is a different page, so
  it needs the report sent over the link: an optional `ready` on `RemoteState`, filled in
  `src/app/remoteSnapshot.ts` beside the wall's test state, drawn near `remote-wall-test` in
  `src/components/RemoteControl.tsx`. The phone on the show's own page has it now.
- **54r-6b** (S, open) Ready is not on a shipped tab. It follows Live Show: an own panel reached
  from the panel browser and search. Putting it on Setup's Load-in deck is a one-line change to
  `DEFAULT_TABS` and wants the owner's eye on the deck's width first.
- **54r-6c** (S, open) the iPhone and iPad app's keep-awake reading is unknown to the page, so
  Awake reads grey there. The bridge could report the idle timer's state.
- **54r-6d** (S, open) `MidiNow.input` reports a chosen controller that is unplugged as `all`, so
  the remote and the assistant cannot tell "listening to all" from "the chosen one is gone".
  Only the Ready list reads `midiChosenGone()`. Carry it on `MidiNow`.
- **54r-6e** (S, open) the offline copy's count has two readings that look worse than they are:
  a file the worker skipped at install leaves "N of M so far" until the next deploy, and a page
  open across a deploy reads "0 of N so far" until the new worker installs. Both are honest and
  both want a sentence of their own.
- **54r-6f** (S, open) no browser check drives the list on a live page: the model is held by
  `showready`, the panel by `panelkinds`, the phone card's place by `switches` and `phone`
  walking the sheet. A page check that plants a silent ear and reads `ready-line-sound` turn
  red would close the wiring.
- **54r-6g** (S, open) `src/lib/README.md` is 102,440 bytes on main, 40 over the 102,400 byte limit (two merges each fitted alone), so `npm run sizes` is red on any pull request that resizes it; this one was red at 102,791 and again at 103,083 as main moved under it. This PR leaves that file as main has it and puts the Ready list's two modules and their words in `src/lib/show/`, the first folder under `src/lib` with a README of its own, which `npm run readmes` already reads. Split `src/lib/README.md` as a pure move in a PR of its own, by its bold paragraphs, either into folders like this one or into files beside it that `scripts/readmedrift.mjs` learns to read.

## Notes

- **14k**, **R4-card**: both are this item now; the list is 14k's six questions and the card is
  R4-card's two controls.
- **54r-6** on the rig: how the Projector, Wall, Awake, Offline copy and Plate lines read in the
  native app with a projector and the Metal plate is not verifiable from a cloud session; see
  `docs/plan/needs/54r-6-ready-on-the-rig.md`.
