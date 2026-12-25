# Archive: 14. The show at the gig: hearing, timing, speed and the picture on the wall

The closed items of [`docs/plan/14-show-at-the-gig.md`](../14-show-at-the-gig.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
## 14d-2. No kick drum, no beat: the 1920s records (shipped)

**Shipped**: the ear's `beat` is the kick where a kick keeps time and the band's whole-range attack (SuperFlux, 60 Hz–4 kHz) where none does, entrained to the band's period; Kick hit and the beat clock follow it (`npm run pulse`). The six 1920s song films went from 3–22 beats a minute to 37–109. The story is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

## ~~14m. Anyone on the venue's network can drive the show~~

**Shipped, this PR** (`npm run showkey`: 11 of 33 on the old server, 33 of 33 now). Story in `docs/plan-shipped.md`.
Left open from it:

- ~~**14m-mark**~~ (S): a big logo reaches the network display. **Shipped** (`npm run phonelink`). Story in `docs/plan-shipped.md`.
- ~~**14m-lan**~~ (S): the laptop's page at its Wi-Fi address says to open it at localhost. **Shipped** (`npm run phonelink`). Story in `docs/plan-shipped.md`.
- ~~**14m-https**~~ (M): a network display at a Wi-Fi address starts, over https on `PORT + 443` with a self-signed certificate. **Shipped** (`npm run netdisplay` 3 → 11 of 11). Story in `docs/plan-shipped.md`. Left: **14m-https-wall** (S, the Mac): a TV's or a second Mac's browser takes the warning once and draws the plate (judging §136).
## ~~14n. One malformed message can end the plate~~

**Shipped, #322.** Story in `docs/plan-shipped.md`.

## ~~14o. The song-ID Worker is open to anyone~~

**Shipped, this PR** (`npm run fingerprint-worker`: 7 of 19 on the old Worker, 19 of 19 now).
Story in `docs/plan-shipped.md`. Left open from it:

- ~~**14o-smoke**~~ (S): the deployed Worker, measured from a cloud session on 2026-10-24. Story in `docs/plan-shipped.md` §14o-smoke (moved 2026-10-29, 19m-2). Left: whether a well-known commercial track comes back named, which needs a recording no cloud session should send.
## ~~14o. The song-ID Worker is open to anyone~~
- ~~**14o-count**~~ **parked: the song-ID Worker was retired with Song ID on 2026-11-27 and is kept in `archive/song-id/`** (S): the counters are in Workers KV, which takes one write a second per
  key and, on the free plan, 1000 writes a day; each lookup writes two keys, so the
  free plan meters about 500 lookups a day, and a second lookup from one address in the
  same second can be refused as busy. A store that refuses answers 503 `busy` with CORS
  (`npm run fingerprint-worker`, check 8). *Fix:* a Durable Object counter, or the paid
  plan's quota. *Measure:* the same harness with a store that allows one write a second.

## 14r. The flash guard reads one number for the whole wall

- **14r-8a** — **Shipped** 2026-12-17, #1675 (`docs/plan/log/2026-12/17-14r-8-showwarn.md`). (S, open): the projector window and Warn-button half of `14r-8` (`CastDisplay` layer, channel forward, desk and phone Warn buttons; `14r-8` in `docs/plan/14-show-at-the-gig.md` is italicised `*14r-8.*`, so the log names this split id).

- **14r-8b** — **Shipped** 2026-12-17, #1682 (`docs/plan/log/2026-12/17-14r-8b-showwarning-check.md`). (S, open): `showwarning` check for the projector window and Warn with the switch off (`docs/plan/needs/14r-8-showwarning-check.md`), plus the Record take half of `14r-8` (`hooks/useRecorder.ts`) waiting until after the Dec 30 show.
  - 2026-12-17, #1675: holds the `showwarning` check owed and the Record half of `14r-8` (`hooks/useRecorder.ts`) until after the Dec 30 show.
  - 2026-12-17, #1682: check half done here; the Record take is what is left, and waits for after the   Dec 30 show (`docs/plan/needs/14r-8-showwarning-check.md`, now `Need: owner`).
- **14s-2** — **Shipped** 2026-12-19, #1807 (`docs/plan/log/2026-12/19-gate-a-page-rows-11-14-31.md`). (S, shipped 2026-12-19): **The second song is heard where there is no
  `captureStream`.** The file road's `MediaStreamDestination` is made again when its track
  has ended, so a set played from files is heard past its first song in WebKit (the native
  app, Safari, an iPhone). `npm run secondsong`. Gate A row 14; the native app's own reading
  is `docs/plan/needs/14s-2-mac.md`.
- **14g-1** — **Shipped** 2026-12-24, #2130 (`docs/plan/log/2026-12/24-14g-1-interface-restart-stereo.md`). (S, Claude, open) the Mac app comes back listening to its audio interface after a restart,
  says so and waits when it is missing, and hears both its inputs. Shipped by this entry.
