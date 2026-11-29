/**
 * `npm run settinggate`: which controls the panels grey out, and why
 * (`settingDisabledReason`, src/lib/settingGate.ts), in node.
 *
 * QA-33b-4 (the owner's bug bash, 2026-11-26): Light Show Look and Film
 * Stock dials "move their settings and nothing shows on Classic". Most of
 * them are children of a parent that is off on Classic (Film Stock at 0,
 * one layer, no particles, no granulation, Gooey Blending at 0), so the
 * panels grey them with the parent's name. A gate is a claim about the
 * plate's code (each case in settingGate.ts names where the shader skips the
 * effect), and this check holds the other half of it: the reason is given
 * exactly when the parent is off, and taken back the moment the parent is
 * live, whether by its dial or by a patch-bay cord.
 *
 * The cord lines are the reason this check exists. The plate draws the
 * settings after the cords are added (`sceneMap.ts`'s ride), and the music's
 * stir cord sits on Turbulence for every look with Sound Drive above zero,
 * so a gate that read only the dial greyed a control that was moving the
 * plate. #1017 as written did that for Turbulence Detail and Glossiness and
 * for every parent; re-carried, those two have no gate and every parent
 * counts its cords. With `corded()` taken out of settingGate.ts the cord
 * lines go red (the control run for this check).
 *
 * What it cannot see: the plate. Whether each named shader path really
 * skips the effect is read from the code (the audit is in the PR that added
 * this); the owner's eyes on a GPU are `npm run bugbash` on the Mac.
 */
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import { settingDisabledReason } from '../src/lib/settingGate.ts';

let failed = 0, passed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok  ' : 'FAIL '} ${name}${detail ? ` — ${detail}` : ''}`);
}

const classicLook = PRESETS.find((p) => p.id === 'classic');
check('the Classic look is there to measure', !!classicLook);
const classic = { ...DEFAULT_SETTINGS, ...(classicLook?.settings ?? {}), sceneMappings: [] };
const cord = (setting) => ({ source: 'audio', feature: 'mid', setting, depth: 0.3 });

/*
  [child, the parent's change that makes it live, the cord that makes it live]
  On Classic, with no cords, each child is greyed with a reason that names
  what to turn up; each change and each cord alone takes the reason back.
*/
const cases = [
  ['particleMix', { particles: 0.5 }, 'particles'],
  ['grainScale', { granulation: 0.3 }, 'granulation'],
  ['layerScaleVariety', { layerCount: 2 }, 'layerCount'],
  ['backgroundLoop', { layerCount: 2 }, 'layerCount'],
  ['boundaryContrast', { projectorFocus: 0.7 }, 'projectorFocus'],
  ['postBlurRadius', { gooeyEffect: 0.4 }, 'gooeyEffect'],
  ['stockGrain', { stock: 0.5 }, 'stock'],
  ['stockWeave', { stock: 0.5 }, 'stock'],
  ['stockGate', { stock: 0.5 }, 'stock'],
  ['focus', { camera: 0.5 }, 'camera'],
];
for (const [child, on, parent] of cases) {
  const base = { ...classic, [parent]: 0, ...(parent === 'layerCount' ? { layerCount: 1 } : {}), ...(parent === 'projectorFocus' ? { projectorFocus: 0.5 } : {}) };
  const off = settingDisabledReason(child, base);
  check(`${child} is greyed with ${parent} off, and says what turns it on`, typeof off === 'string' && off.length > 0, String(off));
  check(`${child} is live once ${parent} is turned up`, settingDisabledReason(child, { ...base, ...on }) === false);
  const withCord = { ...base, sceneMappings: [cord(parent)] };
  check(`${child} is live with ${parent}'s dial off and a cord on ${parent}`, settingDisabledReason(child, withCord) === false,
    String(settingDisabledReason(child, withCord)));
  const otherCord = { ...base, sceneMappings: [cord('dimmer')] };
  check(`a cord on something else leaves ${child} greyed`, typeof settingDisabledReason(child, otherCord) === 'string');
}

// The two-step child: Grain Size needs the stock and then the grain.
const stocked = { ...classic, stock: 0.5, stockGrain: 0 };
check('Grain Size with Film Stock up and Grain at 0 asks for Grain', settingDisabledReason('stockGrainSize', stocked) === 'needs Grain above 0');
check('Grain Size with both up is live', settingDisabledReason('stockGrainSize', { ...stocked, stockGrain: 0.5 }) === false);

// The back plate's look counts as a second layer.
check('Layer Scale Variety is live with a back-plate look on one layer',
  settingDisabledReason('layerScaleVariety', { ...classic, layerCount: 1 }, { backLook: true }) === false);

// The camera paths skip Boundary Glow whatever the focus.
check('Boundary Glow is off in Photograph even with the focus off the middle',
  typeof settingDisabledReason('boundaryContrast', { ...classic, renderStyle: 'photo', projectorFocus: 0.8 }) === 'string');

// A full Film Stock lays its own grain in place of the pigment's (granulation × (1 − stock)).
check('Grain Fineness is off at Film Stock 1', settingDisabledReason('grainScale', { ...classic, granulation: 0.4, stock: 1 }) === 'off at Film Stock 1');

// Left ungated on purpose: their effect shows through paths a gate here cannot see.
for (const k of ['turbulenceDetail', 'glossiness', 'sharpness']) {
  check(`${k} is never greyed (no gate is true to the plate)`, settingDisabledReason(k, { ...classic, turbulenceScale: 0, edgeRelief: 0, renderStyle: 'show', macroZoom: 1 }) === false);
}

console.log(failed ? `${failed} failed, ${passed} passed` : `${passed}/${passed} setting-gate checks passed`);
process.exit(failed ? 1 : 0);
