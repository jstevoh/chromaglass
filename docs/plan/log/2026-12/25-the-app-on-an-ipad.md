# The iPhone app runs on an iPad, and finds the show by itself (2026-12-25)
Ships: none

The owner wants the large iPad at the rehearsal in place of the phone, wired if it can be, and
asked for an app. There already was one: the iPhone app's shell (section 12) carries the whole
site, the remote with it. What kept it off an iPad was small and never written down, because
nobody had tried.

- **It was an iPhone app.** The project named the iPhone as its only device, so an iPad would run
  it as a phone-sized window with black around it. It names both now, in all four directions.
- **The screen slept.** The page asks the browser for a wake lock, which the app's web view does
  not give a page served from inside the app. The app's own idle timer does it
  (`ios/App/App/ShowShell.swift`, `keepAwake`), counted, so that one screen letting go does not
  put another's to sleep.
- **A stroke off the edge left the show.** Every edge now asks iPadOS to wait for a second swipe.
  The bar at the bottom stays drawn on purpose: hiding it makes iOS ignore the request at that edge.
- **It had to be told where the laptop was.** The show already announces itself for the TVs
  (`server/bonjour.js`), so the app looks for the same announcement (`findShows`) and lists what it
  hears by name on the Laptop remote form. The announcement never carries the show's key, and that
  stays so: the first tap asks for the key, later taps go straight in, also after the Mac's address
  has changed, because the saved link now keeps the show's own id.

Checks, red first: `applink` 66 of 74 before, 74 of 74 after (the project, the plist, the Swift
and its registration held to each other); `controller` 45 of 55 before, 55 of 55 after (a
stand-in app on an iPad-sized page: one show, two shows, the key asked once, a changed address, a
refused network, the screen held and let go). `ios.yml` opens the built app on a 13-inch iPad
simulator, holds that it is still running twenty seconds later and keeps the picture.

No iPad has run it. Installing it needs a Mac, a signature and the owner's word on how it gets
there (`docs/plan/needs/12-ctl-find-ipad.md`).

## Found

- **12-ctl-android-awake** (S, open): the Android app's screen can still sleep on the remote. Its
  web view gives no wake lock either, and there is no plugin for it; `holdScreen` in
  `src/lib/iosShell.ts` is where one would be called.
- **12-ctl-reopen** (S, open): the app always opens on its own small plate, so a device that is
  only ever the remote takes two taps to be one. One that was last a remote could open as it.

## Notes

- **12-ctl-find**: the iPhone and iPad half is in, by the Mac's Bonjour announcement; Android's is not.
- **13-native-touch-m**: an app cannot turn off the four- and five-finger gestures. The guide says
  where iPadOS's own switch is.
