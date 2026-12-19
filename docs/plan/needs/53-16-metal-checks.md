# 53-16: Metal's read of stirred drop breakup, oilpace, and oil regression suite
Need: mac
Mac: air
Item: 47z-2c
Run: npm run wgsl && npm run pinch && npm run cellround && npm run filmrate && npm run stircount && npm run oilpace && npm run droplaw && npm run bodies && npm run oilride && npm run lavaround && npm run lavacycle
Waits: stircount lines 0..3 at 512^2 on Metal (and clearing green ids out of --owed in scripts/checks.json), 768^2 oilpace step cost within +10% of main, and oil regression checks (plus mixCompress Rung 2 step 1 comparison on Metal)
Added: 2026-12-18

The Air's maclock was held continuously by `needs-2026-12-18-air` (>100 min) past the 15-minute wait limit (`code 75`). Main vs branch Metal readings could not be taken in this run.
