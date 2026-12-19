# ChromaGlass: the full guide

The whole reference, in one long page: every feature, control, setup and the way the show is run on a stage. For what ChromaGlass is and how to start it, see the [README](../README.md).

A psychedelic liquid light show visualizer that reacts to your microphone or system audio in real time. Inspired by 1960s overhead projector light shows — colored oils squeezed between glass plates, heated from below, and projected onto a wall.

**[Open it →](https://chromaglass.web.app)** — it needs no microphone and no permission to show you what it is: a synthesised band plays itself into the show on your first click.

| | |
|---|---|
| ![The Poster, 1969 preset](shots/poster-1969.jpg) | ![The Oil & Water preset](shots/oil-and-water.jpg) |
| *Poster, 1969* — two opaque dyes on a single plate, hard-edged and flat like a screen-printed Fillmore poster | *Oil & Water* — amber oil on teal water between two glasses, each keeping its own colour as bodies round up and merge |
| ![The Macro Bead preset](shots/macro-bead.jpg) | ![The Velvet Underground preset](shots/velvet-underground.jpg) |
| *Macro Bead* — a tracking camera chasing a single bead at high magnification | *Velvet Underground* — three pools apart on deep violet: glycerine on the mids, soap on the bass, syrup on the treble |

Frames from the app itself, written by `npm run shots`. These were made on a
machine rasterising in software, so they undersell what a real GPU draws;
re-run it anywhere with a graphics card and they will be replaced with better
ones.

## Features

- **Real-time fluid simulation** — incompressible Navier-Stokes (Stam stable fluids) with squeeze-film flow and buoyancy, and dyes that mix as real dyes do; MacCormack advection keeps thin filaments alive
- **GPU solver with a frame-time governor** — the whole solve runs as WGSL compute passes on a 256–768² grid; a governor measures the real frame rate and what the GPU spent on it, and picks the largest grid and pixel density the machine holds at 60 fps (Settings → Stage → Simulation → Fluid Grid)
- **Audio-reactive** — Microphone or system audio drives fluid velocity, density, color, rotation, and bubbles via configurable mappings
- **Beats ahead of the microphone** — a phase-locked beat clock listens to the onsets, settles on the tempo, and once confident fires every kick a little before the onset would be heard, absorbing the real onset when it arrives; a breakdown or silence hands back to plain detection (Settings → Feed → Sound → Beat Prediction and Beat Lead)
- **A steady lag for the hands** — Input Delay (Settings → Feed → Sound, beside Beat Lead; MIDI-learnable, 0 to 80 ms, default 0) lands every pad hit and every controller or phone gesture that many milliseconds after it began, timed from the MIDI driver's own stamp, so a busy page no longer makes one hit late and the next early; at 0 they land on arrival, as before. The mouse on the screen itself is not delayed
- **A beat without a drum** — on a record with no kick drum (an acoustic 78, a string band, a piano) the beat is the attack of whatever keeps time, banjo, tuba or piano, heard across the band's whole range; where a steady kick plays, the kick is the beat, to the frame. The ear finds the band's tempo and keeps to it, so a melody note between beats (a cornet's answer, a piano's right hand) is not taken for the beat, and it lets the tempo go at a stop or a change. Kick hit, the beat clock and every press on the kick follow it
- **A new song, a new look** — when a new song starts (heard as a gap of a few seconds between tracks, or named by track identification) the show switches to another preset or rolls a random look; Settings → Feed → Sound → On a New Song, with Keep to turn it off
- **Automatic room calibration** — learns the room's noise floor and dynamics, fits the analyser's dB window to it and normalises every band against its own range, so the same visuals read well in a quiet living room or a loud bar
- **Built-in presets** — Lava Pop (the 1960s dish on the lamp: round cells of orange, amber and yellow oil in a magenta water, small drops of the water caught in the big cells, rocked and pressed by a hand on the beat; `npm run classicdish`), Cyberpunk Neon, Lava Lamp, Acid Trip, Bass Drop, Microscopic Chaos, Velvet Underground, Chemical Clock, Poster 1969, Roy 1963 (the plate printed as a Lichtenstein panel), and three macro closeups: Macro Bead, Cell Bloom, Lacing Run; Saffron Lace (a yellow-dyed Clear Film tearing into lace over lavender, cobalt and coral pools, on the lamp); Foam Cells (pale oil cells pressed into polygons with rust water in the thin films between them: the films meet in threes and turn to 120° on their own, as a real foam's do, and a kick presses the whole glass without driving one cell into another, so the foam holds through the music); Foam Light (the owner's macro soap foam in one tap, drawn by Foam Optics: clear domed bubbles over azure light, each mirroring the ring light round the lens as a small circle, thin pale blue borders where the liquid between them bends the light (the ring's outer gel is blue, PLAN 47b-18), tiny satellite bubbles caught in the borders, each a small ring of light, and a softer foam a layer down; `npm run foamoptics`, `npm run foamlight`, `npm run backfoam`, `npm run satellites`); Night Sea (dark water full of plankton on a speaker: the bass stands the water up in a lattice of waves that glows blue where it strains the sea, and each kick flashes a ring round the pressed glass; `npm run glow`); Louche (a dark dish of water under a dropper of clear anise spirit: each drop of Ouzo blooms opal white the moment the water reaches it, a drop of Alcohol on a bloom thins it and a second opens a clear window); Chemical Garden (metal salts pumped into water glass between two glasses, as a real confined garden is grown: a needle pushes one salt in for twenty seconds, then moves to fresh silicate, every fourth time pushing water glass back into the last garden; wherever a salt meets the silicate a skin of precipitate grows at once, the salt still coming breaks through it where it pushes hardest and grows a new skin beyond, so each garden starts as a fingered flower and breaks out into branching arms, in cobalt, copper, iron and nickel; the pump runs with Evolve off too; `npm run garden`)
- **Your presets and sequences as files** — save the current look as a plain JSON preset file (every setting named, plus the dyes the plate may use and how the automation injects), load anyone's preset file from a file chooser, and keep a library of your own presets apart from the built-ins, listed under *Yours* in the preset menu. Sequences save and load the same way, and a sequence file carries any of your presets its stages use, so it arrives whole. Either kind of file can be **made for a song** (title and artist, ISRC when known): a preset made for a song is applied whenever that song is identified, and a sequence made for a song starts when it is identified, at the right point in it, and stops when the song ends or the next one begins
- **Show Sequencer** — a script for how the show evolves over a song or a set instead of dice: stages that adopt a preset, glide chosen settings over a transition, open the palette from one dye to the full set, and hand over on a clock or when the song changes section. Five built-in sequences (Slow Build, Verse / Chorus, Fillmore East, Set Journey, Light Show Night), an editor for your own, and a transport on the phone. With **Pacing** up, each stage plays as a scene of a light show: swells opened by a pour, a press or a dye change, rests between them, and from halfway a fade to near-black at the stage's end
- **The photograph** — a second render style: a lit paper backdrop in two colours, dye as transmission over it, every drop a dome with a dark meniscus, a softbox crescent and a rim that catches the sky, hundreds of satellite droplets on the glass, interference colour where the oil runs thinnest; then a camera pass over the finished plate with real refraction through drops and bubbles, a focal plane with depth of field, bloom, chromatic aberration, a filmic roll-off, vignette and grain (Settings → Look → Film Stock and Settings → Look → Lens). Presets Oil on Water, Colorful Cosmos and Sunny Side Up
- **One lamp for everything** — a projector lamp under the plate that every material is lit from: bubbles shaded as lenses (dark rim toward the lamp, a caustic arc on the far side, the lamp's reflection on the lamp side, the plate magnified inside), dye rims bright toward the lamp and shadowed away from it, a hot-spot that is the projector's lamp lever (on its mark the plate is lit evenly; off it the lens's aperture clips the corners, with the condenser's coloured edge, and nothing of it moves), the light the gloss catches wandering and following the plate's rock, an optional second cooler bulb whose light adds to one side, and thin-film iridescence round bubble rims (Settings → Look → Lamp & Light; the camera sees the film's reflected colours, the projected plate the pale complement the film lets through, so turning it up tints and darkens a bubble and never brightens it)
- **The show over minutes** — a hue journey that walks the preset's dyes one at a time (a set drifts its colours, never jumps), a rhythm plate pressed and rocked on every kick, the glass let go again after each, a slower background loop on the plates behind the live one, a kaleidoscope mirror rig (2, 4, 6 or 8 folds, in Settings → Motion → Kaleidoscope) and the round edge of a projected dish (Settings → Look → Show)
- **A mixer for everything on the wall** — the LED ring, the gel wheel, the lumia, the front and back plates, the video and the logo in one stack you reorder (the logo under the film, the film between the plates, the LED ring or the lumia raised from the lamp to a beam of its own, the gel from over the lamp to over the lens), each with its own level, brightness, contrast, saturation and hue; on the Perform desk (Rides → Mixer), in Settings → Play → Mixer, on the phone's Mix sheet and on the remote, every control MIDI-learnable, with a pad to walk each source up the stack, and each row laid in by its own way or by screen, add, multiply or key, and each taken out and brought back over its own fade time in bars from a button or a pad. Measured by `npm run mixer` and `npm run rowfade`
- **Multi-layer compositing** — Two fluid plates (front and back) with configurable blend modes (screen, lighter, exclusion, multiply, overlay)
- **LED platform modes** — Simulated backlight with rainbow, ocean, fire, cyberpunk, or single-color conic gradients
- **Macro closeup** — a tracking camera magnifies the plate and chases a single bead of liquid, shaded as a thick film under a low lamp, with shallow depth of field, for extreme detail at high magnification (paint cells and lacing filaments are optional, off unless a look asks for them). The **Macro Zoom** is the one way in and out: at 1× the whole plate, pushed up the closeup (the slider in Settings → Look → Macro Closeup, on the desks, MIDI and the remote, + and −, the wheel over the plate once in, and on the phone the microscope's Zoom slider and a pinch). There is no Close-up button; coming in, a camera aimed at bare glass goes to the nearest liquid first, so the closeup always opens on something. Hold then stays there and Follow rides it; Alt-drag (two fingers on the phone) aims it anywhere, glass included. **Fine Detail** (Macro Closeup section, on by default) carries the dye over the closeup's frame about two screen pixels a texel, through the solver's own flow and without the grid's blur, and adds what is finer than a grid cell: stirring folds an edge into threads a pixel or two wide, as real dye in a dish does (its diffusion is a thousand times slower than the flow's), while still liquid stays smooth. At 0 the closeup is the grid magnified
- **The room drives the plate** — a camera pointed at the floor is read back rather than shown: the movement in front of it stirs the liquid, everyone it can hold becomes a hand on the glass carrying a dye of their own, and any feature of the room — how busy, how many, how spread out, where, which way, how light, what colour — can ride any control, through the patch bay below (Settings → Feed → Motion camera and Settings → Feed → Patches; preset *Crowd Plate*)
- **A band in the box** — a synthesised kick, snare, hats, bass and pad in verses and choruses, played silently into the analyser so the show can be built and rehearsed with no microphone, no stereo and no permission
- **Interactive tools** — Drop (add colored dye) and Blow (a breath along the surface, or a straw's bubble from a still press) with touch support
- **Liquids that stay liquids** — the shelf's seventeen bottles are not seventeen colours. Water, oil, alcohol, ink and syrup put dye and weight on the glass; **soap**, **milk**, **silicone** and **glycerine** also write themselves into a field the plate carries and keeps acting on for the next half-minute (plus reagents **Turing Reagent**, **Acid**, **Base**, **BZ Activator** and **Ferrofluid**): soap breaks the film so colour runs away from it and curls into filaments, glycerine crawls where it lands while the plate flows past, milk holds its own edge instead of feathering out, silicone shoulders colour aside into a ring. **Ouzo** is anise oil dissolved in alcohol, clear in the bottle: wherever water mixes into it the alcohol can no longer hold the oil, which comes out as a white cloud of fine droplets (the ouzo effect), so a pour is clear in its middle and opal white in a ring where it meets the plate's water, and **Alcohol** poured on the cloud dissolves it again. The cloud follows the measured solubility of anise oil in watered alcohol, cell by cell (`npm run ouzo`), and is drawn as milk is: white on a black ground, a shadow under the lamp; at the bottle's 1% oil a thin cloud is translucent, so what lies under it shows through. The look *Louche* is the bottle's own: a dark dish with four drops of blue, teal and purple, half its drops Ouzo and a third Alcohol, which clears the cloud where it lands. Its kick's bloom is set to 0.3 (Kick Bloom), so each kick drops a few small specks rather than a slug of bright ones on the dark water, and the song's harder passages, where the bass presses the glass, stand out as swells with quiet between them. **Metal Salt** dropped into **Water Glass** (sodium silicate) grows a chemical garden: where the two meet, the metal's silicate precipitates at once as a gel wall that seals the gap, a thousand times the drag of the liquid, a little higher in index so the lamp's light bends at its edge, and hazy, so it reads as a translucent film over the salt's colour. The salt still coming in has to push round what it built, and a pour held in one place pushes the wall hardest where it is thinnest, so the ring of walls fingers into a flower; where the push across a wall passes the membrane's strength (about 100 Pa) it tears, the salt runs out through the tear and a new wall forms beyond, so a garden held long enough breaks out of its flower into branching arms (`npm run garden`). The **Water Glass** setting (Reactions) fills the dish's own water with the silicate when the garden starts (the first salt on a fresh or cleared plate), so every salt that lands grows walls; at 0, as on every look but *Chemical Garden*, a salt is just a blue liquid. Every bottle also has its real weight: rock the plate (Plate Rock, or tilt the phone) and a syrup or glycerine slides downhill while alcohol and oil rise, each at the speed a liquid that much heavier or lighter goes between two glasses, slowed by its own thickness (`npm run liquidfall`). Every preset names what is in its dish, and the automation pours from that — fresh oil and now and then a drop of water for *Lava Pop*, nothing but soap and silicone for *Lacing Run*. Measured by `npm run liquids`
- **Automation mode** — Auto-generates dye drops and air bursts driven by audio energy
- **The wall, not the look** — rear-projection mirror, a four-corner keystone, feathered edge masks that stop the light before a face or a ceiling, and an output gain and gamma for the room (Home and Pro; Free sends the plate square and unmasked), and up to 16 mapped shapes (Pro). Kept on the machine rather than in the preset, because it describes the venue; measured by `npm run wall`
- **A photosensitivity warning at the start of a show** — as the stream goes on air or a recording starts, a short card across the top of the picture says the show has flashing lights and fast-changing patterns that may affect people with photosensitive epilepsy; it is burned into the stream and on by default. The Flash Limit, a probe that reads back what reached the screen and holds sustained flashing under three a second, is off by default and one switch away
- **A tempo you can hand it** — Ableton Link from Live, Bitwig, Traktor or an iPad's AUM on the same network (the Mac app), MIDI clock from the desk on the port the faders are already on, four taps, or a typed bpm; each sets the bar as well as the tempo, and the microphone can no longer drag it around while one of them is driving
- **Tabs you make** — the chips across the top of the desk are sets of panels: Perform, Sequence and Setup ship as examples, and the pencil beside them renames, reorders, adds (empty, or a copy of the tab that is up) and deletes them; + Panel (⌘P) puts any panel on the tab that is up, and ⌘1 to ⌘9 go to the tabs in order. On the phone they are under More › Tabs. Measured by `npm run desklayout` and `npm run layout`
- **Shift layers on the controller** — four banks, so nine faders reach forty settings; a binding on the base layer stays live on all of them, and changing layer drops every fader out of soft takeover so nothing jumps
- **Light Show Look controls** — Multi-octave curl-noise turbulence, blob surface tension, edge contrast out of focus, meniscus edge relief, trapped-air bubbles, plate rocking on the beat, a second layer at its own magnification, saturation grade, glossiness (default: flat matte backlit dye) and post-blur, all exposed in Settings
- **The other projectors** — a Wilfred lumia layer (slow folded sheets of light under the plate), a rotating gel wheel over the lamp, a film projector that plays a video loop or a live camera through the dye, a reaction-diffusion "chemistry" mode that grows coral and cells on the plate the way Mark Boyle's Sensual Laboratory projected reactions, and a halogen grade for the sealed oil-wheel look — with presets Lumia, Sensual Laboratory and Oil Wheel
- **Bubbles in the dye, not over it** — a bubble is air between the plates: a standing squeeze on its footprint keeps the dye pumping out to its rim so the field flows round it, dye dropped on a bubble takes it, and a bubble otherwise lives as a real pocket of air does (it arrives by inflating, leaves at the open rim or by merging, stretches and rounds off by the liquid's own viscosity and surface tension, and climbs a tilt), and a bubble rides the liquid itself: a drop or a breath landing nearby carries it only as far as it moves the liquid round it (a pocket in a thin gap runs at the Taylor–Saffman speed, a bead at 2/(1+λ) of the flow), liquid laid right on top swallows it, and a pop is the gap closing back over the air, from the dropper, the phone pad, replayed performances and automation alike
- **Two projectionists** — the phone remote has a pad: a finger on it blows air or drops dye at that point of the laptop's plate, each phone works one layer, and tilting the phone rocks the plate
- **Palette contracts** — each preset names the two to four dyes it may use, and everything that adds colour (seeding, automation, beat hits, the slow harmony rotation, a song's identity) stays inside them, the way a projected plate carries a few dyes rather than a rainbow
- **Palette from a picture or video** — on the Dyes panel under Palette, and on the phone's Dye sheet: pick an album cover, a photo or a video and its four main colours become the dyes, shown as *From picture* in the palette list and locked like any palette until you pick another or Auto. Picking it (or any palette) recolours the plate already playing over eight seconds, and a look opened while it is locked is laid in its dyes. Only the colours change: the picture is not drawn on the plate and the liquids move as the look has them. The colours a person would name are chosen, not the commonest pixels (a black sleeve with a pink title gives pinks), each kept far enough from black and from white to show on a lamp look and a dark one; a video gives the colours of eight frames across its length. The picture's colours are kept across a reload and go to the projector with the lock. To pour the picture itself in as dye, use *Image…*. Measured by `npm run picturepalette`
- **Music intelligence** — Follows the song you name (the Track panel's tag, or Listen's Name it), records the first listen and analyzes it offline into a song map (verse/chorus structure, pitch and energy curves, cached in IndexedDB), then drives visuals from known structure on every later listen
- **Lyrics layer** — Time-synced lyrics from LRCLIB with themed word-triggers (fire, water, sky…), per-section sentiment arc, and an optional kinetic typography overlay
- **Evolving per-track identity** — Each song's ISRC seeds a stable visual identity that grows more complex with every listen; replay any past listen's exact look from the history panel

## Music Intelligence Setup (optional)

Everything works out of the box from a song you name: the **Tag Track** form in the Track panel, or **Listen** and **Name it** in the Songs panel. Song maps, lyrics, evolution, song shows and the title caption all follow from the name.

Automatic song identification (a paid lookup through a Cloudflare Worker, and a local matcher that named songs the show had heard before) was retired on 2026-11-27: the owner was not using it. Its code, its Worker and its checks are kept in `archive/song-id/`, whose README says how to bring it back.

## Quick Start

**Prerequisites:** Node.js 18+

```bash
git clone https://github.com/jstevoh/chromaglass.git
cd chromaglass
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and allow microphone access when prompted.

## A projector on HDMI

The best picture is the cable. Plug the projector in as a second display, then **⌘K → Send the show to a window** (or **Settings → Stage → Wall → Second Screen**). The show window opens on the projector's screen, moves itself there, and mirrors the laptop's canvas: the laptop renders once, at the projector's pixel size, and shows itself a scaled copy letterboxed behind the controls. With the window-management permission it opens fullscreen on the projector; if not, the next click anywhere on the laptop's show fills it (or click the projector window, or press F on it). Nothing is encoded or sent; the projector shows the same frame the laptop drew, so brush strokes, presets, the sequencer and the phone remote all land on the wall as they happen. Keep the laptop window visible (not minimised), since the browser stops drawing a hidden window.

In System Settings → Displays, give the projector its native resolution and keep it as a separate display rather than mirroring, so the controls stay off the wall.

When macOS asks *What do you want to show on the projector?*, choose **Extended Display** (not Mirror): the projector becomes a second screen the show window can move to, and the menus stay on the laptop.

The app also notices the cable itself. With the window-management permission granted (opening the second screen, or the chip below, asks for it once), the app sees every screen and hears one being plugged in; a screen that is not built in is the projector. **Settings → Stage → Wall → Second Screen** chooses what happens then:

- **Ask** (the default): a chip names the projector and offers to send the show there in one click.
- **Automatic**: the show goes there by itself, fullscreen on the projector, on your next click or key press anywhere in the app (a browser opens no window without a gesture, so the first one is the earliest it can), and again whenever the projector is plugged back in. Closing the projector window by hand does not send it back until the cable is unplugged and replugged.
- **Off**: nothing is offered; opening the window manually still works.

The chip has the same **automatic** switch, and its × turns the offer off. The choice is kept on this machine.

**A title bar on the projector window** (the app's name, or the laptop's address) is the browser's window frame. The Mac's green full-screen button keeps it; only the browser's own full screen removes it, and that takes a click. The window asks for one along its bottom edge until it fills the screen, and a chip on the laptop says so: any click or key on the laptop's show is passed to the projector window (Chrome hands the gesture over), or click the projector window itself, or press F on it. Esc on the projector window brings the frame back.

**The projector drawn by Metal** (the native Mac app, View → **Projector Drawn by Metal**, off until you tick it). Send the show to a window then opens a window of the app's own instead: over the whole of the projector screen when one is plugged in, or at the bottom right of the laptop's screen for a rehearsal. The Mac draws it with Metal on that screen's own refresh, enlarging the show's picture with MetalFX: the show draws at two thirds of the projector's size (at most 1920 x 1080) and MetalFX makes up the rest, so a 4K projector is fed without the show drawing 4K. Each frame is copied out of the show's page to get there, which a busy laptop feels: when the show is already working its GPU hard, the copy waits behind it, the wall falls behind, and the show says so in words. Untick it and the projector becomes the ordinary window again, there and then. Close it from the laptop as any projector (or close its window). The phone's Send to wall uses the same choice.

## Phone and Tablet Remote

The laptop runs the show — microphone, GPU, full UI — and your phone or iPad becomes a
control surface for it over the local network.

On a phone the remote is one column. On an iPad (or any screen wider than a phone) it is two: the **projectionist's pad** fills the left half as a plate you work with your fingers, and the dials, sequencer and presets sit on the right. Several fingers are several hands. An Apple Pencil or any stylus adds two things a finger cannot: how hard it presses sets how much dye a drop lays down, and which way it leans sets which way a blow of air goes; the pen's barrel button blows even in drop mode. A row of dye colours under the pad picks what the pad drops (and the laptop's dropper with it), the **Full** button gives the pad the whole screen (add the page to the home screen on iOS for no browser chrome at all), the screen stays awake while linked, and the preset list is the laptop's own — the presets you have saved as files included.

```bash
npm run build
npm run remote
```

In the **iPhone app** (`npm run ios` on a Mac with Xcode; PLAN.md §12) the phone plays the show itself, and More › **Laptop remote** turns it into this remote: tap **Scan the laptop's code** and point the camera at the QR code on the show's Phone · iPad panel, or paste the Phone address `npm run remote` printed, or type the laptop's address and key. The Android app has the same Scan (Google's code scanner, which needs no camera permission); a code that is not a laptop's address is refused in words. The app remembers the laptop, and **Play here** switches back. The phone apps (not the website) also carry a link, *Try more free visuals at chromaglass.art*, in More, on the laptop form and above the remote; it opens the site in the phone's browser.

The server also prints a **network display** address, `https://<laptop-ip>:3443/?cast=true&key=…`. Open it in any browser on the same network — a projector or TV that runs its own browser, a tablet on a stand — and it shows the show, fed the settings and audio bands by the laptop through the relay. Nothing needs to be discovered by Chrome.

**A TV at home** (Home and Pro). The show server prints a **TV at home** address, `http://<laptop-ip>:3000/tv?key=…` (with how many TVs are watching shown in the Stage panel). Where a network display runs its own copy of the plate (and needs a GPU that can), a TV is sent this very plate as video over the home network, so a TV box, an old tablet or a phone propped up plays it with no graphics power of its own, and an `http://` address is fine. The picture is the wall's, up to 1080p at thirty frames, about a tenth of a second behind on a home network. With no show running the TV plays films of the plate, and goes live by itself when the show starts. Up to three TVs at once; a copy without Home or Pro turns a TV away and the TV says why. The TV gets no sound: the music plays where the computer plays it. **The ChromaGlass app for Android TV and Google TV** finds the computer by itself: the show server announces itself on the network (Bonjour), and the app opens the one it played last, or the only one there is, or lists them to pick with the remote. The first time, the TV shows four digits and the computer shows a card, *A TV wants to join* with the same four: press **Allow** and that TV is let in for good, with nothing to type. **No** turns it away (three Nos lock that address out for five minutes). Unpairing forgets paired TVs so each asks again. The same pairing works in any browser: open `http://<laptop-ip>:3000/tv` with no key. Back on the remote returns to the list. **The TV's remote picks the look** the computer plays (PLAN 12-tv-remote), while the TV still draws nothing itself: **right** and **left** play the next and previous preset in the computer's own order, **OK** plays a random one (never the one already playing), and **up**, **down** or **Menu** opens the list of looks, where up and down move, OK plays and Back closes it. A line at the top names the look coming and then the one playing. A held button moves one look, and the computer takes one pick every 0.4 s at most, so a look is never strobed. The remote picks only presets; everything else stays with the phone remote and the desk. In a TV's own browser the first OK goes full screen, as before; on a phone or tablet propped up as the TV, a tap on the picture brings a bar of **Previous**, **Random**, **Next** and **Looks**, which fades untouched. With no computer on the network, **Watch a sample film** on the app's first screen plays the channel's six song films from YouTube, each a whole piece of Scott Buckley's ambient music, one after another with the look and the piece named on screen (the same films from the website instead, if YouTube will not play on that TV); a computer that starts its show meanwhile takes over, and Back returns to the list. **Watch a calm loop**, beside it, plays one of six silent half-hour films of a slow look (Chemical Clock, Clock Glass, Aurora Borealis, Jellyfish Bloom, Velvet Underground, Lava Lamp), each the app's own render with Evolve on and nothing heard, round and round with no seam: **left** and **right** pick another, any key shows its name for a few seconds, Back returns to the list, and the one played last plays first next time. A computer that starts its show does not interrupt a calm loop. The Apple TV app has the same button on its first screens, with no sign-in needed (PLAN 12-tv-loops-2). The first screen's corner has a QR code for chromaglass.art, where there are more visuals to try free. The app is published on Google Play as *ChromaGlass TV* (PLAN 12-tv-2b); before that, it is side-loaded from the *Android TV app* workflow's artifact. The Apple TV app is coming (PLAN 12-tv-apple); it shows the same words and a QR code for chromaglass.art while it looks for the computer, never over the live picture.

## On stage

Playing the visuals for a band is a different job from running them in a living room: the audio-reactive code does the micro-syncing (the kick lands on the plate), and the projectionist does the macro-syncing (the mood, the transitions, the energy). What the app gives that projectionist:

- **A clean feed, not a microphone.** Ask the sound desk for an aux send or matrix out into a USB audio interface (a Scarlett 2i2 is plenty) and pick it under Settings → Feed → Sound → **Input**. Ask for a mix heavy on kick, snare and bass. The choice is remembered.
- **A music file, played here.** **Your file** in the Sound panel and on the phone plays an MP3, WAV, FLAC or OGG through the speakers and drives the show from it: the straightest signal there is, for rehearsing a set to the studio recordings.
- **The dimmer and blackout.** `dimmer` is the house lights for the plate; ride it from a fader (it is the master fader on the APC40 mkII and Launch Control XL factory maps). **B** on the keyboard, the **Blackout** button on the desk header, on the phone and in Settings → Play → Master, or the *Blackout* action from any controller fades the plate to black in a second and back again when the band comes in.
- **A tempo that is not a guess.** The beat clock works the tempo out from what it hears, which is right on a clean aux send and hard in a loud bar or under a DJ set whose low end never stops. Three ways to tell it instead, in Settings → Feed → Sound → **Tempo**: **MIDI clock** on the port the faders are already on (nothing to set up — if the desk is sending it, the show locks to it), **Tap** (four taps; it sets the bar as well as the tempo, so tap on the downbeats and the plate is pressed on the downbeats, and one tap on its own re-phases a tempo that is already running), and a typed **bpm** off the setlist. In the Mac app (or with `npm run show`) there is a fourth, **Link**: switched on, the show joins the Ableton Link session on its network (Live, Bitwig, Traktor, Resolume, an iPad's AUM, Loopy Pro or Drambo; on one Mac with the Wi-Fi off too) and takes its tempo and its bar, with no cable; the word beside the switch says how many apps it is following. It only ever follows: it joins a session someone else started and never sets the room's tempo, and while a session is playing it wins over a tap or a typed bpm. Live's bar line is the plate's one from the first bar, so Accent the One lands on Live's downbeat without listening for it. **Play/Stop**, beside Link once it is on, lets a stop in Live pause a running Sequence and Live's next play resume it (off by default: a stop between two tracks changes nothing). Link is part of Pro; the Mac app also has it in the Show menu, and a network that comes up after Link is switched on is found within half a minute. The phone's Sound sheet has the same switch when the app is at a phone's width. While one of them is driving, what the microphone hears is still used to fire beats but can no longer drag the tempo around. **Listen** hands back; a MIDI clock that stops sending hands back by itself.
- **Pressing the plate.** The **Press** tool, the pad's *press* mode on a tablet, the left trigger on a game controller, or `/chromaglass/press` over OSC: a hand on the top glass. The film thins under it and the dye spreads out in a ring, the way the Joshua Light Show worked its rhythm plate; **Beat Squeeze** (Settings → Look → Show) does the same on every kick of the lead plate, held a moment and let go over a third of a second so the plate breathes with the band instead of pressing flat, and **Accent the One** beside it presses the one hardest and lets two and four go, counting the bar from the music as it plays. With **Fingering** up, the press still goes down round, and as the glass lifts the rim it pushed out breaks into radial fingers drawn back in: squeezing is the stable direction of Saffman–Taylor and lifting the unstable one, the way paint between two plates comes apart as a fern. That lift is the Fillmore sunburst. On the desk, Fingering also sits in the **Press** tool's options popover (and on the phone's Press sheet).
- **Spinning the dish.** The **Spin** tool turns the plate under your hand, and **Auto Spin** (Settings → Motion → Plate Spin, the phone's Motion sheet, the remote, a MIDI fader) turns it by itself: **Rate** at a set rev/min either way round, or **Tempo**, once every so many beats of the music, held on the beat so a flick knocks it off and it comes back to where the beat was. **Reverse Spin** turns it the other way. It is a real rotating dish, not a turned picture: the glass drags the liquid round through the gap, so water lags seconds behind and a thick liquid or oil follows at once, a pressed palm grips its liquid, a domed plate swirls where the glass is tight, and spun hard the heavy dye is flung outward and the oil drawn in. And the liquid has a free surface, so a spin heaps it toward the rim and thins the middle, carrying the colour out with it; start the dish quickly and the liquid is left behind, stop it dead and the liquid carries on past the glass (seconds on water, a moment on a thick liquid: Thickness sets it) while its heap fills back in.
- **The Fillmore look.** The *Fillmore East, 1969* preset (and the *Fillmore East* sequence) is the Joshua Light Show behind the Mothers: **Dish Spread** (Settings → Look → Show) spreads the layers into their own dishes on a black screen, each dish a whole plate, the lead large and right of centre and the second smaller at the left; **Oil Beads** lays oil on the glass, up to a twentieth of it at full, as small dark-rimmed droplets that ride the flow and merge into fewer, bigger ones; **Plate Cells** lays the fine cell network in the dish core; a press with Fingering up lifts into the sunburst, and Beat Squeeze presses the big dish on every kick and lets it go, a faint ripple at the rim's spokes as each kick lifts (the big sunburst is a hand's).
- **Freeze, pause, wash out.** Play/Pause holds the plate where it is; Drain washes it; a breakdown can also be a stage in the sequencer with the turbulence low and the palette narrow.
- **The set at a glance.** The Cues panel draws the set, and your own saved looks under it, as round chips, each a picture of its look on the plate, in the set's order left to right: the live one ringed red, the next one violet. Hover a chip for its name, number, fade and song (on a touch screen, hold it); click cues it for Go, double-click sends it now, right-click or a long press opens its menu (its song, the controls kept, its place in the set), and the × on its corner takes it off. A song is a ♪ on the chip's foot, a sequence a dashed ring, a look that is gone a faded chip. The phone's Looks sheet is the same chips, five to a row; hold one for its name, tap it to send it. A look that ships has its picture from the app; one you save is photographed off the plate once, about six seconds after it goes up, and kept on that machine, so the show never pays for a live preview. The owner's own Classical Vibe, Mushy Mushy and Soapy Mess ship with the house looks.
- **The cue sheet is the sequencer.** Write the song as stages (verse: cool, slow; chorus: bright, fast; bridge: hard cut to red), bind it to the song, and it starts itself when the song is identified.
- **Listen.** The **Listen** button at the top of the Songs panel (on the Sequence tab, and the phone's Songs tile) gets the show ready to learn the song playing: it turns on the microphone if nothing is chosen, Song Detection, and Follow songs, and asks for the song's name. Type its title and artist and press **Name it**, and the song goes into the list, opened. Once the show has heard the song through (a song heard before, at once), it designs its show from the song's map, the one the Score draws: a stage sequence made for the song, one stage per section, fuller, more stirred and pressed harder in the louder sections against the song's own quietest and loudest, the colours opening from two dyes in the intro to the whole palette for the chorus and the bridge in close; and cues on the song's show pinned to sections, the title on the first note, a burst on every chorus, new dyes for the bridge and the last chorus, the plate drained eight seconds before the end. The map is laid on the song's own seconds, counted from where the song was when the show started recording; a song named by hand is taken to start when it is named, and the part the show never heard is one *Unheard* stage. Both are ordinary sequences and cues, to edit like any other; designing again replaces only what Listen wrote, and a sequence of your own for the song is kept. Nothing names the song by ear since automatic song identification was retired (2026-11-27), so Listen waits for the name as long as it takes. Measured by `npm run listen`
- **Song titles.** When the show names a song it puts the credit up as the corner caption (the Songs panel's *Pour the title* cue does the same; the name is the ink's history). For a set the show cannot name (an album played from files, a band's own songs), the phone remote's Controls have **Song title**: type or paste the song's name, the artist on the next line, and press **Show** (`Song - Artist` on one line is read as both; **This song** fills the box with what the show heard). Anything joined to the show server can send the same `song-title` message, which is how a set's running order can put each title up as its track starts. Titles were once poured onto the plate as ink; that is shelved (PLAN 37x-10m).
- **Record it.** **Record** on the plate bar (`R`, or `Record a take` in `⌘K`) opens the Record panel or writes the show to a `.webm` file straight from the canvas, with the music muxed in, for the band's socials. The file carries its own length, read from its frames when Record stops, so a player, an editor or an upload page shows how long it is and can seek in it (MediaRecorder leaves the length out of a WebM; `npm run takeduration`). Set the **Frame** to *Portrait 9:16* in the Record panel (the sliders button beside Record; on a phone, More › Record) and the same button makes a tall clip for Reels and TikTok: the plate is drawn at 9:16 while it records (the plate on your screen turns into a tall strip and goes back when you stop), with sound, as an MP4 where the browser can write one; with a projector attached the wall keeps its shape and the clip is the middle 9:16 of it. The free site keeps its 15 seconds and its small ChromaGlass mark, which a portrait clip puts above the caption band. *Share* beside the last clip opens the phone's share sheet.
- **The logo melts at the start.** Settings → Stage → Logo & Titles → **Logo melt** (under **Song titles**, as on the phone): when the Live Show goes live or a recording starts, the ChromaGlass logo is poured across the plate as thick ink, holds for two or three seconds, and then clear liquid rinses through it and the liquid's eddies melt it into the show's first colour, gone in about five seconds on a busy look. It is dye in the liquid, not a picture over it, so it is in the stream, the recording and on the wall at once, and its colour stays in the show. Off by default.
- **Stream it (Mac app, Home and Pro).** The app encodes the plate and the sound it hears itself and sends them to stream keys over RTMPS: YouTube, Twitch, Facebook, Kick, X, or a local RTMP server, several at once (one landscape encode shared by them all, and a second, portrait encode of the plate's middle for Instagram and TikTok), each destination falling behind, dropping frames and reconnecting on its own, from the **Live Show** panel (+ Panel, search "live"): add each destination with its server and stream key (the key goes to the Mac's keychain store and is never shown again), mark an unlisted one "For tests" to rehearse with **Test**, then **Go live**, which asks once more and names where it is going. Each destination shows its rate and how far behind it is; under the buttons the panel says what upload the destinations need and whether the last stream showed the link can carry it. The stream opens at **1080p and 60 fps** (the rate the plate is drawn at; 720p and 30 fps are a tap away), and the **Picture** line says how many bits a second the picture gets: 14 Mb/s at 1080p60 (9.9 at 1080p30, 6.2 at 720p60), less when a platform takes less (Twitch about 6, Kick 8, Facebook and X 9, Instagram 4: the one landscape encode goes at the least of the landscape destinations on), and less when the last stream filled the upload, fitted to it with room to spare for up to half a day. A stream gets more bits than a recording of the same size, because YouTube and the rest compress it again for every viewer. The stream always carries sound: silence while the sound source is None, and whatever source is chosen after **Go live** (from the desk, the phone or the assistant) is heard on the stream at once, with no restart. **Stand by**, in the same panel, puts the stand-by card on the stream: a 30-second looping "please stand by" card with its organ music, in place of the plate and the show's sound, until pressed again (press it before **Go live** and the stream opens on the card). It is for before the set, between songs, and while the plate is put right; the plate keeps running behind it, and the card's sound goes only to the stream, not the room's speakers. The phone remote shows a red Live chip on Draw and Controls while the show is on air; two taps on it stop the stream, and the **Stand by** pill beside it puts the card up or takes it down with one tap. On the desk, an **On air m:ss** pill sits in the top bar while a stream is running (in the live tone while sending, red when a destination is retrying or refused); pressing it opens the **Live Show** panel. The console (`docs/live-show.md`) drives the same stream.
- **A patch bay, the way a modular does it.** **Settings → Feed → Patches**, a section of its own after the sources it reads. A patch is a *source*, something that changes in it, a control it moves, how far, and which plate it lands on. Four sources — the room's camera, the film projector, the sound, and the shapes (the LFOs and envelopes below) — reading the same nine room features, the sound's own seven or the six shapes, onto any of eighty-six controls, listed by the settings section each one lives in. Sound, band and level-based **Hits** cords can either **Follow** their reading continuously or **Gate** on a threshold with **Gain**, **Rise** (attack) and **Fall** (release), and a **Bands** cord shows a live log-frequency spectrum strip (`40 Hz`–`16 kHz`) where you can drag a custom `[loHz, hiHz]` band on the desk or by finger on the phone. Alongside drum hits and **Pitch**, **Hits** offers **Timbre (brightness)** (where the spectral centroid sits on a musical log-frequency scale from 80 Hz to 8 kHz, independent of loudness), **Harmony change** (how far the chord sounding now has moved from the last second's chroma, 0 on a held chord and peaking on a chord change), and **Chord (minor to major)** (0 on a minor triad, 0.5 on a lone note or fifth, 1 on a major triad), all learnable in Sound Learn too. The **Hits** source also has **Note (C to B)**: which of the twelve notes the lead is playing, whatever its octave, a name and not a level, so it takes no gate and no master; aimed at **Bottle here** in one area it picks that area's bottle by the note, the colour organ's way (Poster, 1969: the lead picks the kick's ink). An area whose liquid is a reagent (Acid, Base, BZ Activator) pours a drop of it on each hit of a **Pour here** cord, and no dye: on Red Cabbage the indicator turns, on Chemical Clock the gel fires and a ring runs out. Twenty-two of those controls can be aimed at *one* plate rather than all of them: speed, turbulence, evolve rate, dye budget, sound drive, and most of the physics. So a reel can drive layer 1 while the bass drives layer 2, and each source has a master fader to pull all of its patches down at once (Room Impact under Room Drive, Film Impact under Film Drive, Sound Impact under Sound Drive, and Shapes Impact at the bay); a master stays greyed until a patch reads its source. Anything aimed at the finished picture — bloom, the lens, the output grade — is global whatever you point it at, and the plate selector greys out rather than pretending otherwise.
- **The music's stir is a cord.** Every built-in look carries one patch from the sound's **Mid** onto **Turbulence**: with a band playing, the mids turn the stir up, and that is the whole of how the music churns the liquid. It is listed in **Settings → Feed → Patches** like any other, where its depth is set, it can be aimed at one plate, or it can be pulled; on the phone it is **Music Stir** in the Sound sheet (0 pulls it). With it pulled, and a look's other patches and sound routes off, a loud band leaves a still plate still. Until 2026-11-13 the solver read the sound itself (loudness multiplied Turbulence, and mid and treble laid small eddies under the dye) with no patch to show for it; each look's cord is set so its stir with music is within a quarter of what that gave. Two things follow: **Sound Drive** no longer scales the stir (the cord's depth and **Sound Impact** do), and a look you saved before then is given the cord its own Turbulence and Sound Drive call for the first time it is opened (pull it and save, and it stays pulled). **Vibration** no longer swells with loudness either; patch a sound onto it if you want that.
- **The music's hands are cords.** Every look the music plays carries its reactions as patches in **Settings → Feed → Patches**, each one a hand on the liquid: **Pour** (a dropper at the middle on the look's Density reading, the *pulse*; a dropper roaming the plate on the mids, the *stream*, and on the energy, the *swell*), **Heat** (a warm spot under the pulse), **Press** (a palm on the glass, on the Velocity reading), a gated **Pour** on the kick that lets go a slug of drops and a dose of the bottle's liquid (the *bloom*), and **Bottle** (which dye pours, on the Color reading: on timbre the reading picks the bottle; on the others the dyes take turns every ten seconds and the reading shifts them on, as the old colour cycle did, which is a Bottle patch with **Roam**). On a look with areas they land in its bass and mid areas, a hand over several areas sharing its depth between them, and a Bottle patch on the whole plate colours every area that has none of its own. Sound Drive at 0 leaves them plugged in and silent, so turning it up brings them back. The hands can also be aimed at nothing in particular: the control list's first group, **Hands on the plate**, works the whole plate, and a hand's row adds **Size** (its reach), **Roam** (how far it wanders), and on a pour **Volume** (drops' worth: a dropper rather than a wash of dye) and **Drops** (how many drops a hit's slug splits into). **Rides** puts any patch under **Sound Drive** or **Kick Bloom** as its master: the music's hands ride Sound Drive, so it still turns them all up or down at once (to 2.2× at the top), and a patch's own depth goes to twice what the old reactions did. **What the sound moves** under Sound rewires the pulse, the press and the bottle to another reading. On the phone the Sound sheet has **Kick Pour**, **Bass Pulse** and **Bass Press** (100% is what the look shipped with). Until 2026-11-21 these were hands of the app's own with no patch to show for them, and the treble's white sparks went with them; pull every patch and the music moves nothing. A look you saved before then is given them once when it is opened. **The hands land on the beat** (since 2026-12-10): the press and the pulse wait for the onset of their reading (the kick for a bass, energy or volume reading, the snare for the mids, timbre or complexity, the hats for the treble), so the palm comes down on the hit in a few hundredths of a second and lets up over a quarter, and the pipette squirts a drop on the hit beside the kick's bloom, as a projectionist's hands do; following the bass's level, the glass sat pressed for most of every bar and the flow under it (which goes with how fast the glass moves, not how far down it is) never landed on the beat. The stream and swell feed the plate at 0.4 of their old pour, so it is fed between the hits without churning off the beat. Classic, Lava Lamp, Foam Cells, Foam Light and three moiré looks, which used to ship with Sound Drive at 0, press on the kick and keep only the kick's droppers (the roaming stream and swell are taken out; on the two foams the droppers ride Kick Bloom, which they ship at 0); Night Sea's speaker shakes the dish on the kick, Splodascope presses harder, and Cyberpunk Neon flicks its lamp on the snare. A look saved before is moved onto the beat once, keeping how far each hand was turned.
- **The top glass is still unless you move it.** **Glass Smear** slides the cover glass along **Glass Direction** (Settings → Chemistry → Squish Plate, 0° to 360°), and the liquid in the thin gap is dragged along at about half its speed. Its default is 0 and every built-in look rests it there. The looks that used to slide it all the time (19 of them) carry their drift as a patch from **LFO 1** (a sine over eight bars) onto Glass Smear, so the glass slides and rests with each wave, never faster than the look used to slide it, and a patch onto **Glass Direction** can steer which way it goes. The patch is in **Settings → Feed → Patches**, where it can be turned or pulled; on the phone **Glass Slide** and **Glass Direction** sit in the Sound sheet (0 pulls the slide). Evolve never moves Glass Smear or Glass Direction, and Randomise slides the glass on that patch rather than on the dial.
- **Granulation is off by default.** A dye in solution is smooth, and the speckle Granulation lays over the dye is texture, not chemistry, so it starts at 0 on every look; the dial is still there (Settings → Look → Light Show Look, the APC40's device knobs on bank 3) to turn it up, and Evolve leaves it where you put it.

- **The film as a force, not only a light.** The projector used to be a slide: light through the dye and nothing else. **Film Drive** puts the reel's own motion into the liquid — a pan drags the dye the way it pans, a crowd scene stirs it, a locked-off shot does nothing, because nothing is moving. A patch can take any of the film's features onto any control (Settings → Feed → Patches), so *how busy → Turbulence* works off a reel as well as off a floor, and **Film Impact** is the master over those patches. It is the same analysis on both: one sensor, two sources. A video you are pouring is read the same way when nothing is on the projector, so poured footage can stir the dish it pours into. Both default to zero, so a look saved before this shows the same picture and moves the same way. One warning: capture this app's own window with Film Drive up and you have built a feedback loop — it saturates rather than runs away, since the stir is capped per cell, but a plate stirred by a picture of itself is a plate stirred by nothing in particular.

- **A film that is not on your laptop.** The film projector's third source (Settings → Feed → Video) is **Window**: press it, pick a tab, and whatever is playing there goes through the dye. It reaches what a link cannot — a video from another site will play in a page but taints the texture the moment the GPU reads it back, and almost nothing on the web sends the header that would allow it (the Internet Archive does not: no CORS on `/download/`, none on its data nodes, and no preflight). A captured window has no origin, only pixels. The Archive's Prelinger collection is thousands of public-domain reels from exactly this era; open one in a tab, mute it, and let the room's own sound drive the plate.

- **The wall, squared and masked.** **Settings → Stage → Wall** is load-in: **Rear** mirrors the picture for projection through a screen or a gauze from behind (which is how most of these shows were rigged, and the surest way to keep the light off the band's faces), the four **corners** pull a projector that could not be hung on axis back into a rectangle, and the **masks** are tape on the light — pull an edge in until the spill stops short of a face, a ceiling or the end of the screen, with **Mask Edge** deciding whether that stop is a hard line or a fade. **Output Gain** and **Gamma** are for the room, so **Dimmer** stays free for riding the song; **Gamma** applies a power curve after gain (`pow(c * gain, gamma)`), so raising it toward 2.5 deepens shadows and mid-tones to counter ambient room washout without extinguishing the plate. None of it is saved into a preset and no fader can reach it: it describes the venue, not the look, and nothing here should move during a song. The Wall's setup needs Home or Pro, and **Settings → Stage → Mapping**, the shapes the picture is cut into, needs Pro (PLAN 23.22); on a copy without the key the section says which one opens it, and whatever was set before is kept on the machine and comes back with the key. The Flash Limit, the test pattern and Identify work on every tier.
- **Nothing dims, sleeps or screensaves.** The show window holds a screen wake lock while the plate is running, and the projector window always. (It needs a secure context, so it works from the hosted site and from `localhost` — where the show is run — and the panel says plainly when an address cannot have it.)
- **A lost GPU comes back by itself.** Plugging a projector into a running laptop, a Mac switching between its integrated and discrete GPU, a driver resetting under load: the device is lost and everything in it. WebGPU has no event for getting it back — so the app asks for a new one, lays the look again and carries on, rather than going black until someone reloads and loses the cue list and the sequencer's place with it.
- **A photosensitivity warning, and a Flash Limit if the room wants one.** As the Live Show goes on air or a recording starts, a short card goes up across the top of the picture for nine seconds: "Photosensitivity warning. This show contains flashing lights and fast-changing patterns that may affect people with photosensitive epilepsy." It is on the screen and burned into the stream (a take from the Record button is the plate alone, so it is not in the file), white on a dark band that stays readable over the brightest plate (`npm run showwarning`). **Show warning** in Settings → Stage → Logo & Titles, under Logo melt, and on the phone's Title card, turns it off; it is on by default. **Flash Limit** (Settings → Play → Master; Settings → Stage → Wall shows its state) is the other way: a probe reads back what actually reached the screen and holds the whole field under three flashes a second, the clinical limit for photosensitive seizures, counting flashes rather than smoothing fast changes, so one hard hit on a kick is left alone and only a sustained strobe is pulled back. It is off by default since 2026-11-29, because it dims a strobe the performer chose; a wall set up before then had it stored on and reads it as off once (`npm run showwarning`). Out of reach of every preset and every fader either way.
- **Send it as NDI® (Mac app, Pro).** **Show → NDI® Out (Pro)** puts the plate on the venue's network as an NDI source named after the Mac, "*Mac name* (ChromaGlass)", which Resolume, VDMX, vMix, TouchDesigner, OBS (with an NDI plugin) and NDI's own tools list beside their cameras: the picture the wall shows, keystone and all, at up to 1920×1080 and 30 frames a second. The line under it in the menu says how many receivers have it. The phone remote has the same switch, an **NDI® out** row on its Controls screen, so it can be turned on when the VJ across the room asks for the feed. NDI's library comes inside the app; nothing else is installed. NDI® is a registered trademark of Vizrt NDI AB; [ndi.video](https://ndi.video/) has NDI's free tools, including a monitor to see the feed on another computer.
- **Someone else's rig.** A browser cannot output Syphon, NDI or Spout (the Mac app sends NDI itself, above), but the projector window is a plain window: **⌘K → Send the show to a window**, then capture it in OBS (Window Capture) and send it on with the NDI or Syphon plugin into Resolume, HeavyM, MadMapper or whatever the house runs. A **network display** address (`?cast=true&key=…`) is the same picture in any browser on the network, which some capture cards and media servers will take directly.
- **The whole show in one file.** The desk's **Set** menu → **Back up everything** (and More → **Backup** on the phone) saves one `.chromaglass-show.json` to Downloads: every saved look and its picture, the set and the saved sets, the sequences, the song shows and action sets, your liquids, the MIDI map and ports, the projector's layout and the wall, the palette lock, the desk's tabs and pinned controls, the stream's destinations, Link and OSC out, and the songs the show has learnt. **Restore from backup…** (More → **Restore…**) on another machine says what the file holds, asks once, replaces that machine's show with the file's and starts the page again with it. It never holds the licence, the sign-in, a TV's pairing or a stream key (the keys stay in that Mac's keychain, so each destination asks for its key again), nor which microphone or camera was picked (another Mac's devices have other ids). A file from before this (the old "show kit") still opens, and adds to what is there rather than replacing it. Measured by `npm run showkit` and `npm run showkitapp`.
- **Fewer things to go wrong.** Install the app (below), turn off sleep and updates on the laptop, run the show from `npm run remote`, and put the phone or the controller in charge so nobody has to reach for the trackpad in the dark.

### Which controller

The APC mini mk2 is the cheap, right answer: an 8×8 RGB grid for presets and dyes, nine faders, and USB power. Better, if the budget stretches: the **APC40 mkII** adds a master fader (the dimmer), sixteen knobs and a crossfader, and is what most VJs carry; the **Launch Control XL** is the fader-and-knob desk with no pads; a **Launchpad Mini mk3 / Launchpad X** is the pad grid with no faders, so pair it with a nanoKONTROL2. Factory maps for all of them are in the MIDI panel. Endless encoders (a MIDI Fighter Twister, a Faderfox) work through learn with *Endless encoder* ticked.

## Installing the app

ChromaGlass is a Progressive Web App. In Chrome or Edge, open the site (or the show server's address) and use the install icon at the right of the address bar: it gets its own dock or taskbar icon and opens in a window with no tabs or address bar. The installed app is the same code, updated on the next open.

With the window-management permission granted (**Settings → Stage → Wall → Second Screen**), the app notices a projector on load and when it is plugged in, and either offers to send the show there in one click or, in Automatic mode, sends it fullscreen on the next click (see *A projector on HDMI*).

### Turning WebGPU on

ChromaGlass draws the plate with WebGPU. It runs in Chrome or Edge on a desktop, Chrome on a recent Android phone, Safari 26 on macOS and iOS, and Firefox on Windows. If a supported browser says WebGPU is missing or no GPU is available:

- **Chrome / Edge:** Open Settings → System, turn on **Use graphics acceleration when available**, and relaunch the browser.
- **Safari:** Update to macOS / iOS 26+, or turn on WebGPU under **Develop → Feature Flags**.
- **Firefox:** Update to the current Windows release with hardware acceleration enabled.
- **Phone / tablet without WebGPU:** Choose **Be the laptop's remote** on the Needs WebGPU screen to control a show running on your Mac or laptop over Wi-Fi.

## DAW bridge (Home and Pro)

The **ChromaGlass Bridge** AU and VST3 plugin (`plugin/dawbridge/`, Logic Pro and Ableton Live) sits on a track in your DAW and links straight to the running Mac app (or `npm run remote`) over UDP on `127.0.0.1:9024` (protocol details: [dawbridge.md](dawbridge.md)). It carries three things MIDI carries badly or not at all:

- **32 automation slots at full resolution.** Assign any slot to a setting, preset, dye or action from the MIDI panel (click **Learn**, then move the slot in your DAW) or from the phone's **More → DAW bridge** section. Settings ride at full 32-bit float resolution with no 128-step CC stepping, and each slot shows what it is bound to in the plugin.
- **Exact transport and bar phase.** While the DAW plays, the show locks to its tempo, beat and bar line (ranked under Ableton Link and over MIDI clock or tap), and hands back when the DAW stops.
- **Direct PCM audio.** Choose **DAW** as the sound source in **Settings → Feed → Sound** (or **More → DAW bridge** on the phone) to feed the track's 32-bit float audio straight into ChromaGlass with no loopback driver and without doubling sound to the speakers.

## OSC

The show server listens for OSC on UDP port 9000 (`OSC_PORT` to change, `OSC_PORT=0` to turn it off), from the local network only, so Resolume, TouchDesigner, Max, Ableton (Connection Kit) and phone OSC apps can drive the show. OSC has no show key, so anyone on the same Wi-Fi who sends a packet drives the show: `OSC_BIND=127.0.0.1` keeps `npm run show` to this computer. **The Mac app starts with OSC off**; *Show → OSC input* turns it on for *This Mac only* (Resolume or Ableton on the same laptop) or *From the network* (a lighting desk or a second computer), applies at once, and is kept between launches. It is a menu on the laptop and has no phone version on purpose: a phone that could open the show to the network would hand that to anyone holding its key. OSC is **Pro**: with a Home licence, or none in the Mac app, the port opens and the server ignores what arrives, and Show Server Details says so (PLAN.md 34a-7a). A `npm run show` on a developer's machine with no licence and no `CHROMAGLASS_ENFORCE_TIERS` stays open, as every local build does.

Every address, each action and preset by name, the settings worth a fader, a starter map for Resolume and a script for TouchDesigner are on one page: [osc.md](osc.md). In short:

```
/chromaglass/setting/<key> <number>    any numeric setting, e.g. /chromaglass/setting/audioImpact 0.8
/chromaglass/action/<name>             seed clear drain lucky play pause automate-on automate-off
                                       overlays-on overlays-off seq-play seq-pause seq-next seq-prev seq-stop
                                       preset-next preset-prev blackout-toggle record-toggle
/chromaglass/preset <id>               cue a preset (galaxy, oil-on-water, or a user-… id)
/chromaglass/blow x y [amount] [dx dy] air at a point (0..1, y up)
/chromaglass/drop x y [amount]         dye at a point
/chromaglass/press x y [amount]        press the glass at a point
/chromaglass/tilt x y                  rock the plate (-1..1)
/chromaglass/dye #rrggbb               the dropper's colour
```

**OSC out** goes the other way (Pro): *Settings → Feed → Sound*, under the tempo, sends the plate's colour, the ear's levels and bands, the tempo and each beat the plate presses on to a VJ app, to `127.0.0.1:7000` (Resolume's input, on this Mac) or any `address:port` typed beside it, so a Resolume layer's hue can follow the dye and a strobe land on the plate's kick. Every address is under `/chromaglass/out/`, listed in [osc.md](osc.md#osc-out-the-plate-to-a-vj-app). The phone layout has the same row.

### From Resolume

Resolume's OSC output speaks Resolume's own addresses (`/composition/layers/1/video/opacity`), not ours, so each control you want to send needs a custom output address set in its shortcut editor. Resolume's manual ([OSC, Custom OSC Messages and Destinations](https://resolume.com/support/en/osc#custom-osc-messages), Arena and Avenue 7) describes the route:

1. In ChromaGlass, turn on *Show → OSC input → This Mac only*.
2. In Resolume, open *Preferences → OSC*, turn on *OSC Output*, send to *Localhost* (127.0.0.1) and set the outgoing port to `9000`.
3. Choose *Shortcuts → Edit OSC* (Shift + ⌘ + O) and click the slider you want to send, such as a layer's opacity.
4. Right-click it and enable OSC output (or enable it in the Shortcuts panel), pick that output in the panel's dropdown, and replace the address Resolume filled in with the *Custom Address* `/chromaglass/setting/audioImpact`.
5. Press Esc and move the slider: Sound Drive follows it. Resolume saves each shortcut in the current OSC preset, so the mapping comes back with it.

Send a number from 0 to 1: the server hands the number to the setting as it is unless `OSC_IN` scales it. The settings that already run 0 to 1 take a Resolume slider one to one: Sound Drive (`audioImpact`), Dimmer (`dimmer`), Bloom (`bloom`) and Turbulence (`turbulenceScale`). Plate Rock (`plateRock`) and Evolve Speed (`automateRate`) run on to 3 now, so a Resolume slider rides them one to one up to their old top of 1 and never reaches the extreme third. A setting with another range gets the 0 to 1 number unscaled and clamped to its own range unless mapped with `OSC_IN` (`OSC_IN=/chromaglass/setting/globalSpeed:0:0.3,/composition/layers/1/video/opacity:macroZoom:1:16 npm run remote`, or put them on MIDI learn; see [osc.md](osc.md#another-programs-addresses-and-ranges)). None of this has been tried in Resolume itself yet: `docs/judging.md` §93 is the owner's sitting with it.

## Song titles

**Settings → Stage → Logo & Titles → Song titles** (and **Title** on the phone, in the More
sheet and on the remote's Controls) puts each new song's credit up when the song is
named, and a song show's **Pour the title** puts it up the same way. By default it is a corner
caption, the card a music channel put over a video in the early 1980s: white letters
low in the left corner, the artist, the song in quotation marks, the album and the
label, up for seven seconds and gone. It is laid over the picture, on the screen and
burned into the live stream; the plate under it is untouched. For a set the show
cannot name, anything joined to the show server can send a `song-title` message (the
assistant's `song_title` tool) with the artist, title, album and label as each track
starts. Not yet on the projector window, a cast or a recording (PLAN 37x-10k).

Titles used to have a second choice, poured onto the plate as ink and washed away,
with its own colour, size, height and sweep. On a busy look the flow smeared the
letters before they could be read, so it is shelved (PLAN 37x-10m): every title,
the phone's **Song title** box and a song show's sign-off (the ChromaGlass name)
included, is the corner caption. The logo melt below still pours the logo as ink.

## A logo that survives the plate

Dropping an image into the liquid is the lovely thing to do with it — the dye
takes the picture and the plate pulls it apart over about four seconds — and
exactly the wrong thing to do with the mark of whoever is paying for the room.
**Settings → Stage → Logo & Titles** loads a still that sits over the finished frame
instead: opacity, size, and where it sits.

A PNG with transparency is what you want; the plate shows through wherever the
file is transparent.

It is composited in the shader rather than as an element over the canvas, so it
reaches everything that reads the canvas — the projector window, a cast to
another screen, a recording, and another machine capturing this window — and
not merely the laptop's own display. It sits below the house dimmer, so a
blackout leaves the mark on the wall; its own opacity is the control for
taking it off.

**Reveal logo** (under the logo, on the phone's Title card, a MIDI pad taught
*Reveal Logo*, or a song show's *Reveal the logo* step) pours that same logo
into the liquid for a moment, as a client's logo in a show: the plate takes it
as thick ink laid on a pad of gum-thickened liquid, so the look's own flow goes
round it and it holds still to be read; **Logo hold** (1 to 32 beats, 8 by
default, counted on the beat clock) says how long. On the first kick after the
hold, three rods are drawn through it in loops, as a hand stirs a tray, and
pull the letters out into long folded streaks that the liquid then carries.
Nothing fades it: what was the logo stays as colour in the show. A dye takes
light away, so a black letter would vanish on the dark glass: a logo's black,
grey and white parts are poured as one pale ink, and each colour in it as an
ink of its own. Load a logo with a transparent background; the corner mark's
own opacity can stay at 0 if only the reveal should show it.

## Timecode

A festival or a theatre runs to a timeline, and a visual on its own timer
drifts away from it over an evening. If the desk sends **MIDI timecode** down
the cable the faders are already on, the show follows it: the position decides
which stage of the running sequence is up and how far into it we are, so a
locate at the desk puts the visuals where the sound and the lights are rather
than wherever its own clock had got to. Nothing to set up — it appears in
**Settings → Feed → Sound** while a desk is sending, and the moment the desk stops the
show takes its own clock back.

All four rates are read (24, 25, 29.97, 30), full-frame locates as well as
rolling quarter-frames, and the two frames a quarter-frame message spends
spelling itself out are put back — without that a show sits permanently eighty
milliseconds behind the desk. `npm run timecode` checks all of it.

LTC over an audio input is not here. It is a different problem — a decoder
rather than a parser — and worth doing only for rooms that have no MIDI to the
desk at all.

## Judging what a sandbox cannot

Four decisions in here were made on evidence a software rasteriser can produce —
kernels, deterministic simulations, arithmetic — and none has been seen on a
machine that draws the plate at sixty frames a second. Each is a query parameter
away from its alternative, so they can be judged in a minute rather than taken
on trust: see [docs/judging.md](judging.md).

## Shapes: LFOs and envelopes

The patch bay already routed a source onto any setting with a bipolar depth —
it just had nothing to plug in that was not a sensor. The room, the film and the
sound all answer "what is happening out there"; **Shapes** answers "what did you
ask for".

Four LFOs and two envelopes, a source in the patch bay (**Settings → Feed → Patches**) alongside the room, the film and the sound, with **Shapes Impact** as their master:

| | |
|---|---|
| LFO 1 | sine, eight bars |
| LFO 2 | sine, two bars |
| LFO 3 | triangle, one bar |
| LFO 4 | stepped — a new value held flat, every beat |
| Envelope 1 | snap: up in a frame, gone in a third of a second |
| Envelope 2 | swell: up in a tenth, gone in a second and a half |

**The LFOs run on bars, not on seconds.** A free-running LFO against music
drifts in and out of time and everything it touches looks almost-but-not-quite
deliberate. Each LFO picks its rate in bars (`¼` to `16`), its shape (`sine`,
`triangle`, `ramp`, `stepped` or `smoothed random`, which glides to a new
target each period) and an optional restart trigger (`kick`, `snare`, `note`
or `pad`), staying put against MIDI clock, a tapped tempo or the beat clock
listening; with no tempo at all they run the same divisions at 120.

**The envelopes are fired, not free.** Each envelope sets its attack (`1 ms` to
`1 s`), its decay (`20 ms` to `4 s`) and what fires it (`any`, `kick`, `snare`,
`note` or `pad`). On `any` (the default), every MIDI note or pad and every
kick or snare onset fires them, scaled by velocity or hit strength.

`npm run shapes` and `npm run soundowed` check the arithmetic: that a one-bar LFO is back where it
started one bar later and gets there twice as fast at twice the tempo, that the
triangle climbs at one rate and the sine does not, that the stepped one holds
and jumps, and that the snap is over while the swell is still going.

## Art-Net: the room's lights follow the plate

Every lighting box takes Art-Net *in* so a desk can drive the visuals. This does
that too, but the direction worth having is the other one. The plate already
knows what colour it is, layer by layer, so the par cans washing the room can be
the same blue the dye just went, and the projection and the rig stop being two
things somebody matches by hand.

Art-Net out and in are **Pro**, like OSC: below Pro the server sends no packets and
ignores a desk's (PLAN.md 34a-7a).

The browser cannot open a UDP socket, so the show server does the sending — run
`npm run remote` and give it a host:

```
ARTNET_HOST=10.0.0.255 npm run remote          # broadcast to the lighting network
ARTNET_HOST=10.0.0.9 ARTNET_FIXTURES=6 ARTNET_ORDER=rgbw ARTNET_START=17 npm run remote
```

| | |
|---|---|
| `ARTNET_HOST` | where to send. Nothing is sent until this is set. A broadcast address works. |
| `ARTNET_UNIVERSE` | 0 by default; anything up to 32767, net and sub-net handled for you |
| `ARTNET_FIXTURES` | how many, 4 by default. They take the plate's layers in turn, so two layers over six pars alternate. |
| `ARTNET_START` | the first channel, 1 by default |
| `ARTNET_ORDER` | `rgb` (default), `grb`, `brg`, `rgbw`, `drgb`, `drgbw` — `d` is a dimmer taking the brightest channel, `w` a white taking the colour's own white content |
| `ARTNET_RATE` | frames a second, 30 by default, 44 is the spec's ceiling |
| `ARTNET_PORT` | 6454 by default |

The plate's own thickness rides the level, so the room dims when the glass thins
instead of sitting at full over nothing, and a blackout on the desk is a
blackout on the rig.

**The other direction.** `ARTNET_IN` maps channels onto settings, for a show
where the desk holds the running order:

```
ARTNET_IN=1:audioImpact,2:gooeyEffect,10:globalSpeed:0:0.1 npm run remote
```

A channel is 0–255 and maps onto 0–1 unless the pair carries its own range, as
`globalSpeed` does above. A desk sends its universe forty times a second whether
anything moved or not, so only a channel that actually changed becomes a change
here. `npm run lights` checks the packet, the patch and a universe over a real
socket.

## MIDI and game controllers

A controller on the desk becomes the show's hands: faders ride settings, pads cue presets and dye colours, buttons fire the one-shots and drive the sequencer. Chrome, Edge or Opera — Safari and Firefox have no Web MIDI.

**Setting one up.** Plug it in by USB, then either click the **MIDI** dot in the top-right bar of the desk, or open **Settings → Feed → Controller**. Turn MIDI on, and if the port is one of the five below the section offers its map as a single button — *Set up the APC40 mkII* — so a new controller is two clicks from playing the show. The section is the one place MIDI is turned on, the ports (in, and the LEDs out) are chosen and a map is loaded or auto-mapped. Everything past that (learn, shift banks, the bindings list, the controller drawn to scale) is in the MIDI panel behind **Learn controls, banks and bindings…**; the panel says whether MIDI is on and its **Set up…** button comes back to the section.

- **Auto-map, for everything else.** The factory maps below cover five controllers; **Auto-map this controller** covers the rest. Press it, sweep every fader and knob end to end, press each pad and button you want, then **Map them**. It works the surface out from the shape of the messages — a fader sends many values spread across its range, an endless encoder only ever reports nudges at the two ends, a pad sends a note, a button wired to a CC sends 0 and 127 and nothing between — so it needs no device list and nothing kept up to date. Then it assigns for a show: the **rightmost** continuous control becomes the dimmer (the master fader's place since the seventies, and the one control that takes the room down), the rest ride Sound Drive, Speed, Evolve, Turbulence, Beat Squeeze, Macro Zoom in that order, a block of pads becomes the preset grid with its last row kept for dyes, and stray buttons become the transport — Go first, then blackout, then tap tempo. More settings than faders spill onto shift layers and a spare button is given **Bank +** to reach them. Nothing reaches the show while it is listening, so sweeping the dimmer does not black the room out on the way to building a map.

- **Factory maps** for the Akai APC mini mk2 (pads top-down are presets, the bottom two rows dyes, scene buttons run the sequencer and one-shots, faders ride Sound Drive / Evolve Speed / Speed / Dye Budget / Turbulence / Plate Rock / Bubbles / Saturation / Camera), the Akai APC40 mkII (laid out below, under *The APC40's pads play the liquid*; arrows step presets, transport play / blackout / record, and Drain and Clear alone under the scene column, away from Seed), the Novation Launchpad Mini mk3 and Launchpad X in programmer mode (pads presets and dyes, top row one-shots and sequencer, side column toggles), the Novation Launch Control XL (faders, three rows of knobs, two rows of buttons) and the Korg nanoKONTROL2 (faders and knobs, S buttons one-shots, M buttons toggles, transport keys the sequencer). Anything else is a few minutes of learn away.
- **The APC40's pads play the liquid.** *Set up the APC40 mkII* lays its 40 clip pads as hands on the plate, and **Bank ◀ ▶** (the two buttons over the device knobs, or *Grid layout* in Settings → Feed → Controller) step the grid through four layouts. A pad does its tool for as long as it is held and stops when you let go: **Drip** lets a drop go on the hit and keeps dripping, **Pour** pours, **Spray** mists, **Press** holds the top glass down, **Blow** holds a breath on the film, **Stir** circles a finger in the liquid, **Streak** draws a stroke up its lane, and **Splatter** flicks a loaded brush, flicking again three times a second while held with less each time as the brush empties. Each column is a lane across the wall, so the left pads land on the left of the picture. The liquid changes how a tool behaves as it would in the kitchen: a drop's size is Tate's law (alcohol's is a third of water's), a held drip's pace is the squeeze over the liquid's viscosity (syrup drips far slower; the wait is cut at 3 s), oil and syrup pour slower than water through the same spout, and a thick liquid will not spray a mist. The APC40's pads send no velocity or pressure, so the **device knobs** set each tool's size (top row Drip, Splatter, Pour, Spray; bottom row Streak, Press, Blow, Stir; the middle of a knob is the size the mouse uses); a board that sends velocity squeezes harder with a harder hit, and aftertouch changes the squeeze while a pad is held. **Shift** puts the lamp and lens back on those knobs (bank 2), and bank 3 holds the round dish, the closeup's dials, Sharpness, Granulation, Heat and Chemistry. The four layouts each put two of tool, liquid and colour on the grid and the third on the **Track Select** buttons under it:
  - **Tools × Colours**: a row per tool (Drip, Splatter, Pour, Spray, Press, top to bottom), a colour per pad (red at the left to pink at the right); Track Select picks the liquid (Water, Oil, Alcohol, Syrup, Milk, Ink, Soap, Ferrofluid).
  - **Liquids × Colours**: a row per liquid (Water, Oil, Alcohol, Syrup, Milk), a colour per pad; Track Select picks the tool.
  - **Liquids × Tools**: a row per liquid, a tool per pad (Drip, Splatter, Pour, Spray, Streak, Press, Blow, Stir); Track Select picks the colour.
  - **Looks**: the grid as it was, looks from the top row down and the palette along the bottom.
  
  Switching layout changes only the grid and Track Select: the faders, knobs and anything learned stay. The faders and knobs are laid as strips, the knob at the top of each column and the fader at its foot working on one thing: Dye Budget with Saturation, Speed with Turbulence, Sound Drive with Beat Squeeze, Plate Rock with Slosh, Bubbles with Bubble Melt, Oil Beads with Bead Drops, Iridescence with Edge Relief, Evolve Speed with Hue Journey. The master fader is the dimmer, the **crossfader tips the plate left and right**, and the cue encoder tips it up and down. A map saved before this keeps its old layout until *Set up the APC40 mkII* is pressed again. On the phone, the same three pad layouts are under **Motion → Pads**, held as long as a finger is on a pad (a pen's pressure is the squeeze).
- **The controller, drawn.** The **APC40 mkII picture** button in the MIDI panel opens the whole panel to scale: forty clip pads, the five button rows under the grid, nine faders, sixteen knobs, the crossfader and the transport, every one carrying the MIDI address it really sends (taken from Akai's Communications Protocol v1.2). Touch a control on the desk and the picture selects it; pick what it should do from the list beside it and it is bound. Every control shows what it does, coloured by what kind of thing that is, with dyes in their own colour. Labels are measured against the type they are drawn in, so they shrink and wrap to fit rather than being cut short, and a colour that would disappear into the panel is lifted or dropped until it reads. **On paper** turns the whole sheet — picture and list — to black on white, and **Save PNG** writes it out at twice size, so the same picture that made the map is the cheat sheet on the phone or taped to the desk. It works before the hardware arrives, and Escape closes it.
- **Banks.** Nine faders cannot reach forty settings, so a binding may name one of four shift layers. A binding learned on bank **1** is live on every layer, which is where presets, dyes and the transport belong; learn a fader on bank 2, 3 or 4 and it belongs to that layer. Put **Bank +** on a button (it is on Shift and the Nudge pair in the APC40 map) to step them in the dark. Changing layer drops every fader out of soft takeover, so nothing jumps to wherever the hardware happens to be standing, and a pad on a layer that is not live is unlit rather than lying about what it does.
- **Cue and Go, and the tempo, on a pad.** *Go*, *Back* and stepping the **armed** look are actions, so the desk's safe way to change a look in front of a room is finally something a controller can do — as are *Tap Tempo* and *Tempo: Listen Again*. On the APC40 map Go is Session Rec, the left and right arrows arm the next look (the up and down arrows still step the live one, for building), Tap Tempo is the button Akai printed *Tap Tempo* on, and Back is the fifth clip-stop button.
- **MIDI learn**: pick what a control should do in the panel (any of forty settings, every action, every preset, every dye), then touch the control. Tick *Endless encoder* first for a knob with no stop (relative "two's-complement" nudges); the binding list flips any CC between `abs` and `enc` later.
- **The screen says what you hit.** A fader always showed itself — the bar and the hardware go through the same number — but a pad showed nothing at all: press a preset and the look changes while the row it lives on sits there exactly as it did, which in a dark room reads as *did that work?* Now the cue row, the dye swatch or the button rings white the moment the pad fires it, and a ride's **CC** chip lights while a fader is moving so you can tell which of ten you have hold of. White rather than a colour, because violet, red and green each mean one thing here and a fourth meaning in one of them would make that one stop reading.

- **Soft takeover**: a fader that disagrees with the app is ignored until it passes through the app's value, so a slider dragged on the phone does not jump back the moment a fader twitches. Turn it off for a controller with motorised faders.
- **Knob rings follow the show.** A knob with an LED ring round it now shows where its setting actually is, and keeps showing it when something else moves the setting — load a preset and forty rings jump to the look you just put on the wall, which is the one thing a controller cannot work out for itself. Absolute controls only: an endless encoder has no position to show, and a motorised fader is driven to the value, which is what a motorised fader is for. Nothing is sent twice, so a ring that is already right costs no traffic on a cable that is also carrying the clock.

- **The desk keeps its shape.** A panel draws one kind of control, whatever each is learned to on the controller: the Rides strip and the Mixer are faders, the Recipe and each section's knobs panel are knobs, the Wall panel and the settings are sliders, and on the phone every control is a slider. Learn Bubbles to a fader and the fader moves it, but in the Recipe it stays a knob.
- **What the controller is doing, on the desk.** ⌘K → *Show what the controller is doing*, or the checkbox in the MIDI panel. A running list in the corner of what was just changed and where it landed, so a setting can be ridden from a knob without spending one of the six ride slots on it — or riding blind. Nothing in it can be clicked except the button that hides it: a thing that reports the controller should not become a second place to argue with it. The choice is remembered.

- **LED feedback**: preset pads light in the preset's lead dye (dim until it is the active one), dye pads in their colour, toggle buttons on or off, on the APC mini mk2 / Launchpad velocity palette; CC-driven LEDs get 127/0. *LEDs: Auto* picks the output that shares a name with the input.
- **Maps are files**: **Save file** writes a `.chromaglass-midi.json` next to your presets and sequences; **Load file** reads one in. The map also lives in the browser, and MIDI comes back on by itself on the next visit.

A **game controller** needs no setup: plug it in (or pair it) and press a button. The left stick moves a cursor over the plate, the right stick blows air from the cursor in the direction it is pushed, the right trigger drops dye (as much as it is pulled), the left trigger presses the glass, the shoulders cycle the dye colour, the d-pad steps looks (left/right) and plates (up/down), A seeds, B drains, X rolls a random look, Y cleans the screen, Start is play/pause, Back is Evolve, L3 recentres the cursor. The Gamepad API carries no gyro, so rocking the plate stays with the phone's tilt.

### The show key

Every start prints an eight-digit **show key**, and phones and network displays must carry it in their address (`&key=…`) to join; the printed addresses include it. It is kept in `server/.show-key`, so a restart keeps it; `SHOW_KEY=… npm run remote` sets your own. The laptop's own page takes a separate display key that the server hands only to `localhost`, so open the show on the laptop at `http://localhost:3000/`, not at its Wi-Fi address. Browsers run WebGPU only on a secure page (https, or localhost), so network displays open the show server's https address (`https://<laptop-ip>:3443/?cast=true&key=…`, on `PORT + 443`; `HTTPS_PORT` moves it, `HTTPS_PORT=0` turns it off). Its certificate is made on the first launch (with the system's `openssl`) and is self-signed, so each display's browser warns once: Advanced, then Proceed (Safari: Show Details, then visit this website). With no `openssl`, or the port taken, the server stays on http and says why in its window. The key is what makes it safe to expose the server beyond the room.

### Across buildings, other access points, or the internet

A home with several access points often puts devices on segments that cannot see each other, and a projector in another building may not be on the laptop's network at all. Rather than fight the network, open a tunnel: the projector reaches the laptop's show server through the internet, with the key keeping strangers out.

```bash
brew install cloudflared
npm run tunnel
```

The tunnel prints an `https://….trycloudflare.com` address. On the projector open `https://<that address>/?cast=true&key=<show key>`, and on a phone `…/?remote=1&key=<show key>`. Keep `npm run remote` running in its own window; the tunnel only forwards to it. The tunnel adds tens of milliseconds, which the show absorbs, and it closes when its window does.

The server prints two URLs: open the first on the laptop, the second
(`?remote=1`) on the phone. Both devices need to be on the same network.

The phone gets presets, sound drive, speed, the macro camera and the one-shot
gestures (seed, random, drain, clear) — the things you reach for mid-show. The
laptop stays authoritative and publishes a state snapshot on every change, so a
phone that joins or reloads mid-show immediately shows what's actually running.

This runs over plain http on your LAN, which is deliberate: a slider should move
the visuals in a couple of milliseconds rather than a couple of hundred through
a datacentre, and the show keeps working when the internet doesn't. The tradeoff
is that a page loaded from the hosted `https://` site can't open a `ws://` socket
to your laptop (mixed content), so remote control means running the show from
`npm run remote`.

## Motion camera (the room in the plate)

The **Motion camera** section (**Settings → Feed → Motion camera**) points a camera at the floor rather than at the screen, and reads it back instead of showing it. Movement in front of the lens becomes movement in the liquid.

- **Room Drive** stirs the lead plate from what the camera sees. An arm swept
  across the room sweeps the dye the same way, about a tenth of a second later.
- **Hands** puts each person on the glass: standing still is a palm pressed on
  the plate (so with **Fingering** up it lifts into spokes when they move on), walking is a puff of air
  the way they are going, and arriving drops dye. The dye is theirs — picked
  from the preset's palette by who they are, so the same dancer stays the same
  colour all set, and a room of six is six colours rather than a wash.
- **On the controls** is the rest of it: how busy the floor is, how many people,
  how spread out, where they are, which way they are going, how light the room
  is and what colour — any of them on any control, as a patch in **Settings → Feed → Patches**,
  with one master depth over the lot, **Room Impact**. A floor filling up can
  open the turbulence; a crowd going still can settle the plate; someone
  crossing left to right can walk the lamp across with them. The *Crowd Plate*
  preset arrives with it on.

The preview in the panel draws what the sensor sees, with the flow it found
over it and a ring round everyone it is holding: a camera in a dark venue is
otherwise aimed by guesswork. `Deadzone` is how much movement counts as
somebody rather than the room breathing, `Smoothing` how long the liquid
remembers a gesture, and `Flip Camera` is for a camera facing the audience.

**Aim it at the floor or the crowd, not at the screen.** A camera that can see
the projection makes the plate drive itself. That settles rather than running
away — the per-cell cap and the solver's damping give it a ceiling, measured
over forty closed-loop seconds at about what one wave of an arm peaks at — but
what it settles into is a plate stirred by nothing in particular.

Frames are read in the page and never leave it. Nothing is recorded, and the
camera stops the moment the panel's switch goes off. Chrome, Edge or Opera; a
click is what lets the browser ask for the camera, and a remembered setting
never prompts on its own.

## A band in the box

The **A band in a box** button, next to Silent, Microphone, Another tab / System audio, DAW, Your file and The plate, plays a synthesised band into
the show and nothing else: a kick on the floor, a snare on two and four, hats, a
bassline and a pad that changes chord, arranged into verses and choruses so the
sequencer and the song-structure work have something shaped like a song. It is
silent — it goes to the analyser, not to the speakers — and it opens no device,
so it needs no permission and asks for nothing. For building a look at a desk,
for demonstrating the show without a stereo, and for rehearsing the sequencer.

Nothing is opened on its own any more, either: where the show listened last is
remembered, and the microphone only comes back if the browser already has
permission, so a reload never puts a prompt over the plate.

## Simulation Engine

The solver is Jos Stam's stable-fluids scheme — diffuse, project, advect,
project — with the extras a liquid light show needs: a Hele-Shaw squeeze-film
term for the plate pressure, a tension between colours only when Hold Apart asks for one, curl-noise
turbulence and a self-regulating dye budget. Two things are worth knowing:

- **Where it runs.** On the GPU, as a chain of WGSL compute passes — there is
  no second path. On `auto` (the default) a governor picks the grid from what
  the GPU's own timestamps say a frame costs: it starts from a guess for the
  hardware, steps down within a couple of seconds if frames are being dropped,
  and climbs one rung at a time when there is sustained room. It also listens to
  the carries: a press so fast that the colour could no longer keep up with its
  liquid at this grid (the substeps' cap) steps the grid down at once, a slow
  plate gives up grid rather than half its step rate where half the rate would
  do that, and it does not climb back into a grid such a press would cap until
  the presses have eased for a while (PLAN 53-2). Settings → Stage →
  Simulation → Fluid Grid pins a size instead, and shows the live grid and
  frame rate. The finest, 1024², solves four times the cells of 512², so it is
  for song renders and still setups rather than a live show at 60 fps (on the
  owner's laptop it held about 14 fps where Auto held 62); the phone leaves it
  out. A browser without WebGPU gets a screen saying so.
- **Advection.** MacCormack advection (a forward and a backward semi-Lagrangian
  pass, corrected and clamped), which is what lets a thin filament of dye
  survive more than a few steps instead of blurring away.
- **The lamp's heat, in watts and seconds.** The projector's light warms the
  plate where the dye takes it (a kilowatt a square metre into the water and
  its two glasses, so a dark pool warms by about 0.06 K a second), and the
  plate loses it to the air and by radiation in real seconds, whatever Speed
  the look runs at. **Heat Decay** is the air over the glass: 0.98 is a
  projector's fan blowing hard (the plate cools in under a minute), 0.99 a
  steady fan (a minute and a half), 0.995 a gentle draught (three minutes),
  0.998 a room's drift and 1 still air (a quarter of an hour). Lower than
  0.98 is more air than any fan, and the dial goes there on purpose. The heat
  thins the water and lifts it on a standing plate, so a look's Heat Decay
  decides how long a warm patch keeps moving (PLAN 38f-3).

### One build, three tiers

The same build serves three situations, and only the assumed headroom differs:

| Tier | How it runs | Ladder |
|---|---|---|
| **Hosted** | chromaglass.web.app | up to 512² at 1.5x pixels — starts low and climbs only if the machine holds it |
| **Local** | `npm run remote` on your own machine | up to 768² at native pixel density, plus the phone remote |
| **Native** | the Mac app (`desktop/`), which opens only on a Home or Pro licence (`desktop/README.md`) | as local |

The tier is detected from where the page was loaded (`localhost`, a private
LAN address or `.local` is local; an Electron/Tauri shell is native), and the
GPU class from the adapter's own description. When the hosted page has had to
step down, it shows a card with the three commands to run the show locally.

For testing, `?sim=auto|<size>`, `?tier=hosted|local|native` and
`?gpu=software|weak|mid|strong` override detection for that page load,
`?warp=N` lifts the solver's catch-up cap (steps per frame) so a slow renderer
still keeps up with wall-clock time, and `?debug` exposes
`window.chromaglassDebug()` with the live solver state and governor.

`?gpufeat=off` (or `?f16=0`, `?subgroups=0`) starts the page without the GPU's half-precision floats or subgroups, which the show otherwise asks for wherever the GPU offers them. The picture is the same either way; it is there to measure the difference and as a way out if a GPU's driver gets one of them wrong. The engine name in `?debug` ends in `+f16 +subgroups` when they were granted.

### Which GPU pass the time is in — `?debug`

On a `?debug` page, Settings → Stage → Simulation shows, under the grid's frame rate, what
the GPU spent on a frame and on which pass, costliest first: the plate, the camera,
the finish, the solver's step, each in milliseconds a frame and as a share of the
whole. The solver's passes run once a step, so they are counted as many times as a
frame takes steps. Add `&stages` to split the solver's step into its own stages
(squeeze, viscosity, the pressure solves, the advection, the dye), which costs a
little and makes the total read slightly high: read the order and the shares. The
numbers are the GPU's own timestamps, so a browser or GPU that gives none says so;
Chrome rounds them to a tenth of a millisecond, which the smoothing averages out.
The desk's Simulation panel shows the same list, and so does the phone's Settings, in the same Stage group.

### What a frame costs on your machine — `?bench`

Open any ChromaGlass URL with **`?bench`** on the end and it measures itself:
it walks the solver down every grid in turn, waits for each to settle, samples
it, and hands back a block of text with a Copy button. It takes about a minute
and puts the grid back where it found it.

```
grid       fps   frame   solver    other  steps/s  speed
256²        52  19.2ms    3.3ms   15.4ms       60    100%
384²        36  27.8ms    7.4ms   15.1ms       60    100%
512²        20  50.0ms   13.2ms   16.4ms       40     67%
```

Two columns are the point. **solver** is one step across every layer; **other**
is the frame minus the solver — the renderer, the readback, React, everything
that does not get cheaper when the grid does. If `other` stays flat while the
grid falls, the grid was never what was costing you.

**speed** is separate and easy to miss. When a solver step costs more than a
frame's budget the loop stops asking for four steps and asks for one, so the
plate advances slower than wall-clock while every frame still arrives on time.
A frame rate cannot show that; at 25% the liquid is moving at a quarter speed
and the show only looks a bit choppy. The engine readout in Settings → Stage →
Simulation prints it too, whenever it is not 100%.

`npm run bench` runs the same sweep from the command line, and
`chromaglassBench()` starts it by hand on a `?debug` page. Nothing is sent
anywhere — the report is text, printed and shown, for you to do what you like
with.

## Controls

| Control | Description |
|---------|-------------|
| Play/Pause | Start or stop the simulation from the desk bar or phone bar |
| Fingers on the glass | On a touch screen (a phone, an iPad, a touch-screen PC, and the touch MacBook Pro in the Mac app), how many fingers land together says what the hand does: **one** the selected tool, **two** fingertips in the liquid (Finger), **three** a breath on it (Blow), **four** a flat hand pressing the cover glass (Press), **five** grab the dish, so turning the hand turns it and sliding the hand tips it that way, level again when you let go. The fingers are counted 70 ms after the first lands; a finger that joins a hand already down is one more hand of the same tool, so a held Magnet joined by a second finger is two magnets. On the closeup two fingers are the camera (spread to zoom, move together to aim); three and four still blow and press. On Play, one finger still reads itself (tap drops, drag streaks, hold presses) and a pair whose span opens or closes squeezes the cover glass. On an iPad, four- and five-finger swipes and pinches belong to iPadOS until its own gestures are turned off (the iPad's Settings app, under Multitasking & Gestures); on the Mac, in the Touch pane of System Settings |
| Microphone / Another tab / Your file | Pick audio input in the Sound panel (or `Settings → Feed → Sound`) |
| Randomise / Random look | **`Randomise`** (on the **Recipe** panel, phone Motion / Play / Draw screens, and the remote) rolls a random setting combination; **`Random look`** (on the phone's Looks sheet) picks a random shipped look, taking moiré sheets off unless picked for the moiré pack |
| Ben-Day Dots | Settings → Look → Light Show Look (also MIDI, the desks, the remote, and the phone's Looks sheet while a look prints): the finished plate printed as a comic, in flat red, yellow and blue inks with a black outline and the pale washes as even dots; 0 by default, and only Roy, 1963 turns it up |
| Turing Print | Settings → Chemistry → Reactions (also MIDI, the desks, the remote, and the phone's Looks sheet while a look runs the reaction, with Pattern and Pattern Width): starch in the dish, so the reaction prints as the blue-black starch–iodine complex in step with the pattern, black on the lamp, instead of laying colour the flow carries off. 0 by default; the Turing Print look turns it to 1. **Print Drift** (`turingDrift`, 0 by default, on the same sheet, MIDI, the desks, the remote and the phone) slides the feed and kill across the plate on a 40 to 90 second clock, so the maze keeps rearranging instead of settling; the Turing Print look sets it to 0.7 |
| Moiré Sheets | Settings → Look → Moiré Sheets (also MIDI for the ink, Turn and Spin, and the phone's Looks sheet), the moiré pack: two printed transparencies on the stage, one under the glass and one on the cover, as a liquid light crew stacks them on the overhead. The light goes through both, and two line patterns multiplied beat into fringes far larger than their lines: Turn the upper sheet a few degrees, Spin it, Slide it, or change its Scale against the lower. Ten designs: Lines, Rings, Spokes, Spiral, Dot Screen, Waves, Quasicrystal (five-fold, never repeats), Colour Inks (fringes in colour), Song Groove (a record's groove the pack's look wiggles with the bass) and Zoom Grid (the fringes spiral in for ever). **Flip** lays the upper sheet face down, which crosses two spoke or spiral sheets into diamonds and flowers. **Gap** is each sheet's distance from the liquid in mm: the lens blurs the fine lines, and the lower sheet, seen through the liquid, is bent by every drop and shows it magnified in the fringes. **Curl** is the designs' shape dial. 0 ink by default; the seven looks in the look menu's Moiré pack group (Moiré Star, Moiré Waves, Moiré Ripple, Quasicrystal Garden, Colour Press, Song Groove, Zoom Tunnel) turn it on, on the lamp. Included in Pro and an add-on for Home ($15 once: Account → Moiré pack, or Get it in the section; the pack is added to your Home licence and reaches your other devices when you sign in); anyone can try it for a minute |
| Lamp Ground | Settings → Look → Lamp & Light (also MIDI, the desks, the remote, and the phone's Looks sheet): what the dye is seen on. 0, as every look ships, the dye glows on black; 1, the lamp under the dish shines up through it (Beer–Lambert), so clear liquid is the lamp's white, a gel or LED ring under the glass passes through the dye, and dense dye deepens and then goes dark. Between 0 and 1 it is a fade of light: halfway is half of each picture's light, which reads brighter in the middle than a fade of screen values did (PLAN 38p). The mixer's levels, its rows and the beams above the glass add and fade light the same way. Not in the photograph, which has its own paper |
| Side Light | Settings → Look → Lamp & Light (also MIDI, the desks and the phone's remote): a second lamp raking in low from one side over the glow, as macro films of liquid light the dish. It lights the pigment, the glasses' slopes and any glitter, brightest on the side nearest it and falling off across the plate by the inverse square. 0, as every look ships, is no lamp; the black ground stays black |
| Side Colour, Side Angle | Settings → Look → Lamp & Light, under Side Light while it is up: the side lamp's hue (amber by default; red, rose or magenta over a blue glow is the classic pair) and which side of the plate it stands on, in degrees round the stage |
| Dark Field | Settings → Look → Lamp & Light (also MIDI, the desks' lamp pins and the phone's remote): the projector's lamp moved from the bulb in the middle to a ring of light outside the lens, the way macro photographers light foam and bubbles. Level liquid and air send that light past the lens and go black; only where the liquid bends it, at a bubble's curved wall, along a foam's films and at their corners, at an oil drop's rim or a front of thick dye, does it reach the wall and glow. 0, as every look ships, is the bulb (bright field): the look as before. It works on everything the liquid bends, so it is strongest on looks with oil, air or a strong dye index, and a plain dye wash goes nearly black (PLAN 47b). |
| Ring Colour, Inner Hue, Outer Hue | Under Dark Field while it is up: coloured gels in the ring (Rheinberg's light). **Ring Colour** 0 is white light, 1 deep gels. A gentle curve turns in only the ring's inner part and takes the **Inner Hue** (330, pink, by default); a steep one reaches the outer part too and takes the **Outer Hue** (205, blue). So a bubble wears a pink ring inside a blue one, and a foam's films are pink where they swell and blue on their steep sides, the pink-and-blue foam of the macro films. |
| Foam Optics | Settings → Look, under Dark Field (also MIDI and the phone's remote): the foam drawn as a macro lens photographs soap foam, from the foam's own surface rather than shaded. Each cell is a bubble domed by its gas's pressure, a clear film over the lamp's azure ground; the ring light round the lens comes back off each dome as a small circle where the dome's slope mirrors it, and the film tints what it mirrors by its thickness. The borders are liquid: their curved tops bend the light coming up through them into the ring's two gels (Foam Light's are azure and a deeper blue), and their steep feet send none up, so each border is a thin double line with a dark edge. The lens is a macro lens at 1:1, which takes light from a cone of about 1/16 radian, so only a narrow band near each border's level middle lights; the foam a layer down (Layers at 2) is seen by the same lens through the clear domes, so its walls draw as thin lines too (PLAN 47b-16). 0 leaves the plate as it was; Foam Light ships at 1 (PLAN 47b-12). |
| Foam Border | While Foam Optics is up: how thick the liquid between the bubbles is, as the borders' radius, 0 a dry foam with hairline borders to 1 a wet one with wide glassy borders and rounder bubbles (6% of the plate's width). |
| Back Depth | Under Dark Field while it is up, on a look with two plates (Foam Light lays its own): the back plate as the next layer of liquid down, 0 level with the front to 1 at 75 mm below. Its borders bend the ring's light into the lens just as the front's do, so they glow through the front's black cells; the lens is focused on the front, so the deeper layer is drawn soft by the projector lens's own defocus at that depth (the same law as the Focus knobs: the lamp's image as the blur). Rack **Focus A** Down by the same depth and the back comes sharp while the front goes soft, a rack between layers (PLAN 47b-11). |
| Polarisers | Settings → Look → Lamp & Light (also MIDI, the desks' lamp pins and the phone's remote): a polarising sheet under the plate and another, the analyser, at the projector's head. The liquid between them is birefringent where its flow stretches it (a soap or polymer solution's flow birefringence), so it lights in the Michel-Levy chart's bands, greys and straw through orange, red-purple, blue and green into paler orders, brightest along shear and round anything the flow parts round, and goes plain again as it slows. Crossed (the default), a still plate is dark. The colours want white light: on a lamp ground with clear or pale liquid it is the chart; on dye glowing on black the bands are in the dye's own colour. 0 takes the sheets out: the look as it was. |
| Analyser, Quarter Wave, Birefringence | Under Polarisers while it is up. **Analyser**: the top sheet's turn, 90 crossed (dark field), 0 parallel (white field and the complementary colours); sweeping it swings every band to its opposite. **Quarter Wave**: quarter-wave plates with the sheets, at 1 (default) the bands have no dark lines through them; turned down, dark pinwheel arms appear where the flow lines up with a sheet, as in polarised photographs of moulded dishes. **Birefringence**: how strongly the stretch turns the light, low for greys and straw, higher to climb the orders (PLAN 31p-1). |
| Glow, Glow Shear, Glow Recharge | Settings → Look → Film Stock, under Soap Film (also MIDI, the desks, the remote, and the phone's Sound sheet): the water's bioluminescence. **Glow** (0 off, as every look ships; to 2) fills the plate's water with plankton that flash blue where the flow shears it, as a wake glows in a bay at night: a finger, a pour or a cord that stirs draws a blue trail along its own path and nowhere else, and still water stays dark. The light is the liquid's own, added to the plate's: it shows best where the plate is dark (the bare water between the dyes, black at Lamp Ground 0 as every look ships) and is faint over bright dye and on the lamp. **Glow Shear** (5 to 200 per second, 30 by default, seawater's measured threshold) is how hard the water must be sheared before it lights: higher needs a faster stroke, lower lights at a drift. **Glow Recharge** (0.5 to 60 seconds, 8 by default) is how long a spent cell takes to refill: a second stroke down the same path within it glows less, and a path stroked again and again tires, then comes back. The music plays it through the cords that move the water (Settings → Feed → Patches): a hit that stirs hard lights a wake, a quiet passage lets the water recharge. With the dish on the shaker (**Shaker** and **Shake**), the standing waves light it too: the waves' own strain fires the plankton under them, so the lattice glows in its pattern when the shake passes the water's threshold, and with Music Shake on the bass the sea lights on the bass notes and tires on a long one. The **Night Sea** look is built for it. |
| Dish Stress | Under Polarisers while it is up: the moulded plastic dish's own frozen stress between the sheets, in series with the liquid (PLAN 31p-3). Coloured rings round the plate's middle, tightening toward the moulding gate there, and a thin pale rim at the dish's wall. With Quarter Wave at 0 its dark cross lies along the sheets and the rings light on the diagonals, as in polarised photographs of petri dishes. Where the liquid flows its own stretch adds to the dish's along the hoop and takes from it across, so the rings shift colour with the flow. 0 (default) is no dish stress: the look as before. |
| Glitter | Settings → Look → Film Stock (also MIDI, the desks and the phone's remote): fine flakes suspended in the liquid, riding the flow at their own depth in the gap, tumbling as it shears them and slowly settling. Each flashes where a lamp meets its mirror angle (the side lamp, or Light Play's softbox in the closeup), and shows as a dark speck on the lamp ground. Up close the lens draws them: blurred to discs away from focus, stars when stopped down. 0, as every look ships, is none |
| Lens Stop | Settings → Look → Film Stock, under Glitter while it is up: the lens's aperture, f/1.4 to f/22. Wide open the depth of field is thin and specks out of focus become large soft discs (round, like a wide-open lens); stopped down more is sharp, the discs turn small and six-sided, and the brightest glints grow six-pointed diffraction stars from the iris's blades. Projector Focus sets which depth in the gap is sharp |
| Hold Apart | Settings → Chemistry → Oil & Soap (also MIDI, the desks, the remote and the phone's settings sheet): how hard two colours hold apart (PLAN 18d-6). **0, as every look ships, is real**: two dyes in the same water are one liquid, so they mix as dyes do (the dye's own slow diffusion and the flow folding one into the other) and where they overlap each takes its own light out, band by band. Turned up, the dial scales the stress a steep change of composition carries inside one liquid (Korteweg's), up to a cooking oil's tension against water at 1 across a full step of dye: an edge between two colours pulls itself short, so pools round, streaks draw back and colours keep to bodies, and an edge that has blurred holds less than a sharp one. A straight edge does not move at any setting. It replaces **Polarity** and **Blob Surface Tension**, which together sized a push between unlike colours that was on in every look; a saved look that carries them opens with Hold Apart at 0. `npm run forces` (line 6). |
| Heat | Settings → Look → Lamp & Light (also MIDI, the desks, the remote, and the phone's Looks sheet): how much of the projector lamp's heat reaches the glass dish (PLAN 36e). The visible share warms where the dye is dark and the infrared warms the water across the lamp's hot spot; a finger held on the plate blocks the cooling fan's air under the hand so the superheated spot nucleates vapour bubbles that push the liquid aside and condense when the hand lifts. 0 in every look and never moved by Evolve or Randomise |
| Two Projectors | Settings → Stage → Plates & LED, under Layers (also MIDI, the desks, the remote, and the phone's Looks sheet): each plate has its own overhead projector aimed at the screen, so its clear parts throw its lamp onto the screen and wash the other plate's colour, and where both are dyed the colours add. Off by default, when the back plate is a second glass dish in the same projector; Fillmore East, 1969 turns it on. Once the wall is two projectors (this on, a back plate, a lamp ground and the back row on its own blend), a Go or a new song's look leaves it so: the look's own Two Projectors, layers and lamp ground wait until you change them, while everything else about the look, how it is drawn included, comes in (PLAN 51c-7) |
| Bubbles | Settings → Look → Light Show Look (also MIDI, the desks' Recipe strip and the phone's settings sheet): how much trapped air the plate carries. Air is trapped where a second glass closes over the liquid, so only the looks that are that sandwich lay it (Lava Pop, Oil & Water, Clock Glass, Splodascope, and the moiré looks over them, at 0.2); every other look lays none, and Randomise rolls it about one look in five. Turn it up in any look to add air (PLAN 33q-4) |
| Bubble Melt | Settings → Look → Light Show Look, under Bubbles (also MIDI, the desks, a patch and the phone's settings sheet): how fast the bubbles' air dissolves into the liquid. Off is nature's rate, where a pocket of air between two glasses stays for years; up, the same Henry's-law dissolving with air's diffusivity scaled from a million to a hundred billion times nature, so the small bubbles melt first and each goes faster as it shrinks. Very gentle at the bottom (a 2 mm bubble thins over about 25 minutes), about two and a half minutes at a quarter, 9 s at the middle, half a second at three quarters, and at the top even the straw's biggest go at once and the plate holds no air. With bubbles that leave by melting, a look's Bubbles count makes new ones as fast as old ones go |
| Frame Sway | Settings → Look → Light Show Look, under Bubble Melt (Plate Rock is in Tilt & Rock now) (also MIDI, the desks, the remote and the phone's settings sheet): how far the music may move the frame itself rather than the liquid. Up, Plate Rock's cover glass slides on its film and drags the whole picture with each kick, the lamp follows the rock, and a kaleidoscope turns and breathes on the beat. 0 in every look and never turned on by a look, a patch, Evolve or Randomise: only a hand. Plate Rock's tilt, which moves the heavier colour, plays at 0 |
| Projector Focus | Settings → Look → Light Show Look, under Edge Relief (also MIDI, the desks, a sequence's stages, the remote and the phone's Looks sheet): the projector lens's focal plane across the liquid layer (PLAN 18e). At its 0.5 rest the liquid is in focus and its lenses move no light. Moved away, the wall is a plane Δz past the liquid and every ray of the lamp lands where the liquid bent it, traced through the oil's real surface height (PLAN 31s-1, 31s-2): a drop gathers its light into a bright core, and further off crosses it into a bright rim with a dark band beside it, as on an overhead projector; turned the other way a drop throws its light outward. A ray bent past the projector lens's aperture (an oil body's steep meniscus) reaches no wall, so a drop's edge stays a dark line at any Focus. The lamp's own size softens the lines the further off focus. Boundary Contrast doubles the throw |
| Dye Index Boost | Settings → Look → Light Show Look, under Projector Focus (also MIDI, the desks, the remote and the phone's Looks sheet): how much the dye bends light, as a multiple of its measured refractive index (PLAN 38u-10). ×1 is real dye in water, too faint to see; turned up, every dye edge gains a dark rim in focus and, out of focus, bright and dark Becke lines, which Projector Focus moves |
| Crisp Edges | Settings → Look → Light Show Look, after Edge Relief (also MIDI, the desks and the phone's Looks sheet), 0 to 1, default 0: the rim between the oil and the water drawn one pixel wide, as a real dish shows it, instead of the solver's few-pixel band. Each pixel in the band is read at the pure liquid on its own side, so the colours stay unmixed up to the line. Classic sets it to 1 (PLAN 38w-15; `npm run classicdish`) |
| Tip pad | The Tools panel, beside Magnet and Spin; the top of Settings → Motion → Tilt & Rock; the phone's Motion sheet (hidden while the phone's Tilt is on): the dish from above, with a dot. Drag the dot toward an edge and that edge goes down, so the liquid runs there; let go and the dish lies back as it was, and the liquid sloshes back past the middle. The arrow keys do the same while it has focus. It moves Gravity and Tilt Direction while held and puts them back on letting go, and a first grab with Slosh off turns Slosh to half. |
| Shaker, Shake, Second Tone, Second Shake, Music Shake, Music Pitch | Settings → Motion → Tilt & Rock, under Plate Rock (also MIDI, the desks, the remote and the phone's Sound sheet): the dish sat on a speaker. Shaker is the speaker's frequency in Hz (Off at 0, every look until it is turned on; 10 to 150 Hz, and 1 to 9 plays as 10, the lowest the plate's square holds a few cells of); while it is on, Shake is how hard it shakes the dish, as its peak acceleration in g (0 to 2), Music Shake (the phone's Sound sheet; on the desk, bass onto Shake in Patches) is the depth of a cord from the music's bass onto Shake, and **Music Pitch** (the phone's Sound sheet; on the desk, Hits → Pitch onto Shaker in Patches) routes the ear's sub-bin pitch onto Shaker so low bass notes shake broad cells and high notes fine lace. **Second Tone** (0 off, 10 to 150 Hz) and **Second Shake** (0 to 2 g) add a second frequency to the speaker: when both tones pass the water's threshold, their two rings of Faraday waves lock through three-wave triads into quasi-crystal rosettes (for example 40 Hz with Second Tone near 97 Hz for 12-fold stars). Under the water's threshold (about 0.1 g at 40 Hz, half a g at 150) nothing shows; past it the water stands up in Faraday waves, a lattice at half the speaker's frequency whose cells are the water's own wavelength (36 mm at 10 Hz, 11 mm at 40, 4 mm at 150): big under a low Shaker, fine under a high one. The pattern grows over a second or two as the shake rises and rings down as it falls, and the lamp's light through the wavy surface draws it on the wall (the crests a little dimmer, the troughs brighter, the steepest slopes dark). Drawn as a camera locked to the waves sees them, so it holds still rather than flickering at the waves' own rate. **Rock** (0 to 2 Hz) slips that strobe off the waves, so the crests and troughs trade places that many times a second, smoothly, without a flicker. The pattern also rides the liquid's flow (a swirl carries it), and at a hard shake (several times the threshold) it grows past where it can stand, breaks up and moves for some seconds, then re-forms as a new pattern; for motion that lasts, use Rock or stir the liquid. **Strength** (1 to 8, the phone's Wave strength) is how far past the dye the projector's lens is focused: 1 is real water, higher bends the same waves' light harder, so a bass pulse reads on the wall. `npm run faraday` holds it to the physics. |
| Slosh | Settings → Motion → Tilt & Rock, beside Tilt Direction (also MIDI, the desks, the remote and the phone's Motion sheet): how far a tilt sloshes the liquid. 0, the plate as it was; up, tipping the plate one way and then the other sends the liquid across it, piles it on the low side and sends a wave back off the rim, so the colour mixes. Only the tilt moves it (the Tip pad, Gravity and Tilt Direction, the phone's tilt), not the sound directly, and the frame does not move. |
| Tilt Left/Right, Tilt Up/Down | Settings → Motion → Tilt & Rock, under Slosh (also MIDI, the desks, the remote and the phone's Motion sheet): a hand tipping the flat plate on the projector, from −1 to 1 with the middle level. Near the middle a knob is as fine as the remote's tilt; two thirds of the way out it is the remote's full tip, and the rest goes past it, to about 29 degrees at the end, as far as Plate Rock's strongest kick tips the plate (PLAN 18a-13n). Learn them on two knobs: up on Left/Right dips the right edge, up on Up/Down the top edge, and on a thin gap heavy colour slides down the tip while light oil rises the other way; with Slosh up the dish slops as it tips. The plate follows the knob eased, over about a third of a second, so a quick twist does not knock the liquid, and right stays the screen's right on a look whose dish turns. Unlike Gravity the plate stays flat and is not stood up as a bottle. Added to the remote's tilt; never moved by the sound or Evolve (PLAN 18a-13m). |
| Clear Film | Settings → Chemistry → Oil & Soap (also MIDI, the desks, the remote, and the phone's Dye sheet): a clear oil film laid over the plate, that thick, which tears into a lace of holes by its own physics (thin parts and specks of dust first, and wherever Alcohol or Soap is dropped; Oil thickens it). It leaves the dye and ferrofluid underneath and narrows the dyed water path under the film: on Lamp Ground it lets more light through and shows white with the colour in the holes; on a black ground (where there is no lamp behind the dish), thinning the water path dims an un-dyed film, so raise **Film Dye** or switch on **Lamp Ground** to see the lace. 0 in every look |
| Film Dye | Beside Clear Film while there is a film (the desk, the remote, MIDI, and the phone's Dye sheet), with a colour swatch: an oil-soluble dye dissolved in the clear film. The lamp is filtered by it over the film's own thickness (Beer–Lambert), so the lace takes the colour where the film is whole, deeper and more saturated where it is thick, while the holes show the water's colour. The swatch is the colour the lace takes at the dial's middle on a film thin enough to tear; Spectral Optics shifts a deep film's hue as a deep glass of dye does. On Lamp Ground 0 the dye is painted as the water's is. 0 in every look |
| Pouring past the edge | The dish is wider than the picture: past each edge of the screen there is more of it, out of sight. With a tool that pours (Drop, Pour, Spray, Splat, Streak), the outer edge of the screen reaches onto it: the closer to the edge you press, the farther past it the liquid lands, up to about a centimetre of the dish beyond the picture at the very edge. Hold a pour there and the liquid it adds pushes its way into view and keeps coming while you hold; drag inward and the pour follows you onto the picture. The rest of the screen pours under your finger as always. It works with the mouse, a finger on the phone and the remote's pad, and not in the closeup or with the layers spread into dishes (`npm run edgepour`) |
| Drop tool | Click/tap to add colored dye — and with soap, milk, silicone, glycerine or a reagent selected, to change what that part of the plate does |
| Blow tool | Drag to blow across the surface: the breath runs on ahead of the pointer the way you dragged (a jet about a palm long) and keeps that direction while you hold. Press without moving to blow one round bubble through a straw, which grows while you hold. Wind lays no bubbles. **Amount** is how hard you blow |
| Magnet tool | Picking it changes nothing on the plate; hold it and a pool of ferrofluid comes with the hand, stands into spikes over the magnet and follows a drag; let go and the magnet stays there. **Size** (the options chip beside Magnet's Amount slider, tap it twice on the phone, or Settings → Chemistry → Ferrofluid → Magnet Size; MIDI-learnable) makes it a coin to a palm: the same field over it, reaching further |
| Press tool | Hold to press the top glass: the film thins under the hand and the dye spreads out in a ring; let go and, with **Fingering** up, the ring lifts into radial fingers |
| Spin tool | Drag round the middle of the plate to turn the dish under your hand: let go and it coasts, hold still and it stops. The liquid follows the glass as a real liquid does, water seconds behind, oil at once, heavy dye flung out and oil drawn in (N on the desks; on the phone, a finger or two round the middle) |
| Vortex Rings | **On hold, not in the app (PLAN 56-1k).** When it returns: the Vortex Rings look (any look may turn it on from Settings → Motion → Tilt & Rock → Vortex Rings, which is MIDI-learnable; the phone's Sound sheet and the remote reach its dials while it is on): two smoke rings fired head on through the water, drawn in three dimensions over the plate. Each grows as it meets the other, its core is drawn thin and spins faster, and its light rises with the spin (**Spin Light**); where a core crosses the plate its dye is painted into the water, so the plate shows the slice. **Edge** races the stretching against the water's thickness: low, the cores widen faster than they are drawn out and the rings dim as they meet; high, they spin up about three times before they touch. **Ring Speed** fires them harder (the bass adds to the next pair's), **Collision Angle** tips them so they meet off axis, **Ring Dye A/B** colour them. **Fire** fires a pair now (also a MIDI pad, Fire Rings); the kick fires one whenever none is running, and an idle look fires its own after a moment unless **Hold** is on. After the cores touch the rings fade (the model cannot follow them cutting and re-joining) |
| Rings tool | **On hold, not in the app (PLAN 56-1k).** When it returns: fires a smoke ring into the liquid: its slice through the middle, two cores of opposite spin that carry each other straight ahead, with the bottle's colour rolled up in them (R on the desks; Rings on the phone's dock; on the remote pad, tap or flick and it fires as the finger lifts; a MIDI pad set to Rings fires as it is struck and while held). A tap fires one in toward the middle, a held hand one every third of a second the way it is moving; the Amount is the ring's size and speed. How far it goes is the liquid's: about a tenth of the plate in water (Thickness 0), a puff where it lands in a thick liquid, because the glass drags its spin down in the gap's drag time. Two rings fired at each other swap partners and leave sideways |
| Auto Spin, Spin Rate, Beats a Turn | Settings → Motion → Plate Spin (also MIDI, the desks, a sequence's stages, the phone's Motion sheet, and the remote without Beats a Turn): Off, Rate (rev/min, its sign the way round) or Tempo (a turn every so many beats, held on the beat). **Reverse Spin** flips the Rate; a pad can be Reverse Spin or Auto Spin: Next |
| Macro zoom | The closeup's one control, 1× (the whole plate) to 16×: the **Macro Zoom** slider (Settings → Look → Macro Closeup, or on the plate/desk), + and − (or = and _), the wheel over the plate once in, or the microscope button on a phone; + from the plate comes in gently, − down to 1× is the plate again |
| Dish Spread / Oil Beads / Plate Cells | Settings → Look → Show: each layer its own dish on a black screen; a field of dark-rimmed oil droplets (the dial is how much oil: merging beads grow rather than being replaced), which **Drops** (0 by default) turns into drops of colour that press flat against each other, gather droplets round the big ones and keep a swallowed drop visible for a while; a fine cell network in the dish core. The Fillmore East, 1969 preset uses all three |
| Microphone / Another tab / Your file / A band in a box | Where the show listens, in **Sound** (`Settings → Feed → Sound`): microphone, tab or system audio, a music file played here, the live plate, or the silent synthesised band |
| Dimmer / Blackout | Settings → Play → Master (and the desk header): the house lights for the plate; **B** fades to black and back, as does the Blackout button on the phone or from a controller |
| Desk brightness | Settings → Play → Master (and Command Palette / MIDI learn): dims the desk and phone controls from 100% down to 25% for a dark room without dimming the plate |
| Record | On the plate bar (`R`, or `Record a take` in `⌘K`): the show to a `.webm` or `.mp4` file, music included (plus sliders beside it for frame, quality and takes) |
| Layer buttons | Switch between the two fluid plates (`1` / `2` on the plate bar) |
| Wall / Preview | On the plate bar (`Wall \| Preview`): **Wall** drives the projector directly; **Preview** lets you load and tune a look on the desk before sending it to the wall (`⌘⏎`) |
| Drain | Rinse the active layer clean |
| Evolve | Automated dye drops and air blows driven by the music; the **Evolve Speed** dial under it sets how often, from a drop every second or so to a frenzy. When nothing is heard (no music, or a song ended about a minute ago), Evolve minds the dish the way a light-show artist does: it tops the colour up with the dropper as it thins (a lava lamp gets fresh wax instead), and about every half minute makes one move by hand, a few drops of fresh colour (a patch blotted first where the dish is full), a drop of activator on Chemical Clock, a heat gun held under a standing plate's floor, or a slow tip of a flat dish that it sets back down. The first sound heard takes the dish back. The same on the phone, where Evolve is the same switch |
| Keep it full | For a plate left running: when the dish runs below the amount its look is made with, the dropper tops it up, a real drop of the look's own bottles in its own colours where the dish has gone pale, a few seconds apart, until it reads full, and changes nothing else. Beside Evolve on the desk, under Evolve Speed on the settings sheet, and **Keep full** on the phone's Motion sheet (**Full** on the phone remote). It stays on when the look changes |
| Sequence | Open the **Sequence** tab (`Songs` and `Sequences`): pick a sequence, play, pause, skip stages, or edit and save your own |
| Pacing | Settings → Motion → Automation, beside Surge (also MIDI, the desks, and the phone while a sequence runs): a running sequence plays each stage as a scene, with swells opened by a pour, press or dye change, rests, and from ½ a fade to near-black at the stage's end. Each stage's **Ending** can override that. 0 is the plate as it was |
| Press the Whole Glass | Settings → Look → Show, under Beat Squeeze (the settings sheet, on the phone too): each kick bears on the whole cover glass, one rigid piece pressed down over 0.15 s and let back up over a third of a second along the same path, as a 1960s projectionist's hand pressed the clock glass, instead of a fingertip on the rhythm sheet. The liquid squeezes out across the picture and draws back on every kick, so the whole picture breathes with the beat; the water shears against the oil, so cells stretch and meet. Coming back up the way it went down, it brings the liquid back where it was: the old glass kick came up a different way and pumped the oil to the rim. On in Lava Pop; Bass Drop's kick presses the glass this way too (its Frame Sway). Off, the kick is the sheet |
| Accent the One | Settings → Look → Show, under Beat Squeeze (also MIDI, the desks, a sequence's stages, the remote, and the phone's Sound sheet): each kick's squeeze and rock weighed by its place in the bar, the one hardest, three lighter, two, four and the offbeat let go. Counted from the music as it plays; until the bar is known, and at 0, every kick alike |
| Follow the Song | Settings → Motion → Automation, under Pacing (also MIDI, the desks, a sequence's stages, the remote while a sequence runs, and the phone's Sound sheet): a paced sequence's big move lands on the song's drop, and its swells wait through builds and breakdowns. Rides on Pacing. 0 is the sequence as planned. The phone's Motion sheet starts Light Show Night |
| Phone remote | Presets, drive, speed, macro, gestures and song titles from `?remote=1` on another device |
| Projectionist pad | On the phone or iPad: drag to blow air, tap to drop dye, pick a dye colour, pick which plate the device works, stream the device's tilt into the plate, or give the pad the whole screen. A pen's pressure sets how much dye, its tilt which way the air goes |
| MIDI | Turn a MIDI controller on, load a factory map (APC mini mk2, APC40 mkII, nanoKONTROL2, Launchpad, Launch Control XL), assign from a picture of the controller that doubles as a printable cheat sheet, or teach yours with MIDI learn; soft takeover, endless encoders, LED feedback; maps saved as `.chromaglass-midi.json` |
| Game controller | Sticks move a cursor and blow, triggers drop dye, shoulders cycle the dye, d-pad steps presets and plates, face buttons are the one-shots |
| Motion camera | Settings → Feed → Motion camera: a camera on the floor stirs the plate, people become hands carrying their own dye, and (in Settings → Feed → Patches) any feature of the room can ride any control |
| A band in a box | A synthesised band played silently into the show — no microphone, no permission |
| Wall | Settings → Stage → Wall: second screen, rear-projection flip, corner pin, edge masks, output grade — the load-in, none of it saved into a look; Flash Limit's one switch is in Master (Wall shows its state) |
| Video | The Video panel on the desk (the **Video** dot in the top bar opens it beside the plate), and Settings → Feed → Video: a film projector fed by a video file, the camera or another window. Under the sources is the row of the input on the plate (the camera or window while one is on, else the video file loaded, here or by Pour a video… on the Dyes panel or A video as dye on the phone), with a small live picture of what is coming in, what it is doing in words, where it shows (**Plate**, over the plate through the dye; **Lamp**; **LED ring**, one lit at a time, the lit one pressed again undoes it) and **Pour** (into the dish as dye, each frame laid in and its motion stirring the liquid: a file, the camera or a window alike; Stop ends only the pour, and taking a camera off ends its pour too). **LED ring** puts the video on the spinning LED platform under the dish: the picture turns round the plate's centre at LED Rotation Speed (Lamp & Light) and lights the glass from below; MIDI-learnable as Video on LED Ring. On the ring the video takes the LED row's place and blend in the mixer (a LED row moved above the glass comes back under it), so the Video row's own arrows and blend do nothing until the video is back on Plate or Lamp. Lamp makes the video the lamp under the dish, as a light panel or a tablet under the glass: its light comes up through the liquid, the dye filters it as it does any lamp's, and drops, oil and poured liquids bend the picture under them like lenses; the plate goes onto the lamp ground with it, by Film Mix. It is the video's row moved under the front plate in the mixer, so the mixer's arrows move it too. Video Zoom, Across and Up frame it on the plate (1 fills it, below 1 shows the whole frame smaller; Fit puts it back); Film Mix and Film Key for how it shows; Film Drive to let it move the liquid, read from the video or, with none on, from the video pouring. No demo videos ship: bring your own |
| Mixer | Perform → Rides → Mixer, Settings → Play → Mixer, the phone's Mix sheet and the remote: the LED ring, the gel wheel, the lumia, both plates, the video and the logo in one stack you reorder, each with Level, Brightness, Contrast, Saturation and Hue, and every row but the front plate a Blend (Own, Screen, Add, Multiply, Key); six MIDI pads (Mixer: Raise …) walk a source up the stack and six more (Mixer: Next Blend, …) step a row's blend; each row's Fade button, and seven pads (Mixer: Fade In/Out, …), take it out over its Fade time (bars, in its Grade drawer; 0 is a cut) and back to where it was |
| Projectors | The top of the Mixer (so the Perform desk's Mixer, Settings → Play → Mixer, the phone's Mix sheet and the remote; every control MIDI-learnable): the overhead projectors on the wall as a light show's rig has them (PLAN 51a). **Lamp** (A, and B with Two Projectors and a back plate) is the lamp's variac: 100% is the lamp's rated voltage, and pulled down it dims as a real tungsten lamp does, the light as the voltage to the 3.4 and the colour temperature to the 0.42, so at 75% it gives 38% of the light at 2840 K and goes amber, and past 100% (to 133%, 160 V on a 120 V lamp) it overdrives, brighter and cooler. **Shutter** (Open, Shut) is a vane over the lens: it closes in 80 ms and dims the whole picture evenly, as a card at the lens does; learned to a fader it holds part way. **A/B Crossfade** (with Two Projectors) fades the wall from projector A to B linear in light, so the middle is no brighter than the ends, each at half at the centre (where Two Projectors always sat); the two projectors' light adds in linear light. **Focus** (A, and B with Two Projectors) is the projector head's rack (PLAN 51b): sharp at the middle, either way the head racked up or down, so the picture spreads into soft light the shape of the lamp's filament (a short bar, a little longer across than down, as an overhead's soft edges are) and keeps its brightness, a cell becoming a glow. Its first half each way is a real overhead's rack, about 75 mm, which softens edges by up to 2.3% of the frame; past it the knob ramps on to a melt of about a tenth of the frame. With two projectors one layer can go soft while the other stays sharp. **Focus Dissolve** (under them, PLAN 51c) hides a look change behind a rack, as a projectionist swaps a dish behind a melt: at 0 a Go fades as it always has; turned up, every Go with a fade racks the projectors it changes out and back over the fade time (still at both ends, widest at the middle), and the look changes over the middle half, where the blur is widest, its switches flipping at the widest point. Halfway is a real head's full rack; past it the dial ramps on to a glow a quarter of the frame across. A Go to the back plate racks projector B alone while A holds sharp (with Two Projectors). A cut stays a cut. **Decks** (the button beside the A/B Crossfade, PLAN 51c-2) plays the two projectors as a DJ plays two decks: lit, every Go with a fade goes to the darker projector. Its dish (the look's liquid and colours: what a plate owns) changes while it is dark, over the first quarter of the fade; the crossfade glides the light over to it through the middle half, starting and stopping as a hand does; the rest of the look (the lamp's ground, the glass, how the plates are drawn, which shows on both) changes over that same middle half; and with Focus Dissolve up the lit projector racks out as it fades while the dark one comes up as a glow and racks in. The next Go goes back the other way. A Go when both are half lit waits a quarter of the fade for the one it goes to to melt. Touch the crossfader during the glide and it is yours again. A deck Go never changes what makes the two decks (Two Projectors, the layers, the lamp ground, the LED platform under the glass, the back row's blend, the plates' levels), so a look's own lamp ground and LED do not land in a deck show: the lamps are the projectors'. A rig control, not a look's: changing look leaves these where they are |
| Patches | Settings → Feed → Patches: the patch bay — any feature of the room, the film, the sound or a shape onto any control, on every plate or one — and the four masters over it |
| Tempo | Settings → Feed → Sound: MIDI clock from the desk, four taps, or a typed bpm, instead of working it out from the microphone |
| Labyrinth / Maze Detail | Settings → Chemistry → Ferrofluid, at the foot: Labyrinth is the field coil under the dish. Under about 0.47 the ferrofluid stays in pools; above it the pools finger out into a maze whose stripes are wide near the bottom and narrow fast as the field rises (the magnetic Bond number: at 0.58 about a quarter of the plate apart, at 1 a twenty-fourth, where Magnet Garden and Ferro Paint sit), and the music swings it about where it is set. Maze Detail makes its fingers up to three times finer still, as fine as the grid holds: on the hosted site's 512² it stops at about 0.6, and a local 1024² run reaches the full range (on the phone while a maze is up) |
| Pushes Dye | Settings → Chemistry → Ferrofluid, under Phase Edge: the black pushes the colour aside where it grows and packs it along its edges; at 0 it is drawn over still dye (on the phone while there is ferrofluid) |
| Oil Tension | Settings → Chemistry → Oil & Soap: oil and silicone poured on the plate pull into drops that round up and merge, as oil does on water; at 0 they spread as any other liquid. At 1 it is the poured oil's own tension against water, each bottle its own (sunflower 27 mN/m, silicone 37; a plate of both takes their mean by what each covers); between the glasses a drop rounds at h²σ/12μ, slower in a thicker liquid. The oil keeps its edge against the water at a pace set in real seconds, so a drop behaves the same at 30, 60 or 120 steps a second (PLAN 53-3) |
| Oil Bodies | Settings → Chemistry → Oil & Soap, under Oil Tension: the oil and the water each keep their own colour, so oil drops round up, merge and are dragged as bodies of their own colour; at 0 one dye blends across every edge (on the phone while there is oil) |
| Film Hold | Settings → Chemistry → Oil & Soap, under Oil Bodies: the water film between two drops of oil pushes back as it thins (the disjoining pressure soap gives a film), so drops crowd edge to edge and sit inside one another without merging, until a press harder than the film holds breaks it; at 0 two drops merge the moment their edges meet. Needs Oil Tension (on the phone while there is oil). The Splodascope and Foam Cells looks are built on it |
| Meniscus | Settings → Chemistry → Oil & Soap, under Film Hold (also MIDI and the phone's remote): each drop's edge drawn as the curved wall it really is between the glasses. A drop the glass does not wet (oil in water, air in soap water) meets each glass tangentially, so its edge is a half round half the gap wide; at 0, as every look but Foam Light ships, the edge stands upright. At 1 the light bends across the whole wall, so a foam's borders become two curved glass lenses back to back with a clear core, and an oil drop's rim is a soft lens, not a line. Best under Dark Field; Foam Light is built on it (PLAN 47b-7). |
| Satellites | Settings → Chemistry → Oil & Soap, under Meniscus (also MIDI and the phone's remote): the tiny air bubbles a real foam holds in its borders, under half a millimetre to nearly one and a half across. Each rests against the top glass, is pushed out of the cells by surface tension (so it sits in the water between them and is shoved ahead of a cell that moves), rolls along with the flow (the small ones lag) and slowly dissolves into the cell it presses on, the smallest in about eleven minutes. Each is drawn as the lens a sphere of air is: under Dark Field a lit disc brightest in a ring near half its radius, a dark band and a bright rim; in bright field a clear middle with a black ring. 0, as every look but Foam Light ships, holds none (PLAN 47b-8; `npm run satellites`). |
| Oil Weight | Settings → Chemistry → Oil & Soap, under Film Hold: how heavy the oil is against the water when cold, from −1 (far lighter: it floats up a standing plate) to 1 (heavier: it sinks). The default, −0.05, is the light mineral oil every oil look had. An oil heavier than the water is a lamp's wax: every oil swells with heat more than water, so on a standing plate (Gravity) the lamp's heat lifts a heavy oil off the floor and it sinks again as it cools. Acts only where gravity is in the plate. Needs Oil Tension (on the phone while there is oil). The Lava Lamp look is built on it |
| Oil Thickness | Settings → Chemistry → Oil & Soap, under Oil Weight: how thick the oil itself is, on the same scale as Thickness (0 is 1 mm²/s, 1 is 1000). The default, 0.566 (50 mm²/s), is the light mineral oil every oil look had. A drop in the gap rides the water's flow at 2/(1+λ) of its speed, λ the oil's viscosity over the water's, so a thin oil is carried along and sinks or rises freely, where a thick one lags and drags. The Lava Lamp's wax is molten paraffin, about 9 mm²/s (0.32). Needs Oil Tension (on the phone while there is oil) |
| Soap Breakdown | Settings → Chemistry → Oil & Soap, under Soap Bursts (also MIDI, the desks, the remote while Soap Bursts is on, and the phone's Dye sheet with Soap picked): how fast soap on the plate is taken up by the oil's interface or washed through the trough, shown as a half-life (`ln(2)/k`, from `1.9h` at `0.01` down to `10s` at `1`). `0` (`Off`, the default on every look) keeps all soap on the plate as a closed dish does; turning it up lets a long show keep bursting |
| Alcohol Bursts | Settings → Chemistry → Oil & Soap, under Soap Breakdown (also MIDI, the desks, the remote, and the phone's Dye sheet with Alcohol picked): on a thin gap, alcohol (and an ouzo's) lowers the surface tension where it lands as a real ethanol–water mixture does, so the surface streams away from it carrying the colour, the way a drop of spirit bursts on water; and it evaporates, slowly in a still room (about seventy minutes to lose half from 2 mm of water) and about fifty times faster under a held Blow. `1` is real alcohol, `2` twice its pull, `0` (the default on every look) off: alcohol then only thins the liquid, as before |
| Thin Gap / Thickness | Settings → Chemistry → Squish Plate, under Depth Drag: the liquid between the glasses moves as a thin layer does, not at a clamped speed. A push lasts as long as the gap and the liquid say (Thickness, from water to glycerine: seconds to nothing), a press pushes out the liquid it displaces across the dish's open rim and draws it back when the glass lifts, and a tight gap carries less than an open one. On in every look (the owner's pick, 2026-10-03), and in looks saved before it; a switch on MIDI, the desks, the phone's Press Amount and the remote (Thickness on the remote while it is on). `?set=thinGap=0` brings back the old plate |
| Liquid / Cover Weight | Settings → Chemistry → Squish Plate, under Thickness: how much liquid is under the cover glass (mL, 62.8 fills it at 2 mm) and how heavy the glass is (g, 157 is a 2 mm float glass). The gap is their result: the glass floats at the liquid's volume over its area while the meniscus pinned at its edge holds it (2σ sinθ/h); a heavier glass, a press, or more liquid than the edge holds sinks it by Stefan's law, in about 50 ms for water and a second for a thick liquid, and the extra goes into a bead at the rim and then over it. Turning Liquid up pours liquid in at the rim and the glass rises; down wicks it off. Pours add to the plate's own running total. Every reader of the gap follows it. On MIDI, the desks and the phone's remote (PLAN 38r-5) |
| Dry Time | Settings → Chemistry → Squish Plate, under Cover Weight (also MIDI, the desks, the remote and the phone's Dye sheet, `0` to `120 s`, default `0` Off): how quickly the clear carrier liquid evaporates to bare dry glass (`OPL = 1.0 · h` vs `1.333 · h` wet) while pigment stays behind and oil stops spreading; pouring aqueous liquid re-wets the spot (PLAN RM-F) |
| Show | Settings → Look → Show: hue journey, beat squeeze, background loop, round dish, fingering |
| Lamp & Light | Settings → Look → Lamp & Light: lamp ground, light play, lamp motion, hot-spot, second lamp, side light (with its colour and angle), iridescence, then the other machines — lumia, chemistry, gel wheel, lamp warmth (6500 K down to a 3200 K halogen), exposure |
| Moiré Sheets | Settings → Look → Moiré Sheets: the lower and upper sheet, ink, turn, spin, slide, scale, lines, gap, curl (the moiré pack) |
| Light | Settings → Look → Film Stock and Lens, above Lens; on the phone and MIDI too, 0 to 1, default 0. At 0 it is Classic, the picture every look was made with, cut flat at the lamp's white. Above 0 it is Physical: light brighter than the lamp (a glint, the thin film's sheen, the side lamp on a wall of dye) goes through the lens pass, the camera's bloom and the film stock uncut, and one filmic curve at the end rolls it off, so what is brighter than the lamp keeps its shape and colour and goes to white, as in a photograph. A screen that is not HDR can only show such light by putting the lamp's own white under its own, and the dial is how far: just above 0 the lamp's white stays at the top and a highlight only keeps its hue; at 1 the lamp's white is shown at 224 of 255 and the levels above hold everything up to eight lamps. The body of a look, under the curve's knee, is the same picture at every setting (`npm run hdr`; `npm run lightlooks` draws every look both ways). Milk Marbling, Cyberpunk Neon, Soapy Mess and Crowd Plate open at 1, because in the app more than 4% of their frame burnt out flat at 0 (most of Milk Marbling's dish) and none of it at 1; every other look opens at 0 (`LOOKS_AB=lightModel npm run looks` measures any look both ways, PLAN 52-2a) |
| Rays | In development (PLAN 52-13v): Settings → Look → Film Stock and Lens, under Light, shown only in the native Mac app (and on the phone only while it is on); MIDI too, 0 to 4, default 0 (Off). The native Mac app only, on a Mac whose GPU traces rays (Apple silicon from the M3), with View → Projector Drawn by Metal and the wall open. Above Off the app draws that projector by rays from the solver's own state, in place of the plate shader's picture: each bubble is the sphere it is, its dome a soap film that mirrors the lamp over the dish, its wall under the waterline bending the lamp under it, the dye coloured by Beer's law through the liquid's depth. Still, Low, High and Max are the tracer's tiers, cheapest first: Still averages frames and suits a slow plate, Low to Max add the MetalFX denoiser and more paths and bounces. The rays show the whole dish from above, whatever the plate's zoom (PLAN 52-13l). Everywhere else, and at Off, nothing changes (PLAN 52-13d; `npm run raytrace`) |
| Rays Lamp | Under Rays, while Rays is above Off; on the phone and MIDI too, 0 to 2, default 0. 0 bright field: a lamp under the dish fills the lens, so level liquid is the lamp's white and a bubble, a lens that spreads light, reads dark with a bright core. 1 dark field: that lamp moved to a ring outside what the lens sees, so level liquid is black and only light a bubble or a slope bends reaches the wall, as bright rims and a foam's double-line borders; a wash of dye on level liquid bends nothing, so its colour is lost. 2 dark field under gels, azure under the dish and rose over it (PLAN 52-13d) |
| HDR screens | Automatic, no control. On a screen that reports HDR (an XDR MacBook Pro, an HDR monitor or television), and not on a phone or in a projector's window, the wall is drawn in a half-float, extended-range Display P3 canvas, and with Light above 0 the finish keeps the lamp's white at the screen's white and shows the highlights above it, up to two stops (`chromaglassDebug().webgpu.screen` says what was chosen and why). Chosen by what the screen reports, not by whether the browser accepts the canvas. While anything copies the picture (a recording, the Live Show, a TV, NDI Out, a projector window, a projector's corner pin) the wall is finished as on any other screen, so the copy keeps the same shoulder. `?screen=sdr` turns it off, `?screen=hdr` forces it. Every other screen draws exactly what it did (`npm run hdrscreen`, `npm run screenrange`; PLAN 52-3) |
| Film Stock / Lens | Settings → Look → Film Stock and Lens: light show or photograph, paper colours, lens, **Lens Type** (`lensType`, default Classic overhead / today's camera bit for bit; the projector's Fast, Dome fisheye, Vintage singlet and Prism attachment change the projected show and the camera's Standard 50 mm, Macro 1:1, Petzval swirl, Anamorphic 2× and Tilt-shift change Photograph and the close-up, each only where its glass sits (PLAN 31f-2, 31f-3; `npm run lenstypes`); on the Lens desk panel, Settings → Look → Lens, the phone's Looks sheet, the remote, MIDI-learnable via CC/encoder or the `Lens Type: Next` pad action, and saved in presets) and its dials (**f-number** `lensFNumber` where Nominal uses the lens's own stop, **Distortion** `lensDistortion`, **Dispersion** `lensDispersion`, and **Prism Turn** `prismAngle` for multi-facet prisms; PLAN 31f-4), **Your lenses** (Pro, PLAN 31f-5: the Lens Designer under the Lens Type buttons, and on the phone under its Lens Type, starts from any built-in and changes its focal length, f-number, angle mapping, distortion k1/k2, fall-off, blade count, anamorphic squeeze, Petzval radius, glass Abbe number and the prism's facets, apex and index, each change live on the plate; Save puts it on the shelf, Load reads a `*.lenses.json` (`"format": "chromaglass.lenses"`), Save all writes one; a missing number is Classic overhead's and one out of range is held to its range; an own lens is chosen from "Your lenses" in every Lens Type picker, travels inside presets and set lists and in the show kit, and any tier can play one it was given; `npm run lensfile`), focus, aperture, bloom, chromatic aberration, refraction, micro-droplets, thin film, film physics (the rainbow to a real soap film's colours, for Thin Film and the bubbles' Iridescence; on the phone while a film is up), Soap Film (a real soap film in a frame over the plate: it drains under gravity, swirls in the air over it, which the plate's flow stirs and the film's own plumes spin up, its big swirls running while its small patches crawl, goes black from the top and is drawn again, and its colours are its own thickness seen in reflection; the look Soap Film is it), Drain Rate (the film's clock: how fast it drains, swirls and is drawn again), Film Angle (the angle it is seen from: leaning it moves every band to a thicker film) and Frame Tilt (how the frame is held: 90 hangs it and gravity drains it into level bands, toward 0 it lies flat and keeps its marbled swirls; the look holds it at 12); all four on the phone too; Tank (a tank of water seen through its side in place of the dish from above, as Davy Evans' *Gravity L1* films one: heavy dye falls from a nozzle at the surface, thins to a thread as gravity speeds it, lands and runs along the floor; the slider is the dye's glow, 0 is the dish), and while it is up Feed (how fast the nozzle feeds dye, cm/s), Dye Weight % (how much heavier than water the dye is: heavier falls faster and finer), Nozzle (where it sits across the top; a finger held on the plate, or a hold on the phone's pad, carries it there), Drain (how much of the water fed in leaves through the floor; at none the dye pools and fills the tank) and Glow Hue (the dye's colour); all on the phone and MIDI too, and Feed, Dye Weight, Nozzle and Glow Hue can take a cord; Glitter (flakes in the liquid) and its Lens Stop |
| All settings | Every section, on a rail grouped Play, Pour, Feed, Motion, Chemistry, Look and Stage (the panel browser and the phone's Settings use the same seven), one section at a time. **All settings…** sits in the bottom status bar (and `⌘,` opens it); `⌘K` also jumps to any section or setting ("motion camera", "wall", "patches", "keystone", "film mix"). The search box finds a section by what it is *about* — "camera", "people" and "crowd" all reach Motion camera — or by the name on any of its controls |
| About / Guide | Open via `⌘K` → **Guide** (or **More › Guide** on a phone) for the manual (getting started, a reference for every group of controls, how they interact, and a history of the project); pressing **`?`** on the keyboard opens the Keyboard Shortcuts sheet |
| Clean screen | Hide every overlay and the cursor for a projected show via `⌘K` → **Clean screen** (or the eye button on the phone bar); **Esc** (or a finger held still on a touch screen) brings them back. Also on the phone remote |
| Look menu / Looks panel | **Look ▾** at the top left of the desk and the **Looks** panel list built-in looks grouped Light show / Photograph / Closeup / Moiré pack, with *Yours* at the top; **Save** (`⌘S`) / **Save as…** writes the look to your library and `.chromaglass-preset.json`, **Load file** reads one back |
| Sequence files | On the **Sequence** tab (`Sequences`), **Save file** writes the selected sequence to a `.chromaglass-sequence.json` file (with any of your presets it uses); **Load file** reads one in |
| Second display / Wall | Open the show window on a projector on HDMI via `⌘K` → **Send the show to a window** or **Settings → Stage → Wall → Second Screen** (which watches for a projector cable and opens fullscreen on the second display — one render, at the projector's resolution, every stroke on the wall in the same frame). Network display (`?cast=true&key=…`) and TV at home (`/tv?key=…`) mirror the show over the LAN |
| All settings… | In the bottom status bar of the desk: opens Settings on a rail of named sections rather than one long scroll |
| MIDI dot | The status dot in the top-right bar opens the controller panel — lit when one is connected |

## Judging it by numbers

Ten harnesses, so a change to any of this is judged the same way every time
rather than by watching a plate and forming an impression. Every push to main
runs them before anything reaches the live site (`.github/workflows/checks.yml`).

| | |
|---|---|
| `npm run detail` | How much structure a frame carries, and at what scale — the plate against filmed liquid |
| `npm run liquids` | Soap, milk, silicone and glycerine, each measured on the thing it is for — and first that an empty plate is left completely alone |
| `npm run desk` | That changing the look never cuts the plate to black in front of a room: a real fade through the real blend, watched for a sag below both ends |
| `npm run panel` | That every control the settings panel draws can be put on a desk, that every row on its rail has a section behind it, and that the words people search for reach the section that answers them |
| `npm run plate` | What is on every preset's plate: that its dyes, injection styles and liquids all name things that exist, and an audit of which presets use which liquid |
| `npm run scene` | The room sensor: painted rooms through the real analysis, a closed feedback loop, a person who walks in and stops — and the mapping fold, where the room and the film ride one list of mappings between them |
| `npm run music` | The ear: level traces through the real calibration into the boundary detector, and synthetic songs through the real matcher |
| `npm run wall` | The projector: which pixels the flip, the corner pin and the masks leave black, and how many times a second the whole screen is allowed to change |
| `npm run qa` | The app itself — it builds, serves, and walks a browser through a show night, watching the console |
| `npm run layout` | The show night's layout checks on their own, with no GPU: every control fits, reads and is not painted over at six widths, and the mode switch stays put. About twenty seconds after the build |
| | Both browser harnesses render the plate at a fraction of the window (`?dpr=`), because with no GPU the browser spends three of four cores shading fragments and every step queues behind it. Everything they assert is resolution-independent. `QA_DPR=1` / `WALL_DPR=1` run them at full size |
| `npm run shots` | Pictures of the plate, for the README. Run it on a machine with a real GPU: it says which engine drew them |

`qa` needs a Chromium; it looks for one at `/opt/pw-browsers/chromium` and takes
`PW_CHROMIUM` for anywhere else. `npm run qa -- --head` watches it happen.

**Before a push, `npm run quick`.** It runs the checks your change reaches, side by
side: it reads the list CI runs (`scripts/checks.json`), works out what each check
reads, and picks the ones whose files you changed; `npm run quick -- --dry` says which
and why. `npm run check` runs every check that needs no GPU (Measure's list, from the
same file) the same way. Both report every failure rather than the first, run a red
one again alone, and leave what reads the app's frames to the macOS job, saying so.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** for dev/build
- **Tailwind CSS v4** for UI styling
- **Framer Motion** (via `motion/react`) for UI animations
- **simplex-noise** for coherent noise fields
- **Web Audio API** for real-time FFT analysis (1024-point)
- **WebGPU** for the whole picture: the fluid solve as compute passes, and the compositor, camera, post chain and projector as WGSL render passes. A browser without WebGPU is told so plainly rather than given a lesser show — it needs Chrome or Edge on the desktop, Safari 26, or Firefox on Windows

## Project Structure

```
src/
  App.tsx                  # Main app shell, audio source management, UI overlay
  types.ts                 # TypeScript interfaces and default settings
  constants.ts             # Shared color palettes, audio utilities
  presets.ts               # 33 built-in visualizer presets
  hooks/
    useAudioAnalyzer.ts        # Web Audio FFT hook (bass/mid/treble/energy/timbre/complexity)
    useMusicIntelligence.ts    # Orchestrates identification, song maps, lyrics, evolution
    useRemoteLink.ts           # WebSocket link, either end, with reconnect
    useMidi.ts                 # Web MIDI: devices, bindings, learn, soft takeover, LED feedback
    useGamepad.ts              # Gamepad API: cursor, blow, drop, press, buttons
    useRecorder.ts             # MediaRecorder: the canvas and the music to a video file
    useWakeLock.ts             # Nothing dims, sleeps or screensaves while a show is running
  lib/
    musicTypes.ts              # Music intelligence interfaces
    musicDb.ts                 # IndexedDB persistence (song maps, track evolution)
    evolution.ts               # ISRC-seeded visual identity + per-listen evolution
    outputConfig.ts            # The projector and the wall: flip, corner pin, masks, grade — per machine, never in a preset
    outputPass.ts              # The last pass before the light: the corner-pin warp, the blanking and the grade
    frameProbe.ts              # What the frame that just went to the wall actually looked like
    flashGuard.ts              # Three flashes a second, and no more
    tempo.ts                   # MIDI clock, tap and a typed bpm, for when the microphone is not the best source
    timecode.ts                # MIDI timecode: the desk's position, so the sequence follows the running order
    modulators.ts              # LFOs on the bar and fired envelopes, as patch-bay sources
    bubbles.ts                 # Trapped-air bubbles: ride the flow, merge, pop; drawn as lenses
    beads.ts                   # Oil beads: hundreds of dark-rimmed droplets, drawn from a mask texture
    beadPack.ts                # The beads as a list (walls, tiles) for the plate to draw their mask from on the GPU
    chemistry.ts               # Gray-Scott reaction-diffusion: patterns that grow on the plate and deposit dye
    governor.ts                # Frame-time governor: walks the quality ladder
    platform.ts                # Tier (hosted/local/native), GPU class, quality ladders
    macroCamera.ts             # Macro closeup: bead detection, tracking, whip cuts
    audioCalibration.ts        # Room calibration: adaptive floor/ceiling per feature
    remoteProtocol.ts          # Phone-remote message types and socket URL
    midi.ts                    # MIDI messages, bindings, factory maps, pad colours, map files
    controllerSurface.ts       # Where every control sits on a controller's face, and what it sends
    songMap.ts                 # Listen recorder, offline analysis orchestration
    songMapWorker.ts           # Web Worker: FFT, chroma, segmentation, pitch tracking
  (archive/song-id/: automatic song identification, retired 2026-11-27)
    lyrics.ts                  # LRCLIB fetch, LRC parsing, word-triggers, sentiment
  components/
    LiquidVisualizer.tsx       # the plate's own state, the show's frame loop, and the stage
    SettingsPanel.tsx          # The settings sheet's shells: rail, search, Stage sheet, desk panel
    settings/                  # Its sections, one component each, by the rail's groups
    TrackPanel.tsx             # Now playing, evolution, listen history/replay
    LyricsOverlay.tsx          # Kinetic typography lyric overlay
  components/
    RemoteControl.tsx          # The phone and tablet control surface
    MidiPanel.tsx              # MIDI: devices, factory maps, learn, bindings, files
    ControllerSurface.tsx      # The controller drawn to scale: assign by touching, and the cheat sheet
    RunLocallyCard.tsx         # Hosted-build nudge to run the show locally
    OutputPanel.tsx            # Setup's Wall panel: drag the corners square, pull the masks in, grade for the room
server/
  remote-server.js             # LAN static server + control relay + OSC in + Art-Net (npm run remote)
  artnet.js                    # Art-Net packet and patch: the plate's colour out to the rig, a desk's faders in
public/
  manifest.webmanifest         # PWA manifest: installable, standalone window
  sw.js                        # Service worker: light cache, never the relay
```

## Updating everything at once

From the clone on the machine that runs the show:

```bash
npm run show
```

That pulls main, installs, builds, and starts the show server in the same window (Ctrl+C stops it). It does not publish, because pushes to `main` already deploy themselves — so a show-night run has nothing to re-publish, and no way to put a local working tree over what was released.

`npm run ship` is the same thing with a deploy in the middle, for publishing from this machine when something has to be live that isn't on `main` yet. The pieces are also separate: `npm run update` (pull, install, build), `npm run deploy` (publish the build), `npm run remote` (the show server).

## Feedback

Settings → Feedback (the last row of the rail; on a phone, More → Feedback, or the end of
the Settings strip; or "Send feedback" in the command palette) sends a note to
support@chromaglass.art and keeps it in the feedback database. Pick what it is about,
write it, and Send. Two switches, both on and both yours to turn off before sending, add
the app's recent log with this look's settings, and a picture of the plate; "See what is
sent" shows exactly what will leave. Passwords, licence keys, stream keys and sign-in
tokens are taken out of the log first. Signed in, the answer comes to your account's
address; otherwise type one if you would like an answer.

On a build with no feedback service (`VITE_FEEDBACK_URL` unset), Send opens your mail
app with the note in it instead, without the log. Setting the service up, and reading
what has come in: `wrangler.feedback.toml`.

## Deploying

Pushes to `main` are typechecked, built and published to Firebase Hosting by
`.github/workflows/deploy.yml`. It authenticates with the repository secret
`FIREBASE_SERVICE_ACCOUNT`, a service-account JSON key with the **Firebase
Hosting Admin** role on the `chromaglass` project (Firebase console → Project
settings → Service accounts → Generate new private key) — already set, and
recreated the same way if the key is ever rotated. (`VITE_FINGERPRINT_PROXY_URL`, which turned on automatic song
identification, does nothing since that was retired on 2026-11-27.)

A run that cannot find the secret fails rather than passing without publishing,
so a green check on `main` means the site moved.

Deploying by hand authenticates as you (`npx firebase-tools login`, once) rather
than with that key, and lands on the same live channel: last write wins, and the
workflow's concurrency guard cannot see it coming. It also publishes whatever is
in the working tree, uncommitted work included, leaving no record of what went
up — so prefer letting `main` do it. Firebase console → Hosting → Release
history → **Rollback** undoes a release that shouldn't have happened.

To deploy by hand instead:

```bash
npm run build
npx firebase deploy --only hosting
```

## Licence

**[Business Source License 1.1](../LICENSE)**, converting automatically to Apache 2.0
on 2030-09-19.

In plain terms: **performing with it is free, selling it is not.** Run it,
modify it, play a show with it, charge for that show, sell the footage a plate
renders — none of that needs permission. What the licence reserves is offering
ChromaGlass itself, or a derivative, to other people as a product: as software,
as a hosted service, or on a box.

Versions **1.2.0 and earlier were MIT**, and that grant is permanent for anyone
who has them. See [LICENSE-HISTORY.md](../LICENSE-HISTORY.md) for what applies to
what, and why this line rather than the usual non-commercial one.
