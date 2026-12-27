# Add-ons: a script that plays along

*Not open yet. Nothing in ChromaGlass turns an add-on on, and this page may change until something
does (PLAN 61c). It is here for whoever builds the next pieces: "The file" is read by
`readAddonFile` in `src/lib/addonFile.ts` (the file part of 61c-2, held by `npm run addonpanel`),
while the panel itself and "Trying one" and "Three to start from" (61c-4 and 61c-3, held by
`npm run addontry`) are written and not yet built.*

An add-on is a short script that runs beside a show. It hears what a gadget hears (the colours,
the sound, the beat) and asks for what a gadget may ask for (a dial, a drop, a breath). It never
draws and never touches the liquid itself. The performer turns it on, and can turn it off at once.

```js
// A drop at a new place on every fourth beat.
function beat(b) {
  if (b.n % 4 === 0) send({ type: 'drop', x: Math.random(), y: 0.3, amount: 0.6 });
}
```

## What it has

Plain modern JavaScript, in one file, with these:

| | |
|---|---|
| `tick(feed)` | You write it. Called with each report of the show, about twenty a second: [`feed`](link.md#feed-twenty-times-a-second) in the link. |
| `beat(b)` | You write it. Called as the plate presses on a beat: [`beat`](link.md#beat-the-moment-it-lands). |
| `answer(a)` | You may write it. Called with the show's answer to each message you sent. |
| `send(message)` | Asks for something: any message in ["What a gadget may send"](link.md#what-a-gadget-may-send), as a gadget that may play. It gives back the `id` that the answer will carry. |
| `dials` | Your own dials, by name, where they stand now. The performer moves them while you run, so read `dials.amount` each time and keep no copy. (Until 61c-2 they stay as they stood when you were turned on.) |
| `Math.random()` | The same numbers each time the add-on is turned on, so a show that is played again is the same show. They start from the `id` in your file, so another add-on has other numbers. |

It needs a `tick` or a `beat`. The clock is `feed.t` and `b.t`, in thousandths of a second.

There is no `Date`, no timer, no network, no page, no storage, no `import` and no `console`. They are
not switched off: they are not there.

Some things to know:

- **A slow script hears less.** It is given one report at a time and always the newest, so reports
  are missed while it works. Nothing waits for it.
- **A dial glides.** Send where you want it to be, up to four times a second.
- **Refused is not wrong.** Too fast, or the performer has their hand on that dial: the message
  does nothing, `answer` hears why, and the add-on goes on.
- **Do not send from inside `answer` without counting.** Each message has an answer, so that is a loop
  that goes round as fast as the laptop can, and it ends as a flood.
- **`tick` is an ordinary function.** An `async` one works, but an error in it goes nowhere: nobody is
  waiting for its promise, and neither you nor the performer is told.

## What ends it

An add-on that does harm is ended, not warned. The show does not stop for it, and the performer
reads why in one sentence.

| Limit | |
|---|---|
| Time | 20 thousandths of a second for each `tick`, `beat` or `answer`, and 200 for the script's first run. What is cut off sends nothing. |
| Errors and cuts | Five in ten seconds. One in its first run. |
| Memory | About 14 MB of its own. Past that it is over at once. |
| Messages | 100 in a second. Far fewer than that do anything: four dial messages and ten gestures. |
| One message | 2,000 characters. |
| The script | 200,000 characters. |
| At once | Four add-ons. |

Its first report comes only after its first run is through, so do your setting up at the top of the file.

An add-on needs ChromaGlass Home or Pro, as a gadget does, and the show server on the laptop: on
the website it does not start.

## The file

One JSON file, named `<something>.chromaglass-addon.json`:

```json
{
  "format": "chromaglass-addon",
  "version": 1,
  "name": "Slow swirl",
  "description": "Turns the swirl to where its dial stands.",
  "dials": [
    { "key": "amount", "name": "How fast", "min": 2, "max": 20, "value": 8, "step": 0.5 }
  ],
  "script": [
    "let last = -1e9;",
    "function tick(feed) {",
    "  if (feed.t - last < 500) return;",
    "  last = feed.t;",
    "  send({ type: 'dial', dials: { spinRpm: dials.amount } });",
    "}"
  ],
  "made": { "id": "dye-works.slow-swirl", "by": "The Dye Works", "version": "1.0" }
}
```

| Field | |
|---|---|
| `name` | What the performer reads. Needed; cut at 80 letters. |
| `description` | What it does, in a line or two. Cut at 400. |
| `dials` | Up to eight, or none. A ninth and the file is refused. |
| `script` | Needed: the script, as one text or as a list of its lines, which are joined with a line end. 200,000 letters at most. |
| `made` | Needed here, though it is optional on every other file: [who made it](link.md#who-made-it), with at least `id` and `by`. A performer is about to run somebody's program, and should be able to read whose. |

A dial has a `key` (what the script calls it: a small letter, then letters and digits, 32 at most), a `name` (cut at
40 letters; the key when there is none), `min`, `max`, and the `value` it starts at. `step` is optional.
A
`value` past an end starts at that end, one that is not a number starts at `min`, and the performer is told
so; with none, it starts at `min` and nothing is said. A `step` that is not a number above 0 is left out, and
so is a `description` that is not text.

The `id` is the add-on's name for good. A newer file with the same `id` takes the older one's place, and
a set list and a knob go on pointing at it.

A `name` or a `by` made only of letters nobody can see (a zero-width space, say) counts as none, and a dial's
`name` like that gives way to its key. A dial's `min` and `max` may be any two numbers whose difference is one too.

A file that is broken is refused whole, in a sentence that says what is wrong with it. A file with a
[`lock`](link.md#who-made-it) is refused as locked before anything else about it is said.

**No add-on is on when a show opens.** The app keeps the files it was given and not which were
running. The performer turns one on, or an item of the set list does: such an item turns its own on as
it goes up and off again as the next one does, and leaves alone what the performer turned on by hand.

## Trying one

```
node kit/try.mjs my.chromaglass-addon.json
```

The add-on plays through a minute of [the pretend ChromaGlass](link.md#the-pretend-chromaglass)'s song in
a few seconds, with no app and no browser, and what it asks for is printed with what the show said to it.
It makes the moves it would make in the app for the same song: the same sandbox, the same limits, the same
refusals in the same words. It needs what `kit/package.json` lists and nothing else.

- `--seed` (which made-up song; 7 when left out) and `--seconds` (how much of it; 60).
- `--dial=amount=12` puts one of its own dials somewhere else than the file does. Say it once for each.
  One it does not have is said, by its key, on standard error, and nothing is played.
- `--json` prints one line of JSON for each message, and nothing else:
  `{"t":450,"say":{"type":"drop","x":0.4,"y":0.3,"id":1},"answer":{"type":"answer","id":1,"ok":true}}`.
  `t` is the song's clock in thousandths of a second. If the add-on was ended, one last line says so in the
  words the performer would read: `{"t":2200,"end":"It sent far too many messages, so it was stopped."}`.
- It ends with 0 when the song played through, and with 1 when the add-on was ended (with `--json` or
  without), its file was refused, or it was asked for a dial it does not have. The reason for a refused file is the app's own sentence, on standard error.

What it hears, and when, for anyone who builds this or wants to know:

1. The script runs once at 0, and what it sends there is answered.
2. A report each 50 ms from 0, `songAt(seed, t)` with its `type`; and a beat at `n × 60000 / bpm`, to the
   nearest millisecond, `n` from 1, with the tempo the song starts at. When both fall on one moment the
   beat is first, because the plate has pressed before it is reported.
3. Each message is answered before anything else is heard, in the order they were sent, and what `answer`
   sends goes to the end of that line.
4. The show's dials stand where a new show has them (`kit/dials.json`) and glide as the show's do. The
   performer touches nothing.

Two things differ from an evening. A busy laptop skips reports, as "A slow script hears less" says, and
this never does. And the 20 thousandths of a second for a call are counted here in the processor's own
time: a minute in three seconds packs twenty times as many calls into each second, and by the wall's clock
a good script was ended as slow whenever the machine was busy with something else.

## Three to start from

In `kit/addons/`, each short enough to read in a minute and worth changing:

- **`held-note.json`**: a held note turns the swirl for as long as it is held, and lets it go back within five
  seconds of the note ending, to where it was when the note began: the performer may have moved it since the
  last one. A plucked note does nothing, and nor do drums, or a loud band with no note held in it.
- **`drum-drop.json`**: each hit of the drum lets one drop fall at one place, within a seventh of a second.
- **`slow-tilt.json`**: the dish leans slowly one way and then the other, whatever the music does:
  a tenth of the way or more each way, there and back within four minutes, never faster than a twentieth in a
  second, and in steps of no more than a fiftieth.

Each has at least one dial, and each of its dials changes what it does. Wherever its dials are put together,
it is never refused, never ended, and tilts the dish no faster than that.
