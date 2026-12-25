# 19ak-88: the page picture check draws its text in plain grey; the owner confirms the input
Need: owner
Item: 19ak-88
Waits: the launch option staying in `scripts/metalpage.mjs` (the bars did not move)
Added: 2026-12-25

`npm run metalpage` compares pictures of the desk with and without the Mac app's clear style. On GitHub's
runner the two differed only in the colour of the letters' edges. The check's browser now draws text in
plain grey in every picture (`--disable-lcd-text`). Confirm, or say what it should compare instead.
