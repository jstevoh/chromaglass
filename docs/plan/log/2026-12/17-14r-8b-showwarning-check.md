# 14r-8b: the show warning's check reaches the projector window and Warn

Ships: 14r-8b

14r-8 (#1675) drew the photosensitivity card on the projector window and added Warn on the
desk and the phone, but `npm run showwarning` still only held the card's library, the
screen's layer and the stream. Nothing would have gone red if the projector stopped hearing
the message or stopped drawing the card, or if Warn were gated on the switch.

`npm run showwarning` now bundles `src/components/CastDisplay.tsx` from source (the plate
stood in, since it needs WebGPU and the card is a layer over it) and runs it in Chromium as
the network/Chromecast receiver and as the HDMI mirror a show window opens. It sends the
show's `show-warning` message on the cast channel from a second page: quiet before, card in
the top third after, gone on a clear, never shown for a card already over. A control bundles
the window without `<ShowWarningLayer />`, as it was before 14r-8, and must read red on the
same probe. The phone's and desk's Warn buttons are rendered with Show warning off and each
put the card up, while `showWarningCue` with the same switch stays down. Two wiring lines
hold the sender: the cast feed forwards the card when it goes up, and the cast session tells
a projector window that opens while it is up.

Measured by planting each fault and running the check: Warn gated on the switch (phone red),
the mirror's channel handler removed (mirror red), the elapsed time ignored (both modes show
a finished card, red), the feed's send removed (wiring red). A review pass then found four
more that stayed green, and each is now red: the feed's relay send to network displays
removed, the feed's guard turned into a bare return, the show's handler for the remote
phone's `show-warning` removed, and the layer's `fixed inset-0 … z-40` classes dropped (the
test page's own CSS had been placing it). Clean source: all green, about seven seconds.

## Notes
- **14r-8b**: check half done here; the Record take is what is left, and waits for after the
  Dec 30 show (`docs/plan/needs/14r-8-showwarning-check.md`, now `Need: owner`).
