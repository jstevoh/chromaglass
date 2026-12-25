Ships: 47g-6, 47d-2

# Antigravity's #2280 and #2273, carried onto main

Both are the owner's Antigravity work carried into one change.

- #2280 (47g-6, the burst threshold): `marangoniburst` B1 asked that half the ethanol stay
  inside the drop's half-strength radius. The drop is laid as a 1−d² dome that levels within
  its own footprint, which takes that radius from 0.54 to 0.71 of the laid radius with nothing
  crossing the oil. B1 now reads the ethanol beyond the laid radius and one cell: 0.00 on the
  weak drop, 0.94 on the strong one at 2 s. 6/6.
- #2273 (47d-2, star glints): one README conflict; the aperture words are on the render page.

One thing was wrong in the carry and is fixed here. The new `alcoholVel` kernel did not read
temperature, so landing it over main's heat holes (18f-2) would have switched them off on any
plate with alcohol. It now adds the same γ/SOAP_DROP per kelvin as `marangoniVel`. `heathole` 7/7.

## Notes

- **38w-19e** — #1802 (the press's rim) stays open: `lift` reads 29/33 on the merged tree. Its reds are the roundness and spoke lines, not a hold length or a bar that the physics would move.
