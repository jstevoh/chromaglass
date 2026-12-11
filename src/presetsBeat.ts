import type { Preset } from './presets';
import { kickSqueeze, withMusicHand } from './lib/musicCords';
import type { AudioFeature, SceneMapping, VisualizerSettings } from './types';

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
  press on the kick. The music's always-on pours (the stream on the mids, the
  swell on the energy: `POURS`) are taken out, since they feed dye between
  the beats and that is what flooded these looks. The kick's two droppers
  (the pulse and the bloom) stay, as every look has them, for a reason the
  desk measures: a change of look crosses each patch's depth over in a second
  (lib/lookFade.ts), and a look with no kick pour beside one with three (the
  bloom, the pulse and a bottle's dose, 1.45 of a depth) would turn the kick's
  pour up 0.07 a tick, past the 0.03 `npm run desk` holds a fade to. On the
  two foams, whose Kick Bloom is already 0 (47z-9: a dropper breaks the foam
  up within twenty seconds), the pulse rides Kick Bloom as well, so both kick
  droppers are laid and silent there and the dial brings them back. A
  performer who wants a pour on one turns it up on the desk, as on any look.
  Their stir cord is laid from the Sound Drive they now have, as every look's
  is (lib/stir.ts, one rule for every look).

  Two looks take the hand that read best on them, at the reel's own numbers
  where they held (MOVES-DONE.md of 2026-12-09). Splodascope took a third,
  its squeeze pressed harder (0.6), and gives it back (PLAN 57-14): the reel
  read the harder press on the kick's gate, and since 57-12 every look's press
  follows the bass's level, where 0.6 drowns its own beat. On the MacBook Pro
  (Raving Energy at 122 bpm, seed 1) Splodascope's beat lock was 0.08 at 0.6
  on the level and 0.23 at the 0.5 every look is laid with, its lock before
  57-1. Why the deeper level press loses the beat is not measured yet; the
  likely reading is that a press half again as deep holds the glass low
  through the bar, so less of its travel is left for the kicks.
    - Night Sea: the dish on its speaker shaken on the kick (Faraday's
      standing waves, lib/faraday.ts: a burst of drive past threshold grows
      them for the few cycles the gate is open, and the liquid's own damping
      lays them down when the kicks stop), with the bass's follow kept under
      it, and the waves' light at real water's (Strength 1). The reel laid
      the projector's throw at 6 so they bent light enough to read at a
      distance; the owner saw that as "a cross-hatch over the image"
      (2026-12-10): the solver steps the waves on the plate's square,
      wrapped, so the lattice that stands is one crystal over the whole
      picture, the same across the round dish and past its rim (the dish's
      wall is PLAN 48f-3, with the two tries of 2026-12-10), and at six
      times real water's bend it read as a screen laid over the liquid. At 1
      the beat lock measured 0.22 against 0.24 at 6 (MacBook Pro, Raving
      Energy, seed 1, PLAN 57-15): the kick lives in the shake, not the
      lens. The kick's shake is 0.6 g: at 30 Hz on this layer
      the threshold is 0.084 g and 0.63 g grows the waves 1.3 e-folds in the
      gate's quarter second (1.03 g: 2.3), so they build over two or three
      kicks and hold through a bar. 1 g read stronger on the reel, but no
      other look has a kick on Shake, and a change of look crosses the
      patch's depth over in a second (lib/lookFade.ts): 1 g would turn the
      shake 0.05 g a tick, past the 0.03 of a depth `npm run desk` holds a
      fade to.
    - Cyberpunk Neon: the lamp flicked on the snare (Hot-Spot, the lamp's
      lever, lib/projectorBank.ts's lamp: light, not motion; no frame moves),
      at 0.55, the most the one-second fade bar allows a cord no other look has.
*/

/** The music's always-on pours, which the silent looks do without. */
export const POURS: readonly string[] = ['stream', 'swell'];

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

/*
  A gate on a hit, opening at once and let go over `release`. At once and not
  over the reel's 0.01 to 0.02 s: a speaker's drive and a lamp's lever answer
  within a frame, and a setting's gate folded with no time passing (the patch
  bay's own read, `npm run soundpatch` 1) should see the hit.
*/
const onHit = (feature: 'kickHit' | 'snareHit', setting: SceneMapping['setting'], depth: number, release: number): SceneMapping =>
  ({ source: 'hits', feature, setting, depth, mode: 'gate', threshold: 0.3, attack: 0, release });

interface BeatLook {
  /** Settings set on the look (the reel's patch, where it held). */
  set?: Partial<VisualizerSettings>;
  /** The press's depth (the music's hand, `withMusicHand`), where the look presses harder than laid. */
  press?: number;
  /** Cords added to the look's own. */
  add?: SceneMapping[];
  /** Cords taken out first (by setting and feature): the look's own where an added one replaces it, or the music's stir it does without (PLAN 34a-9i). */
  drop?: { setting: string; feature: string }[];
}

export const BEAT_LOOKS: Readonly<Record<string, BeatLook>> = {
  'night-sea': {
    drop: [{ setting: 'faraday', feature: 'bass' }],
    add: [onHit('kickHit', 'faraday', 0.6, 0.25), { source: 'sound', feature: 'bass', setting: 'faraday', depth: 0.1 }],
  },
  /*
    The snare's lamp in place of its hats on Beads, so it keeps three answers
    to the drums (`npm run soundpatch` 2, PLAN 28i-3b). And no music stir
    (PLAN 34a-9i): its five neons are dyes in one water, and the sound's mids
    on Turbulence kept the stirring stick going whenever the band played,
    which blended them to one violet in about half a minute (the hue's spread
    26° → 9.7° at 30 s of Cyborg Ninja). Its stir is on the kick (its own
    cord), so the water is churned on the beat and left alone between, and
    the colours hold for a song (26° → 15° over three minutes with the stick,
    the pull and the heat lift off and both Turbulence cords pulled).
  */
  cyberpunk: {
    drop: [{ setting: 'beads', feature: 'hatsHit' }, { setting: 'turbulenceScale', feature: 'mid' }],
    add: [onHit('snareHit', 'lampHotspot', 0.55, 0.25)],
  },
};

/** Before the stir and the music's hands are laid (presetsLay.ts): the silent looks get Sound Drive and a press on the kick, and no pulse; the three looks their dials. */
export function prepBeatLooks(looks: Preset[]): void {
  for (const p of looks) {
    const drive = PRESS_ONLY[p.id];
    if (drive === undefined) continue;
    const am = p.settings.audioMappings ?? { velocity: 'bass', density: 'bass', color: 'none', rotation: 'none' };
    p.settings.audioImpact = drive;
    p.settings.audioMappings = { ...am, velocity: am.velocity === 'none' ? 'bass' : am.velocity, density: am.density === 'none' ? 'bass' : am.density };
  }
  for (const p of looks) { const b = BEAT_LOOKS[p.id]; if (b?.set) Object.assign(p.settings, b.set); }
}

/** After them: the silent looks' always-on pours taken out, and the three looks' own hands. */
export function finishBeatLooks(looks: Preset[]): void {
  for (const p of looks) {
    const s = p.settings;
    if (PRESS_ONLY[p.id] !== undefined) {
      s.sceneMappings = (s.sceneMappings ?? [])
        .filter(m => !(m.role && POURS.includes(m.role)))
        // The squeeze in place of the press on the level every other look has (lib/musicCords.ts, PLAN 57-12 says why these differ).
        .map(m => m.role === 'press' && m.source === 'sound'
          ? { ...kickSqueeze(m.feature as AudioFeature, m.area !== undefined), ...(m.area !== undefined ? { area: m.area } : {}), ...(m.size !== undefined ? { size: m.size } : {}) } : m)
        .map(m => m.role === 'pulse' && s.kickBloom === 0 && !m.masters?.includes('kickBloom')
          ? { ...m, masters: [...(m.masters ?? []), 'kickBloom'] } : m);
    }
    const b = BEAT_LOOKS[p.id];
    if (!b) continue;
    let maps = (s.sceneMappings ?? []).filter(m => !b.drop?.some(d => !m.role && m.setting === d.setting && m.feature === d.feature));
    if (b.press !== undefined) maps = withMusicHand(maps, 'press', b.press);
    if (b.add) maps = [...maps, ...b.add];
    s.sceneMappings = maps;
  }
}
