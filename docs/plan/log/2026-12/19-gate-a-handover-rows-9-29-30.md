# 54n-1, 54n-2c: the hand-over's three Gate A rows

Ships: 54n-1, 54n-2c

Rows 9, 29 and 30 of the Gate A list (PLAN 54n-A) are the hand-over itself: an installed
Electron copy updates into the native app (and a Mac below macOS 26, which the native app
cannot run on, is never handed it), the show and the licence come across, and so does the
page's own storage, which lives in Chromium's profile and which the native app's web view
cannot open.

**Row 9, the version gate (54n-1).** electron-updater's own rule (`isUpdateSupported`, read
in 6.8.10) compares `os.release()`, the Darwin version, with a feed's
`minimumSystemVersion`, and a release it refuses is reported as no update at all. The
hand-over's feed (`scripts/handoverfeed.mjs`, which writes it for a version and a zip) says
`minimumSystemVersion: 25.0.0` (Darwin 25 is macOS 26), `minimumMacOS: 26.0` and
`handover: true`; the first two hold every copy already installed, because that rule is in
every Electron release we have shipped. From this release on, `desktop/updates.js` also
reads the system's own version (`macOSHold`, from `process.getSystemVersion()`), so a held
Mac is told why: Check for updates answers "ChromaGlass stays on this version" with "needs
macOS 26 or newer; this Mac has macOS 15.5", and the state carries `held` and `handover`
for the page. A version it cannot read, or a floor it cannot read, holds (fails closed).
`npm run handover` reads the feed back as electron-updater does, through its rule mirrored
and through `updates.js`'s wrapped gate, on six Macs (14.7.2, 15.5, 15.7.3, 26.0, 26.2,
27.0) and on Macs whose version cannot be read: the three below 26 held by both rules, the
three on 26 and up let through, a release with no floor holding nobody, a feed with only
the library's floor still held by the library after `macOSHold`, and a held Mac whose macOS
and kernel become 26's finding the hand-over at its next look.

**Rows 29 and 30, the carry (54n-2c).** At its first launch the native app copies from
Electron's folder (`~/Library/Application Support/ChromaGlass`) into its own: `show.json`,
`license.json`, `tvs.json`, the assistant's notes, the TLS certificate and
`handover-kit.json` (`Handover.swift`, `carry`). What the native app already has is kept,
and a note (`handover.json`) says what came, what was kept and what was left. A test copy
with its own folder (`CHROMAGLASS_USER_DATA`) reaches for no Electron folder unless
`CHROMAGLASS_HANDOVER_FROM` names one. `live-keys.json` stays behind: it is sealed with
Chromium's Safe Storage key (13-native-5a). The page's storage crosses as the show kit
(54n-2's one file): while a hand-over release is found, downloading or ready, the Electron
page writes its kit to `handover-kit.json` at once, on each change of state and every five
minutes (`src/lib/handoverKit.ts`, `startHandoverWriter`; main.js keeps it only while the
state says hand-over), and the native page, at its first start, is handed the kit once
(`handover-kit` message; the file is renamed `handover-kit-taken.json`) and imports it
before it draws, then starts again on it. A second start is handed nothing, so later work is
never imported over.

`npm run handover`: 41 of 41. It writes a kit from a page with all 35 carried stores filled, through
the real `exportShowKit` three times as the update moves on, imports it into an empty page
with the real `importShowKit`, and compares every carried store byte for byte (no store
differs; the licence token rides in `license.json`, not in the kit). With `--break` (the
floor taken off the feed, `macOSHold` holding nobody, a plain `writeFile` save) 27 of 41, the
gate, feed and save lines red. A store changed while the download runs must reach the next
kit, a kit of exactly 64 MB is kept and one byte more refused, and the wiring lines read
the source with its comments taken out. `npm run macshell -- --core` with a Swift toolchain in a cloud
session: 158 of 158 (142 before), the new lines the carry byte for byte, the keys left, the
note, the kept file, the kit handed once, the test copy's folder, and the native app
refusing to write a kit. `npm run showkit` 27 of 27 and `npm run showkitapp` 10 of 10
unchanged. `npm run desktop` under xvfb: 16 of 18, the same two lines that fail on main in a
cloud session (the stream's encoder gives no frame and there is no keychain). Nothing here
shows on a phone: the writer and the reader run only where a Mac bridge exists, wired from
`src/main.tsx` before either layout is chosen.

## Found
- **54n-1b** (S, open): **The way back.** A Mac below 26 stays on Electron, but nothing
  takes a Mac on 26 back to Electron if the native app is bad. A release of Electron with a
  higher version than the native app's would not reach it (the native app has its own feed);
  the way back is a native release, or a page on the site with the last Electron download.
- **54n-1c** (S, open): **The held Mac shown on the profile card.** The state carries `held`
  (the reason) and `handover`; `MacAppCard` does not show them yet, so a held Mac learns why
  only from Check for updates.
- **54n-1d** (S, open): **The hand-over feed is written by hand.** `node
  scripts/handoverfeed.mjs <version> <zip>` writes it; the release workflow does not yet
  publish it as `latest-mac.yml` on the Electron channel, and should only once Gate A passes.
- **54n-2d** (S, open): **The kit at Restart.** The kit on disk can be up to five minutes
  older than the page when the person presses Restart; the app could ask the page for one
  last kit at `before-quit`.

## Notes
- **54n-1**: Squirrel.Mac installs an update only into an app of the same bundle id, so the
  feed hand-over works only after Gate A gives the native app `app.chromaglass.desktop`
  (13-native-handover). The Swift package still says macOS 14 while the Info.plist says 26:
  the Info.plist is what macOS reads.
- **54n-2c**: the carry and the kit import in the real apps, and the held update on a Mac
  below 26, are a Mac's (`docs/plan/needs/54n-2c-mac.md`). Stream keys are asked again
  (13-native-5a).
