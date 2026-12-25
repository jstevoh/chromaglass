# 59-37: Lava Lamp's bulb warms on the kick, and never steps

Ships: none

The owner, watching Lava Lamp on a projector: "flickering a bit", "seems like seizure risk". What was on the wall
was the look's own film (`npm run appfilm`, one steady song and one quiet one).

- **What it was.** Those films, frame by frame: 59 and 64 jumps of more than 5% of the picture's mean light in
  sixty seconds, each inside one frame, about one a second; the middle one +23% and +20%, the largest +70% and
  +43%, over 75% and 86% of the picture; half gone in about half a second. By the general flash rule (three pairs
  of opposed changes of a tenth of full white in any second) the films stand at 0.5 and 0 for the whole frame and
  no part of the picture passes three, so they are inside the rule. Inside it is not the same as fine: a whole wall
  that steps up in light once a second is what the owner saw.
- **Why.** The kick's cord on Wax Glow (c36e37d, 59-37) was a gate with no rise, 0.25 deep, so a full kick took
  the bulb from 0.75 to 1 between two frames. On one settled plate through the plate's own shader that is 1.67
  times the picture's mean light, and more in the brightest third (1.70) than the darkest (1.22).
- **Now.** A kick is 0.1 deep and takes 0.15 s to come up, as a filament does, and lets go over the same half
  second: 1.26 times the light at its top. The bulb's own drive: 33.3% of its rest in a frame before, 1.5% after;
  33% a hit before, 13% after; at the worst tempo 2.5 pairs a second before, 1 after. Stack Lava Star, which is
  laid from this look, gets the same.

Checks: `npm run soundpatch` 6 is new (every look with a drum on Wax Glow, one to six kicks a second, soft and
hard). It failed on the old cord and passes now, 12 of 12. Its first part folds a gated cord for two seconds, not
once, so a gate that takes time to rise still counts as moving its control (698 of 698 before and after).

## Found
- **14r-10** (M, open): other looks put a drum on a light with no rise, and only Wax Glow has a check. Cyberpunk's
  snare on Lamp Hotspot (0.55 deep: the mean light 0.90 times, a tenth or more changed over 38% of the picture), the
  kick on Slit Flash in the slit looks (exposure up to 1.7 times at 0.5), Spark Field's hats on Side Light, Broken
  Signal's kick on Glitch. Read each one's film for one-frame jumps, then hold them all with one check on the
  picture and not on a setting.
- **14r-11** (S, open): Flash Limit never runs in a film render (it draws with the default output), so a film can
  hold flashes the show would have limited. And Flash Limit by design leaves one step a second alone, so it would
  not have softened this one.
- **14r-12** (S, open): a crash report a person saves while a harness has the app open is lost: a check's launch
  saves to its own temporary folder (`SavedFiles.folder`) and the harness deletes it at the end. The owner's report
  of this flicker is most likely gone that way. A report should outlive the launch, wherever a harness made it.

## Notes
- **59-37**: the kick still turns up the bulb, less far, and now over 0.25 s (0.15 s at first). Read on the projector's
  picture the same day: `24-lava-lamp-wall.md`.
- **13-native-6b-27e**: no fault was logged as fatal. A worker or helper fault is written at level error, and only a
  crash the page catches, 20 s with no frame, or three device losses in a minute are fatal. The note was the stop of the
  launch before: native launches share one web store, and the button offers the last load's stop too, but in the same words
  as a stop now. Read from the code and from the order of four launches (the two clean ones that showed it had been sent no
  fault, and followed launches whose plate did stop), not from the stored log itself. The chip and the button now say "The
  plate stopped last time"; the offer stays. `npm run crash` holds both wordings, and the whole chip on a 360-wide phone.
