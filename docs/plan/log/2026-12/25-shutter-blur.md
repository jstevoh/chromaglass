# 52-9b: the camera has a shutter

Ships: 52-9b

Every picture the show drew was an instant. A film of a real show is not: the camera's shutter is open for a 48th of a second or longer, and whatever moves while it is open draws a streak. A turntable turning at ω carries a place r from its axis ω·r·t across the frame in a shutter open t, so the rim of a turning plate streaks, the middle stays sharp, and the eye reads the speed off the difference.

**Shutter** (Settings → Look → Lens, the phone's Looks sheet, the remote, MIDI, both desks) is that time, 0 to 2 seconds, 0 by default and off. The frame is averaged in light along the path each place took to where it now stands: the plate's turn, the camera's pan and push, the mirrors' turn, the dish's lean, then the liquid's own velocity from the solver, over the same time. The speeds are measured from the frames themselves (`ShutterClock`), so a cut, a pause or a stall has none. It runs after the camera's grade and before the gels and the lens. Off, no pass is built and no texture is held.

Measured by `npm run shutter`, one frame's blur against the average of the instants of the same exposure drawn one by one. What is left of the difference the sharp frame shows: a turning plate 0.043, a pan with a push in 0.093, turning mirrors 0.032, mirrors zooming 0.078, mirrors and plate both turning 0.108, a dish on its stage 0.105, moving liquid 0.147, one dot pushed on a turned plate 0.169. `npm run shutterclock` (node) holds the speeds it reads off the frames: steady ones are exact at 24, 60 and 120 frames a second, and a cut, a pause and a long gap have none. An arc 0.19 from the axis is 22.9 pixels of 22.8, the dot on the axis slides 0.001 of a pixel, the light is ×1.000 on both canvas formats, and off, paused and across a cut the frame is the same to the byte.

## Found

- **52-9b-1** The liquid's streak follows one velocity, the lead layer's, held steady over the exposure, because the composite is one flat picture by the time the camera has it. With two plates turning apart the back plate streaks with the front one's motion. The real thing is each plate exposed by its own motion before they are laid together: blur per layer in the display, or more instants a frame where the Mac has the time.
- **52-9b-2** A fixed lamp's glint does not move with the glass, but it is in the picture the shutter reads, so it smears along with the liquid under it. It wants the glints laid after the shutter, or drawn into a picture of their own.
- **52-9b-3** The taps are read between pixels, so a place that is blurred at all is also softer by about a pixel, and a pixel whose path crosses a mirror's seam is left sharp.
- **52-9b-4** What a full 4K frame pays for the two passes of sixteen taps has not been read on a real GPU. On a canvas of 8 bits each tap is four loads weighed in light, so Classic pays the most. `docs/plan/needs/52-9b-4-shutter-mbp.md`.

## Notes

- **52-9b** Two faults the check found in the first version: weighing taps in the canvas's own code values lost 7% of the light on an 8 bit canvas (now ×1.000), and a stall of a few seconds left the shutter blind to the liquid for its whole next exposure (now a gap over a quarter of a second starts the measure afresh).
