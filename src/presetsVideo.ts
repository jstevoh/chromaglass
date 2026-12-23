import type { Preset } from './presets';
import type { VisualizerSettings } from './types';

/**
 * The video looks (PLAN 59-19): house looks with a camera on the wall
 * (gpu/videoLoop.ts). 23 of the 359 collected light show films are video
 * feedback and none of our looks was.
 *
 * Each is a finished house look, copied after every other pass as the stacked
 * looks are (presetsStacked.ts), so the liquid, its pours and its music are
 * the house look's and retuning that retunes this; and on top of it the loop.
 * Every table that reads a look by its id reads the house look's entry
 * (VIDEO_BASE).
 *
 * The house looks are ones whose liquid is light on black. The plate covers
 * the loop where it is bright, so the dark between the dyes is where the loop
 * is seen; over a lamp-lit look there is no dark and nothing to see it in.
 *
 * The music never moves the camera. The owner, 2026-10-11: the picture moving
 * with the beat made him feel sick, and a kick on the loop's zoom or turn is
 * every copy in it jumping at once. What the sound plays is what the screen
 * does with the picture: its colour, its peaking, how much is kept.
 */
export const VIDEO_LOOKS: readonly {
  id: string; name: string; description: string; from: string; settings: Partial<VisualizerSettings>;
}[] = [
  {
    id: 'howlround',
    name: 'Howlround',
    description: 'A camera films the wall and its picture goes back on it: every arm of the dye trails a spiral of its own copies, smaller and further round the colour wheel each time. The bass turns the colours.',
    from: 'galaxy',
    settings: {
      feedback: 1, feedbackZoom: 0.9, feedbackTurn: 9, feedbackDelay: 0.08, feedbackGain: 1.03, feedbackHue: 7, feedbackKey: 0.75,
      sceneMappings: [{ source: 'bands', feature: 'bass', setting: 'feedbackHue', depth: 0.12 }],
    },
  },
  {
    id: 'screen-maze',
    name: 'Screen Maze',
    description: 'The camera a little out of focus and the screen a little too sharp: the loop grows a glowing maze of its own out of whatever the liquid leaves in it, and the liquid ploughs through. A kick sharpens the screen.',
    from: 'neon-coral-reef',
    settings: {
      feedback: 1, feedbackZoom: 1.012, feedbackTurn: 0.7, feedbackDelay: 0.033, feedbackGain: 1.05, feedbackPeaking: 1.5,
      feedbackContrast: 0.7, feedbackFocus: 5, feedbackHue: 1, feedbackKey: 0.75,
      sceneMappings: [{ source: 'hits', feature: 'kickHit', setting: 'feedbackPeaking', depth: 0.2 }],
    },
  },
  {
    id: 'mirror-loop',
    name: 'Mirror Loop',
    description: 'A half-silvered glass in front of the camera folds a mirrored view into every trip: each drop of dye becomes six, then thirty-six, down to a snowflake in the middle. The bass turns the colours.',
    from: 'neon-coral-reef',
    settings: {
      feedback: 1, feedbackZoom: 0.78, feedbackTurn: 60, feedbackDelay: 0.13, feedbackGain: 1.05, feedbackContrast: 0.2, feedbackHue: 25,
      feedbackKey: 0.6, feedbackGlass: 0.5, feedbackShiftX: 0.1,
      sceneMappings: [{ source: 'bands', feature: 'bass', setting: 'feedbackHue', depth: 0.12 }],
    },
  },
];

/** A video look's house look, the one every per-look table reads for it. */
export const VIDEO_BASE: ReadonlyMap<string, string> = new Map(VIDEO_LOOKS.map(v => [v.id, v.from]));

/**
 * Lay the video looks, each over its finished house look, that look's cords
 * kept and the loop's added. All but the glass's slide: that cord is what the
 * older looks kept of a constant slide they were built around, and a new look's
 * glass moves when someone moves it (`npm run glassstill`).
 */
export function layVideoLooks(looks: Preset[]): void {
  for (const v of VIDEO_LOOKS) {
    const from = looks.find(p => p.id === v.from);
    if (!from) continue;
    looks.push({
      id: v.id, name: v.name, description: v.description,
      settings: { ...from.settings, ...v.settings, sceneMappings: [...(from.settings.sceneMappings ?? []).filter(m => m.setting !== 'glassSmear'), ...(v.settings.sceneMappings ?? [])] },
    });
  }
}
