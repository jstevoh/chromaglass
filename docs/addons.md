# Add-ons: a script that plays along

*Not open yet. Nothing in ChromaGlass turns an add-on on, there is no file to share one in, and
this page may change until there is (PLAN 61c). It is here for whoever builds the next pieces.*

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
| `dials` | Your own dials, by name, as they stood when you were turned on. |
| `Math.random()` | The same numbers each time the add-on is turned on, so a show that is played again is the same show. |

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
