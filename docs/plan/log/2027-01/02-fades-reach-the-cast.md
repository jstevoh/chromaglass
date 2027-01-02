# A fade laid on the ride reaches the cast, the save and the hand again

Ships: 53-13-4e

Since 53-13-4b and 53-13-4c a Go's fade and a mixer row's fade are laid on the fader's ride as overlays and no longer set in React sixty times a second. The plate on the desk reads the ride, so it kept fading. Everything that read React instead went on reading the look the fade had left, until the fade's last tick. The week's review (the owner asked for it on 2027-01-01) listed nine places; this entry closes them in one piece, because they are one fault seen from nine sides.

What was wrong, and what changed:

- **The audience's screens cut where the desk faded.** The cast feed (`src/app/useCastFeed.ts`) sent a state when React's settings changed or when a hand rode a fader. An overlay tick is neither, so a cast window, a mirrored display and a network display were sent the old look for the whole of a Go and the new one in a single step at its end. `ridePlate.cast` now carries the ride's `news`, which already tells of every overlay change, and the feed sends on it while anything is joined. The nudge the App used to hand the feed by a ref is gone (the feed owns it now), which is also where `src/App.tsx` gave back its bytes.
- **A Blackout left an ember on a TV.** The `/tv` page raises a small ember when its picture has been dark for 4.5 s, so a TV does not look switched off while the show idles. It could not tell an idle dark from a Blackout. The relay's `tv-looks` now says whether the desk means the dark (`tvDarkMeant`: Blackout held, or the dimmer at or under 0.02), and the ember comes up only when the relay has said the dark is not meant; a relay that says nothing (an older one) shows none.
- **A hand that took a fader mid-fade started from the old look** (`SettingRide.read` read React under a Go's overlay); it now reads a held write, then a row's overlay, then the Go's fade, then React.
- **A save or a film begun mid-fade kept the look the fade had left.** `SettingRide.shown(live)` is what stands on the desk's plate with every overlay laid; the look document's `getSettings` and the film's start read it.
- **A fade began from the wrong slot of the ride** (a plain slot, which does not see the desk's own held writes); it begins from the desk's.
- **React's own echo of a row fade dropped the row's overlay**, so the plate fell back to React's stepped value between flushes. The timer now names what it is about to set (`toldReact`) and `observe` knows its echo from a hand.
- **A row's stopped level held over a Go's levels**: a Go now drops the level overlays a stopped row fade left.
- **The last tick cleared the ring before it laid the finished look**, so whoever was told of the ride in between heard of no overlay, which is the old look. The finished look is laid first, and the order now stands in one place, `SettingRide.endFade`, which both ends of a Go call and the check runs; the ring's own rule (`ringCleared`) moved into the ride beside it for the same reason.
- **Send to wall's fade changed the layer count on the ride only**; the plate's buffers are built from React's, so a fade across a different count is now told to React when the count changes.

Measured: a four-second Go from Classic to Galaxy, the built app on the show server with a network display joined (`npm run castfades`): the display was sent 1 state, 0 in between, a single step of 100% of the way before; 61 states in 4.1 s, 56 in between arriving over 3.63 s, the largest step 2% of the way, none back, the next furthest setting 56 in between too, now. On the ride itself (`npm run fadeoverlay`, 29 lines, each beside the code as it was): a taken fader reads 3 where it read 1; a save mid-fade keeps a 2 b 3 c 4 d 2 where React held 1 1 1 1; the desk's slot reads 10 where the plain one read 90; the echoed overlay stays at 0.52 where it was dropped; a Go's levels run 0.3 0.425 0.55 0.675 0.8 where a stopped row held 0.3 five times; the end is told as 0.1 then 0 where it was 0.1 then 1 then 0; news heard 6 of 6 overlay changes; the TV's ember up after 4500 ms of an idle dark, never in 12 s of a Blackout, never under a relay that says nothing.

## Found

- **53-13-4e** (M, shipped here): the nine places above (the review's section C items 1, 3, 4, 5, 6, 7, 8, 9 and 13).
- **53-13-4f** (S, open): the old end-of-fade order could not be caught on the wire. With the ring cleared before the last overlay was laid, three runs of `castfades` sent no state of the old look (61, 60 and 61 states, largest step 2%): the cast's 66 ms throttle swallowed the one wrong tick each time. The order is held on the ride by `fadeoverlay`, where it shows every time; `castfades` keeps a furthest-step-back line for any other way a fade might step back. A check that puts the throttle's edge on the wrong tick on purpose (a stand-in clock in the feed) would hold it end to end.
- **53-13-4j** (S, open): `npm run draftwall`'s line "across the fade, not at once" is red in a cloud session on main as on this branch (0 readings between, 0.05 s from the old look to the new; 28 of 29). It reads the wall plate's `settingsRef`, which takes the ride at the top of a frame, and no frames run here; since 53-13-4d Send to wall's fade is on the ride and not in React, so without frames the reading jumps at the fade's end. With frames (the Mac, `--frames`) it should fade; not read there. Either the line reads the wall's view of the ride where no frames run, or it says it measured nothing, as its neighbour does.
- **53-13-4g** (S, open): a film rendered mid-fade lays what stood as the Go's overlay and stops the fades, but a row's key overlay that was mid-fade stays on the ride until `observe` next sees React change that key. Harmless while the film runs (the film owns the plate); not examined for the moment the film hands the plate back.
- **53-13-4h** (S, open): the Blackout's own fade (the master's glide to dark and back) was not examined for the same fault. It rides `blackoutGainRef`, not the overlays, and the cast is sent `blackout` as a flag, so a receiver most likely cuts where the desk glides. A reading with `castfades`' display and a Blackout in place of the Go would say.
- **53-13-4i** (S, open): `castfades` reaches a network display through the relay. A cast window and a mirror take the same `castNudgeRef` send, so they are covered by reasoning, not by their own line; a second page opened as the cast window would make it a measurement.
- **12-tv-remote** (S, open): the TV's ember is judged from the relay's word and a luma sample of the TV's own picture, on a stand-in clock in `fadeoverlay`. Not yet seen on a real TV under a real Blackout.

## Notes

- **50d-5b-1**: `npm run ridewire`'s wiring line named the statement `cast: laid.cast`; it now names the statement with the cast's `news` on it. The line asks for more than it did, not less.

- **53-13-4b, 53-13-4c**: their overlays stand as built; this entry only makes the other readers of the ride see them.
- **54i-2d**: `ridePlate.cast` still reads ahead of the Input Delay line; it now also hands on `news`.
- **53-13-4e**: the review's section C items 2, 10, 11, 12, 14 to 17 and E1 to E5 are not in this entry; they are with the session that briefs Antigravity on the review's fixes.
