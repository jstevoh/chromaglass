# 13-native-6c-4: a poured still, the watermark and poured words' logo on the Metal plate

Ships: 13-native-6c-4, 37x-12e-c

In the Mac app the plate is drawn by a helper outside the page, and a picture could not follow it
there: the pipe carries lines of text, so no bitmap crosses it. Of the three pictures a show sends,
only the client's logo for the reveal went over (37x-12e), as a small copy of its pixels, and it
was kept for the reveal alone. The watermark was not drawn, a still poured from the desk was
dropped, and words poured with a logo poured without it.

**On the wire.** `messages.ts` had declared the `pixels` kind of `PictureRef` and only the mark's
half was read. All three now go as pixels to a thread that takes no bitmap, and `pixelsFrom(p)` is
the one reader: straight-alpha RGBA rows, or null when the bytes are not the size they say. Each
goes once, when it is loaded or poured, never by the frame. The mark goes at no more than 512 by
512 of area (it was 256 by 256, enough for a reveal's colours and soft in a watermark), at most
1.4 MB on one line. A still and the words' logo go at no more than 256 by 256: a pour lays one
colour a cell, about 320 by 200 of them, and a phone's photo sent whole would be 64 MB.
`lib/pixelBox.ts` makes the still smaller by averaging light weighed by its alpha, so a cut-out's
clear pixels, black in their bytes, do not pour a dark edge round it.

**On the plate.** `gpu/pixels.ts` fills a texture from either a picture or its pixels, and the mark
layer and the still's image layer both go through it. A bitmap sent to a worker, and the page's
own plate, take the path they took.

**Measured**, the helper itself drawing (`npm run enginehelper -- --reveal-only`, software Vulkan):
- the watermark: its two halves read 20/90/220 and 255/255/255, exactly what was sent, where the
  bare plate reads 189/11/50; sent turned over, the two change places;
- a poured still: the dish reads 108/6/9 under its red half and 155/27/34 under its white, where the
  bare plate reads 178/31/36 and 171/43/43: moved at least 16.4 levels (bar 10), the white half
  greener and bluer by 23.2 (bar 4), and by 14.8 the other way when sent turned over;
- the reveal, now from the larger copy: 49.21 levels (49.38 before, bar 20).

`npm run enginewire` 166 of 166, with both halves of each picture's wire compared byte for byte
(`scripts/enginewire-pictures.mjs`). `npm run metalpage`: the page sends the mark as pixels, and a
still's bytes at the door are its own.

No control changed, so there is no phone version to make: the phone's pour and its Reveal logo
press go through the same door.

The mark's check failed at first for a fault of its own: its bare plate was asked to be 48 levels
from the red being sent, and that look is red there. The logo sent is blue now; the bar did not move.

Owed: a Mac reading with the real app (`docs/plan/needs/37x-12e-mbp.md`).

## Found

- **13-native-6c-4a** (S, gap): poured words with no logo pour nothing on the Metal plate. `inkTitleMask`
  (`src/lib/inkTitle.ts`) sets the type on a 2D canvas, and the helper has none, so its mask comes
  back empty, with no error. The page could draw the mask and send it as `pixels`, the way the logo goes now.
- **13-native-6c-4b** (S, gap): a film poured or laid on the plate still does not cross to the helper. Sixty
  frames a second cannot go as text; it needs the shared surface (`PictureRef`'s `surface` kind).

## Notes

- **13-native-6c-2**: its Mac reading no longer expects a still or the mark to be missing.
