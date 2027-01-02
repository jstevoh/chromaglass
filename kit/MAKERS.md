# What you make is yours

You can build things for ChromaGlass: a gadget that listens to the show or plays it, a look
or a song show to share, a small script that adds a behavior. This page says who owns what,
and what you may charge for.

## What you may do

- **You own what you make.** ChromaGlass claims no part of your gadget, your files or your code.
- **Give it away or sell it, wherever you like,** at any price: your own site, a craft
  market, a shop for downloads. You keep all of it. There is no fee, no share and nobody to ask.
- **Start from the examples.** They are MIT, so you may use them in something you sell. Keep
  their licence note with the parts you kept.
- **Choose your own terms.** Your work does not have to be open source.

ChromaGlass itself is not open source, and its licence keeps other people from selling
ChromaGlass. That limit is about our program. Something that talks to ChromaGlass through this
kit, or a file made with it, and holds none of our program's code, is yours to sell.

## What we ask

- **Say it is "for ChromaGlass".** Please don't call it official, approved or made by us, and
  don't use our logo.
- **Sell only what is yours.** Music, pictures, fonts and code by someone else need that
  person's yes. Our own looks and packs, passed on as they came, are not yours to sell; a
  look you made or truly reworked is.
- **Don't sell, share or lend ChromaGlass keys.**
- **Say what it does before someone pays:** which dials it moves, which version you tried it
  with, and that connecting a gadget needs ChromaGlass Home or Pro.
- **Warn people about flashing lights** if yours can flash.
- **Look after your buyers.** Payment, tax, refunds, support and electrical safety are between
  you and them. We take no part in the sale and make no promise about your work.

## Files in this kit

- `kit/MAKERS.md` — this page.
- `kit/dials.json` — every dial a gadget may turn, with desk words, range, default, step, and unit (built from the app tables).
- `kit/formats.md` — human-readable reference for the five shared files (looks, sequences, set lists, liquids, and song shows).
- `kit/formats/` — machine-readable JSON Schemas for the five shared files (`look.schema.json`, `sequence.schema.json`, `setlist.schema.json`, `liquids.schema.json`, `songshow.schema.json`) and `steps.json` (dial step sizes for the checker), generated from the app tables by the build.
- `kit/check.mjs` — standalone Node checker (`node kit/check.mjs file.json`, `--json` for structured output).
- `kit/files/` — ten starter example files (two looks, two sequences, two set lists, two liquids, two song shows) with a `README.md` saying what to change first.
- `kit/pretend.mjs` — stand-in show server for building gadgets without the app.

## What to know before you charge

**A file you sell can be copied.** ChromaGlass has no lock for paid files today. Someone who
buys your look can pass it on, just as with a brush set or a font. A gadget does not have this
problem, since you are selling the object.

**There is a place kept for a lock.** The file format sets aside `lock`, and `maker` inside the
`made` block, for paid files later. Leave them out for now: ChromaGlass refuses a file with a
lock it doesn't understand, and says so. Do fill in `by`, `about` and `terms` in the `made`
block: they are shown to whoever opens the file.

**Every maker's work runs inside the same limits.** Paid or free, it can do no more than the
kit allows, and the person playing the show can always stop it.
