import type { Preset } from './presets';
import type { SceneMapping, VisualizerSettings } from './types';
import { withMusicHand } from './lib/musicCords';

/*
  The looks that ride the beat (PLAN 57-2 to 57-4, 2026-12-10).

  What was reported. The reel "Ways the music moves the liquid" (PLAN 34a-9)
  filmed ten hands a projectionist used on a real liquid light show, each wired
  to the beat, and read how tightly each look's motion locked to the kicks.
  Seven looks shipped with Sound Drive at 0, so none of the music's hands
  played on them (Classic, Lava Lamp, both foams and three of the moiré
  pack's), and five hands read clearly on the beat: the clock glass squeezed
  on the kick (Splodascope), the dish shaken on the kick so standing waves rise
  and fall (Night Sea), the lamp flicked on the snare (Cyberpunk Neon), a
  paddle folding the liquid on the kick (Acid Trip), and drops on the kick.
  Acid Trip's paddle waits for a music role of its own (PLAN 57-5): a paddle
  on the whole plate that is not one of the music's hands is a hand no one can
  find on the desk (`npm run musiccords` 2).

  What is here, laid in two halves around the music's hands
  (presetsLay.ts): `prepBeatLooks` before them, `finishBeatLooks` after.

  The silent looks get the squeeze and nothing else. Each went silent because
  the music's pours flooded or tore what the look is (Classic's oil cells,
  Foam Cells' and Foam Light's foam, Lava Lamp's wax, the moiré sheets' clear
  field), and Sound Drive was the only master that turned them all off at
  once. The press pours nothing: it is the palm on the cover glass, and the
  flow it makes is the squeeze film's, the liquid run out from under the glass
  as it comes down and drawn back as it lets up (lib/musicCords.ts). Pressed
  on the kick, a foam's cells slide past each other where the glass bows
  (the T1 rearrangements a squeezed foam makes), the clock glass's oil cells
  spread and gather, the wax under a lamp's dish is pushed out and back. So
  these looks are given Sound Drive (PRESS_ONLY, each look's own) and their
  press on the kick, and every pour of the music's (the pulse, the bloom, the
  stream, the swell) is left plugged in at 0, where the desk and the phone can
  turn it up and the look as shipped pours nothing. Their stir cord is laid
  from the Sound Drive they now have, as every look's is (lib/stir.ts, one
  rule for every look).

  Three looks take the hand that read best on them, at the reel's own numbers
  where they held (MOVES-DONE.md of 2026-12-09):
    - Splodascope: the squeeze, harder (press 0.8 of its travel).
    - Night Sea: the dish on its speaker shaken on the kick (Faraday's
      standing waves, lib/faraday.ts: a burst of drive past threshold grows
      them for the few tens of cycles the gate is open, and the liquid's own
      damping lays them down between kicks), with the bass's follow kept
      under it and the projector's throw at 6 so the waves bend light enough
      to read at a distance.
    - Cyberpunk Neon: the lamp flicked on the snare (Hot-Spot, the lamp's
      lever, lib/projectorBank.ts's lamp: light, not motion; no frame moves).
*/

/** The silent looks given the squeeze: their Sound Drive (the press's master). */
export const PRESS_ONLY: Readonly<Record<string, number>> = {
  classic: 0.5,
  'lava-lamp': 0.35,
  'foam-cells': 0.35,
  'foam-light': 0.35,
  'moire-star': 0.5,
  'moire-waves': 0.5,
  'moire-tunnel': 0.35,
};

/** A gate on the kick, the reel's shape: open in 0.02 s, let go over `release`. */
const onKick = (setting: SceneMapping['setting'], depth: number, release: number, more: Partial<SceneMapping> = {}): SceneMapping =>
  ({ source: 'hits', feature: 'kickHit', setting, depth, mode: 'gate', threshold: 0.3, attack: 0.02, release, ...more });
const onSnare = (setting: SceneMapping['setting'], depth: number, release: number): SceneMapping =>
  ({ source: 'hits', feature: 'snareHit', setting, depth, mode: 'gate', threshold: 0.3, attack: 0.01, release });

interface BeatLook {
  /** Settings set on the look (the reel's patch, where it held). */
  set?: Partial<VisualizerSettings>;
  /** The press's depth (the music's hand, `withMusicHand`), where the look presses harder than laid. */
  press?: number;
  /** Cords added to the look's own. */
  add?: SceneMapping[];
  /** The look's own cords taken out first (by setting and feature), where an added one replaces it. */
  drop?: { setting: string; feature: string }[];
}

export const BEAT_LOOKS: Readonly<Record<string, BeatLook>> = {
  splodascope: { press: 0.8 },
  'night-sea': {
    set: { faradayGain: 6 },
    drop: [{ setting: 'faraday', feature: 'bass' }],
    add: [onKick('faraday', 1, 0.25), { source: 'sound', feature: 'bass', setting: 'faraday', depth: 0.1 }],
  },
  cyberpunk: { add: [onSnare('lampHotspot', 0.8, 0.25)] },
};

/** Before the stir and the music's hands are laid (presetsLay.ts): the silent looks get Sound Drive and a press on the kick, and no pulse; the three looks their dials. */
export function prepBeatLooks(looks: Preset[]): void {
  for (const p of looks) {
    const drive = PRESS_ONLY[p.id];
    if (drive === undefined) continue;
    const am = p.settings.audioMappings ?? { velocity: 'bass', density: 'bass', color: 'none', rotation: 'none' };
    p.settings.audioImpact = drive;
    p.settings.audioMappings = { ...am, velocity: am.velocity === 'none' ? 'bass' : am.velocity, density: 'none' };
  }
  for (const p of looks) { const b = BEAT_LOOKS[p.id]; if (b?.set) Object.assign(p.settings, b.set); }
}

/** After them: the silent looks' pours left at 0, and the three looks' own hands. */
export function finishBeatLooks(looks: Preset[]): void {
  for (const p of looks) {
    const s = p.settings;
    if (PRESS_ONLY[p.id] !== undefined) {
      let maps = s.sceneMappings ?? [];
      for (const role of ['pulse', 'bloom', 'stream', 'swell'] as const) maps = withMusicHand(maps, role, 0);
      s.sceneMappings = maps;
    }
    const b = BEAT_LOOKS[p.id];
    if (!b) continue;
    let maps = (s.sceneMappings ?? []).filter(m => !b.drop?.some(d => !m.role && m.setting === d.setting && m.feature === d.feature));
    if (b.press !== undefined) maps = withMusicHand(maps, 'press', b.press);
    if (b.add) maps = [...maps, ...b.add];
    s.sceneMappings = maps;
  }
}
