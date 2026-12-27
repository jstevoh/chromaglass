# 38h-16cu: what the bubbles' shade pass costs a frame on the MacBook Pro
Need: mac
Mac: mbp
Item: 38h-16cu
Run: npm run framecost -- --looks classic --display native --query "set=plateScale=regular;macroZoom=1"
Waits: GPU milliseconds a frame before and after, against a bar of 0.3 ms extra
Added: 2026-12-26

While Bubble Glow is up, one more pass draws each bubble's shade into a target of the landed light's side (up to
2048, `r16float`, 8 MB) and copies it. The cloud cannot measure Metal's cost.
