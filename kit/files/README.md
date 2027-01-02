# Example shared files

Ten starter files for ChromaGlass — two of each shared format (looks, sequences, set lists, liquids, and song shows). Every file carries its own `$schema` pointer for editor completion, a `made` block credited to ChromaGlass under MIT, and no room settings. All songs and artists are invented.

Check all ten at once with Node alone:

```sh
node kit/check.mjs kit/files/*.json
```

See [../formats.md](../formats.md) for every field and limit, and [../MAKERS.md](../MAKERS.md) for how sharing works.

## Looks

- `look-harbour-clock-dish.chromaglass-preset.json` — Lamp-ground oil dish built from Lava Pop with teal water, warm amber/coral/yellow cells, a deeper bowl curve, and kick/snare hands. Change `settings.oilTension` first (lower toward `0.5` for softer pools or raise to `1` for tight round cells).
- `look-night-bloom.chromaglass-preset.json` — Dark-ground two-plate six-way kaleidoscope built from Fractal Dream with additive overlap, glowing particles, and high-overtone mirror spin. Change `settings.kaleidoSpin` first (set closer to `0` to still the mirror or raise magnitude to spin faster).

## Sequences

- `sequence-slow-opener.chromaglass-sequence.json` — Looping timed room opener carrying its own embedded `user-harbour-dawn` look before stepping through built-in looks. Change `sequence.stages.0.seconds` first (shorter for a brisker opening, longer to hold the calm wash).
- `sequence-song-arc.chromaglass-sequence.json` — Non-looping section-driven arc with an embedded `user-amber-pulse` look, song metadata, and a closing hold stage. Change `sequence.stages.0.transition` first (smaller for sharper cuts between sections, larger for slower dissolves).

## Set lists

- `setlist-evening-room.chromaglass-setlist.json` — Calm four-item set using short `look`/`saved`/`sequence` keys and embedding its own custom look and sequence. Change `items.0.fade` first (lower for a snappier entry, higher for a longer crossfade).
- `setlist-club-night.chromaglass-setlist.json` — High-energy four-item set pairing fast built-in looks, an embedded look, and the built-in verse-chorus sequence with tight fades and active rides. Change `items.1.controls.audioImpact` first (lower to soften the beat drive, raise toward `1` for harder kicks).

## Liquids

- `liquids-heavy-inks.liquids.json` — Two dense, polar studio bottles (Honey Resin and Iron Gall) that sink, drag, and shift pH indicator baths toward pink. Change `liquids.0.behaviour.weight` first (closer to `0` to float near neutral, up to `0.5` to sink harder).
- `liquids-surface-drivers.liquids.json` — Two active bottles (Citrus Cut soap solvent and Cobalt Slurry magnetic ink) for tearing films open and pulling patterns with a magnet. Change `liquids.0.behaviour.soap` first (lower for gentler film breaks, up to `1` for sharper curls).

## Song shows

- `songshow-tide-clock.json` — Cue sheet carrying an embedded `user-kelp-wash` look, a positioned wall pour, a chorus look fade, a slow bridge speed glide, and a drain and fade to black at the end. Change `shows.0.actions.2.when.sec` first (earlier or later in the track to shift when the teal pour lands).
- `songshow-brass-rain.json` — Cue sheet on a built-in look with a mirror on every chorus and off on every verse, a burst on the drop, a zoom in and back out, new dyes every 16 kicks, a logo reveal, and the signoff. Change `shows.0.actions.3.what.zoom` first (lower for a milder push-in, higher for a deeper close-up).

A step does its one thing and stays done: `kaleidoscope` keeps its folds, `zoom` stays in, and `blackout` leaves the room dark, into the next song too. So give each its way back, as these two do. Both start with `lights-up`, in case the song before them ended dark.
