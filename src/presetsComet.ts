import type { Preset } from './presets';

/**
 * PLAN 48q-4: tune Comet River's pace through its stream (`cometSpeed`) and
 * the pours that feed it rather than thinning the liquid. Tighter, concentrated
 * pour drops maintain crisp comet heads and colourfulness across a 30 s film
 * while balancing inflow against the dish's target so per-channel dye holds
 * without thinning the thick oil's viscosity.
 */
const POUR_TUNE: Record<string, { volume: number; size: number; drops?: number }> = {
  bloom:  { volume: 1.75, size: 0.145, drops: 6 },
  stream: { volume: 0.85, size: 0.125 },
  swell:  { volume: 0.90, size: 0.125 },
  pulse:  { volume: 0.45, size: 0.085 },
};

export function layCometPace(presets: Preset[]): void {
  const comet = presets.find((p) => p.id === 'comet');
  if (!comet) return;
  const maps = comet.settings.sceneMappings;
  if (!maps) return;
  comet.settings = {
    ...comet.settings,
    sceneMappings: maps.map((m) => {
      const tune = m.role ? POUR_TUNE[m.role] : undefined;
      return tune ? { ...m, ...tune } : m;
    }),
  };
}
