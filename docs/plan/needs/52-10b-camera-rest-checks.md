# 52-10b: the rest of the camera needs its known answers first
Need: check
Item: 52-10b
Run: npm run sensornoise
Waits: a thread that writes the two checks; then the build
Added: 2026-12-25

Film stock as a response curve, temporal accumulation and supersampling on the strongest tier.
The row asks for a known-answer check for each before any is built: a stock's published
characteristic curve read back through the finish, and accumulation's noise falling as one
over the root of the frames on a still plate. Both are lab checks a cloud session can write;
neither touches the light's surface or trace files, so they were left for their own thread.
