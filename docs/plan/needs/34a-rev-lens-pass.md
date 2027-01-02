# 34a-rev-5: the lens pass at half size, kept and warmed, with no plate drawn under it
Need: check

Item: 34a-rev-5
Run: none yet
Waits: Antigravity's build of 34a-rev-5, 34a-rev-3 and 34a-rev-6. The checks wait on the lens looks' rebuild merging its first pull request (it adds the plate's surface as a new input of the lens pass and changes its preamble), and 34a-rev-3 also on the pull request that makes the show render the same twice (it owns the warm set's pattern)
Added: 2027-01-02

Three speed items from the review of the week of 2026-12-27, all in `src/gpu/cartridgePass.ts`
and `src/gpu/post.ts`, held so two pull requests do not rewrite one file at once. The stale
compile (a lens switched while its first compile is in flight keeps the old shader) is not
here: the rebuild takes it.

What each check has to say once the pass has settled:

- **34a-rev-5, half size.** The lens draws into a target of half the picture's width and
  height when the picture is wider than a bar to be set from a reading (a small plate keeps
  full size), and the scaled picture differs from the full-size one by less than a bar read
  on the real looks. The lab can hold the size and the difference; the time saved is a
  MacBook Pro reading (`npm run framecost -- --looks fractal-tunnel,schlieren-plume`, once
  with the lens on and once at 0, before and after), since software WebGPU returns no pass
  times.
- **34a-rev-3, kept and warmed.** Turning a lens look off and on again compiles nothing the
  second time (count `createShaderModule` and `createRenderPipeline` calls in the lab), and
  the built-in lenses are in the cold-open warm set by the pattern the render-twice work
  lands: a static `prepare(device, picture, now)` on the pass, spread into the post chain's
  own, later unless a look opens on a lens. Its proof is `npm run startup` on a Mac and, in
  the cloud, the opening-time bar, which is never loosened.
- **34a-rev-6, no hidden plate draw.** With a lens at full strength that does not read the
  plate picture, the plate's draw is not encoded (count the passes in the frame); with one
  that does read it, or at any strength below 1, it is. Which rebuilt lenses read the plate
  picture is only known after the rebuild.
