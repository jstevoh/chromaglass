# Docs

Start with the [full guide](guide.md): every feature, control and setup, and how the show is run on a stage.

**Working on ChromaGlass**
- [handoff.md](handoff.md): how work is claimed and handed between tools, and the block every PR body carries
- [../CLAUDE.md](../CLAUDE.md), [../.claude/rules/](../.claude/rules/): core rules loaded every session, and canonical per-area rules (`npm run rules` syncs `.agents/rules/` from `.claude/rules/`, held in sync by `npm run rules -- --check`)
- [architecture.md](architecture.md): which domain owns what, how the code is split so a session loads one domain at a time, and the splits still to do
- [checks-map.md](checks-map.md), [checks-map-mac.md](checks-map-mac.md) (the Mac apps), [checks-map-lens.md](checks-map-lens.md) (the lenses and cartridges), [checks-map-sound.md](checks-map-sound.md) (what the app hears), [ci.md](ci.md): which checks to run for which files, and how CI and the deploy gate work
- [judging.md](judging.md): what only the owner can judge, on a real GPU
- [filming.md](filming.md): which app and which Mac to film each kind of footage in (native, Electron, Chrome)
- [roadmap.md](roadmap.md): the engine's order of work (the whole plan is `../PLAN.md`, an index of one file a section in [plan/](plan/README.md); what shipped is in [plan-shipped.md](plan-shipped.md))
- [evaluation-2026-09.md](evaluation-2026-09.md), [showreel-findings.md](showreel-findings.md): the September evaluation, and what rendering every look under music found

**Plans by area**
- Physics and look: [physics-plan.md](physics-plan.md), [bubbles-plan.md](bubbles-plan.md), [filters-plan.md](filters-plan.md), [webgpu-plan.md](webgpu-plan.md), [plan-comet.md](plan-comet.md)
- Presets and sound: [presets-plan.md](presets-plan.md), [sound-patches.md](sound-patches.md), [liquid-format.md](liquid-format.md), [tool-by-liquid.md](tool-by-liquid.md)
- For people who build things for ChromaGlass: what they make is theirs, and what they may charge for ([../kit/MAKERS.md](../kit/MAKERS.md); the plan is [plan/61-builders.md](plan/61-builders.md))
- Building a gadget that listens to the show or plays it (a lamp, a strip, a box of knobs): [link.md](link.md), every message, number and limit; not built yet
- Writing a cartridge: [cartridge-reference.md](cartridge-reference.md), what a cartridge reads today (its numbers, textures, helpers and file); the format is young and may change
- Writing a script that plays along with the show (an add-on), and what stops one that misbehaves: [addons.md](addons.md); not open yet
- The public repository the kit and the assistant's server are packed into (`npm run kitpack`): [kit-repo.md](kit-repo.md); not built yet
- Playing the show from Resolume, TouchDesigner or a desk: [osc.md](osc.md), every OSC address with starter maps
- Stage and rig: [rig-plan.md](rig-plan.md), [two-projectors.md](two-projectors.md), [slide-plan.md](slide-plan.md), [venue-wifi.md](venue-wifi.md) (the phone remote on a network we have never seen)
- Reliability: [stability-plan.md](stability-plan.md), [crash-plan.md](crash-plan.md)
- CI on the owner's Mac: [mac-runner.md](mac-runner.md)
- The live show (where the Mac app can stream, and how): [live-show.md](live-show.md)
- The link watcher (`npm run watch`): reelreader, an npm package made in its own repository (jstevoh/reelreader); how this repository uses it, its config and the checks that stay here: [watch.md](watch.md); its old packaging plan (history) [watch-plugin-plan.md](watch-plugin-plan.md)
- Amazing visuals, the eval we climb (blind duels against a bar, `npm run duel`): [amazing.md](amazing.md)
- The App Store and Google Play listings, ready to paste: [store-listings.md](store-listings.md); the press kit is the site's `/press` (`public/press.html`)

**Handoffs for finished pieces**: [handoff-signin.md](handoff-signin.md), [handoff-phone-link-qr.md](handoff-phone-link-qr.md), [handoff-switches.md](handoff-switches.md), [handoff-macro-ferro-drop.md](handoff-macro-ferro-drop.md)

Folders: `shots/` (the README's pictures, written by `npm run shots`), `brand/`, `bench/`, `liquids/`, `sets/`.
