# 61a-4: frame cost of the motion feed with a listener and without
Need: mac
Mac: mbp
Item: 61a-4
Run: npm run flowfeed
Waits: frame-cost measurement on the MacBook Pro comparing no listener (OSC out off) against a live listener (OSC out on, 20 Hz `motionReport`)
Added: 2026-12-26

In the cloud session `npm run flowfeed` passes on SwiftShader, verifying accuracy and gating,
but software WebGPU cannot measure live frame cost. Wanted on the MacBook Pro: steady-state
frame time (and CPU cost of `motionReport()` in `src/engine/acts.ts` over the existing `ReadGate`
mirror, plus `WebGPUFluid.measureMotion()` if exercised directly) with no listener versus with
OSC out enabled at 20 Hz. Confirm no extra GPU readback or dispatch is issued in the live app
when listening or when idle.
