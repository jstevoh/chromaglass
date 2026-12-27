# 13-train-1: native Mac app 1.3.3739, held, smoked on the MacBook Pro, then made live

Ships: none

**13-train-1.** The Friday train, native only: no Electron cut. Native 1.3.3739, built from
`91d36e29` (`desktop.yml`, `native_release` with `hold_feed`), waited as a draft while it was
checked, then went live by `promote=1.3.3739` on 2026-12-25 at 8:03 PM Pacific. It replaces 1.3.3397
of 2026-12-24 and is the first native release in which a song is heard (#2193), a USB audio
interface can be chosen (#2130), and the Projector menu (#2117) and Show mode (#2128) exist.

The owner was shown the one known fault before the promote and chose to ship with it: the
ferrofluid looks draw nearly black. Filmed on the MacBook Pro at this commit, Ferro Paint's mean
brightness was 0.009 with 98.1% of the picture near black, Magnet Garden's 0.044 with 89.7%. The web's
Stable channel stays at `c9530545`, from before the optics change that shows it (#2274), and a
second native build with the repair follows before the 12-30 rehearsal.

What was read before the promote:

- Packing: 38 lines ok, 0 FAIL.
- On the MacBook Pro: checksum, code signature, notarization and its staple, the version, 60 seconds
  open at the sign-in screen, and a clean quit.
- `Main checks` for the commit: all green. The full sweep was red in 32 parts, most of them red in
  the two sweeps before it too. New in it: Ferro Paint near black, the remote's Mixer back plate
  slider, the web page picture check (since fixed, #2336), the soap burst (#2316), the three dimmed
  lines below, and five lab parts that ran out of time (31, 35, 36, 39, 50), which nobody has read yet.

What was not read: anything past the sign-in screen (13-train-9), the warning a first open shows, an
installed copy taking the update (13-native-4e), and a clean three hour soak at this commit. The way
back is `promote=1.3.3397`, which stops more Macs taking this build and does not undo a Mac that has.

Read after the promote, from outside with no sign-in: the release is public, `native-feed`'s
`appcast.xml` names 1.3.3739 and its zip (136,743,788 bytes), and the zip and the dmg download whole
with the checksums the draft had.

## Found
- **49i-guard-5** (S, open): `npm run readable` finds seven words or controls under 60% effective opacity
  in the 12-25 sweep of `91d36e29` (part `browser3`). Four were already there in the two sweeps before
  it: `videoloop-trap` "Trap" 0.45 twice (desk, Settings, videoloop), and the phone's More tabs
  `phone-tab-back-button` "Back" 0.50 and `phone-tab-go-button` "Nothing cued" 0.45. Three are new, all
  0.50 in the desk's Settings, build: "Tap again for more of one: a bottle coun…", "The picture the plate
  is laid with when…" and "The backdrop's two colours, seen when Ca…". #2336 does not cover them: it
  changed only how the web page picture check draws its letters.

## Notes
- **38h-16b**: the same sweep went red because the oil's refill line passed (0.983 to 0.996) while
  owed. #2348 has since held the oil's line and left the water's owed (0.940 to 0.980 there), so
  nothing is left to do for the red itself.
