# 18g-8i: verify counter-current rim carry on Metal
Need: mac
Mac: any
Item: 18g-8i
Run: `npm run wgsl`, `npm run rimflux`, `npm run rimhold`, `npm run sealed`, `npm run lavaround`
Waits: 18g-8i on Metal at the branch's head (software WebGPU reads `rimflux` 4/4, ratio 0.999). Compare `sealed` and `lavaround` with main on the same machine. `rimhold` on main read 8/8: edge 0.9%, diagonal 79.7%, light 99.7%, lightDiagonal 100.0%, lightWeak 47.9%, middle 100.0%, pours weak 10.15 / full 0.94
Added: 2026-12-25
