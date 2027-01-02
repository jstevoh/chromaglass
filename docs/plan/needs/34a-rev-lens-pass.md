# 34a-rev-5: the lens pass at half size, kept, with no plate drawn under it
Need: mac
Mac: mbp
Item: 34a-rev-5
Run: npm run framecost -- --looks fractal-tunnel,schlieren-plume
Waits: Antigravity's build of 34a-rev-3, 34a-rev-5 and 34a-rev-6 (brief 6640); the reading is taken once that has merged
Added: 2027-01-02

The check, `npm run lenspass`, is on main with four owed lines, and the pull request that builds each one takes
its name out of `--owed` in `scripts/checks.json`:

- **kept, own (34a-rev-3).** A lens turned off and on again works out its noise picture
  again, and a person's own cartridge compiles again from the same text. The built-in
  lenses' shaders are kept already (19ak-30h).
- **half (34a-rev-5).** Above 1920 wide the lens is shaded at half the width and height and
  looks as it does whole, with the plate under it sharp. The fix exports
  `lensSizeTest = { whole: false }` from `src/gpu/cartridgePass.ts` so the check can take
  both pictures.
- **noplate (34a-rev-6).** Fractal Tunnel at full strength does not read the plate, and the
  plate is not drawn under it.

What is left after the build is the time saved, which software WebGPU cannot read: at 4K,
on the commit before the build and on main after it, once with each look's lens on and once
with it at 0. And ten seconds of Fractal Tunnel filmed each way: its far end is finer than a
pixel, the one place the half-size picture differs (4 of 255 on the average), and the
owner's eyes are the judge of that.
