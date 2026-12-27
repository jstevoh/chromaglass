# ChromaGlass shared file formats

This page describes the five JSON files people share with ChromaGlass: looks, sequences, set lists, liquids, and song shows.

Every format has a machine-readable JSON Schema generated from the app's own tables during the build:

- `kit/formats/look.schema.json`
- `kit/formats/sequence.schema.json`
- `kit/formats/setlist.schema.json`
- `kit/formats/liquids.schema.json`
- `kit/formats/songshow.schema.json`

The dials a gadget may turn (with desk labels, ranges, defaults, and units) live in `kit/dials.json`. Dial step sizes live in `kit/formats/steps.json` rather than inside the schemas, because JSON Schema floating-point multiples reject values like 0.1 against 0.01.

## Checking a file

Run the standalone checker with Node alone (no extra packages needed):

```sh
node kit/check.mjs my-look.json
node kit/check.mjs --json my-look.json other.json
```

`check.mjs` reads the schemas in `kit/formats/` and `kit/formats/steps.json`. It lists every fault it finds, names the field, gives both ends for a number past its limits, and exits 0 only when every file opens with nothing wrong. With `--json`, it prints one JSON array with an entry for each file.

Common rules across all five files:

- A `$schema` line at the top is for editors and is always allowed.
- Files are limited to 8,000,000 characters and 24 levels of nesting.
- Optional fields left out are fine unless the object round them cannot open or would be dropped (such as a `song` without `artist`).
- An older `version` number is allowed; a newer one than the app knows is reported.
- Single-line text (`name`, `id`, `title`, `artist`, `isrc`, `createdAt`, `by`) may not hold control characters, odd line breaks, bidi overrides, or leading/trailing spaces. Prose (`description`, `notes`, `about`, `terms`) allows newlines and tabs.
- An `id` field is at most 120 characters; ids that do not match the app's prefix or rules are replaced on import.
- All five files use the same optional `song` block: `title` (up to 300 characters), `artist` (up to 300 characters), optional `isrc` (up to 40 characters), and optional `durationSec` (above 0 to 86400).
- On a look, sequence, set list, liquid, or song show, an optional `made` block records who made it (see [Who made it and locks](#who-made-it-and-locks)). A `lock` field on the file, or on anything it carries, refuses the whole file.

## Looks

A saved look (`*.chromaglass-preset.json`) carries its settings, optional dye and pour lists, optional dish liquids, and optional song link.

Top-level fields:

- `format`: required, `"chromaglass-preset"`. Without this line the file does not open.
- `version`: optional whole number, 1 to 9.
- `id`: optional, starts with `user-`, up to 120 characters.
- `name`: optional, up to 200 characters.
- `description`: optional prose, up to 4000 characters.
- `createdAt`: optional timestamp text, up to 40 characters.
- `fromPreset`: optional built-in look id, up to 120 characters, not starting with `user-`.
- `settings`: required object of look settings (and room settings when carried). Full ranges for every setting are in `look.schema.json`, and step sizes are in `steps.json`.
- `contract`: optional list of palette dye indices (0 to 23). The app keeps the first 8 entries and drops the rest.
- `injectStyles`: optional list of pour style ids (each up to 120 characters). The app keeps the first 6 entries and drops the rest.
- `liquids`: optional list of liquid ids (each up to 120 characters). The app keeps the first 8 entries and drops the rest.
- `song`: optional song block (`title`, `artist`, `isrc`, `durationSec`).
- `made`: optional maker block.
- `lock`: forbidden; refuses the whole file.

Inside `settings`, two fields are nested blocks:

- `audioMappings`: one or more of audioMappings.velocity, audioMappings.density, audioMappings.color, audioMappings.rotation, each one of `none`, `volume`, `bass`, `mid`, `treble`, `energy`, `timbre`, `complexity`.
- `sceneMappings`: list of patch cords. The app keeps the first 32 entries and drops the rest. Each cord may carry:
  - `feature` (required, up to 120 characters), `setting` (required; a patchable dial or hand target), `depth` (required, −100 to 100).
  - `source`: optional, up to 120 characters.
  - `layer`: optional, 0 to 7 or `all`.
  - `area`: optional whole number, 0 to 7 (only when `setting` is a hand target such as `areaHeat`, `areaStir`, `areaPour`, `areaHue`, `areaPress`, `areaBlow`, `areaAir`, or `areaStone`).
  - `mode`: optional, `follow` or `gate`.
  - `gain`: optional, 0 to 10.
  - `band`: optional pair of frequencies, low below high, each 20 to 20000.
  - `threshold`: optional, 0 to 1.
  - `attack`: optional, 0 to 10.
  - `release`: optional, 0 to 10.
  - `size`: optional, 0.02 to 1.
  - `volume`: optional, 0 to 40.
  - `drops`: optional whole number, 1 to 16.
  - `wander`: optional, 0 to 1.
  - `at`: optional pair of dish radii from the middle (`[across, down]`), each −1 to 1 (kept within the dish's rim), used when `area` is absent (ignored on Bottle, Blow and Air stone).
  - `bottle`: optional whole number, −8 to 8.
  - `masters`: optional list (no duplicates) from `audioImpact`, `kickBloom`.
  - `role`: optional, one of `pulse`, `heat`, `press`, `bloom`, `stream`, `swell`, `bottle`, `dose`, `spin`, `blow`, `air`, `stone`, `needle`.
  - `liquid`: optional built-in liquid id (such as `water`, `oil`, `soap`, `glycerine`, `ferrofluid`).

```json
{
  "format": "chromaglass-preset",
  "version": 9,
  "id": "user-evening-wash",
  "name": "Evening Wash",
  "description": "Slow warm wash with gentle kick breathing.",
  "createdAt": "2026-12-26T00:00:00.000Z",
  "settings": {
    "glow": 0.4,
    "exposure": 0.9,
    "openingSame": true,
    "blendMode": "screen",
    "audioMappings": {
      "velocity": "bass"
    },
    "sceneMappings": [
      {
        "source": "hits",
        "feature": "kickHit",
        "setting": "areaPress",
        "depth": 0.5,
        "layer": 1,
        "area": 2,
        "mode": "gate",
        "gain": 2,
        "band": [60, 200],
        "threshold": 0.4,
        "attack": 0.1,
        "release": 0.3,
        "size": 0.4,
        "volume": 0.5,
        "drops": 3,
        "wander": 0.2,
        "bottle": 1,
        "masters": ["audioImpact"],
        "role": "press",
        "liquid": "oil"
      }
    ]
  },
  "contract": [0, 2],
  "injectStyles": ["drop", "pour"],
  "liquids": ["oil"],
  "song": {
    "title": "Evening Song",
    "artist": "Example Band",
    "isrc": "USRC17607839",
    "durationSec": 200
  },
  "fromPreset": "classic"
}
```

## Sequences

A sequence file (`*.chromaglass-sequence.json`) holds a list of stages and any saved looks those stages reference.

Top-level fields:

- `format`: required, `"chromaglass-sequence"`.
- `version`: optional whole number, 1 to 1.
- `sequence`: required object holding the sequence itself.
- `presets`: optional list of saved looks (up to 500 entries), each following `look.schema.json`.
- `lock`: forbidden; refuses the whole file.

Inside `sequence`:

- `id`: optional, starts with `seq-`, up to 120 characters.
- `name`: optional, up to 200 characters.
- `description`: optional prose, up to 4000 characters.
- `loop`: optional, `true` or `false`.
- `builtIn`: optional, `true` or `false`.
- `song`: optional song block (`title`, `artist`, `isrc`, `durationSec`).
- `made`: optional maker block.
- `lock`: forbidden; refuses the whole file.
- `stages`: required list (up to 500 entries).

Inside each stage:

- `id`: optional, up to 120 characters.
- `name`: optional, up to 200 characters.
- `seconds`: optional, 1 to 86400.
- `advance`: optional, one of `time`, `section`, `hold`.
- `advanceSection`: allowed only when `advance` is `section`; holds `section` (`intro`, `verse`, `chorus`, `bridge`, `drop`, `outro`, `any`) and optional whole number `nth` (1 to 99).
- `presetId`: optional look id, up to 120 characters.
- `settings`: optional block of look settings plus `pacing` and `songFollow` (no other room settings are kept).
- `paletteSize`: optional, 0 to 24.
- `paletteLead`: optional, 0 to 24.
- `macro`: optional, `true` or `false`.
- `transition`: optional, 0 to 3600.
- `pace`: optional block with `endDark` (`true` or `false`) and `moments` (list without duplicates from `pour`, `burst`, `dyes`, `drain`).

```json
{
  "format": "chromaglass-sequence",
  "version": 1,
  "sequence": {
    "id": "seq-evening",
    "name": "Evening Arc",
    "description": "Opens calm and lifts for the chorus.",
    "loop": true,
    "builtIn": false,
    "song": {
      "title": "Evening Song",
      "artist": "Example Band",
      "durationSec": 200
    },
    "stages": [
      {
        "id": "st-1",
        "name": "Verse",
        "seconds": 30,
        "advance": "section",
        "advanceSection": {
          "section": "chorus",
          "nth": 1
        },
        "presetId": "user-evening-wash",
        "settings": {
          "glow": 0.4,
          "kaleidoscope": 4,
          "pacing": 0.5
        },
        "paletteSize": 3,
        "paletteLead": 0,
        "macro": false,
        "transition": 4,
        "pace": {
          "endDark": true,
          "moments": ["pour", "burst"]
        }
      }
    ]
  },
  "presets": [
    {
      "format": "chromaglass-preset",
      "version": 9,
      "id": "user-evening-wash",
      "name": "Evening Wash",
      "settings": {
        "glow": 0.4
      }
    }
  ]
}
```

## Set lists

A set list (`*.chromaglass-setlist.json`) orders built-in looks, saved looks, and sequences for a show.

Top-level fields:

- `format`: optional, `"chromaglass-setlist"`.
- `version`: optional whole number, 1 to 1.
- `name`: optional, up to 200 characters.
- `show`: optional block with `logoRevealKeep` (`true` or `false`; must contain at least one switch).
- `items`: required list, 1 to 2000 entries.
- `presets`: optional list of saved looks (up to 500 entries), each following `look.schema.json`.
- `sequences`: optional list of sequences (up to 200 entries), each following `sequence.schema.json` (up to 500 stages each).
- `made`: optional maker block.
- `lock`: forbidden; refuses the whole file.

Inside each item:

- `id`: optional, up to 120 characters.
- One target is required: `look`, `saved`, or `sequence` (each up to 120 characters), or `kind` (`look`, `saved`, or `sequence`) together with item.ref (up to 120 characters).
- `name`: optional, up to 200 characters.
- `fade`: optional, 0 to 60 seconds.
- `song`: optional song block (`title`, `artist`, `isrc`, `durationSec`).
- `controls`: optional numeric look settings (no room settings).
- `rides`: optional list of setting keys (up to 64 entries).

```json
{
  "format": "chromaglass-setlist",
  "version": 1,
  "name": "Friday Set",
  "show": {
    "logoRevealKeep": true
  },
  "items": [
    {
      "id": "i1",
      "saved": "user-evening-wash",
      "name": "Evening Wash",
      "fade": 4,
      "song": {
        "title": "Evening Song",
        "artist": "Example Band"
      },
      "controls": {
        "glow": 0.4,
        "kaleidoscope": 4
      },
      "rides": ["glow", "spinRpm"]
    },
    {
      "id": "i2",
      "sequence": "seq-evening",
      "name": "Evening Arc"
    },
    {
      "id": "i3",
      "look": "classic",
      "name": "Classic"
    }
  ],
  "presets": [
    {
      "format": "chromaglass-preset",
      "version": 9,
      "id": "user-evening-wash",
      "name": "Evening Wash",
      "settings": {
        "glow": 0.4
      }
    }
  ],
  "sequences": [
    {
      "id": "seq-evening",
      "name": "Evening Arc",
      "stages": [
        {
          "name": "Opening",
          "seconds": 30,
          "presetId": "classic",
          "transition": 4
        }
      ]
    }
  ]
}
```

## Liquids

A liquids file (`*.liquids.json`) defines custom bottles for the shelf.

Top-level fields:

- `format`: optional, `"chromaglass.liquids"`.
- `version`: optional whole number, 1 to 1.
- `liquids`: required list of 1 to 64 entries (distinct from a look's `liquids` list, which keeps 8 ids).

Inside each liquid:

- `id`: optional, starts with `custom-`, up to 120 characters.
- `name`: required, up to 40 characters.
- `color`: optional lowercase hex colour (`#rrggbb`).
- `description`: optional trimmed prose, up to 200 characters.
- `drop`: optional block with:
  - `size`: 1 to 8 cells.
  - `amount`: 0 to 3.
  - `heat`: 0 to 1.
- `behaviour`: optional block with (0 is dropped on save because it matches water):
  - `weight`: −0.5 to 0.5.
  - `polarity`: −1 to 1.
  - `soap`: 0 to 1.
  - `body`: 0 to 1.
  - `repel`: 0 to 1.
  - `acid`: −1 to 1.
  - `magnetic`: 0 to 1.
- `made`: optional maker block.
- `lock`: forbidden; refuses the whole file.

```json
{
  "format": "chromaglass.liquids",
  "version": 1,
  "liquids": [
    {
      "id": "custom-silk",
      "name": "Mercury Silk",
      "color": "#c8d0e0",
      "description": "Heavy and slick: sinks and keeps an edge.",
      "drop": {
        "size": 3,
        "amount": 1.2,
        "heat": 0.1
      },
      "behaviour": {
        "weight": 0.4,
        "polarity": -0.7,
        "soap": 0.1,
        "body": 0.2,
        "repel": 0.5,
        "acid": 0.3,
        "magnetic": 0.1
      }
    }
  ]
}
```

## Song shows

A song shows file pairs songs with looks and timed actions, plus any saved looks they carry.

Top-level fields:

- `kind`: required, `"chromaglass-song-shows"`.
- `version`: optional whole number, 1 to 1.
- `shows`: optional list (up to 2000 entries).
- `looks`: optional list of saved looks (up to 500 entries), each following `look.schema.json`.
- `lock`: forbidden; refuses the whole file.

Inside each show:

- `id`: optional, up to 120 characters.
- `song`: required song block (`title`, `artist`, `isrc`, `durationSec`).
- `look`: required look reference with `kind` (`preset` or `saved`), `id` (up to 120 characters), and optional `name` (up to 200 characters).
- `actions`: optional list (up to 500 entries).
- `notes`: optional prose, up to 4000 characters.
- `made`: optional maker block.
- `lock`: forbidden; refuses the whole file.

Inside each action: `id` (optional, up to 120 characters), `when`, and `what`.

`when` chooses one trigger by `at`:

- `start`: no extra fields.
- `time`: optional `sec`, 0 to 3600.
- `section`: required `section` (`intro`, `verse`, `chorus`, `bridge`, `drop`, `outro`, `any`), optional `nth` (1 to 99), optional `beatsAhead` (1 to 64, whole number).
- `kick`: optional `every`, 1 to 64 (whole number).
- `before-end`: optional `sec`, 0 to 600.
- `last-beat`: optional `beatsAhead`, 1 to 64 (whole number).

`what` chooses one action by `do`:

- `look`: required `look` (`kind` `preset` or `saved`, `id`, optional `name`), optional `fade` (0 to 60).
- `drain`, `clear`, `seed`, `burst`, `dyes`, `title`, `signoff`: no extra fields.
- `zoom`: optional `zoom` (1 to 16), optional `over` (0 to 30).
- `kaleidoscope`: optional `folds` (0 to 12, whole number).
- `blackout`: optional `over` (0 to 30).
- `lights-up`: optional `over` (0 to 30).
- `logo`: optional `beats` (1 to 32, whole number).
- `set`: required `key` (numeric look setting) and `value` (held to that setting's range in `look.schema.json`), optional `over` (0 to 60).
- `pour`: required `color` (lowercase `#rrggbb`), optional `amount` (0.05 to 1), optional `x` (0 to 1) and `y` (0 to 1) together, and optional `wall` (`true`, only when both `x` and `y` are present).

```json
{
  "kind": "chromaglass-song-shows",
  "version": 1,
  "shows": [
    {
      "id": "song-1",
      "song": {
        "title": "Evening Song",
        "artist": "Example Band",
        "durationSec": 200
      },
      "look": {
        "kind": "saved",
        "id": "user-evening-wash",
        "name": "Evening Wash"
      },
      "actions": [
        {
          "id": "a1",
          "when": {
            "at": "start"
          },
          "what": {
            "do": "title"
          }
        },
        {
          "id": "a2",
          "when": {
            "at": "time",
            "sec": 60
          },
          "what": {
            "do": "look",
            "look": {
              "kind": "preset",
              "id": "classic",
              "name": "Classic"
            },
            "fade": 4
          }
        },
        {
          "id": "a3",
          "when": {
            "at": "section",
            "section": "chorus",
            "nth": 2,
            "beatsAhead": 2
          },
          "what": {
            "do": "zoom",
            "zoom": 4,
            "over": 3
          }
        },
        {
          "id": "a4",
          "when": {
            "at": "kick",
            "every": 4
          },
          "what": {
            "do": "kaleidoscope",
            "folds": 6
          }
        },
        {
          "id": "a5",
          "when": {
            "at": "before-end",
            "sec": 6
          },
          "what": {
            "do": "blackout",
            "over": 4
          }
        },
        {
          "id": "a6",
          "when": {
            "at": "last-beat",
            "beatsAhead": 2
          },
          "what": {
            "do": "pour",
            "color": "#4da3ff",
            "amount": 0.6,
            "x": 0.2,
            "y": 0.3,
            "wall": true
          }
        }
      ],
      "notes": "Keep the opening dim until the chorus."
    }
  ],
  "looks": [
    {
      "format": "chromaglass-preset",
      "version": 9,
      "id": "user-evening-wash",
      "name": "Evening Wash",
      "settings": {
        "glow": 0.4
      }
    }
  ]
}
```

## Who made it and locks

Any shared look, sequence, set list, liquid, or song show may carry an optional `made` block with plain text only:

- `id`: up to 80 characters (lowercase letters, digits, `.`, and `-`).
- `version`: up to 20 characters.
- `by`: up to 80 characters, single line.
- `about`: up to 400 characters, prose.
- `terms`: up to 4000 characters, prose.
- `maker`: up to 500 characters (reserved for a future public key).

`lock` is reserved for future locked files and is refused whole wherever a `made` block could stand, or at the top of the file, whatever its value (`true`, `false`, `null`, text, or an object).
