# 12-ctl-find: the app on the owner's own iPad
Need: owner
Item: 12-ctl-find
Run: npm run ios
Waits: the "On an iPad" lines of docs/judging.md section 16, by hand on a real iPad with the show running on the Mac
Added: 2026-12-25

CI proves that the app compiles, opens on an iPad simulator and stays open. A simulator has no
sleep timer worth reading, no edges to swipe with a hand and no local-network question, so these
wait for the real one: the screen staying on for ten minutes, a stroke off each edge, the show found
by name, and the second visit that asks for no key.
