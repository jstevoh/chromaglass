# 13-native-6b-4b: the trackpad's press goes straight to the Mac helper

Ships: 13-native-6b-4b

In the Mac app with the plate drawn by Metal, a touch-screen finger goes from Swift straight to the helper (13-native-6b-4). The trackpad's finger did not: it reached the page as the mouse, and every move waited for the page's main thread before the plate heard of it.

- **The press, not the trackpad's touches.** The item's idea was to read the trackpad's `NSTouch`es and anchor them at the cursor. A trackpad's finger plays only while pressed, though, and then it is the mouse's press: AppKit has one pointer, and its events already carry the cursor's place. So `Fingers.swift` watches the window's left-button events (a local monitor, which sees each before WebKit and hands it on untouched) and writes a press that began on the plate to the helper as a `fingers` line, under the page's own id for the mouse (`MOUSE_HAND`). A mouse and a pen come the same way, being the same pointer. Which events are the plate's is `MousePress.swift` in the core.
- **The page still decides.** The lane holds the press until the page's down claims it, as it does a touch, so a click on a button over the plate never plays and the desks, tools and grab stay the page's. The page is not sent the press a second time.
- **One id, press after press.** A touch's id is new at every landing; the pointer's is not. With the page 100 ms behind, a drag begun before it had let the first click go was claimed by the first click's down, and a line 35.0 cells long was drawn from one to the other (a clean drag's longest is under 2.9). Now a press begun while the last one is unsettled is the page's from end to end: longest line 0.7 cells, and the press after it is quick again. With the page two clicks behind, the first click's let-go freed the id and the second's down claimed the third press (17.8 cells); a press is now claimed only by a down within 3 cells of where it began.

`npm run nativefingers` (its `trackpad` part, the real page pointer and the real lane): at a page busy throughout a press, 0 of 8 moves reach the plate by the page's path and 8 of 8 by the app's, 0 cells apart. `npm run macshell -- --core` drives the core's phases.

Phone: none, this is the Mac app's own path; a phone's fingers are touch events and never pass here.

## Notes

- **13-native-6b-4b** The hop on a real Mac is not read; `docs/plan/needs/13-native-6b-4b-mbp.md`.
- **13-native-6b-4b** Limits. Three presses at one spot with the page two behind: the third's place cannot tell it from the second, so its stroke may be laid twice. The rest are only the slower path: a plate turning more than 3 cells between Swift's look at the camera and the page's sends that press by the page; after a press the page did not make a hand of (a button over the plate, the closeup's camera) the next press goes by the page; and a press cancelled by fingers landing on the glass leaves the pointer's hover unheard until the next press.
