# 50d-5e-2b, 50d-5e-8: the worker's plate feeds the pad, the stream, the TV and NDI, and films speak the engine's own words

Ships: 50d-5e-2b, 50d-5e-8

**What was wrong.** Four things take a copy of each drawn frame: the pad's picture, the Live
Show's canvas, the TV feed and NDI Out. Who wants a copy is held in the page's modules, and the
frame asks those modules as it is drawn. An engine in its web worker (`?engine=worker`) has its own
copies of the same modules, which nobody on the page ever speaks to, so there every answer was "no"
and none of the four got a picture. Measured in the real app on a cloud session's software GPU: with NDI on, 74 frames
drawn in 30 s and 0 offered to it; with the Live Show on its stack, 75 frames drawn in 30 s, 0
pictures on its 1920x1080 canvas and 0 packets.
And the film's kind and the poured video's frames (50d-5e-2b) reached the worker as two words of the
worker's own, because a new word in the engine's set was the owner's call.

**What changed.** The page's wall plate looks ten times a second at what is wanted and tells the
worker when it changes (`copies`); the worker answers the frame's own questions from that, says
`copyFrame` after each frame it draws while anything is wanted, and the page makes the copies off its
own canvas, which holds the picture the browser last presented. The Mixer's stack is the one picture
the page's canvas does not hold, so the worker draws it at the stream's size and sends a bitmap with
the word. The page answers each (`copied`), and at most two frames are ever unanswered, so a page
that is held up is not owed a queue. The holds a TV and an HDR copy put on the gate and the screen's
range cross the same way. With nobody asking there is no word at all.
The new half is in `src/lib/copies/`, with a README of its own, because `src/lib/README.md` is at
the size a file may be.
The owner said to add both words (2026-12-25). The film's kind is the command
`{ op: 'film', kind }` and a poured frame is a `picture` with `use: 'pour'` and its `source` (null
when the pour ends). The lane's own `film` and `pour` are gone. The Mac app's Swift is unchanged: it
is still sent the old `film` line, which the helper reads back as the command.
Phone: the pad's picture is the phone's Draw screen (the wall under the finger), so this is what
puts it back there when the wall's engine is in its worker; its message to the phone is unchanged,
and a film or a pour started from the phone takes the same new words.

**Measured** (`npm run framecopies`, new, Node, 13 lines). Over 60 frames with all four asking: 0
copies before; after, pad 60, stream 60, TV 60, NDI 30, the same counts an engine on the page gives.
Each alone is fed alone within a tenth of a second. A page held up for a second and a half is owed 2
frames and not 90. 61 stack bitmaps made, 61 closed. Broken 36 ways, each turned a line red.
`npm run enginewire` 160 of 160 with main in. Its file reached the 100 KB limit there, so its film box block is now `scripts/enginewire-films.mjs`, word for word.
Not measured: the mended app on a real GPU. The software GPU never finishes a read of the plate's
canvas, on the page's own road either (116 frames offered to NDI, 0 posted), so the after is proven
in Node only and the reading is owed in `docs/plan/needs/50d-5e-8-worker-copies-mac.md`.

## Found

- **50d-5e-8b** (S, open): `npm run liveshow -- --stack` opens the engine on the page only. With
  `workerQuery()` in its address it would be the Mac's one command for the worker's Plate and stack
  sources, in place of the recipe in the needs file. It has to be written where it can be run.
- **50d-5e-8c** (S, open): for a plate drawn in the worker the page's canvas has no known pixel size
  (`wallPixelsOf` answers null), so NDI Out takes the canvas's own size, which is the governor's rung
  and not the wall's. The size should come with the engine's `shot`.
- **50d-5e-8d** (S, open): the pad's picture and NDI have a second, faster road that reads the GPU
  (15 a second for the pad against 6.3 off the canvas). It is off in the worker on purpose: its
  readers are on the page. Carry the read pixels across if the canvas road is seen to be slow.
- **50d-5e-2c** (XS, open): once the Mac app's Swift says `{ op: 'film', kind }` itself, the old
  `film` line, `MAC_FILM_LINE` and `filmCommand` can go.

## Notes

- **50d-5f** the four copies are no longer a reason to keep the engine on the page; the real-GPU
  reading above should be in before the worker is the default.
