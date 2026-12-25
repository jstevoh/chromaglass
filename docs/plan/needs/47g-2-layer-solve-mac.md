# 47g-2: what the layer's levelling solve costs on a real GPU
Need: mac
Mac: any
Item: 47g-2
Run: npm run framecost -- --looks classic --seconds 20 --query "set=layerDepth=0.5"
Waits: the missed refreshes and the GPU's share of a frame with Pool Depth at 0.5 mm and a bottle poured, beside the same run at Pool Depth 0. The solve adds about 140 small dispatches a step while a layer is live (47g-14); the cloud's software GPU cannot say whether a real one notices. If it costs more than a refresh in ten, 47g-14 moves up.
Added: 2026-12-25
