/**
 * The show as a sequence, not a dice roll.
 *
 * A projectionist working a set does not change things at random. Watching
 * hours of liquid light shows, the same arc keeps appearing: a plate that
 * opens in one colour and slowly admits the others, a build that grows busier
 * toward the chorus and drops back for the verse, a set that walks its hues
 * around the wheel over twenty minutes. Automation on its own can only roll
 * dice; this module gives the show a script.
 *
 * A sequence is a list of stages. Each stage says what the plate should look
 * like — which preset, which settings to override, how many of the preset's
 * dyes are in play — and how the show gets to the next one: after so many
 * seconds, or when the song moves to a new section. The hook that runs it
 * (`useShowSequencer`) interpolates settings between stages so a change reads
 * as a hand slowly turning a knob, never a cut.
 */

import type { PlateScale, VisualizerSettings } from '../types';
import { clampZoomToScale, MACRO_BASE_ZOOM, plateScaleOf, SCALE_ZOOM_MAX } from './plateScale.ts';
import type { SongRef } from './songRef';
import { onSettingStep } from './deskPins';
import { blendGels } from './cutGels.ts';
import { blendSlit } from './slitScan.ts';
import type { StagePace } from './scenePacing';
import { sectionsAt, sectionKind, type SectionKind } from './songShows';
import { readMade, type Made } from './strangerFile.ts';

/** How a stage hands over to the next one. */
export type StageAdvance = 'time' | 'section' | 'hold';

/** Which song section advances a `section` stage (e.g. "the second chorus"). */
export interface StageSectionTarget {
  section: SectionKind;
  nth?: number;
}

export interface ShowStage {
  id: string;
  name: string;
  /** How long the stage lasts (for 'time'), or a minimum before a section change may advance it. */
  seconds: number;
  advance: StageAdvance;
  /**
   * When `advance === 'section'`, which section triggers the handover (e.g.
   * `{ section: 'chorus', nth: 2 }` for "the second chorus"). Omit, or use
   * `{ section: 'any' }` without `nth`, to advance on any section change.
   */
  advanceSection?: StageSectionTarget;
  /** Adopt this preset's settings and dye contract on entry — the plate is not cleared. */
  presetId?: string;
  /** Settings to move toward over `transition` seconds, on top of the preset. */
  settings?: Partial<VisualizerSettings>;
  /** How many of the preset's dyes are in play (1 = monochrome). Omit for all of them. */
  paletteSize?: number;
  /** Which dye of the contract leads the window (wraps). */
  paletteLead?: number;
  /** Force the macro camera on or off; omit to leave it as the preset says. */
  macro?: boolean;
  /** Seconds the settings take to arrive. */
  transition: number;
  /**
   * How the stage plays as a scene when Pacing is up (`lib/scenePacing.ts`):
   * whether it ends in the dark, and which moments open its swells. Omit for
   * what the Pacing amount says.
   */
  pace?: StagePace;
}

export interface ShowSequence {
  id: string;
  name: string;
  description?: string;
  /** Start over when the last stage ends. */
  loop: boolean;
  stages: ShowStage[];
  builtIn?: boolean;
  /** The song this was made for: it starts when that song is identified, at the right point, and stops when it ends. */
  song?: SongRef;
  /** Optional maker block (docs/link.md, PLAN 61e-2 / 61b-3). */
  made?: Made;
}

let idCounter = 0;
/**
 * The zoom a stage's Closeup on is given when neither the stage nor its look
 * sets one: the same 4x as MACRO_PRESET_ZOOM in src/sim/constants.ts, written
 * here because src/lib does not import src/sim (`npm run closeupland` checks
 * the two agree).
 */
export const STAGE_CLOSEUP_ZOOM = 4;

/**
 * A stage's Closeup on or off, staying strictly inside `currentScale`
 * (PLAN QA-32c, 58-1): Regular stays within 1..2× and Macro stays within
 * 8..16×, never crossing between the two modes.
 */
export function stageCloseup(target: Partial<VisualizerSettings>, macro: boolean, currentScale?: PlateScale): void {
  const scale = currentScale ?? plateScaleOf(target);
  target.plateScale = scale;
  if (scale === 'macro') {
    target.macroMode = true;
    target.macroZoom = clampZoomToScale('macro', macro ? (target.macroZoom ?? MACRO_BASE_ZOOM) : MACRO_BASE_ZOOM);
    return;
  }
  if (!macro) {
    target.macroMode = false;
    target.macroZoom = 1;
  } else {
    target.macroMode = true;
    target.macroZoom = clampZoomToScale('regular', (target.macroZoom ?? 1) > 1.05 ? target.macroZoom! : SCALE_ZOOM_MAX);
  }
}

export const stageId = (): string => `st-${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

/**
 * The settings a stage may glide — the ones that read as a show changing, not
 * a re-tune — and how finely each one's slider moves in the stage editor.
 *
 * Only that is written here. The name and the travel are the setting's own,
 * from the registry every surface reads (`deskPins.ts`). The editor used to
 * carry a copy of both, and it had Speed stopping at 0.15 where the sheet goes
 * to 0.3, Dye Budget reaching 1.5 where the solver stops at 1.2, the macro
 * zoom at 12 where the sheet goes to 16, and Sound Drive called Audio Impact.
 * A control that only takes whole steps takes the registry's step whatever is
 * written beside it, so the folds are the sheet's Off, 2, 4, 6, 8, 10 and 12.
 */
export const GLIDES: [keyof VisualizerSettings, number][] = [
  ['dyeBudget', 0.05],
  ['turbulenceScale', 0.05],
  ['audioImpact', 0.05],
  ['globalSpeed', 0.005],
  ['plateRock', 0.05],
  ['beatSqueeze', 0.05],
  // How the kick's press follows the bar: a stage can ask for every kick
  // in a verse and the one in a chorus, and glide between them.
  ['beatAccent', 0.05],
  ['bubbles', 0.05],
  ['saturationBoost', 0.05],
  ['backgroundLoop', 0.05],
  ['kaleidoscope', 2],
  // A stage can turn the rig and change how much plate feeds it, which is most
  // of what a kaleidoscope does over a song.
  ['kaleidoSpin', 0.005],
  ['kaleidoZoom', 0.01],
  ['dishVignette', 0.05],
  ['lightPlay', 0.05],
  ['secondLamp', 0.05],
  ['lampHotspot', 0.05],
  ['camera', 0.05],
  ['cameraShutter', 0.02],
  ['lensFNumber', 0.1],
  ['lensDistortion', 0.05],
  ['lensDispersion', 0.05],
  ['prismAngle', 5],
  ['aperture', 0.05],
  ['bloom', 0.05],
  ['microDroplets', 0.05],
  ['thinFilm', 0.05],
  ['filmPhysics', 0.05],
  ['soapFilm', 0.05],
  ['soapFilmRate', 0.25],
  ['soapFilmAngle', 1],
  ['soapFilmTilt', 1],
  ['soapFilmLamp', 1],
  ['soapFilmElastic', 1],
  ['soapFilmThin', 10],
  ['glow', 0.05],
  ['glowShear', 1],
  ['glowRecharge', 0.5],
  ['waterGlass', 0.05],
  ['glitter', 0.05],
  ['lensStop', 0.5],
  ['sideLight', 0.05],
  ['sideLightHue', 5],
  ['sideLightGel', 0.05],
  ['sideLightAngle', 5],
  ['glassSmearAngle', 5],
  ['darkField', 0.05],
  ['uvLamp', 0.05],
  ['uvFade', 0.01],
  ['fireLamp', 0.05],
  ['edgeLamp', 0.05],
  ['clockGlow', 0.05],
  ['fireFlicker', 0.05],
  ['inkWater', 0.05],
  ['foamOptics', 0.05],
  ['foamBorder', 0.05],
  ['waxGlow', 0.05],
  ['backDepth', 0.05],
  ['meniscus', 0.05],
  ['filmStick', 0.05],
  ['filmPop', 0.05],
  ['foamCoarsen', 0.05],
  ['satellites', 0.05],
  ['rheinberg', 0.05],
  ['rheinbergInner', 5],
  ['rheinbergOuter', 5],
  ['polariser', 0.05],
  ['analyserAngle', 5],
  ['quarterWave', 0.05],
  ['birefringence', 0.05],
  ['dishStress', 0.05],
  ['cellophaneLayers', 1],
  ['cellophaneAngle', 5],
  ['tank', 0.05],
  ['tankFeed', 0.1],
  ['tankWeight', 0.05],
  ['tankNozzle', 0.01],
  ['tankDrain', 0.05],
  ['tankHue', 1],
  ['faradayHz', 1],
  ['faraday', 0.01],
  ['faradayHz2', 1],
  ['faraday2', 0.01],
  ['faradayRock', 0.01],
  ['faradayGain', 0.05],
  ['vortexEdge', 0.01],
  ['vortexSpeed', 0.05],
  ['vortexAngle', 1],
  ['vortexLight', 0.05],
  ['vortexHueA', 5],
  ['vortexHueB', 5],
  ['cutGels', 0.05],
  ['cutSpeed', 0.05],
  ['cutCount', 0.05],
  ['cutSize', 0.05],
  ['cutHue', 5],
  ['cutSpread', 0.05],
  ['cutLiquid', 0.05],
  ['cutLift', 0.05],
  ['cutKick', 0.05],
  ['cutSnare', 0.05],
  ['cutHats', 0.05],
  ['slitScan', 0.05],
  ['slitSpeed', 0.05],
  ['slitReach', 0.05],
  ['slitAt', 0.05],
  ['slitSweep', 0.05],
  ['slitTurn', 0.05],
  ['slitFlash', 0.05],
  ['slitGel', 0.05],
  ['slitShut', 0.05],
  ['lumia', 0.05],
  ['chemistry', 0.05],
  ['gelWheel', 0.05],
  ['macroZoom', 0.05],
  ['macroSync', 0.05],
  // How much a stage plays as a scene: swells, rests, a dark ending. A set can
  // open flat and grow into its shape, or a stage can hold still for a song.
  ['pacing', 0.05],
  // How far a stage's scene follows the song's drops, builds and breakdowns:
  // a set can hand its scenes to the song through a DJ's stretch and take
  // them back for a band that plays without a drop in it.
  ['songFollow', 0.05],
];

/** The numeric fields a stage may glide; everything else switches at stage entry. */
/** Dials that are a place round a circle, in degrees (PLAN 47b-1's side lamp): `lerpSettings` glides them the short way round. */
const ROUND_THE_CIRCLE = new Set<keyof VisualizerSettings>(['sideLightHue', 'sideLightAngle', 'rheinbergInner', 'rheinbergOuter', 'glassSmearAngle', 'cutHue']);

export function lerpSettings(
  from: Partial<VisualizerSettings>,
  to: Partial<VisualizerSettings>,
  t: number,
): Partial<VisualizerSettings> {
  const out: Record<string, unknown> = {};
  const k = Math.max(0, Math.min(1, t));
  for (const key of Object.keys(to) as (keyof VisualizerSettings)[]) {
    const a = from[key], b = to[key];
    if (typeof a === 'number' && typeof b === 'number') {
      /*
        A control that only takes whole steps glides by stepping.

        Two stages four folds apart used to pass through three, five and
        seven — counts the sheet does not offer — and a stage entering a look
        with a second layer wrote 1.002, 1.004… layers, one a tick for the
        whole transition. The ends are left exactly where the stages put them.
      */
      // A dial that is a place round a circle glides the short way: from 350° to 10° through 0, not back through every hue or round the far side of the stage.
      if (key === 'macroZoom' && plateScaleOf(from) !== plateScaleOf(to)) { out[key] = k > 0.5 ? b : a; continue; }
      const d = ROUND_THE_CIRCLE.has(key) ? ((((b - a) % 360) + 540) % 360) - 180 : b - a;
      const v = !ROUND_THE_CIRCLE.has(key) ? a + d * k : k >= 1 ? b : (((a + d * k) % 360) + 360) % 360;
      out[key] = k > 0 && k < 1 ? onSettingStep(String(key), v) : v;
    } else {
      out[key] = k >= 1 || a === undefined ? b : (k > 0.5 ? b : a);
    }
  }
  blendGels(out as Partial<VisualizerSettings>, from, to, k);
  blendSlit(out as Partial<VisualizerSettings>, from, to, k);
  return out as Partial<VisualizerSettings>;
}

const s = (name: string, seconds: number, extra: Partial<ShowStage>): ShowStage => ({
  id: stageId(), name, seconds, advance: 'time', transition: 8, ...extra,
});

/**
 * Built-in scripts. Each is a reading of an arc seen in the references, not a
 * theory: the times are roughly what the recordings do.
 */
export function builtInSequences(): ShowSequence[] {
  return [
    {
      id: 'slow-build',
      name: 'Slow Build',
      description: 'One dye on bare glass, the plate filling and the other dyes arriving over four minutes, then the whole set turning.',
      loop: true,
      builtIn: true,
      stages: [
        s('Opening — one dye', 60, {
          presetId: 'classic', paletteSize: 1, paletteLead: 0, transition: 4,
          settings: { dyeBudget: 0.35, turbulenceScale: 0.15, audioImpact: 0.3, bubbles: 0.05, plateRock: 0.2, beatSqueeze: 0.2 },
        }),
        // Classic carries six dyes (PLAN 18l): one, then three, then five of
        // them, so the blue arrives with the full set and the wheel turns
        // through all six.
        s('Second dye in', 60, {
          paletteSize: 3, paletteLead: 0, transition: 20,
          settings: { dyeBudget: 0.6, turbulenceScale: 0.3, audioImpact: 0.45, bubbles: 0.15, plateRock: 0.35, beatSqueeze: 0.4 },
        }),
        s('Full set', 90, {
          paletteSize: 5, paletteLead: 0, transition: 25,
          settings: { dyeBudget: 0.85, turbulenceScale: 0.5, audioImpact: 0.6, bubbles: 0.2, plateRock: 0.45, beatSqueeze: 0.55 },
        }),
        s('Turn the wheel', 90, {
          paletteSize: 5, paletteLead: 1, transition: 30,
          settings: { dyeBudget: 0.9, turbulenceScale: 0.55, audioImpact: 0.65, beatSqueeze: 0.6 },
        }),
        s('Settle', 60, {
          paletteSize: 3, paletteLead: 3, transition: 30,
          settings: { dyeBudget: 0.55, turbulenceScale: 0.25, audioImpact: 0.4, bubbles: 0.1, plateRock: 0.25, beatSqueeze: 0.3 },
        }),
      ],
    },
    {
      id: 'verse-chorus',
      name: 'Verse / Chorus',
      description: 'Follows the song: quiet plate through the verse, the chorus pressed and rocked, the bridge in close-up. Advances when the section changes.',
      loop: true,
      builtIn: true,
      stages: [
        s('Verse', 30, {
          advance: 'section', transition: 6, paletteSize: 2, paletteLead: 0,
          settings: { dyeBudget: 0.6, turbulenceScale: 0.3, audioImpact: 0.45, plateRock: 0.3, beatSqueeze: 0.35, bubbles: 0.1 },
        }),
        s('Chorus', 30, {
          advance: 'section', transition: 3, paletteSize: 3, paletteLead: 0,
          settings: { dyeBudget: 0.95, turbulenceScale: 0.65, audioImpact: 0.8, plateRock: 0.6, beatSqueeze: 0.8, bubbles: 0.2 },
        }),
        s('Verse again', 30, {
          advance: 'section', transition: 6, paletteSize: 2, paletteLead: 1,
          settings: { dyeBudget: 0.6, turbulenceScale: 0.3, audioImpact: 0.45, plateRock: 0.3, beatSqueeze: 0.35, bubbles: 0.1 },
        }),
        s('Bridge — close up', 30, {
          advance: 'section', transition: 4, macro: true, paletteSize: 3, paletteLead: 1,
          settings: { macroZoom: 4.5, macroSync: 0.8, turbulenceScale: 0.45, audioImpact: 0.6 },
        }),
        s('Last chorus', 30, {
          advance: 'section', transition: 3, macro: false, paletteSize: 3, paletteLead: 2,
          settings: { dyeBudget: 1.0, turbulenceScale: 0.7, audioImpact: 0.85, plateRock: 0.65, beatSqueeze: 0.85, bubbles: 0.25 },
        }),
      ],
    },
    {
      id: 'fillmore',
      name: 'Fillmore East',
      description: 'The Joshua Light Show over a song: a wash of beads on the black screen, the big dish coming in on the first chorus and pressed on every kick, then burning out to the wash.',
      loop: false,
      builtIn: true,
      stages: [
        s('The wash', 40, { presetId: 'poster-1969', transition: 8, paletteSize: 3, paletteLead: 0, settings: { dyeBudget: 0.7, beads: 0.22, fingering: 0.3, beatSqueeze: 0.3, turbulenceScale: 0.2, dishSpread: 0.9 } }),
        s('The dish comes in', 45, { advance: 'section', transition: 6, paletteSize: 4, paletteLead: 3, settings: { dyeBudget: 1.1, beads: 0.32, fingering: 0.7, beatSqueeze: 0.7, cells: 0.2, turbulenceScale: 0.3 } }),
        s('Sunburst', 60, { advance: 'section', transition: 3, paletteSize: 6, paletteLead: 3, settings: { dyeBudget: 1.3, beads: 0.36, fingering: 1.0, beatSqueeze: 1.0, cells: 0.3, audioImpact: 0.85, lampHotspot: 0.8 } }),
        s('Burn out', 45, { transition: 15, paletteSize: 3, paletteLead: 1, settings: { dyeBudget: 0.6, beads: 0.22, fingering: 0.4, beatSqueeze: 0.4, cells: 0.1, audioImpact: 0.5, turbulenceScale: 0.15 } }),
      ],
    },
    {
      id: 'set-journey',
      name: 'Set Journey',
      description: 'A whole set: the classic wheel, a slow clock glass, the mirrored dish, the chemistry bench, the 1969 poster, and back — each stage a few minutes.',
      loop: true,
      builtIn: true,
      stages: [
        s('Classic wheel', 180, { presetId: 'classic', transition: 10 }),
        s('Clock glass, hands off', 180, { presetId: 'clock-glass', transition: 15 }),
        s('Mirrored dish', 150, { presetId: 'classic', transition: 12, settings: { kaleidoscope: 4, dishVignette: 0.7, turbulenceScale: 0.4 } }),
        s('Chemistry bench', 150, { presetId: 'turing-print', transition: 15 }),
        s('Poster, 1969', 150, { presetId: 'poster-1969', transition: 10 }),
        s('Oil & water', 150, { presetId: 'oil-and-water', transition: 12 }),
        s('Velvet interlude', 120, { presetId: 'velvet-underground', transition: 20 }),
      ],
    },
    /*
      The research's shape, as a sequence (PLAN.md §10, step 1).

      The measured shows changed scene every 15 to 30 seconds and went near
      black between them, so these stages are that long, each ending in the
      dark and the next coming up out of it with a pour. Pacing is set by the
      stages rather than left to the dial, so this plays like a show whatever
      Pacing was at: 0.7 puts the swells near 2.9 a minute, the Joshua Light
      Show's rate. The looks are the Set Journey's; which of them carry a
      dark ending best is for the film on the Mac to say.

      Transitions are short because each change happens in the dark: the
      light is down when a stage starts, so the settings can arrive before
      anyone sees them. A scene this long has one swell, opened as the light
      comes up by the first moment its stage lists, so the stages list
      different ones: a pour, the dyes turning, a press.
    */
    {
      id: 'light-show-night',
      name: 'Light Show Night',
      description: 'Played like the filmed shows: a scene every twenty-odd seconds, big pours and presses with the plate left alone between them, and the light going down to near-black between scenes.',
      loop: true,
      builtIn: true,
      stages: [
        s('Out of the dark', 28, { presetId: 'classic', transition: 3, paletteSize: 3, paletteLead: 0, settings: { pacing: 0.7 } }),
        s('Clock glass', 24, { presetId: 'clock-glass', transition: 3, pace: { moments: ['dyes', 'pour', 'burst'] }, settings: { pacing: 0.7 } }),
        s('Poster', 22, { presetId: 'poster-1969', transition: 3, pace: { moments: ['burst', 'dyes'] }, settings: { pacing: 0.75 } }),
        s('Chemistry', 26, { presetId: 'turing-print', transition: 3, settings: { pacing: 0.7 } }),
        s('The dish, pressed', 24, { presetId: 'oil-and-water', transition: 3, paletteSize: 4, paletteLead: 2, pace: { moments: ['burst', 'pour', 'dyes'] }, settings: { pacing: 0.8 } }),
        s('Velvet, draining away', 30, { presetId: 'velvet-underground', transition: 3, pace: { endDark: true, moments: ['dyes', 'pour', 'drain'] }, settings: { pacing: 0.6 } }),
      ],
    },
  ];
}

export const SEQUENCES_KEY = 'chromaglass-sequences';

export function loadUserSequences(): ShowSequence[] {
  try {
    const raw = localStorage.getItem(SEQUENCES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ShowSequence[];
    return Array.isArray(parsed)
      ? parsed.filter(q => q && Array.isArray(q.stages)).map(q => {
        if (!Object.hasOwn(q, 'made')) return q;
        const made = readMade(q.made);
        const { made: _m, ...rest } = q;
        void _m;
        return made ? { ...rest, made } : rest;
      })
      : [];
  } catch {
    return [];
  }
}

export function saveUserSequences(seqs: ShowSequence[]): void {
  try {
    localStorage.setItem(SEQUENCES_KEY, JSON.stringify(seqs.filter(q => !q.builtIn)));
  } catch { /* private mode, full storage: the show still runs */ }
}

/** A section change without a named target can only advance a stage after this long in it. */
export const MIN_SECTION_SECONDS = 8;

const ordinal = (n: number): string => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/** True when a `section` stage names a specific kind or occurrence rather than "any section change". */
export function isNamedSectionTarget(target: StageSectionTarget | undefined): target is StageSectionTarget {
  return !!target && (target.section !== 'any' || target.nth !== undefined);
}

/** Short label for a stage's advance rule in the stage strip ("2nd chorus", "section", "hold", "0:30"). */
export function describeStageAdvance(st: Pick<ShowStage, 'seconds' | 'advance' | 'advanceSection'>): string {
  if (st.advance === 'hold') return 'hold';
  if (st.advance === 'section') {
    const t = st.advanceSection;
    if (!isNamedSectionTarget(t)) return 'section';
    const sec = t.section === 'any' ? 'section' : t.section;
    return t.nth ? `${ordinal(t.nth)} ${sec}` : sec;
  }
  const sec = Math.max(0, Math.floor(st.seconds));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export interface SectionClockSample {
  section: { label: string; index: number } | null;
  sectionCounts: Record<string, number>;
}

/**
 * Whether a `section` stage should advance at this tick, given how long we
 * have been in it, the section we entered it in, and the current song section
 * (from `sectionsAt`). Pure so both `useShowSequencer` and `stageWindowsOnSong`
 * (the lane on the Score) apply the exact same rule.
 */
export function shouldAdvanceSectionStage(
  stage: Pick<ShowStage, 'seconds' | 'advance' | 'advanceSection'>,
  elapsed: number,
  entrySection: { label: string; index: number } | null,
  clock: SectionClockSample,
): boolean {
  if (stage.advance !== 'section') return false;
  if (clock.section === null) {
    // No song map yet, or follower unsure: run on our own clock, a little long.
    return elapsed >= Math.max(stage.seconds, MIN_SECTION_SECONDS) * 1.5;
  }
  if (entrySection === null) return false;
  if (clock.section.index === entrySection.index && clock.section.label === entrySection.label) return false;
  const target = stage.advanceSection;
  if (!isNamedSectionTarget(target)) {
    return elapsed >= Math.min(MIN_SECTION_SECONDS, Math.max(1, stage.seconds));
  }
  const kind = sectionKind(clock.section.label);
  const matchesKind = target.section === 'any' || kind === target.section;
  if (!matchesKind) return false;
  const count = target.section === 'any'
    ? clock.section.index + 1
    : (clock.sectionCounts[target.section] ?? 0);
  return target.nth === undefined || count === target.nth;
}

export interface StageWindow {
  index: number;
  id: string;
  name: string;
  start: number;
  end: number;
  advance: StageAdvance;
  advanceSection?: StageSectionTarget;
}

/**
 * Lay a sequence's stages end to end against a song's sections and length
 * (seconds). Timed stages keep their `seconds`; `section` stages run until
 * the section that advances them (named or any next change), or fall back to
 * their clock when no sections exist; `hold` stages stay to the song's end.
 * Both the Score lane (`songScore.ts`) and `stageAtSongOffset` read this, so
 * what is drawn on the lane is where `startAt` and the song-synced sequencer
 * stand.
 */
export function stageWindowsOnSong(
  stages: readonly Pick<ShowStage, 'id' | 'name' | 'seconds' | 'advance' | 'advanceSection'>[],
  sections: readonly { start: number; end: number; label: string }[] | null | undefined,
  durationSec: number,
  loop: boolean,
): StageWindow[] {
  if (stages.length === 0) return [];
  const limit = Math.max(1, durationSec);
  const windows: StageWindow[] = [];
  let t = 0;
  let idx = 0;
  const maxWindows = Math.max(stages.length, stages.length * 16);

  for (let guard = 0; guard < maxWindows; guard++) {
    if (idx >= stages.length) {
      if (!loop || t >= limit) break;
      idx = 0;
    }
    if (guard > 0 && t >= limit) break;
    const st = stages[idx];
    let end: number;
    if (st.advance === 'time') {
      end = t + Math.max(1, st.seconds);
    } else if (st.advance === 'hold') {
      end = Math.max(limit, t + Math.max(1, st.seconds));
    } else if (!sections || sections.length === 0) {
      end = t + Math.max(st.seconds, MIN_SECTION_SECONDS) * 1.5;
    } else {
      const entry = sectionsAt(sections, t);
      let entryIdx = entry.section?.index ?? null;
      let foundEnd: number | null = null;
      const named = isNamedSectionTarget(st.advanceSection);
      const minWait = Math.min(MIN_SECTION_SECONDS, Math.max(1, st.seconds));
      for (let k = 0; k < sections.length; k++) {
        const sec = sections[k];
        if (sec.end <= t) continue;
        if (sec.start <= t) {
          if (entryIdx === null) entryIdx = k;
          continue;
        }
        if (entryIdx === null) {
          entryIdx = k;
          continue;
        }
        if (named) {
          const clockAtK = sectionsAt(sections, sec.start);
          if (shouldAdvanceSectionStage(st, sec.start - t, { label: sections[entryIdx].label, index: entryIdx }, clockAtK)) {
            foundEnd = sec.start;
            break;
          }
        } else {
          const fireAt = Math.max(sec.start, t + minWait);
          if (fireAt < sec.end) {
            const clockAtFire = sectionsAt(sections, fireAt);
            if (shouldAdvanceSectionStage(st, fireAt - t, { label: sections[entryIdx].label, index: entryIdx }, clockAtFire)) {
              foundEnd = fireAt;
              break;
            }
          }
        }
      }
      end = foundEnd ?? Math.max(limit, t + Math.max(1, st.seconds));
    }
    if (end <= t) end = t + 1;
    windows.push({
      index: idx,
      id: st.id,
      name: st.name,
      start: t,
      end,
      advance: st.advance,
      advanceSection: st.advanceSection,
    });
    t = end;
    idx++;
  }
  return windows;
}

/**
 * Where a sequence started `offsetSec` into a song stands, accounting for both
 * timed stages and `section` stages against `sections`.
 */
export function stageAtSongOffset(
  stages: readonly Pick<ShowStage, 'id' | 'name' | 'seconds' | 'advance' | 'advanceSection'>[],
  offsetSec: number,
  loop: boolean,
  sections?: readonly { start: number; end: number; label: string }[] | null,
  durationSec?: number | null,
): { index: number; into: number; duration: number; finished: boolean } {
  if (stages.length === 0) return { index: 0, into: 0, duration: 1, finished: false };
  if (!sections || sections.length === 0) {
    const { index, into } = stageAtOffset(stages, offsetSec, loop);
    const len = Math.max(1, stages[index].seconds);
    const total = stages.reduce((t, st) => t + Math.max(1, st.seconds), 0);
    return { index, into, duration: len, finished: !loop && offsetSec >= total };
  }
  const mapEnd = sections[sections.length - 1].end;
  const limit = Math.max(1, durationSec ?? mapEnd, loop ? offsetSec + 1 : 1);
  const windows = stageWindowsOnSong(stages, sections, limit, loop);
  const off = Math.max(0, offsetSec);
  for (const w of windows) {
    if (off < w.end) {
      return { index: w.index, into: Math.max(0, off - w.start), duration: Math.max(1, w.end - w.start), finished: false };
    }
  }
  const last = windows[windows.length - 1];
  return {
    index: last.index,
    into: Math.max(0, last.end - last.start),
    duration: Math.max(1, last.end - last.start),
    finished: !loop && off >= last.end,
  };
}

/**
 * Where a sequence started `offsetSec` into its song stands: the stage, and
 * how far into it. Stages laid end to end by their seconds (a looping
 * sequence wraps). The transport's `startAt` and the Listen check
 * (`npm run listen`) both read it, so a designed sequence is checked against
 * the walk that runs it, not a copy of it.
 */
export function stageAtOffset(stages: readonly Pick<ShowStage, 'seconds'>[], offsetSec: number, loop: boolean): { index: number; into: number } {
  const total = stages.reduce((t, st) => t + Math.max(1, st.seconds), 0);
  let off = Math.max(0, offsetSec);
  if (loop && total > 0) off = off % total;
  let index = 0;
  for (; index < stages.length - 1; index++) {
    const len = Math.max(1, stages[index].seconds);
    if (off < len) break;
    off -= len;
  }
  return { index, into: off };
}

/** A user-editable copy of a sequence (built-ins are read-only). */
export function duplicateSequence(seq: ShowSequence, name?: string): ShowSequence {
  return {
    ...seq,
    // The counter too: two copies made in one millisecond (the assistant's, PLAN 44k-16a) shared an id, and the second replaced the first.
    id: `seq-${Date.now().toString(36)}-${(idCounter++).toString(36)}`,
    name: name ?? `${seq.name} copy`,
    builtIn: false,
    stages: seq.stages.map(st => ({
      ...st,
      id: stageId(),
      ...(st.advanceSection ? { advanceSection: { ...st.advanceSection } } : {}),
      settings: st.settings ? { ...st.settings } : undefined,
    })),
  };
}

/** What the transport reports — mirrored to the phone. */
export interface SequencerStatus {
  sequenceId: string | null;
  name: string | null;
  running: boolean;
  stageIndex: number;
  stageName: string | null;
  /** 0..1 through the current stage (time-based), or time since entry for section stages. */
  progress: number;
  stages: { name: string; seconds: number; advance: StageAdvance; advanceSection?: StageSectionTarget }[];
}
