---
name: watch
description: Watch a video (a YouTube or other link, a phone recording of a real show, or a take from the app's Record button) as contact sheets, a slit-scan timeline, motion/colour/sound numbers, a design read (palette, colourfulness, edges, form scale, flow lines, symmetry, composition), a physics read (flow speed, turning, spreading, carried vs fading in place, lifetime, detail spectrum) and the techniques used. Use when the user sends any video or animation link or file as a reference, asks what we can learn from one, asks how the app's output moves or looks, or wants our visuals judged against a reference. ChromaGlass's layer on reelreader's public judging skill (reelreader/skill/SKILL.md), which it reads first.
---

# Watch: a video as pictures and numbers

Claude reads images, not video. `npm run watch` turns a clip into the pictures
and numbers that carry what a liquid light show is made of: how it moves, how
that changes over the piece, whether it moves with the music, what it is made
of (colour, form, light, composition), what is physically happening, and how
it was made. The owner asked (2026-11-12) to be able to point Claude at any
video or animation and get meaningful feedback, with a physics read and the
techniques used, and to judge our own visuals the same way.

## Read the public skill first

The tool is **reelreader** (PLAN 47p), an npm package made in its own public repository
(jstevoh/reelreader) and pinned in our package.json; it has a judging skill of its own,
installed with it: `node_modules/reelreader/skills/reelreader/SKILL.md`. Read it before this page,
every time. It holds what any judge needs and this page no longer repeats: the **honesty
rules** (evidence on every claim, Footage and Read as first, one take is one take, the
numbers miss faults, the card is not a score, the image budget, the content read's limits,
liquid or general is a measurement, rights), the **reading order**, the **content read**
(shots, subjects, setting), the **lenses** (anyone, editor, colourist, VJ or liquid artist:
for our plate, always the VJ lens with the liquid read), comparing two films, the helper
agent and the words guide (`node_modules/reelreader/skills/reelreader/watch-words.md`), the **test set** with known
answers (`node_modules/reelreader/skills/reelreader/testset/`, held by reelreader's own tests) and how to build an **eval
set** from ratings (`node_modules/reelreader/skills/reelreader/evals.md`).

The card says what is broken or dull; it cannot say what is amazing. Whether one version beats
another, or beats a real show, is asked with blind pairs: `npm run duel`, and the process and
goals in `docs/amazing.md`.

This page is ChromaGlass's layer on top: the owner's links and the Mac route, our takes and
the app's own output, the solver's terms and PLAN items in an account, the real shows and the
reference library, our faults, the checks that film the app, and the settings map. Nothing
here goes into the public package. A change the tool itself needs (a new measure, a misread)
is a pull request to jstevoh/reelreader and a release there, then a bump of the pin here;
never a patch to `node_modules`.

```sh
npm run watch -- <file or URL> --out <scratchpad>/<name>
npm run watch -- clip.webm --out … --from 30 --to 90 --frames 36 --at 41.5,62
npm run watch -- room.mkv --out … --crop 0.52,0.10,0.22,0.40   # only the projection (disables autocrop)
npm run watch -- clip.mkv --out … --no-autocrop                # skip letterbox/pillarbox autocrop
npm run watch -- our-take.webm --out … --vs <scratchpad>/<reference>   # ours against it
npm run watch -- our-take.webm --out … --vs <reference> --settings s.json # include current setting values in ## Settings to try
npm run watch -- --before A --after B --out <scratchpad>/<name>       # what changed between two films
npm run watch -- film.mkv --out … --keep <name> --note "why"   # into the reference library
npm run watch -- our-take.webm --out … --vs <name>   # against a kept reference, no fetch
npm run watch -- --refs         # the library, with each reference's numbers
npm run watch -- our-take.webm --out … --liquid   # the liquid read whatever the footage shows (a drained, frozen or cut take of the app)
npm run watch -- --selftest     # synthetic clips, frames and flows with known answers
npm run watchcard               # footage robustness, report card & gap settings check
```

## The routine for a link the owner sends

1. **Fetch it.** In a cloud session try `npm run watch -- <URL>` once. If
   YouTube refuses (it always does to cloud addresses), the error prints the
   exact one-line command for the owner's Mac. Run it there with Desktop
   Commander's `start_process` (no Remote Control needed; it downloads into
   `~/chromaglass-films/watch/<name>/`, a folder threads may stage from), then
   `device_stage_files` the `source.mkv` and `source.info.json` and watch the
   staged `source.mkv`. The info file is what gives the techniques section the
   page's description, tags, chapters and links. (The Mac, its folder and the
   reference library come from `reelreader.config.json` at the repository's root; `docs/watch.md` is
   the tool's README.) Vimeo wants a login from
   anyone now and its copies are DRM-locked: ask for a screen recording.
2. **Look at the first sheet, then crop.** If the camera shows the room (a
   tutorial, a gig from the floor), find the projection or the plate on a
   sheet and run again with `--crop x,y,w,h` (fractions), or the design read
   measures the room. A circular projection inside a square crop reads some
   symmetry from the mask; say so.
3. **Check the Read as line first.** The physics read, Techniques, the Report card,
   the wet show's words and Settings to try come only with a liquid read (PLAN 47p-3,
   `reelreader/scripts/watchmode.mjs`): one take, its own motion, coloured light on a dark ground.
   A real show or an app take reads liquid by itself; an app take that is drained,
   frozen or cut reads general, so pass `--liquid` for any take of the app and any
   liquid reference that reads general (and say so). Anything else reads general, with a
   Motion section in place of Physics.
4. **Read** the timeline, the sheets, then the summary's **Footage** section (cropped
   letterbox/pillarbox bars, masked still sharp overlays, excluded title-card spans,
   global camera pan share, and compression softness flags — or `clean`), **Overall** section (the whole
   film's arc and feel in one paragraph: whether it builds, settles, swells or holds, its
   Laban character, where its strongest moment and longest rest fall, how the light and
   colour drift, whether it goes with the music, and the look in a line), **Report card**
   section (the seven canons calibrated against real shows — Unity, Complexity, Intensity, Arc,
   Surprise, Music fit, Restraint — plus verdict and Spearman ratings agreement when `ratings.json`
   is present), then its **In words** section
   (every word with the number that chose it, its source in `node_modules/reelreader/skills/reelreader/watch-words.md`,
   and `(may vary from take to take)` on unsteady measures), followed by the Design,
   Physics and Techniques sections. Take `--at` stills of what matters.
   With `--vs`, a **Reference in words** section, **Report card (side by side)** table,
   and **Settings to try** section (physical controls listed ahead of post grades, with
   current values when `--settings` is supplied) appear beside the gaps.
   For a before/after pair, run `--before A --after B --out <dir>` to write
   `diff.md` (changes ranked in just-noticeable steps and what held, a **Near an
   edge** note for words that differ while their measure moved under a step, a **How
   it felt** section with both Overall paragraphs and how the arc changed, plus both
   "In words" reads), `diff-timeline.png` and `pairs.png`.
5. **Scan the pages.** Open the links the Techniques section lists
   (WebFetch), the maker's site and gear lists, for what they say they used.
   Where nothing says, the "Guessed from the footage" lines are a start: check
   each against the stills, keep what holds.
6. **Compare with ours.** Film or find the closest look of ours (the owner's
   Mac has takes under `~/chromaglass-films/presets-*/clips/`, `npm run film`
   makes more, the Record button makes one; which app to film in is
   `docs/filming.md`) and watch it with `--vs` pointing at the reference's out folder. The gaps come ranked, biggest first.
7. **Write the account**: what happens; the design critique (palette and
   harmony, light, edges, scale and form, composition); the physics (what
   phenomenon makes each thing seen: immiscible drops and surface tension,
   diffusion, shear, buoyancy, refraction at a meniscus); the techniques;
   and, against ours, the two or three changes that would close the biggest
   gaps, each named in the solver's terms (physics first: never a shader trick
   for what the solver should produce) and as a PLAN item where it is new.

It prints a summary (also `summary.md`) and writes:

| File | What it is for |
|---|---|
| `timeline.png` | **Read first.** The centre column of every sample side by side (time runs right; a streak's slope is its speed), a motion strip, a loudness strip, red lines at cuts and a dim red band under each dissolve. The shape of the whole clip in one picture. |
| `sheet-N.png` | Frames at even intervals plus every cut (a dissolve at its middle, labelled DISSOLVE), time-stamped, each sheet inside 1568 px so nothing is downscaled. |
| `still-*.png` | Full-resolution frames at the `--at` times, for the close look once the sheets say where. |
| `stats.tsv` | Per sample: brightness, near-black fraction, blown fraction, saturation, motion, loudness. |
| `palette.png` | The clip's six main colours, each as wide as its share. |
| `report.html` | All of the above on one self-contained page for a person (best moment, timeline, read, words, numbers, sheets). **Attach it when showing the owner a watch**: it opens on a phone. `--no-report` skips it. |
| `best.mp4`, `best.png` | The strongest 12 s and frame (most motion, colour, lit area and loudness by rank, no title card, one shot when it can be; `reelreader/scripts/watchreport.mjs`). The moment to show, or to drop into a judging page. |
| `design.json` | The design, physics, and `footage` reads (autocrop, overlays, title spans, camera share, blockiness, cutoff, `reliable` flags), plus `shape`, `overall`, `card` for `--vs`. |
| `diff.md`, `diff-timeline.png`, `pairs.png` | Written by `--before A --after B`: `# What changed` (ranked steps, what held, near an edge, how it felt, both "In words" reads), stacked timelines, and matched-time frame pairs beside `before/` and `after/`. |

The summary also names the dominant hues, the motion median and 90th
percentile, and **motion vs loudness**: the correlation, and the lag at which
it peaks. That is a measurement, not a verdict. A slow pour under a drone can
be right and score zero; a plate that is meant to hit on the beat and scores
zero is not.

And **the shape** over minutes, in the units the footage study measured real
shows in (`shape()` in `reelreader/scripts/watch.mjs` defines each): swells a minute and
their gap, rise, decay and height; the share of time the plate is calm; how
long motion stays like itself; near black at the 5th and 95th percentile; hues
a frame; composition changes a minute; and motion vs loudness over 1, 5, 10
and 20 s windows. For scale, at `--rate 4`: the Joshua Light Show film reads
3.1 swells a minute, calm 42%, 2 hues, 9.8 changes a minute; the Dregs (2023)
2.0, 23%, 3, 8.7, with r −0.13 at 1 s; a 2016 show in a bar 2.0, 20%, with r
0.22 at 1 s rising to 0.39 at 20 s. Real shows do not follow the beat.

**Cuts and dissolves.** A hard cut is one sample that changes far more than
the samples around it. A dissolve spreads that change over a second, so it
is found another way (`reelreader/scripts/watchcuts.mjs`, 47w-2): a run of raised
change whose ends differ by a cut's worth, whose every frame is a mix of its
two ends, and whose new picture the old take never showed. A pour, a dye
body spreading and a lamp dimming and coming back are each turned down by
their own step (the self-test's clip G). Each dissolve counts as one cut, at
its middle, and its samples are left out of the motion and physics reads. On
the Joshua Light Show film it found 12 dissolves in ten minutes, each a
superimposition of two loops on the sheets.

## The reference library

The references the owner likes are kept once, outside the public repo, in
`/mnt/project-files/references/<name>/` (a cloud thread; on the Mac,
`~/chromaglass-films/references`; `$CHROMAGLASS_REFERENCES` overrides):
`design.json`, `summary.md`, the timeline, the first sheet, the palette and
a `ref.json` saying where it came from and why it was kept. `--keep <name>`
puts a watched clip there, `--vs <name>` compares a take with it without
fetching again, and `--refs` lists them. A look's retune can be held to its
reference's numbers this way. `reelreader/scripts/watchrefs.mjs` has the rules.

Kept so far: `jls-liquid-loops-1969` and `bar-the-dip-2016` (the two real
shows) and `lll-melt-your-face-1` (Liquid Light Lab's own look: a dish
camera through a video mirror and colouriser, so not a real-show row).

A crop is decoded 320 pixels wide. A thin strip (a screen filmed from the
crowd) leaves too few rows for the flow read's blocks. Under 64 rows (a
crop less than a fifth as tall as it is wide) the physics section says "the
flow read needs a taller crop" and reads only lifetime and spectrum: crop a
squarer piece of the screen (47v-6).

## The design, physics and techniques sections

Definitions, with why each measure and what its bands mean, are at the top of
`reelreader/scripts/watchdesign.mjs` and `reelreader/scripts/watchphysics.mjs`. In short:

- **Design:** palette (k-means, hex and share); colourfulness (Hasler and
  Süsstrunk: 33 moderate, 59 quite, 82 highly, 109 extremely); hue harmony
  (the two strongest hues' angle, spread, warm share); light (luminance,
  percentiles, RMS contrast); edge width (% of the frame's width: crisp under
  0.4, soft over 1); form scale (correlation length); flow lines (structure
  tensor coherence: blobs near 0, combed filaments over 0.5); forms (count,
  size, elongation: threads near 0, round cells near 1); symmetry (mirror,
  half-turn); composition (where the light sits, how spread).
- **Physics:** the fluid's own flow speed (% of width a second; ×0.25 for cm/s
  on a 25 cm projector stage), whole-field motion set apart (camera, a turned
  or slid dish) with its rotation period and divergence (spreading from a pour);
  **carried** (how much of the change is material transported, against
  changing in place: near 0 is fading, light changes, crossfades: the number
  for "physics writes, rendering reads"); turnover (seconds to carry a form
  its own size); lifetime (how long a picture stays like itself); the
  luminance spectrum's slope (shallow: fine filaments; steep: smooth, soft).
  The frames cannot give viscosity or the glass's real size. Beside flow,
  carried, turnover, lifetime and spectrum the read prints the range real
  performances read (`REAL_SHOWS` in `reelreader/scripts/watchphysics.mjs`, 47v-3), and
  says when a clip is under or over every one. Real shows read carried only
  0.13 to 0.23 (the lamp, superimposed loops, the camera; the grain is taken
  out of the change first, from the pair's own noise, 47v-5), so a low carried
  share is a finding only under that.
- **Techniques:** technique words found in the page (rig, oils, dyes,
  surfactants, heat, magnets, optics, camera speed, digital tools), its
  chapters and links, then guesses from the numbers with their evidence.

Proved on 2026-11-12 on Liquid Light Lab's *Quick Tutorial* (cropped to the
projection) against our *Poster 1969* take: theirs 22 round cells a frame
(elongation 0.87) with crisp dark rims and soft washes, edge width 2.2%;
ours 12 forms, combed streaks inside each dye body (coherence 0.75), edges
1.8× softer, a white ground (luminance 0.63 against 0.36).

## Setting up

Needs ffmpeg, and yt-dlp for a URL. In a cloud session:
`python3 -m pip install yt-dlp imageio-ffmpeg` (the script finds that ffmpeg
on its own). On a Mac: `brew install ffmpeg yt-dlp` (both are installed on
the owner's Mac as of 2026-11-12). yt-dlp is handed ffmpeg's full path: given
a bare `ffmpeg` it silently skipped the merge and left the picture and sound
as two files (PLAN.md 47w); the tool also joins such a pair itself and
refuses an audio-only fetch.

## YouTube from a cloud session

The page and the list of formats come through, but YouTube refuses the video
itself to a cloud address ("Sign in to confirm you're not a bot", or a 403).
That is YouTube, not the environment's network setting, and changing the
setting does not fix it. When that happens the tool still saves the four
stills YouTube serves to anyone (the cover at 1280×720, and three 480×360
frames from about 25%, 50% and 75% in) and prints their paths: enough for the
look, nothing about motion. For the video itself, in order of preference:

1. **The owner's Mac.** Run the one-line fetch the error prints with Desktop
   Commander (`start_process`), stage the file back, watch it here (the
   routine above). Remote Control works too; so does asking the owner.
2. **The file.** Ask for the video itself (a download, or a screen recording)
   in the thread; attachments land in `/mnt/project-files/uploads/hearth/`.
3. **A mirror.** archive.org keeps many YouTube uploads as
   `archive.org/details/youtube-<id>`; the command takes that URL.

Other sites vary (archive.org and direct `.mp4` links work; Vimeo refused a
search from a cloud session). Never ask for YouTube cookies: they are the
owner's login.

## Doing it properly

The general rules (timeline, then sheets, then stills; say what you measured; compare like
with like; the helper for big clips) are the public skill's honesty rules and its comparing
section. What this project adds:

1. **Like with like, for us.** Reference against app: same `--frames`, and `--from/--to`
   windows of the same length around the part that matters. Put the two timelines one above
   the other when showing the owner.
2. **For a reference, write down the numbers you are aiming at**; for the app, the same
   numbers on its recording are the before and after.
3. **Big clips.** This repo's `video-watcher` agent (`.claude/agents/video-watcher.md`, the
   public helper plus this layer) reads the sheets in its own context and returns prose and
   numbers; use it when there are several videos, or a long one.

## Our faults, and what the numbers say about them today

Our plate's own failures, as an audience sees them. The public skill's rule 4 says check for
them by eye; here is what each looks like on the plate and what the read says now. Named
detectors for all of them are the fault-read follow-up (handoff section 7a; PLAN 47p-5c to
47p-5e are the misreads the test set found).

- **Frozen** (the plate stops; the recorder repeats the last frame): the timeline's motion
  strip goes flat. `freezes()` in `reelreader/scripts/watch.mjs` finds it (`npm run moving` and `gig`
  use it), but the summary does not print it, and the Footage read files a long freeze as a
  "title span" and leaves it out, so Overall says "one steady pace" (the test set's
  `frozen-take.mp4`, 47p-5c).
- **Whole-plate turn** (rotation from sound or a turned dish turning the whole picture): the
  same shapes at a new angle frame to frame. The flow read takes it for the liquid's own flow
  ("fast, churning", 17%/s, over every real show) and reads its period as 22 s when it is 8 s
  (`turned-take.mp4`, 47p-5d). The owner's rule: no whole-frame motion from sound.
- **Drained** (the dye leaves the dish; an empty or lamp-lit plate): near black or a flat
  field climbing, colourfulness falling; a drained app take fails the light cue and reads
  general, so pass `--liquid` (47p-3b). The test set has none yet: the Mac's fault films are
  where a real one comes from.
- **Flower halo** (a bright ring round every form, the 33 videos made private): no measure
  sees it; only the eye on a still. The flower gate (`npm run flower`, 31s-14) holds the
  shader, not the film.
- **Seam** (a hard line across the plate): edges and the timeline show a fixed line; no named
  read.

Our takes always run with `--liquid` (they are liquid by construction, 47p-3b), and the
Footage read can misfire on a slow dark take (four "still overlays" and three "title spans"
on the test set's good take, 47p-5e): read the sheets before trusting a mask.

## From a gap to a setting: our settings map

Moved here from the words guide when it went public (47p-5b): the public guide says only how a map works. `scripts/watchsettings.mjs` (`MEASURE_SETTINGS`, `gapSettings`) connects every ranked comparison gap (`compareDesign`, `comparePhysics`, and `reportCard`) to keys of `DEFAULT_SETTINGS` (`src/types.ts`). Every entry states which way to turn the control to raise the measure (and `gapSettings` flips it when a gap asks to lower the measure).

Following the real-physics rule, physical controls always come first and are labeled apart from post grades:

- **Colour & intensity**: adjust `dyeBudget`, `transmission` (Beer–Lambert optical depth), `hueJourney`, `polarity`, `dimmer`, `lampWarmth`, `lampHotspot`, `lampGround`, and `boundaryContrast` before post grades (`saturationBoost`, `exposure`, `ledContrast`, `ledHue`).
- **Edges, scale & flow**: adjust `diffusionRate`, `polarity`, `focus`, `turbulenceScale`, `turbulenceDetail`, `oilTension`, `beads`, `oilBodies`, `filmHold`, `blobSurfaceTension`, `advection`, `globalSpeed`, `damping`, `gapThickness`, `rotationSpeed`, `plateTiltX` before `postBlurRadius`.
- **Arc, surprise, restraint & sync**: adjust `surge`, `pacing`, `automateRate`, `damping`, `audioImpact`, `soundImpact`, `sensitivity`, `beatPrediction`, `beatLead`, and `kickBloom`.

Under `--vs`, any gap of 1.0 just-noticeable step or larger appears under `## Settings to try` with 1 to 3 settings; if `--settings file.json` (or a take's own `settings` metadata) is supplied, each suggestion includes the setting's current value.

## In the QA checks

- **`npm run moving`** (macOS CI, `tools` shard): records the show with the app's
  own Record button and a band in a box playing, watches the take, and fails
  if the plate stands still for two seconds or the take is black, silent or
  short. It prints motion vs loudness without judging it; a threshold waits on
  runs from the owner's machine. Output in `/tmp/chromaglass-moving`.
- **`npm run film`** (by hand, `film.yml`, over six Mac runners): every look
  recorded for two minutes with the band, three times on seeds 1, 2, 3, and
  its shape in one table under the real shows' (the median, with the range).
  One take is not enough: the same look on two seeds read a half-life of 8.3 s
  and 0.3 s. A fixed seed does not make a take repeat either (the same code
  on seed 3 read 1.0 s and 11.3 s on two runs), so read the range, not the
  median: a change to how the plate moves shows when its range leaves the
  one before it. Near-black and hues hold from run to run; swells, calm and
  half-life do not. Output in `film/`.
- **`npm run gig`** films the whole worked show (`GIG_FILM=0` to not) and lists
  every freeze and jump cut with the action done just before it; the timeline
  is in `/tmp/chromaglass-gig`.
- From a harness: `import { watchVideo, freezes } from './watch.mjs'`.

## The app's own output

- **A take from the app**: the Record button writes WebM (`useRecorder.ts`),
  with no duration in its header; the tool reads the length from the frames.
  This is the path for "does the plate move with the music": ask the owner for
  a take with sound, and read the motion vs loudness line and strips.
- **The lab** (`look` skill) renders stills, not a running show. For a clip of a
  lab sequence, write the frames as PNGs and join them with
  `ffmpeg -framerate 30 -i f%04d.png clip.mp4`, then watch that.
- The full app cannot be filmed in a cloud session (no GPU; its frames read
  back empty). A recording of it comes from the owner's machine or the macOS CI
  runner.

Outputs go in the scratchpad unless the user asks for them. A picture worth
showing the owner goes in the thread (`attached_outputs`, under
`/mnt/project-files/`).
