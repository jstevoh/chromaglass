/**
 * MIDI for the projectionist's hands.
 *
 * A fader is a better way to ride Sound Drive than a slider under a mouse,
 * and a pad grid is a better way to cue presets in a dark room than a menu.
 * This module is the pure part: what a MIDI message means, what a binding
 * is, how a fader picks up a value it does not agree with (soft takeover),
 * how an endless encoder nudges, and what colour to light a pad. The hook
 * (`useMidi`) owns the devices and the wiring.
 */

import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types.ts';
// With its extension, because `npm run panel` and `npm run rungs` load this
// file through esbuild but a strip-types harness may load it directly, and
// node resolves no extensionless import.
import { BAND_EDGES_HZ, BAND_SOURCES, SOURCE_NAMES, type SourceName } from './audioFeatures.ts';
import { SONG_EVENTS, type SongEventKind } from './songShape.ts';
import { HIT_FEATURES, HIT_FEATURE_LABELS, isClassFeature, type HitFeature } from './hitSource.ts';
import { VOICE_DEFAULTS, type VoiceTool } from './noteVoices.ts';
import { cleanPadTarget, PAD_TOOLS, padTargetLabel, type PadFamilyTarget } from './padTarget.ts';
import { MIX_CONTROLS } from './mixer.ts';
import { FADE_CONTROLS } from './mixFade.ts';
import { LENS_TYPE_MAX } from './lensUi.ts';
import { KALEIDO_FOLD_STEP, KALEIDO_MAX_FOLDS } from './kaleido.ts';
import { PANEL_LEARNABLE } from './panelLearnable.ts';
import { MOST, NAME_MOST, idIn, openFile, within, words } from './strangerFile.ts';
import { addonTargetLabel, cleanAddonTarget, type AddonDialTarget } from './addonMidi.ts';

/** Where a message comes from: a controller, a note, a program change on a channel (0–15), or a DAW bridge slot (0–31). */
export interface MidiSource {
  kind: 'cc' | 'note' | 'program' | 'slot';
  channel: number;
  number: number;
}

export type MidiAction =
  | 'seed' | 'clear' | 'drain' | 'lucky'
  /**
   * Flick a plate: spin it up and let it coast down.
   *
   * One per plate rather than one that follows the selected layer, because
   * the two turn opposite ways and the point of having both on pads is
   * shearing them against each other by hand. On a one-layer look the second
   * does nothing.
   */
  | 'spin-front' | 'spin-back'
  /**
   * Auto Spin from a pad (PLAN §22): turn the dish the other way round, and
   * step the motor Off, Rate, Tempo. A reverse is a moment in a song, the
   * drop where the whole wall turns back on itself, and a moment wants a pad.
   */
  | 'spin-reverse' | 'spin-auto' | 'lens-type' | 'plate-scale-toggle'
  /** The Vortex Rings look's Fire (PLAN 56-1b): two rings head on, on a pad. */
  | 'rings-fire'
  /** The Logo Reveal (PLAN 37x-12): the loaded logo poured as ink, held for the Logo hold's beats, let go on a kick. */
  | 'logo-reveal'
  | 'play-toggle' | 'automate-toggle' | 'overlays-toggle'
  | 'seq-play-pause' | 'seq-next' | 'seq-prev' | 'seq-stop'
  | 'preset-next' | 'preset-prev'
  /** The house lights: fade the plate to black and back. */
  | 'blackout-toggle'
  /** Toggle the projector's wall test pattern on and off (PLAN 8e-1). */
  | 'wall-test'
  /** The stand-by card on every wall in place of the show, or the show back (PLAN 54r-0c-2a): the press for the minute something is wrong on stage, on a pad instead of three taps into a phone. */
  | 'standby-toggle'
  /** Record the show to a video file / stop recording. */
  | 'record-toggle'
  /** Start or stop recording a performance (what is painted, with the song playing). */
  | 'performance-toggle'
  /** Open or close the camera that watches the room. */
  | 'scene-toggle'
  /**
   * Cue and Go, on a pad.
   *
   * The desk's safe way to change a look in front of a room — arm it, then
   * send it as a crossfade rather than a cut through black — could only be
   * driven from the laptop, in the dark, with a trackpad. These are the same
   * three moves the desk has: arm the next look, send it, take it back.
   */
  | 'cue-next' | 'cue-prev' | 'go' | 'revert'
  /**
   * The back plate's own look (PLAN.md §16a): send the cued look to the back
   * plate alone, and let it follow the front again. The second projector's
   * Go, on the pad next to the first.
   */
  | 'go-back-plate' | 'back-follows-front'
  /**
   * The tempo, by hand. Four taps on a pad is what every VJ reaches for when
   * the room is fighting the microphone.
   */
  | 'tap-tempo' | 'tempo-clear'
  /**
   * The bank, stepped.
   *
   * Nine faders cannot reach forty settings, and the answer every controller
   * has used since the eighties is a shift layer. A binding may name a bank;
   * one that does not is always live, which is where presets, dyes and the
   * transport belong.
   */
  | 'bank-next' | 'bank-prev'
  /**
   * The mixer's order, on pads (lib/mixer.ts, raiseInMix): each press takes a
   * source a row up the stack, and from the top back to the lowest row it can
   * have, so one pad walks it through every place it can go.
   */
  | 'mix-raise-led' | 'mix-raise-back' | 'mix-raise-film' | 'mix-raise-mark'
  | 'mix-raise-gel' | 'mix-raise-lumia'
  /**
   * A row's blend, on pads (lib/mixer.ts, nextBlend): each press steps it
   * along own, screen, add, multiply, key and round to own again, so one pad
   * can take a film from through the dye to keyed over it between songs.
   */
  | 'mix-blend-led' | 'mix-blend-gel' | 'mix-blend-lumia'
  | 'mix-blend-back' | 'mix-blend-film' | 'mix-blend-mark'
  /**
   * A row's take button (lib/mixFade.ts): out to nothing over the row's fade
   * time, in bars, or back to where it was; pressed mid-fade, it turns round.
   * The front plate has one too: taking the glass out leaves the lamp.
   */
  | 'mix-fade-led' | 'mix-fade-gel' | 'mix-fade-lumia' | 'mix-fade-front'
  | 'mix-fade-back' | 'mix-fade-film' | 'mix-fade-mark';

export type MidiTarget =
  /** A numeric setting, the control's full travel mapped onto min..max. */
  | { kind: 'setting'; key: keyof VisualizerSettings; min: number; max: number }
  | { kind: 'action'; action: MidiAction }
  | { kind: 'preset'; presetId: string }
  /** A set-list item by 0-based index, played with its own fade. */
  | { kind: 'setlist'; index: number }
  /** The dye colour the dropper paints with, by palette index. */
  | { kind: 'dye'; paletteIndex: number }
  /**
   * MIDI notes as voices (PLAN 24.3): learned from any note on a channel,
   * every note on that channel places a drop on Melody Walk's line and pours
   * while held.
   */
  | { kind: 'voices'; tool?: VoiceTool; liquid?: string; attack?: number; release?: number; cap?: number; area?: number }
  /**
   * The grid playing the liquid (PLAN 30c, lib/padTarget.ts): a pad held on
   * the plate with a tool, a liquid and a colour; a button picking the tool
   * or the liquid in hand; a knob on one tool's Amount; a button stepping
   * the grid's layout.
   */
  | PadFamilyTarget
  | AddonDialTarget
  /** Stage Lights' ceiling and energy (PLAN 63-3), the look fade (10-go-t); 0..1. */
  | { kind: 'rig'; param: RigMidiParam };

export type RigMidiParam = 'ceiling' | 'energy' | 'fade';
export const RIG_MIDI_PARAMS: readonly RigMidiParam[] = ['ceiling', 'energy', 'fade'];
export const RIG_MIDI_LABELS: Record<RigMidiParam, string> = {
  ceiling: 'Rig Ceiling',
  energy: 'Rig Energy',
  fade: 'Look Fade',
};

export interface MidiBinding {
  id: string;
  source: MidiSource;
  target: MidiTarget;
  /** 'relative' for endless encoders (two's-complement nudges); 'absolute' for faders and knobs with a stop. */
  mode: 'absolute' | 'relative';
  /**
   * Which shift layer this binding belongs to, or undefined for one that is
   * always live.
   *
   * Undefined is the default and the right answer for most of a map: a preset
   * pad, a dye, blackout and the transport should do the same thing whatever
   * layer the faders are on, because hunting for the right bank is not
   * something to be doing when the band stops. Banks are for the controls
   * there are more of than there are faders.
   */
  bank?: number;
}

/**
 * What in the music a sound-learn binding listens to (PLAN §5).
 *
 * The named sources and bands are the analyser's (`audioFeatures.ts`): each
 * has a 0..1 value, which a *mapping* follows, and an onset, which a
 * *trigger* fires on. `beat` and `bar` are the beat clock's, and are triggers
 * only: they have no level to follow, only a moment.
 *
 * `bar` is every fourth beat counted from the moment the clock locked. The
 * clock knows the period and the phase of the beat and nothing about which
 * beat is the one: the song map has sections but no downbeats, and neither a
 * tap nor a MIDI clock says where the bar starts either. So a bar trigger
 * steps on a bar line, evenly and on the beat, but which of the four beats it
 * treats as one is wherever the clock happened to lock. Stated rather than
 * guessed at, because a guess ("the loudest kick is the one") is right for
 * some songs and wrong for the rest, and wrong looks like a bug.
 *
 * `drop`, `build` and `breakdown` are the song's shape (`songShape.ts`), and
 * are triggers only too: a drop is a moment, heard when it lands, a bar or
 * less after it (never predicted: nothing in a song says when its drop is
 * coming except the build, which is exactly what a performer bound to the
 * build is there to answer).
 */
export type MusicSource = SourceName | HitFeature | 'beat' | 'bar' | SongEventKind;
/** The sources a trigger can fire on: everything with a moment. */
export const MUSIC_SOURCES: readonly MusicSource[] = [...SOURCE_NAMES, 'beat', 'bar', ...SONG_EVENTS];
/**
 * The sources a mapping can follow: everything with a level. The named
 * sources and the bands, and the hits as levels (`hitSource.ts`): how hard
 * each drum's last hit was, falling over a quarter second, and the note.
 * Levels and not triggers: a kick as a *moment* is `kick` above, and fires.
 * And not the note's name (`noteClass`, PLAN 25i): a fader riding it would
 * jump from one end to the other between B and C, a level it is not.
 */
export const MAPPABLE_SOURCES: readonly MusicSource[] = [...SOURCE_NAMES, ...HIT_FEATURES.filter(f => !isClassFeature(f))];

const hz = (f: number): string => (f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)}k` : `${Math.round(f)}`);
/**
 * What each source is called on a panel. The bands carry their range, since
 * "band 5" means nothing to anyone and "800 Hz–1.7k" tells a sound engineer
 * exactly which instrument lives there.
 */
export const MUSIC_SOURCE_LABELS: Record<MusicSource, string> = {
  level: 'Level', kick: 'Kick', bass: 'Bass', snare: 'Snare', hats: 'Hats',
  note: 'Pitch/Note', tonalLow: 'Tonal (Low)', tonalMid: 'Tonal (Mid)', tonalHigh: 'Tonal (High)',
  ...Object.fromEntries(BAND_SOURCES.map((b, i) => [b, `Band ${i + 1} · ${hz(BAND_EDGES_HZ[i])}–${hz(BAND_EDGES_HZ[i + 1])} Hz`])) as Record<typeof BAND_SOURCES[number], string>,
  beat: 'Every beat', bar: 'Every bar',
  build: 'Each build', drop: 'Each drop', breakdown: 'Each breakdown',
  ...HIT_FEATURE_LABELS,
};

/**
 * One control, bound to the music instead of to a hand (PLAN §5, "Sound learn").
 *
 * The same `MidiTarget` a controller binds to, so there is one vocabulary of
 * things the show can be told to do whoever is telling it. What the target is
 * decides what the binding does:
 *
 *   - a `setting` is a *mapping*: the setting follows the source's level,
 *     moved by `depth` of its travel when the source is at full. It is folded
 *     by the patch bay (`sceneMap.ts`), the same arithmetic a look's sound
 *     patches use, so two of them on one setting add and clamp exactly as two
 *     patches do;
 *   - an `action`, a `preset` or a `dye` is a *trigger*: it fires once per
 *     onset of the source, on the beat clock's predicted beat when there is
 *     one (`soundLearn.ts`).
 *
 * Kept in the MIDI map, in its own list beside `bindings` rather than in it,
 * so the file a rig is saved to holds both and a map with none is exactly the
 * map it was. Not in `bindings` itself because everything that reads that list
 * — the message handler, the LED feedback, auto-map, the controller picture,
 * the desk's CC labels — reads `source.channel` and `source.number`, and a
 * kick has neither. One list per kind of hand keeps every one of those
 * readers exactly as correct as it was.
 */
export interface SoundBinding {
  id: string;
  source: MusicSource;
  target: MidiTarget;
  /** Mappings only: how far the setting moves at full source, as a share of its travel, −1..1. */
  depth?: number;
}

/**
 * Actions a beat must not press.
 *
 * Every other action can be a trigger. These cannot, each for a reason that
 * shows the moment a kick presses it twice a second.
 *
 * Every toggle, first, because a toggle pressed on every hit is not a
 * control, it is a coin: what state it is in when the song stops depends on
 * whether the song had an odd or an even number of kicks. Recording would
 * start and stop a file every beat; pausing the show stops the thing that
 * heard the beat, so the next one never unpauses it; hiding the overlays
 * blinks the whole interface; watching the room opens and closes a camera;
 * Random Evolve and the macro lens flip on and off every beat, the lens
 * zooming 1x to 4x and back; the sequencer's play/pause stutters the set.
 *
 * Blackout is the worst of them, and the one that was missed at first. Its
 * fade is 1100 ms, so at 120 bpm each press interrupts the last one part-way
 * down, and it remembers the dimmer to come back to *at the moment it is
 * pressed*, part-way through that fade (App.tsx, `toggleBlackout`). Pressed on
 * every beat it ratchets the room's dimmer down toward its 0.05 floor, and
 * when the music stops the wall is left black about half the time.
 *
 * Then the ones that are not toggles but still cannot be played by a drum:
 * the tempo pads would feed the beat clock its own output, which is a loop
 * and not a tempo; and a bank change under a performer's hands, on a drum,
 * moves every fader to a different setting without anyone touching one.
 *
 * What is left is one-shots, each of which does the same thing however many
 * times it is pressed: seed, clear, drain, randomise, a spin, the sequencer's
 * next, previous and stop, the preset and cue steps, Go and Back (Go sends
 * what is armed and then has nothing armed, Back undoes once and then has
 * nothing to undo). Some of them are drastic on every beat — Drain on a kick
 * keeps the plate empty — but that is what they say, and it is what binding
 * them to a kick asks for.
 */
const NOT_ON_A_BEAT: ReadonlySet<MidiAction> = new Set<MidiAction>([
  // Toggles: every one in the action list.
  'record-toggle', 'performance-toggle', 'scene-toggle', 'play-toggle', 'overlays-toggle',
  'blackout-toggle', 'automate-toggle', 'seq-play-pause', 'wall-test', 'standby-toggle', 'plate-scale-toggle',
  // Not toggles, and still not a drum's to press.
  'tap-tempo', 'tempo-clear', 'bank-next', 'bank-prev',
  // The mixer's order: on a kick it would reshuffle the stack every beat.
  'mix-raise-led', 'mix-raise-back', 'mix-raise-film', 'mix-raise-mark',
  'mix-raise-gel', 'mix-raise-lumia',
  // And its blends: on a kick the row would flicker through all five.
  'mix-blend-led', 'mix-blend-gel', 'mix-blend-lumia',
  'mix-blend-back', 'mix-blend-film', 'mix-blend-mark',
  // And its take buttons: on every kick a fade turns round before it lands,
  // and the row hangs half-way, flickering.
  'mix-fade-led', 'mix-fade-gel', 'mix-fade-lumia', 'mix-fade-front',
  'mix-fade-back', 'mix-fade-film', 'mix-fade-mark',
]);
export const triggerable = (a: MidiAction): boolean => !NOT_ON_A_BEAT.has(a);

/** A binding that follows a level, rather than firing on a moment. */
export const isMapping = (b: SoundBinding): boolean => b.target.kind === 'setting';

/**
 * Whether the music can ride a setting: one a fader can learn *and* the patch
 * bay can move.
 *
 * Not every learnable setting is the second. The masters (Film Drive, Film,
 * Sound and Shapes Impact) and the room's own dials (Room Drive, Hands, Impact)
 * decide how hard a source drives the plate, and the patch bay refuses them as
 * targets because a source riding its own master is a loop (`NOT_A_TARGET` and
 * the `scene` prefix in `sceneMap.ts`). A mapping onto one of them used to load
 * from a file, do nothing, and still light the Sound Impact slider as if a
 * patch were reading the sound.
 *
 * Written out here rather than read from `SETTING_TRAVEL`, because `sceneMap`
 * imports `deskPins`, which imports this file, and the import back would be a
 * cycle whose top-level constants are not built yet when this one reads them.
 * `npm run learn` holds the two together: for every learnable setting, this
 * says yes exactly when `SETTING_TRAVEL` has it.
 */
// Pacing is not a master, but like them the patch bay does not ride it:
// see NOT_A_TARGET in sceneMap.ts.
// Nor the Mixer rows' fade times: see the same list there.
// Nor Thin Gap, which switches the solver: see the same list there.
// Nor Clear Film, which pours over the whole dish: the same list again.
// Nor Two Projectors, which switches the rig between one lamp and two.
// Nor Video on LED Ring, which moves the picture under the dish (PLAN 14ag-9).
// Nor the projector bank's lamps, shutters and crossfade, the operator's hands (PLAN 51a).
// Nor Closest Viewers, which says where the room's front row sits (lib/viewers.ts).
const PATCH_MASTERS: ReadonlySet<string> = new Set(['filmDrive', 'filmImpact', 'soundImpact', 'shapeImpact', 'pacing', 'songFollow', 'thinGap', 'clearFilm', 'twoProjectors', 'filmRing',
  'projLampA', 'projLampB', 'projShutterA', 'projShutterB', 'projCross', 'projFocusA', 'projFocusB', 'projRack', 'projDeck',
  'lfo1Bars', 'lfo1Shape', 'lfo1Restart', 'lfo2Bars', 'lfo2Shape', 'lfo2Restart',
  'lfo3Bars', 'lfo3Shape', 'lfo3Restart', 'lfo4Bars', 'lfo4Shape', 'lfo4Restart',
  'env1Attack', 'env1Decay', 'env1On', 'env2Attack', 'env2Decay', 'env2On',
  // Its dye (PLAN 20b-13), dissolved in the oil: a hand's, not the beat's (sceneMap NOT_A_TARGET).
  'clearFilmDye', 'clearFilmArms',
  // Frame Sway is a hand's alone (the owner, 2026-10-11): a kick routed to it would slide the whole frame on the beat (lib/plateRock.ts).
  'frameSway',
  // Rock Depth is how the glass sits, and the rock it shows hears the song already (lib/coverLean.ts).
  'rockDepth',
  // Drop Amount scales a look's move at the drop (lib/dropMoves.ts); the move already hears the song's drops, so a cord on it would double-drive the drop (sceneMap NOT_A_TARGET).
  'dropAmount',
  // Slosh is a hand's alone: the tilt is the owner's, never the room's (lib/slosh.ts).
  'slosh',
  // Where the front row sits is set at the load-in, not ridden (lib/viewers.ts). Nor is how dark the room is (lib/nightLamp.ts).
  'closestViewers', 'night',
  // So are the Tilt knobs: a kick routed to them would be the sound tipping the plate (lib/handTilt.ts).
  'plateTiltX', 'plateTiltY',
  // Tank is whether the picture is a tank or the dish (PLAN 47n): the whole frame, never the beat's (sceneMap NOT_A_TARGET).
  'tank',
  // Dry Time (PLAN RM-F): a set evaporation pace in seconds, never driven by the beat.
  'dryTime',
  // Vortex Rings on/off and Hold (PLAN 56-1b): switches, never the beat's; the kick fires rings itself (sceneMap NOT_A_TARGET).
  'vortexRings', 'vortexHold',
  // Cut Gels and Slit-Scan (PLAN 59-20) are the whole wall: a beat on one would flash it, and one on where the slit camera stands or points would move it (sceneMap NOT_A_TARGET). The parts and the slit's lamp are what the beat plays.
  'cutGels', 'slitScan', 'slitReach', 'slitAt', 'slitSweep', 'slitTurn',
  // Lens Type switches the whole optical rig, so a sound/LFO patch must not flip it 60 times a second (sceneMap NOT_A_TARGET).
  'lensType',
  // Where the feedback camera points is a hand's: on the beat, every copy in the loop would jump at once (sceneMap NOT_A_TARGET).
  'feedbackZoom', 'feedbackTurn', 'feedbackShiftX', 'feedbackShiftY', 'feedbackGlassTurn',
  // And the tape's vertical hold and the relief's lift: the whole picture moving.
  'tapeRoll', 'rasterHeight', 'rasterLines',
  'stageMode',
  // Desk brightness dims the UI chrome, never a visual to modulate on the beat.
  'deskBrightness',
  ...FADE_CONTROLS.map(c => String(c.key))]);
export const soundMappable = (key: keyof VisualizerSettings): boolean =>
  LEARNABLE_SETTINGS.some(s => s.key === key) && !PATCH_MASTERS.has(key) && !String(key).startsWith('scene');

export interface MidiMap {
  format: 'chromaglass-midi';
  version: 1;
  name: string;
  /** The controller this was made on, for the reader's benefit. */
  device?: string;
  bindings: MidiBinding[];
  /**
   * What the music is bound to. Absent in a map made before sound learn and in
   * a file that says nothing about the music; see `withLoadedMap`.
   */
  sound?: SoundBinding[];
  /**
   * Bindings put aside while a pad layout borrows an off-grid control such as
   * the APC40 crossfader (PLAN 30c-5, lib/padLayouts.ts). Carried inside the
   * map so saving, cloud sync and show kits preserve them across restarts and
   * machines; omitted when empty.
   */
  stashed?: MidiBinding[];
}

export const MIDI_FORMAT = 'chromaglass-midi';
export const MIDI_FILE_EXT = '.chromaglass-midi.json';
export const MIDI_MAP_KEY = 'chromaglass-midi-map';

export const sourceKey = (s: MidiSource): string => `${s.kind}:${s.channel}:${s.number}`;

/**
 * Where a setting sits, as a controller's LED ring shows it: 0–127.
 *
 * The inverse of what the message handler does on the way in, and it has to
 * be, or a knob swept to its stop would light a ring at 126 and a preset
 * loading the same value would light it at 127 — a difference nobody can see
 * but which makes the ring flicker every time both happen.
 *
 * Clamped, because a preset may carry a value outside the range a binding was
 * learned over: a fader taught across 0–1 and a look that sets 1.4 would
 * otherwise send 178, which is not a MIDI value at all.
 */
export function settingLed(value: number, min: number, max: number, curve = 1): number {
  const at = Math.round(travelOf(value, min, max, curve) * 127);
  return at < 0 ? 0 : at > 127 ? 127 : at;
}

/**
 * Where a control's travel is not the value's.
 *
 * Speed is the case this exists for. Its range is 0 to 0.3 and thirty of the
 * thirty-two built-in looks sit at or below 0.08 — the bottom 27% of a fader
 * — with the median at 10% of the way along. So the useful part of the
 * control was a centimetre of a ten-centimetre throw, on screen and worse on
 * a hardware fader, where it was CC 0 to 34 of 127. Everything above was a
 * region the plate cannot usefully be played in.
 *
 * `curve` is the exponent on the travel: value = min + span · tᶜ. At 3, half
 * the travel is 0.0375, which is where the looks actually live, and the
 * bottom third of the fader is the slow end that had no resolution at all.
 * It is a property of the *control*, not of the setting — the stored value is
 * unchanged, so a look, a patch or a song cue means exactly what it meant
 * before, and a binding learned before this existed picks up the curve from
 * the table rather than from what it saved.
 */
/**
 * The setting a `midiKey` names, or null if it names something else.
 *
 * A desk labels its controls by what a controller reaches them through —
 * `setting:globalSpeed`, `preset:classic`, `action:go`, `dye:2` — so a
 * surface that wants the *setting* has to take the prefix off. It lives here
 * because it went wrong once by living nowhere: the desk's Speed ride looked
 * its curve up under the full `setting:globalSpeed`, matched nothing, and was
 * the one Speed slider in the app with no curve on it while the panel and the
 * phone had one.
 */
export const settingKeyOf = (midiKey: string | null | undefined): keyof VisualizerSettings | null => {
  if (!midiKey) return null;
  const bare = midiKey.startsWith('setting:') ? midiKey.slice('setting:'.length) : midiKey;
  return LEARNABLE_SETTINGS.some((s) => s.key === bare) ? (bare as keyof VisualizerSettings) : null;
};

export const curveOf = (key: keyof VisualizerSettings): number =>
  LEARNABLE_SETTINGS.find((s) => s.key === key)?.curve ?? PANEL_CURVES[key] ?? 1;

/**
 * The curve of a panel control MIDI does not learn, for the same reason.
 *
 * The owner, 2026-10-31: "very gentle options and very extreme options (which
 * should be a general principle for all dials)". Widening a dial's top by four
 * or ten times on a straight throw pushes the look's own value into the first
 * few percent of the travel, where the gentle end has no room left: Gel Speed
 * at 30 rpm put the looks' half a turn a minute at 1.7% of the slider. A curve
 * gives the gentle end its travel back and leaves every stored value alone.
 * Kept here rather than in `deskPins.ts`, which reads this file, so that every
 * surface asks `curveOf` and nobody has two tables to keep together.
 *
 * Since PLAN 35c-9 Bass Boost is the only dial left here. The other eight this
 * table held, Gel Speed among them, are learnable now and carry their curve in
 * their own row (`panelLearnable.ts`), where `curveOf` reads it first.
 */
export const PANEL_CURVES: Partial<Record<keyof VisualizerSettings, number>> = {
  bassBoost: 2,
};

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** A control at `t` of its travel, as a value. */
export const valueAt = (t: number, min: number, max: number, curve = 1): number =>
  min + (max - min) * (curve === 1 ? clamp01(t) : Math.pow(clamp01(t), curve));

/**
 * A curved control moved by hand to `t` of its travel, as the value it sets.
 *
 * Kept to three significant figures rather than put back onto the setting's
 * step. Speed is cubed onto 0..0.3 with a step of 0.001, and the step is a
 * sixth of the travel down there: the knob could sit at 0 or at 15% and
 * nowhere between, and read 1% while it sat a fifth of the way along.
 * Reported as "the scale should be continuous". Three figures keep the
 * values readable and the travel smooth to the bottom.
 */
export const handValueAt = (t: number, min: number, max: number, curve: number): number => {
  /*
    The three figures are the distance above the bottom, not the value. Every
    curved control started at 0 until Macro Zoom took a curve (PLAN 27h-1),
    whose bottom is 1: there 1.8% of the travel is 1.005, three figures made
    it 1.00, and the knob jumped back to the stop (`npm run rungs`, worst 1.8%
    off). Measured from its own bottom a control keeps its fine end whatever
    number that end is, and a bottom of 0 rounds exactly as before.
  */
  const above = valueAt(t, min, max, curve) - min;
  return above === 0 ? min : min + Number(above.toPrecision(3));
};

/** The inverse: where a value sits on the control, 0..1. */
export const travelOf = (value: number, min: number, max: number, curve = 1): number => {
  const at = clamp01((value - min) / (max - min || 1));
  return curve === 1 ? at : Math.pow(at, 1 / curve);
};
export const sourceLabel = (s: MidiSource): string => s.kind === 'slot'
  ? `Slot ${s.number + 1}`
  : `${s.kind === 'cc' ? 'CC' : s.kind === 'program' ? 'Program' : 'Note'} ${s.number} ch ${s.channel + 1}`;

export function targetLabel(
  t: MidiTarget,
  presetName?: (id: string) => string | undefined,
  setItemName?: (index: number) => string | undefined,
): string {
  switch (t.kind) {
    case 'setting': return SETTING_LABELS[t.key] ?? String(t.key);
    case 'action': return ACTION_LABELS[t.action];
    case 'preset': return `Look: ${presetName?.(t.presetId) ?? t.presetId}`;
    case 'setlist': {
      const item = setItemName?.(t.index);
      return item ? `Set list #${t.index + 1}: ${item}` : `Set list #${t.index + 1}`;
    }
    case 'dye': return `Dye ${t.paletteIndex + 1}`;
    case 'voices': {
      const tool = t.tool ?? 'dropper';
      const liq = t.liquid ? ` · ${t.liquid}` : '';
      return `Notes as voices (${tool}${liq}, cap ${t.cap ?? VOICE_DEFAULTS.cap})`;
    }
    case 'pad': case 'hand': case 'toolAmount': case 'padLayout': return padTargetLabel(t);
    case 'addon': return addonTargetLabel(t);
    case 'rig': return RIG_MIDI_LABELS[t.param];
  }
}

export const ACTION_LABELS: Record<MidiAction, string> = {
  'seed': 'Seed', 'clear': 'Clear', 'drain': 'Drain', 'lucky': 'Randomise',
  'spin-front': 'Spin Front Plate', 'spin-back': 'Spin Back Plate',
  'spin-reverse': 'Reverse Spin', 'spin-auto': 'Auto Spin: Next', 'lens-type': 'Lens Type: Next', 'plate-scale-toggle': 'Scale: Regular / Macro', 'rings-fire': 'Fire Rings', 'logo-reveal': 'Reveal Logo',
  'play-toggle': 'Play / Pause', 'automate-toggle': 'Evolve', 'overlays-toggle': 'Clean Screen',
  'seq-play-pause': 'Sequencer Play / Pause', 'seq-next': 'Sequencer Next', 'seq-prev': 'Sequencer Previous', 'seq-stop': 'Sequencer Stop',
  'preset-next': 'Next Look', 'preset-prev': 'Previous Look',
  'blackout-toggle': 'Blackout', 'wall-test': 'Test Pattern', 'standby-toggle': 'Stand By', 'record-toggle': 'Record', 'performance-toggle': 'Record a Take',
  'scene-toggle': 'Watch the Room',
  'cue-next': 'Cue Next Look', 'cue-prev': 'Cue Previous Look', 'go': 'Go', 'revert': 'Back',
  'go-back-plate': 'Go to Back Plate', 'back-follows-front': 'Back Plate Follows Front',
  'tap-tempo': 'Tap Tempo', 'tempo-clear': 'Tempo: Listen Again',
  'bank-next': 'Bank +', 'bank-prev': 'Bank \u2212',
  'mix-raise-led': 'Mixer: Raise LED Ring', 'mix-raise-back': 'Mixer: Raise Back Plate',
  'mix-raise-film': 'Mixer: Raise Video', 'mix-raise-mark': 'Mixer: Raise Logo',
  'mix-raise-gel': 'Mixer: Raise Gel Wheel', 'mix-raise-lumia': 'Mixer: Raise Lumia',
  'mix-blend-led': 'Mixer: Next Blend, LED Ring', 'mix-blend-gel': 'Mixer: Next Blend, Gel Wheel',
  'mix-blend-lumia': 'Mixer: Next Blend, Lumia', 'mix-blend-back': 'Mixer: Next Blend, Back Plate',
  'mix-blend-film': 'Mixer: Next Blend, Video', 'mix-blend-mark': 'Mixer: Next Blend, Logo',
  'mix-fade-led': 'Mixer: Fade In/Out, LED Ring', 'mix-fade-gel': 'Mixer: Fade In/Out, Gel Wheel',
  'mix-fade-lumia': 'Mixer: Fade In/Out, Lumia', 'mix-fade-front': 'Mixer: Fade In/Out, Front Plate',
  'mix-fade-back': 'Mixer: Fade In/Out, Back Plate', 'mix-fade-film': 'Mixer: Fade In/Out, Video',
  'mix-fade-mark': 'Mixer: Fade In/Out, Logo',
};

/**
 * How many shift layers a map has.
 *
 * Four, because that is what an eight-fader controller needs to reach every
 * learnable setting with room left over, and because more than four is more
 * than anyone remembers in the dark.
 */
export const MIDI_BANKS = 4;

/**
 * The settings worth a fader, with their travel.
 *
 * The travel is the settings sheet's, number for number. It used to be MIDI's
 * own — Speed started at 0.005 where the sheet starts at 0, the macro zoom
 * stopped at 12 where the sheet, the zoom keys and the wheel go to 16, and the
 * folds ran 0 to 12 continuously where the sheet offers five buttons — so a
 * fader at the top of its travel was not the sheet at the top of its travel,
 * and every desk and patch that took its range from here inherited the
 * difference. `npm run panel` holds the two together now.
 *
 * `step` marks a control that only takes whole steps; see `deskPins.ts`.
 *
 * `wanderSpan` is the width the travel had before the dial was widened to its
 * extreme (the owner, 2026-10-31: every dial from very gentle to very
 * extreme). The hand and a fader reach `max`; Evolve's wander is still a
 * fifth of this old width (`dialWindow`, `drift.ts`), so a slow drift moves a
 * widened dial by what it always moved it by and never walks a look out to
 * the far end on its own. The far end is the performer's to take.
 */
export const LEARNABLE_SETTINGS: { key: keyof VisualizerSettings; label: string; min: number; max: number; step?: number; curve?: number; wanderSpan?: number }[] = [
  { key: 'dimmer',          label: 'Dimmer',           min: 0, max: 1 },
  // The room at night (lib/nightLamp.ts): less light, a warmer lamp, on any look.
  { key: 'night',           label: 'Night',            min: 0, max: 2, step: 0.05 },
  { key: 'stageMode',       label: 'Stage mode',       min: 0, max: 1, step: 1 },
  // Desk screen dimmer for dark rooms (PLAN 55-16): 25%..100%, never dims the plate.
  { key: 'deskBrightness',  label: 'Desk brightness',  min: 0.25, max: 1 },
  // Where the nearest viewers sit (lib/viewers.ts): Far, Middle, Close. A whole
  // step each, because it is a fact about the room set once at the load-in;
  // learnable all the same, as every setting is, for a rig that keeps its room
  // controls on a bank of buttons.
  { key: 'closestViewers',  label: 'Closest Viewers',  min: 0, max: 2, step: 1 },
  { key: 'audioImpact',     label: 'Sound Drive',      min: 0, max: 1 },
  { key: 'automateRate',    label: 'Evolve Speed',     min: 0, max: 3, curve: 2, wanderSpan: 1 },
  { key: 'globalSpeed',     label: 'Speed',            min: 0,   max: 0.3, curve: 3 },
  { key: 'twoProjectors',   label: 'Two Projectors',   min: 0, max: 1, step: 1 },
  // The projector bank (PLAN 51a): each lamp its variac to 160 V, each shutter its vane, the A/B crossfade linear in light.
  { key: 'projLampA',       label: 'Lamp A',           min: 0, max: 4 / 3 },
  { key: 'projLampB',       label: 'Lamp B',           min: 0, max: 4 / 3 },
  { key: 'projShutterA',    label: 'Shutter A',        min: 0, max: 1 },
  { key: 'projShutterB',    label: 'Shutter B',        min: 0, max: 1 },
  { key: 'projCross',       label: 'A/B Crossfade',    min: 0, max: 1 },
  // Each projector's focus (PLAN 51b): the head's rack, sharp at the middle.
  { key: 'projFocusA',      label: 'Focus A',          min: -1, max: 1 },
  { key: 'projFocusB',      label: 'Focus B',          min: -1, max: 1 },
  // A look change racked out and back (PLAN 51c): 0 off, a half the head's full rack, 1 a glow.
  { key: 'projRack',        label: 'Focus Dissolve',   min: 0, max: 1 },
  // A Go to the dark projector, the crossfade carrying the light (PLAN 51c-2): a switch.
  { key: 'projDeck',        label: 'Decks',            min: 0, max: 1, step: 1 },
  { key: 'dyeBudget',       label: 'Dye Budget',       min: 0.1, max: 1.2 },
  { key: 'turbulenceScale', label: 'Turbulence',       min: 0, max: 1 },
  { key: 'plateRock',       label: 'Plate Rock',       min: 0, max: 3, curve: 2, wanderSpan: 1 },
  { key: 'rockDepth',       label: 'Rock Depth',       min: 0, max: 1 },
  { key: 'dropAmount',      label: 'Drop Amount',      min: 0, max: 2 },
  { key: 'frameSway',       label: 'Frame Sway',       min: 0, max: 1 },
  { key: 'slosh',           label: 'Slosh',            min: 0, max: 1 },
  // A hand's tip of the flat plate, on two knobs (lib/handTilt.ts, PLAN 18a-13m): the middle is level.
  { key: 'plateTiltX',      label: 'Tilt Left/Right',  min: -1, max: 1 },
  { key: 'plateTiltY',      label: 'Tilt Up/Down',     min: -1, max: 1 },
  { key: 'kickBloom',       label: 'Kick Bloom',       min: 0, max: 4, curve: 1.5, wanderSpan: 1.5 },
  { key: 'melodyWalk',      label: 'Melody Walk',      min: 0, max: 2, wanderSpan: 1 },
  { key: 'beatSqueeze',     label: 'Beat Squeeze',     min: 0, max: 1 },
  { key: 'glassRoll',       label: 'Glass Roll',       min: 0, max: 1 },
  // A knob: a verse wants every kick, a chorus the one.
  { key: 'beatAccent',      label: 'Accent the One',   min: 0, max: 1 },
  { key: 'fingering',       label: 'Fingering',        min: 0, max: 1 },
  { key: 'beads',           label: 'Oil Beads',        min: 0, max: 1 },
  { key: 'beadDrops',       label: 'Bead Drops',       min: 0, max: 1 },
  { key: 'dishSpread',      label: 'Dish Spread',      min: 0, max: 1 },
  { key: 'cells',           label: 'Plate Cells',      min: 0, max: 1 },
  { key: 'bubbles',         label: 'Bubbles',          min: 0, max: 1 },
  { key: 'bubbleMelt',      label: 'Bubble Melt',      min: 0, max: 1 },
  { key: 'bubbleFizz',      label: 'Fizz',             min: 0, max: 1 },
  { key: 'bubbleWobble',    label: 'Bubble Wobble',    min: 0, max: 1 },
  { key: 'bubbleDrift',     label: 'Bubble Drift',     min: 0, max: 1 },
  { key: 'bubbleRaft',      label: 'Bubble Raft',      min: 0, max: 1 },
  { key: 'saturationBoost', label: 'Saturation',       min: 0, max: 3, wanderSpan: 1.5 },
  { key: 'edgeRelief',      label: 'Edge Relief',      min: 0, max: 1 },
  { key: 'crispEdges',      label: 'Crisp Edges',      min: 0, max: 1 },
  { key: 'pourSweep',       label: 'Pour Sweep',       min: 0, max: 1 },
  { key: 'projectorFocus',  label: 'Projector Focus',  min: 0, max: 1 },
  { key: 'bubbleGlow',     label: 'Bubble Glow',      min: 0, max: 1 },
  { key: 'bubbleTint',     label: 'Bubble Tint',      min: 0, max: 1 },
  { key: 'lacing',          label: 'Lacing',           min: 0, max: 1 },
  // The Roy look's own: the plate printed as a comic, a knob to print it by.
  { key: 'benDay',          label: 'Ben-Day Dots',     min: 0, max: 1 },
  { key: 'lightPlay',       label: 'Light Play',       min: 0, max: 1 },
  { key: 'lampMotion',      label: 'Lamp Motion',      min: 0, max: 1 },
  { key: 'lampHotspot',     label: 'Hot-Spot',         min: 0, max: 1 },
  { key: 'secondLamp',      label: 'Second Lamp',      min: 0, max: 1 },
  // The ground the dye is seen on (PLAN 18b): a fader fades a look from dye
  // as light on black to the lamp shining through it.
  { key: 'lampGround',      label: 'Lamp Ground',      min: 0, max: 1 },
  { key: 'heat',            label: 'Heat',             min: 0, max: 1 },
  { key: 'iridescence',     label: 'Iridescence',      min: 0, max: 1 },
  { key: 'camera',          label: 'Lens',             min: 0, max: 1 },
  // Stepped lens picker (0 = Classic, 1 = Standard, …; `lib/lensUi.ts`) and its optical dials (PLAN 31f-4).
  { key: 'lensType',        label: 'Lens Type',        min: 0, max: LENS_TYPE_MAX, step: 1 },
  { key: 'cameraShutter',   label: 'Shutter',          min: 0, max: 2, curve: 3 },
  { key: 'lensFNumber',     label: 'f-number',         min: 0, max: 22, curve: 2 },
  { key: 'lensDistortion',  label: 'Distortion',       min: 0, max: 3 },
  { key: 'lensDispersion',  label: 'Dispersion',       min: 0, max: 3 },
  { key: 'prismAngle',      label: 'Prism Turn',       min: -180, max: 180 },
  { key: 'focus',           label: 'Focus',            min: 0, max: 1 },
  { key: 'aperture',        label: 'Aperture',         min: 0, max: 1 },
  { key: 'bloom',           label: 'Bloom',            min: 0, max: 1 },
  { key: 'lightModel',      label: 'Light',            min: 0, max: 1 },
  { key: 'rays',            label: 'Rays',             min: 0, max: 4 },
  { key: 'raysLamp',        label: 'Rays Lamp',        min: 0, max: 2 },
  { key: 'sharpness',       label: 'Sharpness',        min: 0, max: 1 },
  { key: 'particles',       label: 'Dye Particles',    min: 0, max: 1 },
  { key: 'particleMix',     label: 'Particle Colour',  min: 0, max: 1 },
  { key: 'granulation',     label: 'Granulation',      min: 0, max: 1 },
  // A cube on the travel: 1 to 4000 is three and a half decades, real (1)
  // to the first stand-in's 300 to 600 in the bottom half, and 18e-2's
  // retuned stand-in (about 1500 to 3400, by the dye's colours: dyeIndex.ts)
  // in the top third.
  { key: 'dyeIndexBoost',   label: 'Dye Index Boost',  min: 1, max: 4000, curve: 3 },
  { key: 'glassSmear',      label: 'Glass Smear',      min: 0, max: 3, wanderSpan: 1 },
  { key: 'glassSmearAngle', label: 'Glass Direction',  min: 0, max: 360 },
  { key: 'macroZoom',       label: 'Zoom',             min: 1, max: 2 },
  { key: 'macroSync',       label: 'Macro Music Sync', min: 0, max: 1 },
  { key: 'macroChase',      label: 'Macro Chase',      min: 0, max: 3, wanderSpan: 1 },
  { key: 'hueJourney',      label: 'Hue Journey',      min: 0, max: 30, curve: 2, wanderSpan: 10 },
  // Read when a look is laid (PLAN 59-55): a knob sets how fresh the next opening is. Same Opening is a switch, not learnt.
  { key: 'openingVariety',  label: 'Opening Variety',  min: 0, max: 1 },
  { key: 'backgroundLoop',  label: 'Background Loop',  min: 0, max: 1.4, wanderSpan: 1 },
  { key: 'dishVignette',    label: 'Round Dish',       min: 0, max: 1 },
  { key: 'lumia',           label: 'Lumia',            min: 0, max: 1 },
  { key: 'lumiaSpeed',      label: 'Lumia Speed',      min: 0, max: 8 },
  { key: 'chemistry',       label: 'Chemistry',        min: 0, max: 1 },
  // The reaction's own (PLAN §26): Pearson's map, the stripe's width, and the print.
  { key: 'chemistryPattern', label: 'Pattern (Spots to Labyrinth)', min: 0, max: 1 },
  { key: 'chemistryWidth',  label: 'Pattern Width',    min: 0.1, max: 1 },
  { key: 'turingPrint',     label: 'Turing Print',     min: 0, max: 1 },
  { key: 'turingInk',       label: 'Turing Print Ink', min: 0, max: 1 },
  { key: 'turingDrift',     label: 'Turing Print Drift', min: 0, max: 1 },
  // Cut Gels and the slit-scan camera (PLAN 59-20).
  { key: 'cutGels',         label: 'Cut Gels',         min: 0, max: 1 },
  { key: 'cutSpeed',        label: 'Cut Speed',        min: 0, max: 4 },
  { key: 'cutCount',        label: 'Cut Count',        min: 0, max: 1 },
  { key: 'cutSize',         label: 'Cut Size',         min: 0, max: 1 },
  { key: 'cutHue',          label: 'Cut Colour',       min: 0, max: 360 },
  { key: 'cutSpread',       label: 'Cut Colour Spread', min: 0, max: 1 },
  { key: 'cutLiquid',       label: 'Cut Liquid',       min: 0, max: 1 },
  { key: 'cutLift',         label: 'Cut Lift',         min: 0, max: 1 },
  { key: 'cutKick',         label: 'Cut Kick',         min: 0, max: 1 },
  { key: 'cutSnare',        label: 'Cut Snare',        min: 0, max: 1 },
  { key: 'cutHats',         label: 'Cut Hats',         min: 0, max: 1 },
  { key: 'slitScan',        label: 'Slit-Scan',        min: 0, max: 1 },
  { key: 'slitSpeed',       label: 'Slit Speed',       min: 0, max: 4 },
  { key: 'slitReach',       label: 'Slit Reach',       min: 0, max: 1 },
  { key: 'slitAt',          label: 'Slit Place',       min: 0, max: 1 },
  { key: 'slitSweep',       label: 'Slit Sweep',       min: 0, max: 1 },
  { key: 'slitTurn',        label: 'Slit Turn',        min: -1, max: 1 },
  { key: 'slitFlash',       label: 'Slit Flash',       min: 0, max: 1 },
  { key: 'slitGel',         label: 'Slit Gel',         min: 0, max: 1 },
  { key: 'slitShut',        label: 'Slit Shutter',     min: 0, max: 1 },
  { key: 'gelWheel',        label: 'Gel Wheel',        min: 0, max: 1 },
  // The moiré pack's sheets (PLAN 45a): the ink, and the upper sheet's turn
  // and spin, the three a hand on the real stage plays.
  { key: 'moireAmount',     label: 'Moiré Sheets',     min: 0, max: 1 },
  { key: 'moireAngle',      label: 'Moiré Turn',       min: -180, max: 180 },
  { key: 'moireSpin',       label: 'Moiré Spin (rpm)', min: -30, max: 30 },
  // Video feedback (PLAN 59-19): the camera on the wall, every dial a hand's to ride.
  { key: 'feedback', label: 'Video Feedback', min: 0, max: 1 },
  { key: 'feedbackZoom', label: 'Loop Zoom', min: 0.6, max: 1.25 },
  { key: 'feedbackTurn', label: 'Loop Turn', min: -180, max: 180, wanderSpan: 20 },
  { key: 'feedbackShiftX', label: 'Loop Slide', min: -0.25, max: 0.25 },
  { key: 'feedbackShiftY', label: 'Loop Lift', min: -0.25, max: 0.25 },
  { key: 'feedbackDelay', label: 'Loop Delay', min: 0.017, max: 0.4 },
  { key: 'feedbackFocus', label: 'Loop Blur', min: 0, max: 10 },
  { key: 'feedbackPeaking', label: 'Loop Peaking', min: 0, max: 2 },
  { key: 'feedbackContrast', label: 'Loop Contrast', min: 0, max: 1 },
  { key: 'feedbackGain', label: 'Loop Gain', min: 0.5, max: 1.5 },
  { key: 'feedbackHue', label: 'Loop Hue', min: -60, max: 60 },
  { key: 'feedbackKey', label: 'Loop Key', min: -1, max: 1 },
  { key: 'feedbackGlass', label: 'Half Mirror', min: 0, max: 1 },
  { key: 'feedbackGlassTurn', label: 'Mirror Turn', min: -180, max: 180, wanderSpan: 40 },
  { key: 'feedbackEdge', label: 'Loop Edge', min: 0, max: 1 },
  // Analogue video (PLAN 59-19b): the tape, the lost sync, the colouriser and the scan processor.
  { key: 'tape', label: 'Worn Tape', min: 0, max: 1 },
  { key: 'tapeTear', label: 'Tape Tear', min: 0, max: 1 },
  { key: 'tapeRoll', label: 'Tape Roll', min: -1, max: 1 },
  { key: 'tapeSmear', label: 'Colour Smear', min: 0, max: 1 },
  { key: 'tapeSnow', label: 'Tape Snow', min: 0, max: 1 },
  { key: 'tapeLines', label: 'Tube Lines', min: 0, max: 1 },
  { key: 'glitch', label: 'Lost Sync', min: 0, max: 1 },
  { key: 'colorizer', label: 'Colouriser', min: 0, max: 1 },
  { key: 'colorizerBands', label: 'Colour Steps', min: 2, max: 16, step: 1, wanderSpan: 6 },
  { key: 'colorizerTurn', label: 'Colour Turn', min: -180, max: 180, wanderSpan: 60 },
  { key: 'raster', label: 'Scan Relief', min: 0, max: 1 },
  { key: 'rasterLines', label: 'Relief Lines', min: 24, max: 240, step: 1, wanderSpan: 60 },
  { key: 'rasterHeight', label: 'Relief Height', min: 0, max: 0.6 },
  { key: 'rasterSmooth', label: 'Relief Smooth', min: 0, max: 1 },
  // The mirror rig, which is the one optical trick people reach for mid-song.
  // Folds is a stepped choice and rides a fader as one: the sheet's seven
  // buttons, Off, 2, 4, 6, 8, 10 and 12, each a seventh of the travel.
  { key: 'kaleidoscope',   label: 'Kaleidoscope',     min: 0, max: KALEIDO_MAX_FOLDS, step: KALEIDO_FOLD_STEP },
  { key: 'kaleidoSpin',    label: 'Kaleido Spin',     min: -0.5, max: 0.5 },
  { key: 'kaleidoZoom',    label: 'Kaleido Zoom',     min: 0.2, max: 1.6 },
  { key: 'beatLead',        label: 'Beat Lead (ms)',   min: 0, max: 250 },
  { key: 'inputDelay',      label: 'Input Delay (ms)', min: 0, max: 80 },
  { key: 'lookShuffleEvery', label: 'Shuffle Every (s)', min: 10, max: 600 },
  // The film as a force rather than a slide. Worth a fader for the same
  // reason Room Drive is: how hard the reel pushes the plate is something you
  // ride between a verse and a chorus.
  { key: 'filmDrive',       label: 'Film Drive',       min: 0, max: 1 },
  { key: 'filmImpact',      label: 'Film Impact',      min: 0, max: 1 },
  // The video framed by hand mid-show (PLAN 14ag): a knob to push in on a
  // face, two to slide a 4:3 reel or a portrait phone clip where it reads.
  { key: 'filmZoom',        label: 'Video Zoom',       min: 0.25, max: 4 },
  { key: 'filmX',           label: 'Video Across',     min: -1, max: 1 },
  { key: 'filmY',           label: 'Video Up',         min: -1, max: 1 },
  // The video as the spinning LED platform (PLAN 14ag-9): a pad that throws it onto the ring and off.
  { key: 'filmRing',        label: 'Video on LED Ring', min: 0, max: 1, step: 1 },
  { key: 'soundImpact',     label: 'Sound Impact',     min: 0, max: 1 },
  // The fourth master, over the LFOs and envelopes. It had a setting and a
  // reader and no control anywhere, so a shape patch could not be pulled down
  // at all short of deleting it.
  { key: 'shapeImpact',     label: 'Shapes Impact',    min: 0, max: 1 },
  // The room. Worth a fader more than most: how hard the crowd drives the
  // plate is the thing you ride between a verse and a chorus.
  { key: 'sceneDrive',      label: 'Room Drive',       min: 0, max: 1 },
  { key: 'sceneHands',      label: 'Room Hands',       min: 0, max: 1 },
  { key: 'sceneImpact',     label: 'Room Impact',      min: 0, max: 1 },
  // How fine the ferrofluid's maze is. A fader because the reference films
  // ride it: the fingers split finer as the field comes up and fatten as it
  // falls, and that is a gesture across a song, not a setting for a night.
  // The grid sets how far it goes: on the hosted 512² nothing changes past
  // about 0.6 (MAZE_FINEST in src/gpu/fluid.ts).
  { key: 'mazeDetail',      label: 'Maze Detail',      min: 0, max: 1 },
  // The Magnet's size (lib/magnetSize.ts): a knob to grow the hedgehog under a held magnet.
  { key: 'magnetSize',      label: 'Magnet Size',      min: 0, max: 1.5, wanderSpan: 1 },
  // The film's colours, the rainbow to a real soap film's. A fader because
  // the mix between them is a look of its own, not only the two ends.
  { key: 'filmPhysics',     label: 'Film Physics',     min: 0, max: 1 },
  // The frame's soap film (PLAN 32d): how much of it, its clock, its angle.
  // Faders: riding the angle sweeps every band through the orders at once.
  { key: 'soapFilm',        label: 'Soap Film',        min: 0, max: 1 },
  { key: 'soapFilmRate',    label: 'Drain Rate',       min: 0.25, max: 8 },
  { key: 'soapFilmAngle',   label: 'Film Angle',       min: 0, max: 70 },
  { key: 'soapFilmTilt',    label: 'Frame Tilt',       min: 0, max: 90 },
  { key: 'soapFilmLamp',    label: 'Film Lamp',        min: 1, max: 64 },
  { key: 'soapFilmElastic', label: 'Film Stretch',     min: 0, max: 100 },
  { key: 'soapFilmThin',    label: 'Thinner Film',     min: 0, max: 300 },
  // The water's glow (PLAN 48c): how bright, the shear it fires at, how fast it refills.
  { key: 'glow',            label: 'Glow',             min: 0, max: 2 },
  { key: 'glowShear',       label: 'Glow Shear',       min: 5, max: 200 },
  { key: 'glowRecharge',    label: 'Glow Recharge',    min: 0.5, max: 60 },
  // The chemical garden (PLAN 48t): how much silicate the dish's water holds.
  { key: 'waterGlass',      label: 'Water Glass',      min: 0, max: 1 },
  // Glitter in the liquid and the lens photographing it (PLAN 47e, 47d): a
  // fader for how much, and the f-number on a curve, so the knob's travel
  // spends as long on the wide-open discs as on the stopped-down stars.
  { key: 'glitter',         label: 'Glitter',          min: 0, max: 1 },
  { key: 'lensStop',        label: 'Lens Stop',        min: 1.4, max: 22, curve: 2 },
  // The side lamp (PLAN 47b-side): its power, its gel's hue and where it stands round the dish.
  { key: 'sideLight',       label: 'Side Light',       min: 0, max: 1 },
  { key: 'sideLightHue',    label: 'Side Colour',      min: 0, max: 360 },
  { key: 'sideLightGel',    label: 'Side Gel',         min: 0, max: 1 },
  { key: 'sideLightAngle',  label: 'Side Angle',       min: 0, max: 360 },
  // Polarised light (PLAN 31p-1): the sheets in or out, the analyser's turn (a knob swept
  // from crossed to parallel swings every colour to its complement), and how hard the
  // liquid's stretch turns the light.
  { key: 'darkField',       label: 'Dark Field',       min: 0, max: 1 },
  { key: 'uvLamp',          label: 'UV Lamp',          min: 0, max: 3 },
  { key: 'uvFade',          label: 'Dye Fade',         min: 0, max: 1 },
  { key: 'edgeLamp',        label: 'Edge Lamps',       min: 0, max: 2 },
  { key: 'clockGlow',       label: 'Clock Glow',       min: 0, max: 1 },
  { key: 'fireLamp',        label: 'Firelight',        min: 0, max: 2 },
  { key: 'fireFlicker',     label: 'Flicker',          min: 0, max: 2 },
  { key: 'inkWater',        label: 'Black Water',      min: 0, max: 2 },
  { key: 'foamOptics',      label: 'Foam Optics',      min: 0, max: 1 },
  { key: 'foamBorder',      label: 'Foam Border',      min: 0, max: 1 },
  { key: 'rheinberg',       label: 'Ring Colour',      min: 0, max: 1 },
  { key: 'backDepth',       label: 'Back Depth',       min: 0, max: 1 },
  { key: 'rheinbergInner',  label: 'Inner Hue',        min: 0, max: 360 },
  { key: 'rheinbergOuter',  label: 'Outer Hue',        min: 0, max: 360 },
  { key: 'polariser',       label: 'Polarisers',       min: 0, max: 1 },
  { key: 'analyserAngle',   label: 'Analyser',         min: 0, max: 180 },
  { key: 'quarterWave',     label: 'Quarter Wave',     min: 0, max: 1 },
  { key: 'birefringence',   label: 'Birefringence',    min: 0, max: 1 },
  { key: 'dishStress',      label: 'Dish Stress',      min: 0, max: 1 },
  { key: 'cellophaneLayers', label: 'Cellophane',      min: 0, max: 6, step: 1 },
  { key: 'cellophaneAngle', label: 'Cellophane Angle', min: 0, max: 180 },
  { key: 'tank',            label: 'Tank',             min: 0, max: 1 },
  { key: 'tankFeed',        label: 'Feed',             min: 0, max: 6 },
  { key: 'tankWeight',      label: 'Dye Weight %',     min: 0.05, max: 3 },
  { key: 'tankNozzle',      label: 'Nozzle',           min: 0, max: 1 },
  { key: 'tankDrain',       label: 'Drain',            min: 0, max: 1 },
  { key: 'tankHue',         label: 'Glow Hue',         min: 0, max: 360 },
  // The dish on a speaker (PLAN 48f): the drive's frequency, and its shake in g, which the music's cord rides.
  { key: 'faradayHz',       label: 'Shaker',           min: 0, max: 150 },
  { key: 'faraday',         label: 'Shake',            min: 0, max: 2 },
  { key: 'faradayHz2',      label: 'Second Tone',      min: 0, max: 150 },
  { key: 'faraday2',        label: 'Second Shake',     min: 0, max: 2 },
  { key: 'faradayRock',     label: 'Rock',             min: 0, max: 2 },
  { key: 'faradayGain',     label: 'Wave Strength',    min: 1, max: 8 },
  // Vortex Rings (PLAN 56-1b): the look's switch and Hold whole steps; Edge the Reynolds number's race; the rings' speed, tilt, light and dyes.
  { key: 'vortexRings',     label: 'Vortex Rings',     min: 0, max: 1, step: 1 },
  { key: 'vortexEdge',      label: 'Edge',             min: 0, max: 1 },
  { key: 'vortexSpeed',     label: 'Ring Speed',       min: 0.5, max: 2 },
  { key: 'vortexAngle',     label: 'Collision Angle',  min: 0, max: 20 },
  { key: 'vortexLight',     label: 'Spin Light',       min: 0, max: 2 },
  { key: 'vortexHold',      label: 'Hold Rings',       min: 0, max: 1, step: 1 },
  { key: 'vortexHueA',      label: 'Ring Dye A',       min: 0, max: 360 },
  { key: 'vortexHueB',      label: 'Ring Dye B',       min: 0, max: 360 },
  // The Logo Reveal's hold (PLAN 37x-12), whole beats; the reveal itself is a pad (Reveal Logo, an action).
  { key: 'logoRevealBeats', label: 'Logo Hold',        min: 1, max: 32, step: 1 },
  // Logo keep (logoRevealKeep, 37x-12d) is left out: a switch set before the show, not ridden, like Logo melt.
  // How hard the ferrofluid shoves the colour aside. A fader because riding
  // it is a gesture: down, the black slides over still colour; up, it cuts
  // channels through it and the colour piles along its edges.
  { key: 'phaseDisplace',   label: 'Pushes Dye',       min: 0, max: 1.2, wanderSpan: 1 },
  // How firmly the oil and the water each keep their own colour. A fader
  // because the way down is a gesture too: the colours start to cross the
  // edges and the bodies bleed into the water they sit in.
  { key: 'oilBodies',       label: 'Oil Bodies',       min: 0, max: 1 },
  { key: 'filmHold',        label: 'Film Hold',        min: 0, max: 1 },
  { key: 'meniscus',        label: 'Meniscus',         min: 0, max: 1 },
  { key: 'filmStick',       label: 'Sticky Films',     min: 0, max: 1 },
  { key: 'filmPop',         label: 'Film Popping',     min: 0, max: 1 },
  { key: 'foamCoarsen',     label: 'Foam Coarsening',  min: 0, max: 1 },
  { key: 'satellites',      label: 'Satellites',       min: 0, max: 1 },
  // The oil's weight (PLAN 27f-9c): a fader sinks a floating oil to the bottom of a standing plate and lifts it again.
  { key: 'oilWeight',       label: 'Oil Weight',       min: -1, max: 1 },
  { key: 'oilThickness',    label: 'Oil Thickness',    min: 0, max: 1 },
  { key: 'waxGlow',         label: 'Wax Glow',         min: 0, max: 1 },
  { key: 'soapBreakdown',   label: 'Soap Breakdown',   min: 0, max: 1 },
  { key: 'alcoholBurst',    label: 'Alcohol Bursts',   min: 0, max: 2 },
  // The clear film (PLAN §20b): a fader pours clear oil over the dish and
  // draws it off again, and its first lift lays the film that tears.
  { key: 'clearFilm',       label: 'Clear Film',       min: 0, max: 1 },
  // Its dye (PLAN 20b-13): a fader deepens the lace's colour from clear.
  { key: 'clearFilmDye',    label: 'Film Dye',         min: 0, max: 1 },
  // The film as a spiral galaxy (PLAN 59-60): how firmly it is held, and the two strikes a pad or a cord gives it.
  { key: 'clearFilmArms',   label: 'Film Arms',        min: 0, max: 1 },
  { key: 'clearFilmPulse',  label: 'Film Pulse',       min: 0, max: 1 },
  { key: 'clearFilmStars',  label: 'Film Stars',       min: 0, max: 1 },
  // The plate as a thin gap (PLAN §18a). A switch, stepped, so a pad or the
  // top half of a fader turns it on; and the liquid's thickness in it on a
  // fader, because thinning the liquid mid-song is a gesture: pushes start
  // to coast and the plate loosens.
  { key: 'thinGap',         label: 'Thin Gap',         min: 0, max: 1, step: 1 },
  { key: 'gapThickness',    label: 'Thickness',        min: 0, max: 1 },
  // How much the gap's liquid thins where it is sheared (PLAN 53-17): a
  // fader up turns the oil into a paint, whose fingers narrow and branch.
  { key: 'shearThinning',   label: 'Shear Thinning',   min: 0, max: 1 },
  { key: 'wind',            label: 'Wind',             min: 0, max: 1 },
  { key: 'windFlutter',     label: 'Wind Flutter',     min: 0, max: 1 },
  { key: 'brushwork',       label: 'Brushwork',        min: 0, max: 1 },
  // The water layer under a poured drop (PLAN 47g), in millimetres: a fader
  // down makes the next pour drag the water into a ring.
  { key: 'layerDepth',      label: 'Pool Depth',      min: 0, max: 1 },
  // The liquid under the cover and the glass's weight (PLAN 38r-5). A fader
  // up pours liquid in at the rim and the glass rises; down wicks it off.
  // The weight on a squared curve, so the default 157 g sits two fifths up
  // and the bottom of the travel is a whisper of a glass.
  { key: 'liquidMl',        label: 'Liquid',           min: 1, max: 150 },
  { key: 'coverWeight',     label: 'Cover Weight',     min: 0, max: 1000, curve: 2 },
  { key: 'dryTime',         label: 'Dry Time',         min: 0, max: 120, step: 5 },
  // The song's title as ink (PLAN 37x-10) had its sweep, size and height on knobs here until the
  // owner shelved the ink on 2026-11-12 (37x-10m): titles are the corner caption, which has no dial,
  // and a knob learned to a setting nothing reads would move nothing on the plate.
  // How much a running sequence plays its stages as scenes (lib/scenePacing.ts).
  // A knob because a set breathes: flat for the opener, deeper as the night
  // goes on, back to 0 to hand the plate to the hands.
  { key: 'pacing',          label: 'Pacing',           min: 0, max: 1 },
  // How far those scenes follow the song's builds and drops. A knob for the
  // same reason: a DJ set wants the scenes on the drops, a band that plays
  // through its changes may want them planned.
  { key: 'songFollow',      label: 'Follow the Song',  min: 0, max: 1 },
  // The dish's own motor (PLAN §22). The Rate is a knob because a turntable's
  // speed is ridden: slowed into a breakdown, wound up into a drop, and through
  // zero to turn it back. The mode and the beats a turn are stepped choices.
  { key: 'spinRpm',         label: 'Spin Rate',        min: -45, max: 45 },
  { key: 'spinAuto',        label: 'Auto Spin',        min: 0, max: 2, step: 1 },
  { key: 'spinBeats',       label: 'Beats a Turn',     min: 1, max: 64, step: 1 },
  // The modulators (PLAN 30b): each LFO's bars, shape and restart trigger, and
  // each envelope's attack, decay and trigger source.
  { key: 'lfo1Bars',        label: 'LFO 1 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo1Shape',       label: 'LFO 1 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo1Restart',     label: 'LFO 1 Restart',    min: 0, max: 4, step: 1 },
  { key: 'lfo2Bars',        label: 'LFO 2 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo2Shape',       label: 'LFO 2 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo2Restart',     label: 'LFO 2 Restart',    min: 0, max: 4, step: 1 },
  { key: 'lfo3Bars',        label: 'LFO 3 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo3Shape',       label: 'LFO 3 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo3Restart',     label: 'LFO 3 Restart',    min: 0, max: 4, step: 1 },
  { key: 'lfo4Bars',        label: 'LFO 4 Rate',       min: 0.25, max: 16, step: 0.25 },
  { key: 'lfo4Shape',       label: 'LFO 4 Shape',      min: 0, max: 4, step: 1 },
  { key: 'lfo4Restart',     label: 'LFO 4 Restart',    min: 0, max: 4, step: 1 },
  { key: 'env1Attack',      label: 'Envelope 1 Attack', min: 0.001, max: 1 },
  { key: 'env1Decay',       label: 'Envelope 1 Decay',  min: 0.02, max: 4 },
  { key: 'env1On',          label: 'Envelope 1 Trigger', min: 0, max: 4, step: 1 },
  { key: 'env2Attack',      label: 'Envelope 2 Attack', min: 0.001, max: 1 },
  { key: 'env2Decay',       label: 'Envelope 2 Decay',  min: 0.02, max: 4 },
  { key: 'env2On',          label: 'Envelope 2 Trigger', min: 0, max: 4, step: 1 },
  /*
    The panel's sliders a hand rides (lib/panelLearnable.ts, PLAN 35c-9):
    Exposure, Lamp Warmth, Film Stock, Plate Pressure, Gravity, Ferrofluid,
    Magnet Strength and eighty more, which a desk could pin and no knob
    could learn. They are written in their own file because this one is
    close to the size `npm run sizes` allows a file; that file says which
    nine of the panel's sliders were left out, and why.
  */
  ...PANEL_LEARNABLE,
  /*
    The mixer (lib/mixer.ts): each source's level and its four grade controls.
    Learnable because they are what a video mixer's channel strip is, and a
    channel strip is ridden: the film's brightness down as a verse comes in,
    the LED ring's saturation up for the chorus. Thirty-one of them, which
    is what the shift banks are for. The rows' blends are not here: each is
    a choice of five, not a fader, so it is stepped by its Mixer: Next Blend
    pad (mix-blend-*) the way the order is walked by the raise pads.
    The rows' fade times are, in bars (lib/mixFade.ts): a knob per row is
    how a mixer sets its take time, and one turned between songs is the
    difference between a film cut in on the One and one eased in over a verse.
  */
  ...MIX_CONTROLS.map(({ key, label, min, max }) => ({ key, label, min, max })),
  ...FADE_CONTROLS,
];
const SETTING_LABELS: Partial<Record<keyof VisualizerSettings, string>> = Object.fromEntries(LEARNABLE_SETTINGS.map(s => [s.key, s.label]));
const LEARNABLE_BY_KEY = new Map(LEARNABLE_SETTINGS.map(s => [s.key, s]));

/**
 * A binding's travel, brought up to the setting's one range.
 *
 * A setting binding carries its own min and max, copied from the list above
 * when it was learned — so a map saved while Speed rode 0.005–0.3 on a fader
 * would have gone on disagreeing with the sheet for as long as the file lived.
 * Nothing in the app lets a binding's travel be edited, so the copy was never a
 * choice somebody made, and replacing it with today's is the only way an old
 * map and a new one mean the same thing. A key this list does not know keeps
 * whatever it came with.
 */
export function onTodaysTravel(t: MidiTarget): MidiTarget {
  if (t.kind !== 'setting') return t;
  const s = LEARNABLE_BY_KEY.get(t.key);
  return s ? { ...t, min: s.min, max: s.max } : t;
}

/** One incoming message, reduced to what a binding needs. */
export interface MidiEvent {
  /**
   * `pressure` is aftertouch (PLAN 30c): a held pad pressed harder or
   * softer. Poly aftertouch names its note in `number`; channel pressure
   * presses every note held on the channel and carries `CHANNEL_PRESSURE`
   * there. It reaches no binding: it changes a hold a note-on started.
   */
  kind: 'cc' | 'noteon' | 'noteoff' | 'program' | 'pressure' | 'pitchbend';
  channel: number;
  number: number;
  /** 0..127 (or 0..16383 for `pitchbend`, centre 8192) */
  value: number;
  /**
   * When the message reached its driver, on the page's `performance.now()`
   * clock (PLAN 54i-2): Web MIDI's `timeStamp`, which the Mac app's bridge fills
   * with CoreMIDI's own time. Already passed through `trustStamp`, so it is
   * never later than the moment the page saw it. Absent from events no driver
   * stamped (a test's, a map's learn).
   */
  at?: number;
}

/**
 * System realtime: the tempo, on the same cable as the faders.
 *
 * These are single bytes with no channel and no data, interleaved with
 * everything else — which is why `parseMidi` never saw them: it wants at
 * least two bytes. A desk sending clock sends 0xF8 twenty-four times a
 * quarter note, all night, whether or not anything is listening.
 */
export type MidiRealtime = 'clock' | 'start' | 'continue' | 'stop';

export function parseMidiRealtime(data: Uint8Array | number[]): MidiRealtime | null {
  switch (data[0]) {
    case 0xf8: return 'clock';
    case 0xfa: return 'start';
    case 0xfb: return 'continue';
    case 0xfc: return 'stop';
    default: return null;
  }
}

export function parseMidi(data: Uint8Array | number[]): MidiEvent | null {
  if (data.length < 2) return null;
  const status = data[0] & 0xf0;
  const channel = data[0] & 0x0f;
  const number = data[1] & 0x7f;
  const value = (data[2] ?? 0) & 0x7f;
  if (status === 0xb0) return { kind: 'cc', channel, number, value };
  if (status === 0x90) return value > 0 ? { kind: 'noteon', channel, number, value } : { kind: 'noteoff', channel, number, value: 0 };
  if (status === 0x80) return { kind: 'noteoff', channel, number, value: 0 };
  if (status === 0xc0) return { kind: 'program', channel, number, value: 0 };
  if (status === 0xa0) return { kind: 'pressure', channel, number, value };
  if (status === 0xd0) return { kind: 'pressure', channel, number: CHANNEL_PRESSURE, value: number };
  if (status === 0xe0) return { kind: 'pitchbend', channel, number: PITCH_BEND, value: (value << 7) | number };
  return null;
}

/** The `number` a channel-pressure event carries: no note has it, so no binding can be learned to it. */
export const CHANNEL_PRESSURE = 128;
/** The `number` a 14-bit pitch-bend event carries (MPE / pitch wheel, PLAN 54x-5). */
export const PITCH_BEND = 129;

export const eventSource = (e: MidiEvent): MidiSource => ({
  kind: e.kind === 'cc' ? 'cc' : e.kind === 'program' ? 'program' : 'note',
  channel: e.channel,
  number: e.number,
});

/** Whether an incoming event presses a button/pad/trigger binding. */
export const pressedBy = (e: MidiEvent): boolean =>
  e.kind === 'program' || e.kind === 'noteon' || (e.kind === 'cc' && e.value > 63);

/**
 * The bindings a message reaches on the active bank.
 *
 * A bank's own binding for a source wins over an always-live one (`bank === undefined`),
 * so a shift layer can borrow a pad or program without firing what sits underneath.
 */
export function liveBindings(map: MidiMap, source: MidiSource, bank: number): MidiBinding[] {
  const key = sourceKey(source);
  const forSource = map.bindings.filter(b =>
    sourceKey(b.source) === key ||
    (b.target.kind === 'voices' && b.source.kind === 'note' && source.kind === 'note' && b.source.channel === source.channel),
  );
  const inBank = forSource.filter(b => b.bank === bank);
  return inBank.length > 0 ? inBank : forSource.filter(b => b.bank === undefined);
}

/**
 * Endless encoders send nudges, not positions. The common "relative 2"
 * convention: 1..63 means +n, 65..127 means -(128-n). Returns the nudge in
 * steps, or 0 for 64 / 0.
 */
export function relativeDelta(value: number): number {
  if (value === 0 || value === 64) return 0;
  return value < 64 ? value : value - 128;
}

/**
 * How far the app's value may sit from where this fader last put it before
 * that counts as somebody else having moved it.
 *
 * Wider than a fader's own resolution (1/127, about 0.008) so that the
 * rounding of a value on its way through a setting never reads as an edit,
 * and far narrower than any move a hand or a preset makes.
 */
const MOVED_ELSEWHERE = 0.02;

/**
 * Soft takeover: a fader whose position disagrees with the app is ignored
 * until it passes through the app's value, so a knob turned on the phone
 * does not jump back the moment a fader twitches.
 */
export class SoftTakeover {
  private lastSeen = new Map<string, number>();
  private picked = new Set<string>();
  /** What each fader last wrote, to tell its own work from somebody else's. */
  private wrote = new Map<string, number>();

  /**
   * What a fader should write, or null while it has not picked the value up.
   *
   * This is the whole decision, including noticing that something other than
   * this fader moved the setting — which has to live here, with the pickup
   * state it invalidates, rather than beside the call. Split across the two,
   * each half could be true about a different message: the caller compared
   * the reading against its own record of the last write while `apply` below
   * compared it against the incoming position, and a reading that was merely
   * *late* looked like an edit to the first and like a fader out of position
   * to the second. Between them they dropped the pickup and then refused to
   * re-take it, which on a desk is a fader that has stopped working.
   *
   * `incoming` and `current` are both 0..1.
   */
  ride(id: string, incoming: number, current: number): number | null {
    const mine = this.wrote.get(id);
    if (mine !== undefined && Math.abs(mine - current) > MOVED_ELSEWHERE) this.drop(id);
    const v = this.apply(id, incoming, current);
    if (v === null) return null;
    this.picked.add(id);
    this.wrote.set(id, v);
    return v;
  }

  /**
   * `incoming` and `current` are both 0..1. Returns the value to apply, or
   * null while the control has not yet caught up.
   */
  apply(id: string, incoming: number, current: number): number | null {
    const prev = this.lastSeen.get(id);
    this.lastSeen.set(id, incoming);
    if (Math.abs(incoming - current) < 0.03) return incoming;
    if (prev === undefined) return null;                                    // first touch, far away: wait
    // Crossed the app's value between the previous and this reading: pick up.
    if ((prev <= current && incoming >= current) || (prev >= current && incoming <= current)) return incoming;
    // Already picked up and moving continuously: keep applying.
    if (Math.abs(incoming - prev) < 0.12 && this.picked.has(id)) return incoming;
    return null;
  }
  /** The app changed the value by other means: the control must catch up again. */
  drop(id: string): void { this.picked.delete(id); this.wrote.delete(id); }
  reset(): void { this.lastSeen.clear(); this.picked.clear(); this.wrote.clear(); }
}

export { padVelocityFor } from './padColours.ts';

export function serializeMidiMap(map: MidiMap): string { return JSON.stringify(map, null, 2) + '\n'; }


/*
  The fallback id of a loaded binding that arrived without one, controller
  (`b-`) or music (`s-`). Unseeded on purpose (`npm run seed` allows it): a
  name for a loaded binding, never on the plate, and two sessions on one
  `?seed=` must not mint the same one. One helper for both kinds, so the seed
  gate's count of unseeded draws in this file stays the one it allows.
*/
const fallbackId = (prefix: 'b' | 's') => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Every message a controller can send (CC, note and program across 16 channels,
 * plus 32 DAW bridge slots), on each of four banks and on none: no real MIDI
 * map can hold more bindings than this.
 */
const MOST_BINDINGS = 31_000;
/**
 * Bounds on a `voices` target and palette indices: 64 voices matches the pool
 * in `noteVoices.ts`, a minute is past any held note envelope, 0..7 covers dish
 * areas, and 0..63 matches `padTarget.ts`'s dye index ceiling.
 */
const VOICE_ATTACK_MAX = 60, VOICE_RELEASE_MAX = 60, VOICE_CAP_MAX = 64, VOICE_AREA_MAX = 7;
const DYE_INDEX_MAX = 63;

function bindingsList(v: unknown, called: string): unknown[] {
  if (!Array.isArray(v)) return [];
  if (v.length > MOST_BINDINGS) {
    throw new Error(`That file has ${v.length.toLocaleString('en-US')} ${called}, and ChromaGlass takes ${MOST_BINDINGS.toLocaleString('en-US')} at most.`);
  }
  return v;
}

function cleanSource(raw: unknown): MidiSource | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const s = raw as Record<string, unknown>;
  const { kind, channel, number } = s;
  if (kind !== 'cc' && kind !== 'note' && kind !== 'program' && kind !== 'slot') return null;
  if (typeof channel !== 'number' || !Number.isInteger(channel) || typeof number !== 'number' || !Number.isInteger(number)) return null;
  if (kind === 'slot') {
    if (channel !== 0 || number < 0 || number >= 32) return null;
  } else if (channel < 0 || channel > 15 || number < 0 || number > 127) {
    return null;
  }
  return { kind, channel, number };
}

/**
 * Rebuild a binding's target from its known fields alone, or return null to
 * drop that one control without disturbing any good control beside it. A
 * saved rig and a stranger's file go through the same reader, so refusing the
 * whole map over one unknown control would cost somebody their working rig.
 */
function cleanTarget(src: MidiSource, raw: unknown): MidiTarget | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const t = raw as Record<string, unknown>;
  switch (t.kind) {
    case 'setting': {
      const spec = typeof t.key === 'string' ? LEARNABLE_BY_KEY.get(t.key as keyof VisualizerSettings) : undefined;
      if (!spec) return null;
      if (src.kind === 'slot' && typeof t.min === 'number' && Number.isFinite(t.min) && typeof t.max === 'number' && Number.isFinite(t.max)) {
        return {
          kind: 'setting',
          key: spec.key,
          min: Math.max(spec.min, Math.min(spec.max, t.min)),
          max: Math.max(spec.min, Math.min(spec.max, t.max)),
        };
      }
      return { kind: 'setting', key: spec.key, min: spec.min, max: spec.max };
    }
    case 'action':
      // Own-property check, not `in`: `constructor` and `toString` live on every object's prototype.
      return typeof t.action === 'string' && Object.hasOwn(ACTION_LABELS, t.action)
        ? { kind: 'action', action: t.action as MidiAction }
        : null;
    case 'preset': {
      const presetId = idIn(t.presetId);
      return presetId ? { kind: 'preset', presetId } : null;
    }
    case 'setlist':
      return typeof t.index === 'number' && Number.isInteger(t.index) && t.index >= 0 && t.index < MOST.items
        ? { kind: 'setlist', index: t.index }
        : null;
    case 'dye':
      return typeof t.paletteIndex === 'number' && Number.isInteger(t.paletteIndex) && t.paletteIndex >= 0 && t.paletteIndex <= DYE_INDEX_MAX
        ? { kind: 'dye', paletteIndex: t.paletteIndex }
        : null;
    case 'voices': {
      if (src.kind !== 'note') return null;
      const tool = t.tool === 'dropper' || t.tool === 'pour' || t.tool === 'spray' || t.tool === 'splatter' ? t.tool : 'dropper';
      const liquid = idIn(t.liquid);
      const attack = within(t.attack, 0, VOICE_ATTACK_MAX) ?? VOICE_DEFAULTS.attack;
      const release = within(t.release, 0, VOICE_RELEASE_MAX) ?? VOICE_DEFAULTS.release;
      const cap = typeof t.cap === 'number' && Number.isInteger(t.cap) && t.cap >= 1 ? Math.min(VOICE_CAP_MAX, t.cap) : VOICE_DEFAULTS.cap;
      const area = typeof t.area === 'number' && Number.isInteger(t.area) && t.area >= 0 && t.area <= VOICE_AREA_MAX ? t.area : undefined;
      return {
        kind: 'voices',
        tool,
        ...(liquid !== undefined ? { liquid } : {}),
        attack,
        release,
        cap,
        ...(area !== undefined ? { area } : {}),
      };
    }
    case 'pad':
    case 'hand':
    case 'toolAmount':
    case 'padLayout':
      return cleanPadTarget(t);
    case 'addon':
      return cleanAddonTarget(t);
    case 'rig':
      return RIG_MIDI_PARAMS.includes(t.param as RigMidiParam) ? { kind: 'rig', param: t.param as RigMidiParam } : null;
    default:
      return null;
  }
}

function parseBindings(raw: unknown[]): MidiBinding[] {
  const out: MidiBinding[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const b = item as Record<string, unknown>;
    const source = cleanSource(b.source);
    if (!source) continue;
    const target = cleanTarget(source, b.target);
    if (!target) continue;
    // A map written before banks existed has none, and every binding in it
    // is always live — which is exactly what `undefined` means, so old maps
    // keep working without being migrated.
    const bank = typeof b.bank === 'number' && Number.isInteger(b.bank) && b.bank >= 0 && b.bank < MIDI_BANKS ? b.bank : undefined;
    out.push({
      id: idIn(b.id) ?? fallbackId('b'),
      source,
      target,
      mode: b.mode === 'relative' ? 'relative' : 'absolute',
      ...(bank !== undefined ? { bank } : {}),
    });
  }
  return out;
}

export function parseMidiMap(text: string): MidiMap {
  const raw = openFile(text, () => 'That is not a JSON file.');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || (raw as { format?: unknown }).format !== MIDI_FORMAT) {
    throw new Error('That is not a ChromaGlass MIDI map.');
  }
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.bindings)) throw new Error('The MIDI map has no bindings.');
  const bindings = parseBindings(bindingsList(o.bindings, 'bindings'));
  const device = words(o.device, NAME_MOST);
  const map: MidiMap = {
    format: MIDI_FORMAT,
    version: 1,
    name: words(o.name, NAME_MOST) ?? 'MIDI map',
    ...(device !== undefined ? { device } : {}),
    bindings,
  };
  // Only when the file says something about the music: absent stays absent,
  // so an old controller file loaded over a rig leaves the rig's music alone.
  if (Array.isArray(o.sound)) map.sound = parseSoundBindings(bindingsList(o.sound, 'sound bindings'));
  // Stashed off-grid bindings travel with the map (PLAN 30c-5) and stay omitted when empty.
  if (Array.isArray(o.stashed)) {
    const stashed = parseBindings(bindingsList(o.stashed, 'stashed bindings'));
    if (stashed.length > 0) map.stashed = stashed;
  }
  return map;
}

/**
 * Sound bindings from a file, keeping only what the show can act on.
 *
 * A map is a file people copy between laptops and edit by hand, so each entry
 * is checked rather than trusted: a source the analyser does not have, an
 * action that is not one (or is one a beat must not press), a setting this
 * build does not know, or one the patch bay cannot move (`soundMappable`: the
 * masters) would otherwise be a binding that silently does nothing
 * or, for the actions, does something nobody meant. A mapping's depth is put
 * back on −1..1, which is all the travel there is.
 */
function parseSoundBindings(raw: unknown[]): SoundBinding[] {
  const out: SoundBinding[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const b = r as Record<string, unknown>;
    if (!b.target || typeof b.target !== 'object' || Array.isArray(b.target)) continue;
    // A mapping follows a level and a trigger fires on a moment: each is
    // held to its own list, so a trigger on a level (which has no moment and
    // would never fire) is dropped like any other source the show lacks.
    const level = MAPPABLE_SOURCES.includes(b.source as MusicSource);
    const moment = MUSIC_SOURCES.includes(b.source as MusicSource);
    if (!level && !moment) continue;
    const t = b.target as Record<string, unknown>;
    let target: MidiTarget | null = null;
    if (t.kind === 'setting' && typeof t.key === 'string' && soundMappable(t.key as keyof VisualizerSettings) && level) {
      const spec = LEARNABLE_BY_KEY.get(t.key as keyof VisualizerSettings);
      if (spec) target = { kind: 'setting', key: spec.key, min: spec.min, max: spec.max };
    } else if (!moment) {
      target = null;
    } else if (t.kind === 'action' && typeof t.action === 'string' && Object.hasOwn(ACTION_LABELS, t.action) && triggerable(t.action as MidiAction)) {
      target = { kind: 'action', action: t.action as MidiAction };
    } else if (t.kind === 'preset') {
      const presetId = idIn(t.presetId);
      if (presetId) target = { kind: 'preset', presetId };
    } else if (t.kind === 'setlist' && typeof t.index === 'number' && Number.isInteger(t.index) && t.index >= 0 && t.index < MOST.items) {
      target = { kind: 'setlist', index: t.index };
    } else if (t.kind === 'dye' && typeof t.paletteIndex === 'number' && Number.isInteger(t.paletteIndex) && t.paletteIndex >= 0 && t.paletteIndex <= DYE_INDEX_MAX) {
      target = { kind: 'dye', paletteIndex: t.paletteIndex };
    }
    if (!target) continue;
    const binding: SoundBinding = {
      id: idIn(b.id) ?? fallbackId('s'),
      source: b.source as MusicSource,
      target,
    };
    if (target.kind === 'setting') {
      binding.depth = within(b.depth, -1, 1) ?? 0.5;
    }
    out.push(binding);
  }
  return out;
}

/**
 * Two sound bindings that do the same thing: one source onto one target.
 * Learning the pair again replaces it (a new depth), rather than stacking a
 * second copy that would double the mapping or fire the trigger twice.
 */
export const sameSoundBinding = (a: Pick<SoundBinding, 'source' | 'target'>, b: Pick<SoundBinding, 'source' | 'target'>): boolean =>
  a.source === b.source && JSON.stringify(a.target) === JSON.stringify(b.target);

/**
 * A map loaded over the one in use.
 *
 * The controller half is replaced whole: that is what loading a controller
 * file means. The music half is replaced only when the file carries one. A
 * file saved before sound learn existed, or a factory map, says nothing about
 * the music, and treating its silence as "bind nothing" would throw away the
 * rig's kick and snare every time somebody plugged in a different controller.
 */
export function withLoadedMap(prev: MidiMap, loaded: MidiMap): MidiMap {
  return loaded.sound !== undefined ? loaded : { ...loaded, sound: prev.sound };
}

export function loadMidiMap(): MidiMap | null {
  try { const raw = localStorage.getItem(MIDI_MAP_KEY); return raw ? parseMidiMap(raw) : null; } catch { return null; }
}
export function saveMidiMap(map: MidiMap): void {
  try { localStorage.setItem(MIDI_MAP_KEY, serializeMidiMap(map)); } catch { /* storage full or private */ }
}

// ── Factory maps ────────────────────────────────────────────────────
const bind = (source: MidiSource, target: MidiTarget, mode: 'absolute' | 'relative' = 'absolute'): MidiBinding =>
  ({ id: `${sourceKey(source)}->${target.kind}`, source, target, mode });
const cc = (number: number, channel = 0): MidiSource => ({ kind: 'cc', channel, number });
const note = (number: number, channel = 0): MidiSource => ({ kind: 'note', channel, number });
const setting = (key: keyof VisualizerSettings): MidiTarget => {
  const s = LEARNABLE_SETTINGS.find(x => x.key === key)!;
  return { kind: 'setting', key, min: s.min, max: s.max };
};

/**
 * APC mini mk2: 8×8 pads (notes 0–63, bottom-left first), a scene column
 * (notes 112–119), track buttons (100–107), faders CC 48–56. Presets fill
 * the pads from the top row down; the bottom row is dye colours; scene
 * buttons run the sequencer; faders ride the show.
 */
export function apcMiniMk2Map(presetIds: string[]): MidiMap {
  const b: MidiBinding[] = [];
  // Top six rows: presets (row 7 is notes 56–63, row 2 is 8–15).
  presetIds.slice(0, 48).forEach((id, i) => {
    const row = 7 - Math.floor(i / 8), col = i % 8;
    b.push(bind(note(row * 8 + col), { kind: 'preset', presetId: id }));
  });
  // Row 1 (notes 8–15): dyes 0–7; row 0 (notes 0–7): dyes 8–15.
  for (let i = 0; i < 8; i++) b.push(bind(note(8 + i), { kind: 'dye', paletteIndex: i }));
  for (let i = 0; i < 8; i++) b.push(bind(note(i), { kind: 'dye', paletteIndex: 8 + i }));
  // Scene buttons: sequencer and one-shots.
  const scenes: MidiAction[] = ['seq-play-pause', 'seq-prev', 'seq-next', 'seq-stop', 'seed', 'drain', 'clear', 'lucky'];
  scenes.forEach((a, i) => b.push(bind(note(112 + i), { kind: 'action', action: a })));
  // Track buttons: toggles.
  // The third was Macro, the closeup's on/off; the closeup is the Macro Zoom
  // alone now (PLAN QA-32c), and a pad keeps its place with Tap Tempo on it.
  const tracks: MidiAction[] = ['play-toggle', 'automate-toggle', 'tap-tempo', 'overlays-toggle', 'preset-prev', 'preset-next'];
  tracks.forEach((a, i) => b.push(bind(note(100 + i), { kind: 'action', action: a })));
  // Faders.
  const faders: (keyof VisualizerSettings)[] = ['audioImpact', 'automateRate', 'globalSpeed', 'dyeBudget', 'turbulenceScale', 'plateRock', 'bubbles', 'saturationBoost', 'camera'];
  faders.forEach((k, i) => b.push(bind(cc(48 + i), setting(k))));
  return { format: MIDI_FORMAT, version: 1, name: 'APC mini mk2', device: 'APC mini mk2', bindings: b };
}

/** Korg nanoKONTROL2 in its factory CC mode: faders CC 0–7, knobs 16–23, S/M/R buttons and transport as CCs. */
export function nanoKontrol2Map(): MidiMap {
  const b: MidiBinding[] = [];
  const faders: (keyof VisualizerSettings)[] = ['audioImpact', 'automateRate', 'globalSpeed', 'dyeBudget', 'turbulenceScale', 'plateRock', 'bubbles', 'saturationBoost'];
  faders.forEach((k, i) => b.push(bind(cc(i), setting(k))));
  const knobs: (keyof VisualizerSettings)[] = ['lightPlay', 'lampMotion', 'lampHotspot', 'secondLamp', 'camera', 'focus', 'aperture', 'bloom'];
  knobs.forEach((k, i) => b.push(bind(cc(16 + i), setting(k))));
  // S buttons (CC 32–39): actions; M buttons (48–55): toggles.
  const s: MidiAction[] = ['seed', 'clear', 'drain', 'lucky', 'seq-play-pause', 'seq-prev', 'seq-next', 'seq-stop'];
  s.forEach((a, i) => b.push(bind(cc(32 + i), { kind: 'action', action: a })));
  const m: MidiAction[] = ['play-toggle', 'automate-toggle', 'tap-tempo', 'overlays-toggle', 'preset-prev', 'preset-next'];
  m.forEach((a, i) => b.push(bind(cc(48 + i), { kind: 'action', action: a })));
  // Transport: play 41, stop 42, prev track 58, next track 59.
  b.push(bind(cc(41), { kind: 'action', action: 'seq-play-pause' }));
  b.push(bind(cc(42), { kind: 'action', action: 'seq-stop' }));
  b.push(bind(cc(58), { kind: 'action', action: 'preset-prev' }));
  b.push(bind(cc(59), { kind: 'action', action: 'preset-next' }));
  return { format: MIDI_FORMAT, version: 1, name: 'nanoKONTROL2', device: 'nanoKONTROL2', bindings: b };
}

/**
 * Akai APC40 mkII: the classic VJ desk.
 *
 * Laid out for a hand in the dark. The 8×5 clip grid cues presets from the top
 * row down, and its bottom row — full-colour pads, so each one lights in the
 * dye it drops — is the palette; Bank ◀ ▶ swap the grid for one of the three
 * that play the liquid instead (lib/padLayouts.ts, PLAN 30c). Each column's
 * track knob (CC 48–55) and fader (CC 7 on channels 1–8) are one strip, one
 * thing between them, under the master dimmer (CC 14); the device knobs
 * (CC 16–23) size each tool's hits, with the lamp and lens a Shift away; the
 * crossfader and cue encoder tip the plate.
 * The scene column runs the sequencer, the arrows step presets, and the two
 * destructive one-shots sit alone under the scene column, a hand's width from
 * Seed, where they cannot be hit by mistake.
 */
export function apc40Mk2Map(presetIds: string[]): MidiMap {
  const b: MidiBinding[] = [];
  // Rows 5–2 of the grid (notes 8–39) are presets; row 1 (notes 0–7) is dyes.
  // The other layouts (lib/padLayouts.ts, PLAN 30c) swap the grid alone.
  presetIds.slice(0, 32).forEach((id, i) => {
    const row = 4 - Math.floor(i / 8), col = i % 8;
    b.push(bind(note(row * 8 + col), { kind: 'preset', presetId: id }));
  });
  for (let i = 0; i < 8; i++) b.push(bind(note(i), { kind: 'dye', paletteIndex: i }));
  /*
    The strips (PLAN 30c). The owner, 2026-11-27: "sliders and dials should
    make sense and be related to each other". Each column of this board is a
    strip, a knob at its top and a fader at its foot, and each strip is now
    one thing: the fader how much of it, the knob above it how it goes. The
    faders were eight settings in the order they were thought of and the
    knobs eight others, so the knob over Speed was Iridescence.
  */
  const strips: [keyof VisualizerSettings, keyof VisualizerSettings][] = [
    ['dyeBudget', 'saturationBoost'],   // Colour: how full the plate is, how strong it reads
    ['globalSpeed', 'turbulenceScale'], // Flow: how fast, how churned
    ['audioImpact', 'beatSqueeze'],     // Music: how hard the sound drives, how the beat presses
    ['plateRock', 'slosh'],             // The dish: how it rocks, how the liquid sloshes in it
    ['bubbles', 'bubbleMelt'],          // Air: how many pockets, how soon they go
    ['beads', 'beadDrops'],             // Oil: how much in beads, how many drops of it
    ['iridescence', 'edgeRelief'],      // The film's light: its colours, its edges
    ['automateRate', 'hueJourney'],     // Change: how fast the show evolves, how far its colours walk
  ];
  strips.forEach(([fader, knob], ch) => {
    b.push(bind(cc(7, ch), setting(fader)));
    b.push(bind(cc(48 + ch), setting(knob)));
  });
  b.push(bind(cc(14), setting('dimmer')));
  /*
    The device knobs, the 2×4 block beside the grid, size the grid's hits:
    each tool's Amount, Drip to Stir in the order the Liquids × Tools layout
    lays them left to right, top row then bottom. A pad on the APC40 has no
    velocity, so this is the hand's only say in how big a hit is. Shift
    (bank 2) puts the lamp and the lens on them, as they were, and bank 3
    the rest the old knobs held.
  */
  PAD_TOOLS.forEach((tool, i) => b.push(bind(cc(16 + i), { kind: 'toolAmount', tool })));
  const lampLens: (keyof VisualizerSettings)[] = ['lightPlay', 'lampMotion', 'lampHotspot', 'secondLamp', 'camera', 'focus', 'aperture', 'bloom'];
  lampLens.forEach((k, i) => b.push({ ...bind(cc(16 + i), setting(k)), bank: 1 }));
  const more: (keyof VisualizerSettings)[] = ['backgroundLoop', 'dishVignette', 'macroZoom', 'macroSync', 'sharpness', 'granulation', 'heat', 'chemistry'];
  more.forEach((k, i) => b.push({ ...bind(cc(16 + i), setting(k)), bank: 2 }));
  // The crossfader slides side to side, so it tips the plate side to side
  // (Tilt Left/Right, PLAN 18a-13m), and the endless cue encoder turns the
  // other way of tipping it, a click at a time.
  b.push(bind(cc(15), setting('plateTiltX')));
  b.push(bind(cc(47), setting('plateTiltY'), 'relative'));
  // Bank ◀ ▶ over the device knobs step the grid's layout (lib/padLayouts.ts).
  b.push(bind(note(0x3c), { kind: 'padLayout', step: -1 }));
  b.push(bind(note(0x3d), { kind: 'padLayout', step: 1 }));
  // Random is the one a hand goes for mid-song, so it sits at the top of the
  // column rather than directly above Drain; the button above Drain is the
  // harmless one.
  const scenes: MidiAction[] = ['lucky', 'seq-play-pause', 'seq-prev', 'seq-next', 'seq-stop'];
  scenes.forEach((a, i) => b.push(bind(note(82 + i), { kind: 'action', action: a })));
  // Master select and Stop All Clips, alone under the scene column: the two
  // one-shots that empty the plate, kept away from Seed.
  b.push(bind(note(80), { kind: 'action', action: 'drain' }));
  b.push(bind(note(81), { kind: 'action', action: 'clear' }));
  // Clip stop buttons (note 52 on channels 1–8): Seed and the toggles.
  // The third was Macro, the closeup's on/off; the closeup is the Macro Zoom
  // alone now (PLAN QA-32c), so the pad watches the room instead.
  const stops: MidiAction[] = ['seed', 'automate-toggle', 'scene-toggle', 'overlays-toggle', 'revert'];
  stops.forEach((a, ch) => b.push(bind(note(52, ch), { kind: 'action', action: a })));
  b.push(bind(note(91), { kind: 'action', action: 'play-toggle' }));     // play
  b.push(bind(note(92), { kind: 'action', action: 'blackout-toggle' })); // stop
  b.push(bind(note(93), { kind: 'action', action: 'record-toggle' }));   // record
  // The arrows either side of the transport arm the next look rather than
  // sending it: on this controller there is a Go, so stepping should be the
  // safe half of the pair. (The up/down arrows keep stepping the live preset,
  // for building a look rather than playing one.)
  b.push(bind(note(97), { kind: 'action', action: 'cue-prev' }));        // left
  b.push(bind(note(96), { kind: 'action', action: 'cue-next' }));        // right
  b.push(bind(note(94), { kind: 'action', action: 'preset-next' }));     // up
  b.push(bind(note(95), { kind: 'action', action: 'preset-prev' }));     // down
  // Tap Tempo is a button Akai put on the panel and this app has drawn on the
  // controller picture since the picture existed, with nothing behind it.
  b.push(bind(note(0x63), { kind: 'action', action: 'tap-tempo' }));
  b.push(bind(note(0x5A), { kind: 'action', action: 'tempo-clear' }));   // metronome
  // Shift is the obvious bank key and cycles one way; Nudge +/- step both
  // ways for anyone who would rather not wrap. Sixteen knobs, forty settings.
  b.push(bind(note(0x62), { kind: 'action', action: 'bank-next' }));     // shift
  b.push(bind(note(0x65), { kind: 'action', action: 'bank-next' }));     // nudge +
  b.push(bind(note(0x64), { kind: 'action', action: 'bank-prev' }));     // nudge -
  // Session Rec is the big unassigned button on this panel, and Go is the
  // move that most deserves one. (Back sits on the fifth clip-stop button,
  // above.)
  b.push(bind(note(0x66), { kind: 'action', action: 'go' }));
  return { format: MIDI_FORMAT, version: 1, name: 'APC40 mkII', device: 'APC40 mkII', bindings: b };
}

/**
 * Novation Launchpad Mini mk3 / Launchpad X in programmer mode: pads are
 * notes 11–88 (row × 10 + column, row 1 at the bottom), the top row of
 * buttons CC 91–98, the right column CC 89 down to 19. The top six rows are
 * presets, the bottom two dyes, the top buttons the one-shots and the
 * sequencer, the side column the toggles. Colours light by velocity.
 */
export function launchpadMap(presetIds: string[]): MidiMap {
  const b: MidiBinding[] = [];
  presetIds.slice(0, 48).forEach((id, i) => {
    const row = 8 - Math.floor(i / 8), col = 1 + (i % 8);
    b.push(bind(note(row * 10 + col), { kind: 'preset', presetId: id }));
  });
  for (let i = 0; i < 8; i++) b.push(bind(note(20 + 1 + i), { kind: 'dye', paletteIndex: i }));
  for (let i = 0; i < 8; i++) b.push(bind(note(10 + 1 + i), { kind: 'dye', paletteIndex: 8 + i }));
  const top: MidiAction[] = ['seed', 'drain', 'clear', 'lucky', 'seq-play-pause', 'seq-prev', 'seq-next', 'seq-stop'];
  top.forEach((a, i) => b.push(bind(cc(91 + i), { kind: 'action', action: a })));
  const side: MidiAction[] = ['play-toggle', 'automate-toggle', 'tap-tempo', 'overlays-toggle', 'blackout-toggle', 'record-toggle', 'preset-prev', 'preset-next'];
  side.forEach((a, i) => b.push(bind(cc(89 - 10 * i), { kind: 'action', action: a })));
  return { format: MIDI_FORMAT, version: 1, name: 'Launchpad', device: 'Launchpad Mini mk3 / X (programmer mode)', bindings: b };
}

/**
 * Novation Launch Control XL (factory template 1): three rows of knobs
 * (CC 13–20, 29–36, 49–56), eight faders (CC 77–84), and two rows of
 * buttons (notes 41–44 + 57–60, 73–76 + 89–92).
 */
export function launchControlXlMap(): MidiMap {
  const b: MidiBinding[] = [];
  const faders: (keyof VisualizerSettings)[] = ['dimmer', 'audioImpact', 'automateRate', 'globalSpeed', 'dyeBudget', 'turbulenceScale', 'plateRock', 'bubbles'];
  faders.forEach((k, i) => b.push(bind(cc(77 + i), setting(k))));
  const row1: (keyof VisualizerSettings)[] = ['lightPlay', 'lampMotion', 'lampHotspot', 'secondLamp', 'iridescence', 'saturationBoost', 'edgeRelief', 'beatSqueeze'];
  row1.forEach((k, i) => b.push(bind(cc(13 + i), setting(k))));
  const row2: (keyof VisualizerSettings)[] = ['camera', 'focus', 'aperture', 'bloom', 'hueJourney', 'backgroundLoop', 'dishVignette', 'beatLead'];
  row2.forEach((k, i) => b.push(bind(cc(29 + i), setting(k))));
  const row3: (keyof VisualizerSettings)[] = ['macroZoom', 'macroSync', 'macroChase', 'lumia', 'chemistry', 'gelWheel', 'turbulenceScale', 'dyeBudget'];
  row3.forEach((k, i) => b.push(bind(cc(49 + i), setting(k))));
  const focus: MidiAction[] = ['seed', 'drain', 'clear', 'lucky', 'seq-play-pause', 'seq-prev', 'seq-next', 'seq-stop'];
  [41, 42, 43, 44, 57, 58, 59, 60].forEach((n, i) => b.push(bind(note(n), { kind: 'action', action: focus[i] })));
  const control: MidiAction[] = ['play-toggle', 'automate-toggle', 'tap-tempo', 'overlays-toggle', 'blackout-toggle', 'record-toggle', 'preset-prev', 'preset-next'];
  [73, 74, 75, 76, 89, 90, 91, 92].forEach((n, i) => b.push(bind(note(n), { kind: 'action', action: control[i] })));
  return { format: MIDI_FORMAT, version: 1, name: 'Launch Control XL', device: 'Launch Control XL', bindings: b };
}

/**
 * The factory maps, and how to recognise the hardware they are for.
 *
 * Plugging an APC40 in and being told nothing is the state this list exists to
 * end. Every one of these maps was already here and already good; what was
 * missing was anything that said "that is the thing you have, press this".
 *
 * The patterns match what the OS calls the port, which is not the same as what
 * is printed on the box: a mk2 APC mini reports "APC mini mk2" on macOS and
 * "APC mini mk2 APC mini mk2 Contro" on Windows, and a Launchpad reports any
 * of half a dozen model names (Mini MK3, X, Pro). So they are loose enough to
 * survive that, and specific enough not to overlap — no bare `apc`, which
 * would match both Akai boards and hand back whichever happened to be first.
 * `factoryFor` takes the first hit, so if two ever did overlap the one higher
 * in this list wins.
 */
export type FactoryMapId = 'apc-mini-mk2' | 'nanokontrol2' | 'apc40-mk2' | 'launchpad' | 'launch-control-xl';

export const FACTORY_MAPS: { id: FactoryMapId; name: string; match: RegExp }[] = [
  { id: 'apc40-mk2',        name: 'APC40 mkII',       match: /apc\s*40/i },
  { id: 'apc-mini-mk2',     name: 'APC mini mk2',     match: /apc\s*mini/i },
  { id: 'launch-control-xl', name: 'Launch Control XL', match: /launch\s*control/i },
  { id: 'launchpad',        name: 'Launchpad',        match: /launchpad/i },
  { id: 'nanokontrol2',     name: 'nanoKONTROL2',     match: /nano\s*kontrol/i },
];

/** Which factory map is for this port, or null when we do not know the device. */
export function factoryFor(inputName: string | null | undefined): { id: FactoryMapId; name: string } | null {
  if (!inputName) return null;
  const hit = FACTORY_MAPS.find(f => f.match.test(inputName));
  return hit ? { id: hit.id, name: hit.name } : null;
}

/**
 * Which CCs on a known controller are turned rather than slid (PLAN.md 8d).
 *
 * Desk v2 draws a control as the hardware it is learned to: a fader is a
 * slider, a knob is a knob. A binding only says absolute or relative, which
 * tells an endless encoder (relative) from everything else, but a pot with a
 * stop is absolute too, so the APC40's sixteen knobs and the Launch Control
 * XL's twenty-four drew as faders on the desk while the hand on them was
 * turning. The factory maps above know their hardware, so the knobs are
 * named here, by the CC numbers those maps bind; everything else on these
 * boards that sends a CC is a fader (the APC40's crossfader too: a long
 * throw, slid).
 */
const KNOB_CCS: Record<FactoryMapId, (s: MidiSource) => boolean> = {
  // Device knobs 16–23, track knobs 48–55, the tempo (13) and cue level (47) encoders.
  'apc40-mk2': s => s.channel === 0 && ((s.number >= 16 && s.number <= 23) || (s.number >= 48 && s.number <= 55) || s.number === 13 || s.number === 47),
  // Eight knobs over eight faders.
  'nanokontrol2': s => s.number >= 16 && s.number <= 23,
  // Three rows of eight knobs over eight faders.
  'launch-control-xl': s => (s.number >= 13 && s.number <= 20) || (s.number >= 29 && s.number <= 36) || (s.number >= 49 && s.number <= 56),
  // Nine faders and pads; nothing turns.
  'apc-mini-mk2': () => false,
  'launchpad': () => false,
};

/**
 * How the desk draws the control a setting is learned to: `'fader'` (a
 * slider) or `'encoder'` (a knob, endless or with a stop), or null when no CC
 * is learned to it.
 *
 * The hardware comes from the map's own device first (a map made from a
 * factory map keeps its name, and a learn on top of it is on the same board),
 * then the port it is playing from. An endless encoder is a knob whatever the
 * board, and so is any CC on a board this does not know (PLAN 8d-1).
 *
 * That last rule was the other way round: an unknown board's absolute CCs
 * drew as faders, because that is what every CC drew as before profiles named
 * their knobs. The owner, 2026-11-14: Iridescence, learned to CC 16 on a board
 * with no profile here, sat as a full-width slider above the Recipe's knob row
 * while every control beside it was a knob, and read as the wrong kind of
 * control. A binding cannot tell a pot from a fader, so on such a board the
 * slider was a guess, and the guess that costs least is the panel's own
 * control: a knob sits in the row with its neighbours, while a wrong slider
 * takes a row of its own at the top of the panel. A fader is drawn as a slider
 * only where a profile knows it is one. The Rides strip is unaffected: it
 * draws every control as a fader whatever it is learned to.
 *
 * And then the desk stopped drawing by it (PLAN 8d-3, the owner, 2026-11-22):
 * the APC mini mk2's factory map rides Bubbles and Saturation on faders, so
 * the Recipe drew those two as sliders among its knobs, the same fault from
 * another door. A panel's kind of control is now the panel's (`ControlGrid`
 * in `desk/DeskPanels.tsx`, `npm run panelkinds`). This still says which of
 * a profiled board's CCs are faders, for the controller's picture and learn
 * (8d-2), and nothing on the desk asks it.
 */
export function controlKindOf(map: MidiMap | null | undefined, key: keyof VisualizerSettings, inputName?: string | null): 'fader' | 'encoder' | null {
  const b = map?.bindings.find(x => x.target.kind === 'setting' && x.target.key === key);
  if (!b || b.source.kind !== 'cc') return null;
  if (b.mode === 'relative') return 'encoder';
  const board = factoryFor(map?.device) ?? factoryFor(inputName);
  if (!board) return 'encoder';
  return KNOB_CCS[board.id](b.source) ? 'encoder' : 'fader';
}
