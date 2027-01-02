# What will not change under your cartridge

A cartridge is a file you wrote: a shader, its dials and its looks. ChromaGlass updates often,
and an update of ours must not break a file of yours. This page is the promise, written
2027-01-02 (PLAN 34a-32), and `npm run cartridgepromise` is what holds us to it: it reads the
lines every cartridge is compiled behind and fails our build if one of them moved.

The promise has a **level**. Everything on this page is level 1. When we add to what a
cartridge can do, the level goes up by one and this page gains a section; nothing already on
it is taken away or reworded.

## The promise

1. **A cartridge that opens and draws today keeps opening and drawing.** Every name below
   stays, with its type, meaning the same thing.
2. **We only add.** A new number goes after the last one. A new texture takes a new place.
   Nothing is renamed, retyped, moved or removed.
3. **Our new names start `cg_`.** WGSL gives a shader one set of names for its functions,
   globals and types, and ours sit above yours in the same file. So a helper we add next
   year could collide with a function you wrote last year. It cannot if you never start a
   name of your own with `cg_`, and we never add one that starts any other way. That is the
   whole of what we ask of you.
4. **Limits only grow.** How many panels, controls, looks and bytes of code a file may hold
   never goes down.
5. **An older file is never refused for being old.** If there is ever a format 3,
   ChromaGlass keeps opening format 2 files.
6. **A newer cartridge says what it needs.** From level 2 on, a cartridge that uses an
   addition names the level it needs, and an older ChromaGlass says "this cartridge needs a
   newer ChromaGlass" instead of drawing it wrong.

If we ever have to break one of these (a security hole is the only reason we can think of),
it will be a decision made in the open, written on this page with its date and its reason,
and never a side effect of tidying up.

## How a cartridge is written

One function: `fn cartridge(uv: vec2f) -> vec4f`. ChromaGlass adds the fragment stage, named
`fs`, that returns it, so `fs` is ours. A file that brings a stage of its own (the words
`@fragment`, `@vertex` or `@compute` anywhere in its code, a comment included) is refused
when it is opened, with a sentence that says so. A cartridge declares no bindings of its
own: everything it may read is in the tables below. ChromaGlass's built-in looks are written a longer way, with their own `fs`; the
opening lines keep taking that form too, but it is ours to use and not part of this promise.

`uv` runs 0 to 1 across the picture. A cartridge with no code shows the plate untouched.

## The numbers you are handed (`U`)

One struct, `U`, in this order. The order is part of the promise: a cartridge reads each
number by where it sits.

| Name | Type | What it carries |
|---|---|---|
| `U.res` | `vec2f` | the picture's size in pixels |
| `U.time` | `f32` | the clock, in seconds |
| `U.frame` | `f32` | the frame count |
| `U.bpm` | `f32` | the music's tempo, in beats a minute |
| `U.beatPos` | `f32` | beats counted as the music plays; it keeps rising, so take `fract` for the place in the beat |
| `U.barPhase` | `f32` | the same count in bars of four beats |
| `U.onset` | `f32` | a note or drum just began |
| `U.energy` | `f32` | how much is going on in the sound |
| `U.bass` | `f32` | the low band |
| `U.mid` | `f32` | the middle band |
| `U.treble` | `f32` | the high band |
| `U.level` | `f32` | the overall loudness |
| `U.hit` | `f32` | a drum hit |
| `U.gain` | `f32` | the performer's sound sensitivity |
| `U.speed` | `f32` | the performer's speed dial |
| `U.lamp` | `f32` | the lamp's dimmer |
| `U.night` | `f32` | how far the room is set to night |
| `U.mixAmount` | `f32` | how much of your picture is laid over the plate |
| `U.flags` | `f32` | which live fields are bound this frame, as a sum of bits |
| `U.col0` | `vec4f` | the look's first colour |
| `U.col1` | `vec4f` | its second |
| `U.col2` | `vec4f` | its third |
| `U.p` | `array<vec4f, 16>` | your 64 dial values; read one with `param(i)` |

Three of these do not yet carry what their name says: `U.bpm` is a fixed 120, `U.energy`
repeats the middle band and `U.onset` repeats `U.hit` (PLAN 34a-32c). Their names, types and
places are promised now. Their readings are put right after the January show, since today's
looks draw from them, and the promise about what a number carries starts, for each, the day
its line in the check does.

## The textures, samplers and buffer

All in `@group(0)`, at these places.

| Place | Name | What it is |
|---|---|---|
| 1 | `samp` | a sampler that stops at the edge |
| 2 | `repeatSamp` | a sampler that repeats |
| 3 | `plateTex` | the lit plate, as the audience would see it without you |
| 4 | `fluidVel` | the liquid's velocity |
| 5 | `fluidDye` | the liquid's dye |
| 6 | `fluidField` | the surface's normals, its edge and its optical height |
| 7 | `prevFrame` | your own last frame |
| 8 | `audioTex` | the spectrum (at `y = 0.25`) and the waveform (at `y = 0.75`) |
| 9 | `noiseTex` | noise that tiles; sample it with `repeatSamp` |
| 10 | `faradayEta` | the standing waves' height, as a buffer; read it with `sampleFaradayEta(uv)` |
| 11 | `surfaceHeightTex` | the oil layer's thickness; read it with `sampleSurfaceH(uv)` |
| 12 | `mixTex` | how much is oil and how much water; read it with `sampleOilPhase(uv)` |
| 13 | `nematicQTex` | the liquid crystal's order; read it with `sampleNematicQ(uv)` |

A field that is off this frame is bound small and blank, and its helper returns zero: a
cartridge never has to ask first.

## The helpers

`param(idx: u32) -> f32`, `fluidUv(uv: vec2f) -> vec2f`, `fluidPx() -> f32`,
`screenAdvect(uv: vec2f, vel: vec2f, k: f32) -> vec2f`, `safe1(v: f32) -> f32`,
`safe2(v: vec2f) -> vec2f`, `safe3(v: vec3f) -> vec3f`, `safe4(v: vec4f) -> vec4f`,
`sampleFaradayEta(uv: vec2f) -> f32`, `sampleSurfaceH(uv: vec2f) -> f32`,
`sampleOilPhase(uv: vec2f) -> f32`, `sampleNematicQ(uv: vec2f) -> vec4f`.

Each keeps its arguments and the type of its answer.

## Names that are taken

Besides everything above, the opening lines declare `CartridgeUniforms`, `VsOut`, `vs` and
`FLIP_Y`. A cartridge cannot use those four for something of its own, nor any name on this
page, nor a name starting `cg_`. Every other name is yours for good.

## The file

The file is `chromaglass-cartridge`, format 2. Its renderers (`2d`, `shader`, `wgsl`, `milk`),
its control types (`knob`, `slider`, `tilt`, `xy`, `toggle`, `button`, `choice`, `color`,
`palette`), the sounds a control can follow (`none`, `bass`, `mid`, `treble`, `beat`,
`energy`, `onset`) and its tiers (`base`, `desktop`, `pro`) all stay accepted. Today a file
may hold 12 panels, 64 controls, 32 looks and 200,000 characters of code, and those only go
up. (The Cartridge Studio takes more code than that; the app is the smaller of the two, so
its number is the one promised.)

The Studio plays all four renderers. The app plays `wgsl`, and names the other three when it
refuses them. In the app a file's knobs and sliders become its dials, in the order the file
lists them, panel by panel: the first is `param(0)`, the next `param(1)`. That order stays.
The other control types open without harm: the app says which it left out, and they join
the dials after the ones already there when it learns them, so no slot a cartridge reads
moves.

## How we are held to it

`scripts/cartridge-frozen.json` is this page as a list. `npm run cartridgepromise` holds
ChromaGlass's own lines to the list on every change, and three cartridges written the day of
the promise are kept in `scripts/fixtures/cartridge-promise/`, never edited. Between them they
use every name on this page; `npm run cartridgepromise -- --compile` builds each with the
real compiler, and the kept file must open with no complaint and read exactly as it did.

What the check holds today is that every name is still there, typed and placed as it was,
and that a cartridge using all of them still builds. That each number still *carries* what
this page says (that `U.bass` is the low band and not the high one), that each helper still
*answers* what it did and that `uv` still runs the way it does, is promised here and is the
next line owed to the check (PLAN 34a-32b): it draws the kept cartridges with the app's own
pass and reads each one back from the picture.

## What is coming

Level 2 and up, each a section here when it ships: extra passes that remember their last
frame (34a-30), a small script that runs beside the shader (34a-31), and your own picture or
video in a cartridge (34a-33). All three arrive in a second group of bindings, so nothing in
the tables above moves to make room.
