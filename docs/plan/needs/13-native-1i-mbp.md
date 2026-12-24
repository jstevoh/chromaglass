# 13-native-1i: the Projector menu tried with a real projector on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-1i
Run: npm run macshell -- --projector
Waits: the first line names the projector's real mode; the 1080p change shows the 15 second sheet, holds when kept and goes back when nobody answers; mirroring set in System Settings brings the notice, and Stop Mirroring puts the show on the wall; the desks dragged to the wall come back with the swap; a 1024 x 768 mode fills the wall with no bars and no stretch
Added: 2026-12-24

What a cloud session proves is the core, on made-up displays (`scripts/macshell-wall.mjs`). The
CoreGraphics calls that change a display, and the sheet, are only compiled by CI. The run takes
about three minutes after the build, blanks the projector several times and leaves it as it was.
