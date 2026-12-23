# 35c-8: the settings panel regrouped, with an Effects group

Ships: none

The owner asked, the day the video looks went in, whether any control was missing and whether the panels
were still grouped sensibly, and chose "Regroup, and fill the gaps". All 353 settings were read against
the panels: every one a look sets has a control on the desk (four are read by nothing, the ink titles
shelved in 37x-10m, and stay without one). What was wrong was where things sat, and what the remote lacked.

- **Effects** is an eighth group: what is done to the whole picture. Kaleidoscope was in Motion; Video
  Feedback, Analogue Video, Moiré Sheets and Film Stock were in Look.
- **Lens**, 32 controls to 17. Soap Film, Glow, Glitter and Tank are liquids and went to **Glow, Film &
  Tank** in Chemistry.
- **Lamp & Light**, 32 to 18. Dark field, foam optics and the polarisers are **Dark Field & Polarisers**.
- **Light Show Look**, 24 to 11. The liquid's half is **Liquid Texture**. Logo Hold had been filed here by
  default and is under Logo & Titles, where it is drawn.
- **The remote** drew the phone's short set, 18 of the 27 video dials, and has no Settings to hold the
  rest. It draws all 27.

Found by looking at it: the Video Feedback section had taken the id of the Feedback page (the note to the
makers, the rail's last row), so either row lit both and drew both. Live from 59-19a until this. The
section is `videoloop` now, and `panel` fails a section that takes the page's id.

Every key, name, range and other section id is as it was, so saved looks, desks, pins and MIDI maps are too. A
desk that has the Lens or Lamp panel out shows the shorter panel, and the new ones are in the browser.

`npm run panel` holds the six sections it touched to what the registry files under them, both ways, and
the two remote cards to every dial the desk has. The groups' own lines in `desklayout` and `guidenames`
went from seven to eight.

## Found
- **35c-9** (S, open): 96 of the desk's pinnable controls cannot be learned to a MIDI knob. Some should
  not be (the logo's place); Exposure, Lamp Warmth, Film Stock, Plate Pressure, Gravity, Ferrofluid and
  Magnet Strength are ones a performer would ride.
