# 13-native-6b-7: the page's plate on the Dawn helper, in the built app
Need: mac
Mac: mbp
Item: 13-native-6b-7
Run: build the debug app (`swift build` in mac/), launch it with `--dawn-plate <out.json> --from-page --seconds 20`, play a look and move a fader on the page
Waits: the app builds (Swift is not built in a cloud session); the Dawn window draws the page's look and follows a fader; the results' `fromPage`, `toPage`, `refused`, `dropped` and `waiting` counts after 20 s; the page's console shows `[engine mac] … stays on the page` once a type and no fault
Added: 2026-12-17

The cloud holds every piece it can run (`npm run enginewire`: the wire, the page thread, the
door in a stand-in window, the helper's routing) and reads the Swift for the names it joins.
A build error or a red count goes in the log of the PR that fixes it.
