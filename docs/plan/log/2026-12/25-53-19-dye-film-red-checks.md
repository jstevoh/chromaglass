# 53-19, 53-20: red checks for real dye spectra and the soap film's surfactant step

Ships: none

Two photoreal rows of §53 had no check a build could be held to, so neither could be handed on.
Both now have one, red on `main` as owed lines beside controls that see today's path, in node.

`npm run blacklight -- --owed=glow,uv,spectra,law,shade,turn` (53-19) asks for a module that is
not there yet, `src/lib/inkSpectra.ts`: `INKS` and `inkLight(layer, lamp)`, the light through a
layer of real inks and the glow it gives off, in linear sRGB. On `main`: 4/4 controls and six
owed lines. A throwaway build on the PhotochemCAD tables (fluorescein, rhodamine B, chlorophyll
a, beta-carotene, quinine sulfate) passed 10/10: fluorescein under a 470 nm lamp glows green
(R 0.059, G 0.355, B -0.039, 0.8% of that under 640 nm), quinine under a 365 nm lamp glows blue
at 80 times its lamp and bends as 1 - exp(-a) (1.479 at twice the half-glow amount, 2.00 at
sixteen times), the light passed falls as exp(-amount) (2.008), the glow follows 1 - T within
1.025, a mixed layer glows by the fluorescein's share (0.596 against 0.587), and chlorophyll a
is green thin and blue deep.

`npm run soaptension -- --owed=hang,stiff,limit,poke` (53-20c, with 32j) asks the film in
`src/lib/soapFilm.ts` to carry its surfactant (`gamma`) and to take a Gibbs elasticity in N/m.
On `main`: 5/5 controls and four owed lines. A throwaway build read: the pull across a quiet
film within 0.00% of its weight (4.94e-4 N/m), a soft film's top row 0.9059 of the bottom
(0.9058 by the law), 30 s at the film's 50 ms step within 3.3e-5 of h0 of a quarter step,
8.6e-4 of h0 from today's path with the stretch taken out and 9.9 times nearer at ten times the
elasticity, and a 2% poke of surfactant left 0.385 and 0.150 after 30 ms against 0.381 and 0.145.

`npm run regen` (53-20a-b) shipped with no entry in `scripts/checks.json`, so no run saw it; it
is registered now, unchanged, 6/6 on `main`.

One skeptic pass found both first drafts could be passed by a fake, and each hole is closed
with a line or a control: the film's first three lines passed on today's solve with a
hydrostatic `gamma` painted on (hence `poke`, which the paint fails); `spectra` passed a drawn
Gaussian set (its windows are now two-sided and the drawn set must miss on every ink); the
quinine line passed a clamped glow (the reading at twice the half-glow amount); and a
half-built module printed owed for ever (a file that is there is never owed). No phone version:
nothing here is drawn or controlled.

## Found
- **53-19a** (M, Antigravity, open): `src/lib/inkSpectra.ts` from the PhotochemCAD tables
  (omlc.org: 037 fluorescein, 009 rhodamine B, 123 chlorophyll a, 041 beta-carotene, 080 quinine
  sulfate; yields 0.97, 0.7, 0.32, none, 0.546), absorbed and re-emitted wavelength by wavelength
  and summed through the CIE functions. Pass mark: `npm run blacklight` with nothing owed, 10/10.
- **53-19b** (L, open, after 53-19a and 18l-1a's choice of how many bands the plate carries):
  the plate draws `inkLight`: a UV Lamp dial with its phone control, the emission term in the
  plate's shader, and a lab line that every look is unchanged to the bit with the UV Lamp at 0.
  Needs its own lab check first (`docs/plan/needs/53-19-blacklight-plate.md`).
- **53-20c** (M, Antigravity, open): the film carries `gamma` and `stepSoapFilm` takes
  `elasticity`, the surfactant's pull solved implicitly with the film's weight (a linearized
  solve on gamma each step, never thousands of small steps); absent or 0 stays today's path to
  the bit. Pass mark: `npm run soaptension` with nothing owed, 9/9, and `soapplate`, `soapdrain`
  and `regen` still green.
- **53-20e** (M, open, after 53-20c): the GPU copy of that step and a film elasticity dial with
  its phone control, pinned to the model by `soapplate` and read on a Mac by `soapgpu`
  (`docs/plan/needs/53-20c-soaptension-plate.md`).
- **53-20f** (S, open): `scripts/checks.json` still words soapdrain's entry as "Owed (collapse,
  border, black)" though it runs with nothing owed since 53-20a-b, and its collapse line's
  spread reads 0.14 against a bar of 0.15: close enough that a harmless change may trip it.
- **53-19c** (S, open): `blacklight` holds the emission's colour only loosely (channel order and
  ratios), not each band's shape, and asks one mixed layer, never one ink laid over another.

## Notes
- **53-19a**: pure chlorophyll a turns from green to blue with depth in sRGB, not to the red of
  pumpkin-seed oil; the red turn belongs to a mixture and is not asked here. Beta-carotene has no
  emission table upstream, which is right: it does not glow.
- **53-20**: the plan gives no elasticity; the check uses 0.04 N/m, with 0.005 and 0.4 for the
  soft and stiff ends. An elastic film stretches (thickness follows gamma, 0.6% top to bottom at
  0.04 N/m), so today's divergence-free path is its limit at infinite elasticity, which `limit`
  reads. A hidden run of small explicit steps would pass `stiff`; the brief asks for an implicit
  solve in words. The elastic branch must run with no weight on the film (`poke` at g = 0).
- **32j**: 53-20c is its first step: the surfactant moves in the model; the plate follows in 53-20e.
- **18l-1**: row 19 of §53 asks named real inks beside the palette's fitted dyes, so it does not settle
  18l-1a's choice of bands; 53-19b waits on it.
