# The link: how a gadget talks to ChromaGlass

*Protocol version 1. The show server pairs a gadget, lets it play (PLAN 61a-2) and sends a
listener its feed and beats (61a-3), and the laptop's desk and phone layout have the screen
to turn gadgets on, allow one, change Listen/Play, forget it or stop all (61a-6). This page is the contract those pieces are built against, written
first so that each side can be made on its own. Three checks hold it: `npm run devicelink` (the laptop), `npm run kit` (the
stand-in, the dials, the files and the examples) and `npm run flowfeed` (the liquid's
motion). A line a check still owes says so and prints its number.*

A gadget is anything on the same network that is not ChromaGlass: an LED strip that takes
the plate's colour, a box of knobs, a web page that flashes a lamp on the beat. It can do
two things. It **listens**: twenty times a second it is told what colour the plate is, how
loud the music is, how the liquid is moving, and the moment a beat lands. And, if the
performer allows it, it **plays**: it turns dials, drops dye, blows on the liquid and
presses Go.

It never gets more than that. No gadget can touch the room's settings (the outputs, the
flash limit, the sizes), the blackout, the projector, the recording, the stream or the
files, whatever it sends and whatever the performer allows. Everything it sends goes
through the same guard the show already holds other outside hands to, with the same pace,
and the performer's hand on a dial always wins.

It costs nothing to build a gadget: the pretend ChromaGlass (below) needs no licence.
Connecting one to the real show needs a **Home or Pro** licence on the laptop.

## Joining

The show listens for WebSocket connections at `ws://<laptop>:3000/remote-ws`. Every message
in both directions is one JSON object in one text frame, with a `type`. The laptop announces
itself on the network by Bonjour as `_chromaglass._tcp`, and `http://<laptop>:3000/remote-info.json`
says which show it is, so a gadget with no screen can find it.

A web page may connect only when it is served from the laptop itself or from `localhost`: the
laptop refuses other sites' pages (`403`), so a page opened as a file has to be served by
something, which the pretend ChromaGlass does. A gadget that is not a browser must send no
`Origin`, and is let in.

**Look at what your library sends.** The WebSocket library most ESP32 and other Arduino
sketches use (`WebSockets`, by Markus Sattler) adds `Origin: file://` by itself. The laptop
answers that with `403`, before any message, so all the board sees is a link that never
opens. There, call `setExtraHeaders("X-Gadget: stairs-strip")` straight after `begin(…)`:
any header of your own takes that one's place. (Node's own `WebSocket` sends no
`Origin`.) That library also waits out its `setReconnectInterval` before the very first try, so
one set to an hour asks for nothing in the first hour. And give a board the laptop's address in
numbers (`192.168.1.20`), since many cannot look up a name ending in `.local`.

The first message is the hello, within five seconds:

```json
{ "type": "hello", "role": "device", "v": 1, "name": "Stairs LED strip", "wants": "listen", "pair": true }
```

| Field | What it is |
|---|---|
| `role` | `"device"`, always. |
| `v` | The protocol's version, a whole number: `1`. |
| `name` | What the performer sees, 1 to 40 characters of plain text. |
| `wants` | `"listen"` or `"play"`. A gadget that plays also listens. |
| `pair` | `true` the first time, when it has no key. |
| `key` | Every time after: the key it was given. |
| `made` | Optional: who made it, `{ id, version, by, about }` ([below](#who-made-it)). |

**The first time.** The laptop answers `{ "type": "device-code", "code": "4821" }` and shows
the performer the same four digits beside the gadget's name and what it wants. Show the
digits however the gadget can (a board with no screen prints them to its serial monitor):
the performer checks that the two agree and presses the button that lets it in. The gadget
then gets its own key, once, and is let in on the same connection:

```json
{ "type": "device-key", "key": "device-9f2c…" }
{ "type": "welcome", "v": 1, "device": "k3v9", "name": "Stairs LED strip", "mode": "listen",
  "feedHz": 20, "dialsPerSecond": 4, "gesturesPerSecond": 10, "lookEverySeconds": 4 }
```

The key is `device-` and 32 hexadecimal digits. Keep it where a power cut does not lose it.
It opens the show for this gadget and nothing else, it works for no other role, and the
performer can forget it at any time. A code left unanswered lasts two minutes. If the link
opens and a hello has no answer in ten seconds, treat it as one that did not open. A gadget
running on the laptop itself pairs like any other: being there is not permission.

**Every time after.** The hello carries `key` in place of `pair`, and the answer is `welcome`:

```json
{ "type": "hello", "role": "device", "v": 1, "name": "Stairs LED strip", "wants": "listen", "key": "device-9f2c…" }
```

`mode` is what the performer allowed, which can be less than `wants`: a gadget that asked to
play may be let in to listen. When they change it, the gadget is told with
`{ "type": "mode", "mode": "play" }`, and that holds from then on. Nothing in the hello can
raise it.

**Turned away.** Any refusal is `{ "type": "denied", "reason", "words" }`, sometimes with
`retryMs`, and then the connection closes. `reason` is for the program and `words` for a
person: show them if the gadget has a screen.

| `reason` | `words` | What to do |
|---|---|---|
| `version` | `this show speaks version 1 of the link` | Stop and say so. The message carries `versions`, the list it speaks. |
| `off` | `gadgets are switched off on the laptop` | Wait 5 seconds, then 10, then 30 each time ("The switch", below). `retryMs` (5000) is the first of these. |
| `licence` | `gadgets need a Home or Pro licence on the laptop` | Stop and say so. |
| `key` | `this gadget's key does not open this show: pair it again` | There was no key, it is wrong, or the performer has forgotten it. Drop it, and pair at once. |
| `refused` | `the performer said no` | Stop. |
| `expired` | `nobody answered on the laptop: ask again` | Pair again when a person asks for it: at a button, or the next time the gadget is switched on. |
| `locked` | `too many wrong tries: wait and try again` | Wait `retryMs`. |
| `busy` | `another gadget is being paired: try again` | Wait `retryMs`. Also said to one that has asked and hung up ten times in a minute. |
| `full` | `16 gadgets are connected, the most a show takes` | Stop and say so. |
| `hello` | `not a hello this show understands` | Stop and say so. A field is missing or wrong, and the same hello again gets the same answer. |

To stop is to ask no more until a person starts the gadget again or presses something on it.
`locked` and `busy` always carry `retryMs`. For a `reason` that is not in the table, show
`words`, then wait `retryMs` if it came with one, and stop if it did not.

**The switch.** Gadgets are off until the performer turns them on, and the same switch stops
them all: every gadget is sent `denied` with `off` and closed, and what it was gliding stops
where it is. Come back quietly: wait five seconds, then ten, then thirty each time, and begin
at five again once a `welcome` has come. Do the same when the link will not open, or closes
with no `denied`: the laptop is asleep, or the WiFi dropped.

**Staying.** The laptop sends a WebSocket ping every thirty seconds and drops a gadget that
does not answer it; every WebSocket library answers by itself. A message over 512 KB closes
the connection.

**Quiet is not gone.** The reports come from ChromaGlass's own page on the laptop. While that
page is closed or loading again the link stays open and says nothing, and the reports go on by
themselves when it is back. So a light with no `feed` for two seconds should go dark and stay
connected, not join again. (The pretend ChromaGlass is never quiet.) To find a link that died
without closing, count the pings if the library shows them: seventy seconds with nothing at
all is a dead one. A browser's own `WebSocket`, and Node's, hide them: send a `read` once a
minute there, which is always answered, if only with a refusal, and take ten seconds with no answer as a dead link.

**Later versions.** Version 1 can gain messages and fields. Ignore any you do not know. A
change that would break a gadget gets a new number, and the show keeps speaking the old one.

## What the show sends

### `feed`, twenty times a second

```json
{ "type": "feed", "t": 81250,
  "layers": [ { "red": 0.8, "green": 0.2, "blue": 0.4, "fill": 0.5 } ],
  "colour": { "red": 0.8, "green": 0.2, "blue": 0.4, "hue": 0.9444, "brightness": 0.8 },
  "master": 0.8,
  "sound": { "level": 0.4, "kick": 0.9, "bass": 0.5, "snare": 0.1, "hats": 0.2, "note": 0.3 },
  "bands": [ 0.1, 0.2, 0.3 ],
  "bpm": 128,
  "motion": { "speed": 0.031, "turning": -1.4, "driftX": 0.002, "driftY": -0.011 } }
```

| Field | Range | What it is |
|---|---|---|
| `t` | milliseconds | The show's own clock, from when it started. Only differences mean anything. |
| `layers` | 1 to 8 | Each liquid layer, back to front. |
| `layers[].red` `green` `blue` | 0..1 | Its mean colour, as sent to the lights. |
| `layers[].fill` | 0..1 | How much of the glass its dye covers. |
| `colour` | 0..1 | The layers' colour together, each weighted by its fill. `master` is not in it: multiply by it. `hue` goes round once from 0 to 1 (0 red, 1/3 green, 2/3 blue); `brightness` is the largest of the three. |
| `master` | 0..1 | How bright the plate is as a whole. 0 in a blackout. A light that obeys it goes dark with the show. |
| `sound` | 0..1 each, or `null` | How loud, and each drum's own stroke. `null` when the show hears nothing. |
| `bands` | up to 32, 0..1 | The spectrum, low to high. Empty when the show hears nothing. |
| `bpm` | 0..400 | The tempo. 0 when it has none. |
| `motion` | see below, or `null` | How the liquid moves. `null` when no plate is up, or the show cannot tell. |

The colours are as a screen takes them, as in `#rrggbb`. An LED's brightness goes up evenly
with its number and a screen's does not, so raise each to the power 2.2 for a strip, or its
dark colours come out pale. A report is under 2,000 letters at its longest. A gadget that
plays is sent it too, and may ignore it.

Every number is rounded to four decimals, except `t`, which is whole. They are the numbers
OSC out sends under `/chromaglass/out/`, one for one: a gadget and a VJ app at the same show
read the same plate.

**A slow gadget is skipped, never queued.** If a gadget has not taken the last report, the
next is not sent to it, so what it reads is always now. Use `t` to see a gap.

### `motion`: how the liquid moves

Read from the velocity the solver holds, never guessed from the sound or the dials.

| Field | Unit | What it is |
|---|---|---|
| `speed` | plate widths a second | How fast the liquid is going, whichever way: the mean of its speed over the glass (the round of the dish when it has a rim, else the whole plate). 0 is still. |
| `turning` | turns a minute | How fast the liquid as a whole goes round the middle. **Positive is anticlockwise as the audience sees it**, negative clockwise. |
| `driftX` | plate widths a second | Which way the colour is being carried: + to the audience's right. |
| `driftY` | plate widths a second | The same, + up. |

Two of these are not the obvious sum, and the obvious sum is always zero. The liquid is in
a dish with a wall. Nothing flows through the wall, so the plain average of the velocity over
the dish is nothing, however hard it is moving: what goes right on one side comes back left
on the other. The average of the curl is the flow along the wall, by Stokes' theorem, and
the liquid does not slip there, so that is nothing too. So:

- `turning` is the turn a stiff disc would need to have the liquid's spin: the sum over the
  glass of `x·v − y·u` about the middle, over the sum of `x² + y²`. A swirl turning as one
  reads its own rate. Two equal swirls turning opposite ways read 0, and `speed` still shows
  them.
- `drift` is the average of the velocity weighted by how much dye each place holds: where the
  *colour* is going, which is what the eye follows. With no dye on the glass it is 0.

Layers are added weighted by their fill; if no layer holds dye, equally. The dish's own turn
(Plate Spin) is not in `speed` or `turning`, which are the liquid's motion in the dish;
`drift` is turned to the wall as the audience sees it. OSC out carries the same four at
`/chromaglass/out/motion/speed`, `/turning`, `/drift-x` and `/drift-y`. Nothing is worked
out while no gadget listens and OSC out is off.

### `beat`, the moment it lands

```json
{ "type": "beat", "t": 81266, "n": 412 }
```

Sent at once, not with the next report: inside 50 ms of the plate's own press, on the
laptop. `n` counts up by one a beat, so a gadget that missed one can tell. A slow gadget is
skipped here too. Beats go on through a blackout, so a flash is multiplied by `master` as the
colour is.

**Never flash a light more than three times in any second.** Faster can bring on a seizure in
someone watching, and a quick song has more beats than that: leave some out.

## What a gadget may send

Every message may carry an `id`, a whole number of the gadget's own. The show answers each
message, in order:

```json
{ "type": "answer", "id": 7, "ok": true, "dials": { "oilTension": 0.6, "spinRpm": -4 } }
{ "type": "answer", "id": 8, "ok": false, "reason": "pace", "words": "too fast: at most 4 setting changes a second" }
```

`id` is `null` when the message had none. A refused message does nothing at all: there is no
half of it. It does not count against the pace either.

### `dial`: turn dials (Play)

```json
{ "type": "dial", "id": 7, "dials": { "oilTension": 0.6, "spinRpm": -4 }, "glide": 2 }
```

`dials` names one or more dials from [`kit/dials.json`](#the-dials), each with a number in
its own range. A number past the end is taken to the end. `glide` is how many seconds the
move takes, 0.5 to 30, or 1 when it is left out: a dial never jumps. It goes at an even
rate, so a knob that sends where it is four times a second is followed smoothly. The answer
says where each dial is going, in `dials`.

- **One message is one setting change, however many dials it names.** The pace is four
  messages in any one second. So send every knob that moved in one message, four times a
  second, and not a message for each.
- One dial refused is the whole message refused.
- A new message for a dial that is still gliding takes over from where it has got to.
- A dial with steps goes through the steps between, a `switch` half way along.
- A knob already points somewhere when its gadget joins. Send nothing for it until it is
  turned, or the show jumps to wherever the knobs were left.

### `read`: ask where dials are (Listen or Play)

```json
{ "type": "read", "id": 9, "dials": ["spinRpm"] }
{ "type": "answer", "id": 9, "ok": true, "dials": { "spinRpm": -4 } }
```

One to 32 names. It is paced with `dial`. While a dial glides, the answer is where it has got to.

### Hands on the liquid (Play)

| `type` | Fields | What it does |
|---|---|---|
| `drop` | `x` `y`, `amount`, `color` | A drop of dye. |
| `blow` | `x` `y`, `amount`, `dx` `dy` | Breath through a straw: outward, or along `dx, dy`. |
| `press` | `x` `y`, `amount` | A palm on the top glass: the film thins under it and the dye spreads. |
| `finger` | `x` `y`, `amount`, `dx` `dy` | A finger drawn through the liquid along `dx, dy`. |
| `spin` | `x` `y`, `amount`, `hand` | A finger on the dish, turning it as it goes round. `hand` is 0 or 1. |
| `rings` | `x` `y`, `amount`, `dx` `dy` | A ring fired into the liquid. |
| `tilt` | `x` `y` | Tilt the plate, each −1 to 1. It stays until it is sent back to 0, 0. |
| `dye` | `color` | Load the dye the next drops are. |

`x` and `y` go from 0 to 1 across the picture as the audience sees it, `x` from the left and
`y` **from the bottom**. `amount` is 0 to 1 and held to that; left out, it is the show's own.
`dx` and `dy` are a direction and a strength, each −1 to 1. `color` is `#rrggbb`.

### `action`: press a button (Play)

```json
{ "type": "action", "id": 12, "action": "go" }
```

`go` (put up the look that is armed), and the sequence's `play`, `pause`, `next`, `previous`
and `stop`. It is paced with `dial`; `go`, `next` and `previous` change the look, and a look
changes at most every four seconds, whichever gadget asks and the show's assistant with them.

### What is refused

| `reason` | `words` | What to do |
|---|---|---|
| `listen` | `this gadget only listens: the performer can let it play` | Send nothing until a `mode` message says `play`. `read` still works. |
| `message` | `not a message: send JSON with a type` | A fault in the program: the same message gets the same answer. |
| `type` | `not something a gadget can send: <type>` | A fault in the program: the same message gets the same answer. |
| `dials` | `not dials a gadget can turn: <names>` | This show has no such dial. Send the others without it. |
| `empty` | `no dials named` | A fault in the program: the same message gets the same answer. |
| `number` | `a dial takes a number: <names>` | A fault in the program: the same message gets the same answer. |
| `many` | `at most 32 dials in one message` | A fault in the program: the same message gets the same answer. |
| `place` | `x and y go from 0 to 1` | A fault in the program: the same message gets the same answer. |
| `tilt` | `a tilt goes from -1 to 1` | A fault in the program: the same message gets the same answer. |
| `colour` | `a colour is written #rrggbb` | A fault in the program: the same message gets the same answer. |
| `action` | `no such action: <action>` | A fault in the program: the same message gets the same answer. |
| `pace` | `too fast: at most 4 setting changes a second` | Wait a quarter of a second, then send where the knob is now. |
| `pace` | `too fast: at most 10 gestures a second` | Wait a tenth of a second. |
| `look` | `a look change at most every 4 s` | Wait. Send it again only if it is still wanted. |
| `armed` | `nothing is armed: arm a look first` | Nothing: arming a look is the performer's. |
| `hand` | `the performer moved <names> in the last 10 s; their hand wins` | Leave those dials alone for ten seconds and drop what was sent for them. Send the others again without them. |
| `plate` | `no plate is open on the laptop` | Try again in a few seconds. |

A `reason` that is not in the table is one that a later version added: show `words`, and do not
send the message again. `<names>` are the dials' keys, joined with a comma and a space. The room's settings are refused in the same words
as a dial that does not exist, so the pretend ChromaGlass, which does not know the room's,
answers as the real one does. When more than one thing is wrong the first of these is given:
the message, the type, listen, what is in it (in the table's order), the pace, the look, the
hand. The pace is each gadget's own: one gadget cannot spend another's.

**When a gadget goes away** in the middle of something, nothing is left held: a tilt goes
back to level and a finger lifts. A glide already under way finishes.

**Not in version 1:** arming a look, picking a bottle, undo, and anything of the room's. They
can be added without a new number.

**Too many messages.** Past 1,000 in one second, of any kind, the link is closed without a word.
The paces above are far below that.

## The dials

`kit/dials.json` lists every dial a gadget may turn, made from the app's own table so that a
setting added to the app appears by itself:

```json
{ "spinRpm": { "words": "Spin Rate", "min": -45, "max": 45, "default": 6, "unit": "turns a minute" } }
```

`words` is what the desk calls it. `unit` is one of `level` (no unit: how much), `switch`
(0 or 1, nothing between), `steps` (it moves in steps and has no other unit), `degrees`,
`seconds`, `minutes`, `beats`, `bars`, `turns a minute`, `hertz`, `millilitres`,
`nanometres` or `millimetres`. `step` is there when the desk has one. The room's settings are not in the file.

## The pretend ChromaGlass

`node kit/pretend.mjs` is a stand-in show for building against: one file's worth of Node, no
packages, no licence, no plate. It speaks everything on this page, plays a made-up song,
keeps the dials it is sent, and serves a page at `/` that draws the show and lists each dial
it has been sent by its key and value, so a gadget that works with it works with the show.
The page asks for nothing from anywhere else, so it works with no internet. The
kit's examples are served beside it, at `/examples/`.

- `--port` (3000 when left out), `--host` (`127.0.0.1`: say `0.0.0.0` to reach it from a
  board on the network), `--seed` (which made-up song) and `--mode` (`listen` or `play`, the
  most it allows; `play` when left out).
- It allows every gadget that asks to pair, after showing it a code, and keeps its keys
  until it stops.
- The song comes from the seed and the clock alone, so two runs with the same seed say the
  same thing at the same moment. It has a steady beat from the first second, quiet and loud
  parts, colour, and motion that turns both ways.
- From a program: `startPretend({ port, host, seed, mode, now })` resolves to
  `{ port, url, close }`, `url` being `http://127.0.0.1:<port>/` (`port: 0` takes a free
  one; `now` is the clock it reads, in milliseconds), and `songAt(seed, ms)` returns the
  `feed` at that moment, without its `type`, and nothing else moves it.
- `remote-info.json` says `"pretend": true`.
- Its armed look is always none, so `go` is refused as `armed`.

## Who made it

Anyone may share a look, a sequence, a set list, a liquid or a song show, and whoever made it
owns it and may sell it. Such a thing can say who made it, in one block called `made`. All of
it is optional, and a file without it opens and saves exactly as before.

```json
"made": { "id": "blue-hour", "version": "1.2", "by": "A. Maker", "about": "For slow songs.",
          "terms": "Yours to play at your own shows. Please don't resell it.", "maker": "…" }
```

| Field | Length | What it is |
|---|---|---|
| `id` | 80 | The thing's name for good, the same in every version: small letters, digits, `.` and `-`. |
| `version` | 20 | Which version of it this is, as its maker writes it. |
| `by` | 80 | Who made it, in one line. Only ever what a person typed: the app never fills it in from an account. |
| `about` | 400 | The maker's note to whoever opens it. |
| `terms` | 4000 | The maker's own terms. Shown, never interpreted. |
| `maker` | 500 | Reserved: the maker's public key. Kept, not used. |

It sits on the thing itself, because two of these names are taken already (a look has an `id`
and a `version` of its own, which are the shelf's and the file format's): on a look, on
`sequence` in a sequence file, on a set list, on each liquid, and on each song show. So a set
list made of four people's looks still says whose each one is. All of it is plain text, never
markup. A longer `by`, `about` or `terms` is cut to its length. A longer `id`, `version` or
`maker` is left out, since part of one names something else, and so is an `id` with other
letters in it, any field that is not text, and any field not in the table. What is within the
lengths comes out of a save exactly as it went in, and a block with nothing left in it is not
written.

**`lock`** is a name kept for files that are sold. It stands beside `made`, or at the top of
the file. No lock is defined yet, so any file that has one is one this ChromaGlass does not
understand, and it is refused whole, even when the lock is on one look inside a set list:

> `this file is locked, and this ChromaGlass cannot open locked files`

It is never opened without its lock, and the lock is never dropped in silence. Whatever the
value is, `null` and `false` included, the name alone is enough.

None of these fields is ever permission for anything. A gadget with a `made` block is held to
exactly what one without is.

## Inside the laptop

*For whoever builds the show's own side (PLAN 61a-2, 61a-3, 61a-6). A gadget never sees this.*

The show server keeps the paired gadgets in a file, `CHROMAGLASS_DEVICES_FILE` (beside the
other keys when it is not named), and tells the page on the laptop:

```json
{ "type": "device-list", "on": true,
  "asks": [ { "id": "a1", "code": "4821", "name": "Stairs LED strip", "wants": "listen", "made": { "by": "A. Maker" } } ],
  "devices": [ { "id": "k3v9", "name": "Stairs LED strip", "mode": "listen", "wants": "listen", "connected": true } ] }
```

sent when the page joins and whenever any of it changes, four times a second at most for
gadgets coming and going. The page reports its settings while a gadget is connected and for 40
seconds after the last has gone, so that a hand still wins over a glide that is finishing. It answers, from the laptop
only:

| Message | What it does |
|---|---|
| `{ "type": "devices-on", "on": true }` | The switch. `false` stops every gadget. Remembered. |
| `{ "type": "device-allow", "id": "a1", "mode": "listen" }` | Let the one asking in. |
| `{ "type": "device-refuse", "id": "a1" }` | Say no. |
| `{ "type": "device-mode", "id": "k3v9", "mode": "play" }` | Change what it may do. |
| `{ "type": "device-forget", "id": "k3v9" }` | Its key stops working, and it is closed. |

**What the app remembers of a maker** ("Who made it", above) *(PLAN 61b-10,
`npm run makermemory`)*. Today the sheet asks for `by` and `terms` again at every save, and nothing but a text editor can
write an `id` or a `version`. The app is to do four things about that:

- **Your name and terms fill themselves in.** What you typed in `by` and `terms` for a thing of
  your own is kept on this device (`chromaglass-maker` in the browser's storage), and is in the
  boxes, where you can see it and change it, the next time you save something that has no `made`
  block yet. `about` stays with the thing it is about. A box you emptied is remembered as empty,
  and Cancel remembers nothing. The first time, the boxes are empty: the app never fills them
  from an account. It stays out of "Back up everything", since a backup may be opened by
  somebody else, who would then be signing as you.
- **The first save that says anything gives the thing an `id`**, made from its name and
  different for two things with the same name, on any two devices. It is never changed after that, whatever the
  thing is called later. Saved with all three boxes empty, a thing with no block gets none.
- **A Version box** (`made-export-version`) says `1` the first time. After that, if anything in
  the file has changed since the last time it was saved to one, leaving out every `made` block
  and date in it, the last whole number goes up by one: `1.2` to `1.3`, `1.9` to `1.10`. A
  version with no number in it, or an empty one, stays as it is. What you type in the box wins.
  A thing that has not changed is saved as the same file, to the letter.
- **The block is put on the thing on this device too**, so it goes along inside a set list.

A thing is yours if it had no block, or has an `id` this device made. Any other opens with its
own maker's words, keeps its `id` and `version` unless a version is typed, is never given an
`id`, and nothing typed on it is remembered as you. Several things in one file ("Save all", or
more than one song) start with empty boxes and no version box, as today: what is typed goes on
the ones with no block, as words alone, in the file and nowhere else. The app's own sequences
are nobody's, and start with empty boxes and no version box too.

**One hole, still open** *(PLAN 61b-14, owed in `npm run makermemory`)*. A friend who remixes
your own file sends it back under your `id`, so the app takes it for yours. Save it again and it
remembers their name and terms, and the next new thing is signed as them. The app is to learn
`by` and `terms` only from a box you changed, or from a thing that had no block.

**A hand at the laptop** *(not built yet: PLAN 61a-10, `npm run handglide` and `hand` in
`npm run devicelink`)*. The guard learns of a hand from the settings the page reports, and it
takes any value between a glide's two ends for the glide's own. So a slider the performer puts
part of the way along is ridden over. The page is to say it itself, as soon as a person at
this laptop moves a setting, by a slider, a key or a controller:

```json
{ "type": "hand-moved", "settings": { "spinRpm": 18 } }
```

with only what that hand moved, ten times a second at most and the last place always among
them, and only while the page is reporting its settings. A patch that came in over the link is
not a hand, whoever it came from, and neither is a look going up. A step the page has already
taken in for a setting the hand has moved is let go, and so is one that comes in within a third
of a second of it, since it was sent before the server knew. The server believes it from the laptop's
page alone and sends it to nobody. Each setting it names is the performer's for ten seconds,
and any glide on it, a gadget's, an add-on's or the assistant's, stops within a tenth of a
second. That holds while a look is going up too. A page that never says it is heard as before.

A gadget's gesture reaches the page as a hand's does, with `wall: true`, since it is aimed at
the picture. The page's `lights` report carries `motion` when there is a listener or OSC out
is on. `beat` comes from the page while there is either. The server sends one `feed` for each
`lights` report it hears, and none when it hears none.

`motion` is measured by the solver (`measureMotion()`, one plate's), added into one for the
plates that are up (`motionOf`, src/lib/liquidMotion.ts) and handed to the page by the plate
(`motionReport()`). `npm run flowfeed` says what each must answer.
