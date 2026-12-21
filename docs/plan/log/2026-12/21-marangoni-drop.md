# The Marangoni drop: a pour on a thin layer thins it, raises a rim and spreads

Ships: 47g

A piece of 53-15 ("More folding"). A drop of surfactant, or of a liquid with lower surface
tension, put on a layer of water a fraction of a millimetre deep pulls the surface outward,
and because the layer is that thin viscosity ties its whole depth to its surface: the water is
dragged away from the drop. Behind the spreading front the layer thins, ahead of it the water
piles into a raised rim that travels out with it (Gaver & Grotberg 1990; Jensen & Grotberg, J.
Fluid Mech. 240, 1992). On deep water, which is all the plate knew, the same pour only slides a
film over the top.

New setting **Pool Depth** (0–1 mm, 0 off and the default, so every look is as it was) in
Chemistry → Squish Plate and the phone's liquid sheet beside the bottles; MIDI-learnable,
pinnable. Above 0, while a spreading film is on the plate (a low-tension pour's film, 38w-3, or
RM-D's oil), `FluidLayer` (`src/gpu/fluid/layer.ts`, kernels in `src/gpu/wgsl/fluid/layer.ts`)
keeps the layer's thickness H = h / h₀ and moves it face by face with the lubrication flux:
the Marangoni term h₀ H² ΔΠ / 2μ and gravity's levelling ρ g h₀³ H³ ΔH / 3μ. The dye is a
column amount, so it moves with the water's flux and the drop opens a pale hole and darkens a
ring; the film moves with the surface, 3/2 of the layer's mean speed. Face fluxes rather than a
stress on the flow: a radial stress is curl-free and the projection strips it (38w-3's trap).
Once the film is spent the layer keeps levelling for five gravity times of a 1 cm bump (2 s to
2 min) and then costs nothing.

Correction to the item's text: the similarity solution for a fixed amount of surfactant on a
layer of fixed depth spreads as r ∝ t^(1/4) (Jensen & Grotberg 1992), not t^(1/3).

Measured (`npm run marangonidrop`, lab, 128², SwiftShader, a drop of radius 0.04 plate on an
evenly dyed 0.3 mm layer): the thinnest ring falls to H 0.27 at 1 s and 0.12 at 8 s, the rim
stands at H 1.38–1.42 and moves out 0.099 → 0.120 → 0.149 → 0.182 of the plate at 1, 2, 4,
8 s, d ln r / d ln t 0.29 over the last doubling (0.25 similarity); the centre's dye falls with
its H (0.791 and 0.791), and every ring out past the rim within 0.004; water and dye kept
within 5e-8 while 5.1% of the water is out of place; 0.3 mm against 0.15 mm grows r⁴ − r₀⁴
2.48× (2 similarity; 2.31 with gravity's levelling cut, so the excess is mostly the rim not yet
self-similar at 3–4 pour radii). Pool Depth 0: no layer is made and the centre keeps 0.977 of
its dye. A skeptic pass with the solver patched: the film's carry cut leaves the rim at 0.047
(fails the two-cells-past-the-pour bar), the Marangoni drag halved leaves it at 0.149 at 8 s
(fails the 0.182 ± 2 cells bar).

The slider is **Pool Depth**: "Layer Depth" is already the Look sheet's name for
`thicknessOptics`.

## Found

- **47g-2** (S, open): two named shortcuts in the layer. Capillary levelling (σ ∇⁴h) is left
  out: at a millimetre and below gravity levels a centimetre bump faster than capillarity, but
  the rim's sharp front is where capillarity rounds it, so the rim is a cell or two sharper than
  a real one. And gravity's face is capped (`LAYER_GRAVITY_CAP`) to keep the explicit step
  stable within 32 sub-steps; past about 0.7 mm the cap slows levelling below the real rate.
  Replace with an implicit levelling step.
- **47g-3** (S, open): the layer is not carried across a regrid (a new grid starts at rest).
- **47g-4** (M, open): the layer's H does not yet reach the plate's look: a thinned layer under
  the glass should refract and tint less, and the rim more. Today only the dye it carries shows
  it. Feed H to the plate's depth and refraction.
- **47g-5** (M, open): fingering. Troian, Herbolzheimer & Safran (PRL 65, 1990) show the
  thinned region behind the rim is unstable and grows fingers. Nothing in a smooth start seeds
  them here, and whether the 128–192 grid resolves their wavelength is untested. Don't promise
  fingers until it is measured.
- **47g-6** (M, open): bursting (Keiser et al. 2017, a drop of alcohol–water on oil that
  fragments as it spreads) is a different system and later work.
- **47g-7** (S, open): soap's and ethanol's pulls (`tensionDrive`, 42n-1) are not yet a source of
  Π for the layer; only the pour film's field (and RM-D's oil) is.
- **47g-8** (S, open): the layer assumes an open surface; under a closed thin gap (the default
  plate, Thin Gap on) a real drop could not lift a rim against the glass. Today the layer runs
  under the gap too, as RM-D's spread does. Decide whether Pool Depth implies an open dish.

## Notes

- **38w-3b** (fingers of a pour film) stays open: 47g-5 is the layer's version of the same
  question.
- **47g**: the old RM-D spread (fixed depth, Couette mobility) still runs whenever Pool Depth is 0.
