# 13.3-7, 13-native-3b: NDI Out and stereo takes in the native app

Ships: 13.3-7, 13-native-3b

Rows 23 and 26 of the Gate A list (PLAN 54n-A). Before this PR the native app had no NDI Out:
the bridge lacked `ndi` (on macshell's `OWED`) and the Show menu lacked its three items (on
`MENU_OWED`), so a Pro owner moving from the Electron download lost the feed into their VJ app.
And a take made with the system's sound played mono, because `Pcm.swift` folded the tap to one
channel before the page's recorder ever saw it.

**Row 23, NDI Out (13.3-7).** `NdiOut.swift` is the Electron sender (`desktop/ndi.js`,
`ndiSender.js`, `libndi.js`) for this app: libndi looked for in `libndiCandidates`' places,
loaded at the first tick, each frame the page hands over sent with its rate (29.97 as
30000/1001, the same rounding as `ndiSender.js`), drops counted, and the grey line under the
menu item word for word `ndiStatusLine()`. The bridge's `ndi` member is `set`, `state` and
`onState` as Electron's preload makes it, with the same MessageChannel port; frames go to
`cgframe://frame/ndi`, one in flight, an overtaken one acked and counted. Pro only, and a
licence that drops turns it off. The About panel carries NDI's link and trademark line.
`npm run macshell -- --core`: 189 lines, all ok on Linux. New: the sender against
`scripts/ndistub` (places equal to `libndiCandidates`, Free refused, a missing library said,
60 frames and their pixel sum, bad frames refused by name, receivers, off, the licence dropping,
the credits); the grey line equal to Electron's own `ndiStatusLine()` on 14 states (one cut at
90 characters); the page's road through the injected bridge (one fetch in flight, acks, the
bytes read back by the core, a YUYV frame refused, off closing the port); `OWED` and `MENU_OWED`
both empty; at Pro a sending item ticked with its line.

**Row 26, stereo (13-native-3b).** `Pcm.swift` packs a left and a right (even channels left,
odd right, one channel to both); `systemTap.ts` builds a two-channel buffer when told
`channels: 2`. The ear does not change: its analyser sums the two back to one.

## Found
- **13.3-7b** (S, open): `scripts/macpack.mjs` must put libndi into the native app's
  `Resources/ndi`, as desktop.yml does for Electron (`desktop/fetch-ndi.mjs`); until then the
  packed native app finds it only where NDI Tools installed it.
- **13-native-3e** (row 27, deferred): filming a window waits on what WKWebView answers a
  request with a real click behind it; if refused, the row is the app's own picker
  (ScreenCaptureKit) and an M. `docs/plan/needs/13-native-3e-film-window-mac.md`.
- **13-native-8**: the NDI feed is the page's frames; the Metal plate's own surfaces as NDI's
  source stays with this row.

## Notes
- **13-native-4d-2** not taken in this batch: still open as 19-gate-a-host-log-rows-32-6 says.
- **13.3-7**: NdiHost, ShowHost, ShowWindow and AppDelegate are AppKit and were reviewed by eye
  only; the native job in CI is their first compile. Mac readings: `needs/13.3-7-ndi-native-mbp.md`,
  `needs/13-native-3b-stereo-take-mbp.md`.
