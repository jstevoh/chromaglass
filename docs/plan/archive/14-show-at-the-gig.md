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

## ~~14m. Anyone on the venue's network can drive the show~~

- **14m-guest** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-14m-guest-key.md`). (*proposed*, M; moved up by §36f, with a plate per performer): a **guest key**, now that the server has roles: a key
  whose socket may only drop, blow and finger, rate-limited, in the palette's dyes, onto
  a chosen plate, with a Guests level and a kill on the desk and the phone. A singer's
  tablet, a second projectionist, or at a party the audience's phones through a QR code
  on a card. *Measure:* `npm run showkey`: a guest socket's `patch` is dropped.
  - 2026-12-22, #1937: audit (2026-12-22, no code changed): blocked on (1) `server/remote-server.js` keys, auth, roles, and security filtering belonging to Claude Code (`docs/handoff.md`, `.agents/rules/server.md`, and feed rules keep Antigravity out of auth, keys, and server security); (2) the named check (`npm run showkey`, `scripts/showkey.mjs`) having no guest-key case or `patch`-dropped assertion yet (only regular `controller` sockets using `SHOW_KEY`); and (3) wire/protocol shape changes in `src/lib/remoteProtocol.ts` and `/remote-info.json` between `server/` and `src/` for a `guest` role, guest key, chosen plate, Guests level, and kill control. Tracked in `docs/plan/needs/14m-guest-key-and-check.md`. A Claude Code implementation of the server role/key, protocol shape, and `scripts/showkey.mjs` guest check (or splitting the desk/phone UI once those land on `main`) clears `14m-guest`.
  - 2026-12-22, #2006: audit (2026-12-22, no code changed): blocked on (1) `server/remote-server.js` keys, auth, roles, and security filtering belonging to Claude Code (`docs/handoff.md`, `.agents/rules/server.md`, and feed rules keep Antigravity out of auth, keys, and server security); (2) the named check (`npm run showkey`, `scripts/showkey.mjs`) having no guest-key case or `patch`-dropped assertion yet (only regular `controller` sockets using `SHOW_KEY`); and (3) wire/protocol shape changes in `src/lib/remoteProtocol.ts` and `/remote-info.json` between `server/` and `src/` for a `guest` role, guest key, chosen plate, Guests level, and kill control. Tracked in `docs/plan/needs/14m-guest-key-and-check.md`. A Claude Code implementation of the server role/key, protocol shape, and `scripts/showkey.mjs` guest check (or splitting the desk/phone UI once those land on `main`) clears `14m-guest`.
  - 2026-12-22, #2097: audit (2026-12-22, no code changed): blocked on (1) `server/remote-server.js` keys, auth, roles, and security filtering belonging to Claude Code (`docs/handoff.md`, `.agents/rules/server.md`, and feed rules keep Antigravity out of auth, keys, and server security); (2) the named check (`npm run showkey`, `scripts/showkey.mjs`) having no guest-key case or `patch`-dropped assertion yet (only regular `controller` sockets using `SHOW_KEY`); and (3) wire/protocol shape changes in `src/lib/remoteProtocol.ts` and `/remote-info.json` between `server/` and `src/` for a `guest` role, guest key, chosen plate, Guests level, and kill control. Tracked in `docs/plan/needs/14m-guest-key-and-check.md`. A Claude Code implementation of the server role/key, protocol shape, and `scripts/showkey.mjs` guest check (or splitting the desk/phone UI once those land on `main`) clears `14m-guest`.
  - 2026-12-22, #2332: audit (2026-12-22, no code changed): blocked on (1) `server/remote-server.js` keys, auth, roles, and security filtering belonging to Claude Code (`docs/handoff.md`, `.agents/rules/server.md`, and feed rules keep Antigravity out of auth, keys, and server security); (2) the named check (`npm run showkey`, `scripts/showkey.mjs`) having no guest-key case or `patch`-dropped assertion yet (only regular `controller` sockets using `SHOW_KEY`); and (3) wire/protocol shape changes in `src/lib/remoteProtocol.ts` and `/remote-info.json` between `server/` and `src/` for a `guest` role, guest key, chosen plate, Guests level, and kill control. Tracked in `docs/plan/needs/14m-guest-key-and-check.md`. A Claude Code implementation of the server role/key, protocol shape, and `scripts/showkey.mjs` guest check (or splitting the desk/phone UI once those land on `main`) clears `14m-guest`.

## 14r. The flash guard reads one number for the whole wall

- **14g-1a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-14g-1a-one-input-full-level.md`). (S, Claude, open) the mean halves a feed that is on one input only (0.357 RMS was
  0.178 after this change) and cancels two sides of opposite polarity. The auto gain covers the
  first. If the hardware reading shows a quiet feed struggling, follow the louder side instead.

- **14g-1c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-14g-1c-input-facts.md`). (S, Claude, open) the Sound panel says nothing of the input's sample rate, channel
  count or clipping. After the hardware reading, show them on the desk and the phone.
  - 2026-12-25, #2359: on the native app, "channels not reported" is the normal answer. The two channels can be   read off the audio graph instead. The clipping warning is still unread on a real interface.
  - 2026-12-25, #2332: clipping below full scale, in a preamp or the player ahead of the input, leaves no   flat top at full scale and is not seen. The rule also assumes the samples arrive unresampled; a   flat top resampled to another rate may ripple and be missed.
  - 2026-12-25, #2332: Chromium's fake microphone beeps at full scale (peak 1.000, 2872 samples there in   4 s), so the warning on it is correct and a check's quiet control has to be its own tone.

- **14r-13a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-14r-13-lens-pick.md`). (S, shipped here): a projector lens draws Classic until its own pass and the
  display it reads from are both built; a failed display no longer gives a black picture.
  `npm run lenspick`.

- **14r-13c** — **Shipped** 2026-12-26, #2368 (`docs/plan/log/2026-12/26-14r-13c-wall-relaunches.md`). (S, open): read the MacBook Pro's logs for 1:00 to 1:15 PM Pacific on 2026-12-24
  (the app's own log, the projector trials' logs, the display's sleep and mode changes) and name
  which event the owner saw. A read-only search was started from this PR's thread.

- **14ae-4b** — **Shipped** 2026-12-25, #2339 (`docs/plan/log/2026-12/25-14ae-4b-drawer-under-plate-bar.md`). (S, Claude, open) `npm run soundwords` is red on main (971c002, 15/16): its click on
  Record options is taken by the open settings panel, so the run stops there and the checks after
  it never run.

- **14g-1d** — **Shipped** 2026-12-25, #2354 (`docs/plan/log/2026-12/25-opensource-browser-build.md`). *The Source opens on Off is red for the same reason* (S, open). `npm run opensource` (part
  browser4) has one red line at 91d36e29, "the Microphone comes back in a relaunched app, on the input it
  was on", 29 of 30. With the same launch line it reads 30 of 30 on GitHub's launch path. One line in
  `scripts/opensource.mjs`.
- **14g-1b** — **Shipped** 2026-12-26, #2479 (`docs/plan/log/2026-12/26-14g-1b.md`). (S, Claude, open) the interface moved to another USB socket while the app is closed:
  its id is new and WebKit hides names before the first capture, so it cannot be recognised and
  has to be picked from the list. Open the default input once to unlock the names, then match.
  Only for an interface with no serial number: the owner's has one and keeps its id on any socket.
  Check: `npm run inputsocket` (`--owed=moved,later`).
  - 2026-12-26, #2479: Real-Mac verification on an interface with no serial number is tracked in `docs/plan/needs/14g-1b-socket-mac.md`.
  - 2026-12-26, #2479: `docs/plan/14-show-at-the-gig.md:550` still carries `(\`--owed=moved,later\`)` so this PR avoids editing a section file.

- **14g-1e** — **Shipped** 2026-12-26, #2479 (`docs/plan/log/2026-12/26-14g-1b.md`). *A line of the knocked cable check passes on nothing* (S, open). "and it asks for no other input
  in the meantime" is true when the app asks for nothing at all. It reads 3 asks today; it should also
  want at least one, as the line on the twin already does.
