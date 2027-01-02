import { HIT_FEATURES } from '../lib/hitSource';
import { ACTIVE_AMOUNT_TOOLS, AMOUNT_TOOL_LABELS } from '../lib/padTarget';
import { VOICE_DEFAULTS, type VoiceTool } from '../lib/noteVoices';
import { DEFAULT_LIQUID_TYPES } from '../types';
import { useEffect, useRef, useState } from 'react';
import { Sheet, LIT, Toggle } from './ui';
import { Sliders, Download, FolderOpen, Trash2, Radio, Zap, LayoutGrid, Music } from 'lucide-react';
import { dawInstanceLabel, type DawBridgeStatus } from '../lib/dawBridge';
import { useAddonShelf, addonDialLabel } from '../app/addonShelf';
import {
  ACTION_LABELS, LEARNABLE_SETTINGS, RIG_MIDI_LABELS, RIG_MIDI_PARAMS, sourceLabel, targetLabel,
  MAPPABLE_SOURCES, MUSIC_SOURCES, MUSIC_SOURCE_LABELS, isMapping, triggerable, soundMappable,
  type MidiAction, type MidiTarget, type MusicSource, type SoundBinding,
} from '../lib/midi';
import { useMidiLastEvent, type MidiController } from '../hooks/useMidi';
import { PALETTE } from '../constants';
import { livePresetId } from '../presets';
import { ControllerSurface } from './ControllerSurface';
import { MidiActivityList } from './MidiActivity';
import { SURFACES, surfaceFor } from '../lib/controllerSurface';

/**
 * The MIDI panel: turn the controller on, pick a factory map or teach it
 * (choose what a control should do, then touch the control), and keep the
 * result as a file so the next laptop learns it in one click.
 */
export interface MidiPanelProps {
  midi: MidiController;
  presets: { id: string; name: string }[];
  setItems?: { index: number; name: string }[];
  /** Whether the controller's own readout is up on the desk, and how to change it. */
  activity: boolean;
  onActivity: (on: boolean) => void;
  /** Open Settings at its Controller section, which is where the setup lives. */
  onSetup: () => void;
  onClose: () => void;
  /** Rendered inside a PhoneSheet rather than its own Sheet overlay (PLAN 49h). */
  embed?: boolean;
  /** DAW bridge status from `useRemote`, when active. */
  dawStatus?: DawBridgeStatus;
}

const inputCls = 'w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white/40 pointer-coarse:min-h-11 pointer-coarse:text-[16px]';
/** A chip, lit when it is the chosen one (a bank, a tab, the map that is plugged in): PLAN 35a. */
const chip = (active: boolean) => `px-2.5 py-1.5 pointer-coarse:min-h-11 rounded-lg border text-[12px] font-medium transition-colors ${active ? LIT : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'}`;
/** The one action a step of the panel is for (Bind, Finish): white, the primary, never a state. */
const primaryChip = 'px-2.5 py-1.5 pointer-coarse:min-h-11 rounded-lg border text-[12px] font-medium transition-colors bg-white text-black border-white hover:opacity-90';

/** A depth as the panel prints it: signed, in percent of the setting's travel. */
const depthLabel = (d: number | undefined): string => `${(d ?? 0) >= 0 ? '+' : '−'}${Math.round(Math.abs(d ?? 0) * 100)}%`;
const soundLabel = (b: SoundBinding): string =>
  `♪ ${MUSIC_SOURCE_LABELS[b.source]}${isMapping(b) ? ` ${depthLabel(b.depth)}` : ''}`;

/** What a trigger on the song's shape does, said where it is bound (`songShape.ts`). */
const SONG_EVENT_SAYS: Record<'drop' | 'build' | 'breakdown', string> = {
  drop: 'Fires when the beat comes back in after two bars or more without it, or a build lets go: heard within a bar of the drop.',
  build: 'Fires when the song starts winding up: a riser, a snare roll, the top end climbing for bars on end. Usually halfway into the build.',
  breakdown: 'Fires when the beat has been gone for two bars or more while the music plays on.',
};

/**
 * Why a control cannot be bound to the music, or null when it can.
 *
 * A setting can when the patch bay can ride it (`soundMappable`, the same rule
 * a loaded file is held to, and held to `SETTING_TRAVEL` by `npm run learn`), which
 * leaves out the masters (Sound Impact and the rest decide how hard a source
 * drives the plate, and a source riding its own master is a loop) and the
 * room's own dials. An action can unless a beat pressing it twice a second
 * would wreck the show (`triggerable` in `midi.ts` says which and why).
 * Said on the button rather than hidden, so a control that cannot follow the
 * music does not look like one that was forgotten.
 */
function whyNotMusic(target: MidiTarget): string | null {
  if (target.kind === 'setting') return soundMappable(target.key) ? null : 'This one sets how hard a source drives the plate, so the music cannot ride it';
  if (target.kind === 'action') return triggerable(target.action) ? null : 'Not on a beat: pressed on every hit it would toggle twice a second';
  if (target.kind === 'voices') return 'Notes as voices is played from a MIDI channel';
  if (target.kind === 'toolAmount') return 'Tool Amount is driven by a MIDI knob or fader';
  if (target.kind === 'addon') return 'An add-on dial is driven by a MIDI knob or fader';
  if (target.kind === 'rig' && target.param === 'fade') return 'Fades the armed look in and back out, like the lever on a vision mixer: a knob or a fader';
  if (target.kind === 'rig') return 'Stage Lights rig faders are driven by a MIDI knob or fader';
  return null;
}

/**
 * Bind one control to the music: pick a source, and for a slider a depth.
 *
 * Inline under the row rather than in a dialog, because it is the same row's
 * second Learn button and a performer teaching five controls in a row wants
 * to see which one they are on.
 */
function SoundLearnEditor({ target, label, existing, onBind }: {
  target: MidiTarget;
  label: string;
  existing: SoundBinding[];
  onBind: (b: Omit<SoundBinding, 'id'>) => void;
}) {
  const mapping = target.kind === 'setting';
  const sources: readonly MusicSource[] = mapping ? MAPPABLE_SOURCES : MUSIC_SOURCES;
  const [source, setSource] = useState<MusicSource>(existing[0]?.source ?? 'kick');
  const [depth, setDepth] = useState<number>(existing.find(b => b.source === source)?.depth ?? 0.5);
  // "the kick", but "Band 4 · 378–800 Hz" keeps its capitals: it is a name and a unit.
  // And a hit ("Kick hit", "Any hit (kick or snare)") is a name too: "the any hit" is not English.
  const name = source.startsWith('band') || (HIT_FEATURES as readonly string[]).includes(source)
    ? MUSIC_SOURCE_LABELS[source] : `the ${MUSIC_SOURCE_LABELS[source].toLowerCase()}`;
  return (
    <div className="mb-2 mt-1 rounded-lg border border-amber-300/30 bg-amber-300/5 p-2" data-testid="sound-editor">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={source}
          onChange={e => {
            const next = e.target.value as MusicSource;
            setSource(next);
            const had = existing.find(b => b.source === next);
            if (had?.depth !== undefined) setDepth(had.depth);
          }}
          aria-label={`What in the music drives ${label}`}
          className="min-h-7 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-[12px] text-white outline-none focus:border-white/40"
          data-testid="sound-source"
        >
          {sources.map(x => <option key={x} value={x}>{MUSIC_SOURCE_LABELS[x]}</option>)}
        </select>
        {mapping && (
          <label className="flex min-w-[150px] flex-1 items-center gap-2 text-[12px] text-white/70">
            Depth
            <input
              type="range" min={-1} max={1} step={0.05} value={depth}
              onChange={e => setDepth(Number(e.target.value))}
              className="h-6 min-w-0 flex-1"
              aria-label={`How far ${label} follows the music`}
              data-testid="sound-depth"
            />
            <span className="w-11 text-right font-mono text-[12px] text-white/80">{depthLabel(depth)}</span>
          </label>
        )}
        <button
          onClick={() => onBind(mapping ? { source, target, depth } : { source, target })}
          className={`${primaryChip} min-h-7`}
          data-testid="sound-bind"
        >
          Bind
        </button>
      </div>
      <p className="mt-1.5 text-[12px] leading-relaxed text-white/60">
        {mapping
          ? `Follows the level: with ${name} at full, ${label} moves ${depthLabel(depth)} of its travel. Sound Impact is its master.`
          : source === 'beat' || source === 'bar'
            ? (source === 'beat'
              ? 'Fires on every beat of the beat clock, once it has locked to the music.'
              : 'Fires on the one of each bar once the bar is heard (every third beat in a waltz, or what Link or a DAW tells), and counts fours from the beat clock until then.')
            : source === 'drop' || source === 'build' || source === 'breakdown'
              ? SONG_EVENT_SAYS[source]
              : `Fires on each ${source === 'level' ? 'new sound in the level' : `hit of ${name}`}, on the beat when the beat clock has it, a Beat Lead ahead of the sound.`}
      </p>
    </div>
  );
}

export function MidiPanel({ midi, presets, setItems = [], activity, onActivity, onSetup, onClose, embed = false, dawStatus }: MidiPanelProps) {
  const [tab, setTab] = useState<'settings' | 'actions' | 'presets' | 'setlist' | 'dyes' | 'tools' | 'voices' | 'addons'>('settings');
  const { rows: addonRows } = useAddonShelf();
  const lastEvent = useMidiLastEvent(midi);
  const canLearn = midi.enabled || !!dawStatus?.on;
  /*
    The activity light goes out 400 ms after the last message, and the panel
    has to render then to show it: the App used to render it there, many
    times a second while anything moved, and no longer does (PLAN.md §14f).
  */
  const [, lightOut] = useState(0);
  useEffect(() => {
    if (!lastEvent) return;
    const t = setTimeout(() => lightOut(n => n + 1), Math.max(0, lastEvent.at + 420 - performance.now()));
    return () => clearTimeout(t);
  }, [lastEvent]);
  // The controller drawn to scale: the fastest way to make a map, and the
  // cheat sheet to read during a show. Falls back to the first surface we
  // know so a map can be built before the hardware arrives.
  const [showSurface, setShowSurface] = useState(false);
  const surface = surfaceFor(midi.activeInputName) ?? SURFACES[0];
  const [encoder, setEncoder] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [clearArmed, setClearArmed] = useState(false);
  useEffect(() => {
    if (!clearArmed) return;
    const t = setTimeout(() => setClearArmed(false), 3000);
    return () => clearTimeout(t);
  }, [clearArmed]);
  const bindingCount = midi.map.bindings.length + (midi.map.sound?.length ?? 0);
  /** Which row's music editor is open, by its key; one at a time. */
  const [musicOpen, setMusicOpen] = useState<string | null>(null);
  const presetName = (id: string) => presets.find(p => p.id === livePresetId(id))?.name;
  const setItemName = (index: number) => setItems.find(item => item.index === index)?.name;
  const labelOfTarget = (t: MidiTarget) =>
    t.kind === 'addon' ? (addonDialLabel(t.addon, t.dial) ?? targetLabel(t, presetName, setItemName)) : targetLabel(t, presetName, setItemName);

  const learnButton = (target: MidiTarget, label: string, key: string) => {
    const same = (t: MidiTarget) => target.kind === 'voices' ? t.kind === 'voices' : JSON.stringify(t) === JSON.stringify(target);
    const isLearning = midi.learning && same(midi.learning.target);
    const bound = midi.map.bindings.filter(b => same(b.target));
    const heard = (midi.map.sound ?? []).filter(b => same(b.target));
    const notMusic = whyNotMusic(target);
    const open = musicOpen === key;
    return (
      <div key={key} className="border-b border-white/5">
        <div className="flex items-center gap-2 py-1" data-testid={`midi-target-${key}`} data-midi-key={target.kind === 'voices' ? 'voices' : undefined}>
          <span className="flex-1 text-[12px] truncate">{label}</span>
          <span className="text-[12px] font-mono text-dim truncate max-w-[40%]">
            {[...bound.map(b => b.target.kind === 'voices' ? `Ch ${b.source.channel + 1}` : sourceLabel(b.source)), ...heard.map(soundLabel)].join(', ')}
          </span>
          <button
            aria-pressed={!!isLearning}
            onClick={() => (isLearning ? midi.cancelLearn() : midi.learn(target, encoder && (target.kind === 'setting' || target.kind === 'toolAmount' || target.kind === 'addon' || target.kind === 'rig') ? 'relative' : 'absolute'))}
            disabled={!canLearn}
            className={`px-2 py-1 pointer-coarse:min-h-11 rounded-md border text-[12px] font-medium disabled:opacity-65 ${isLearning ? `${LIT} animate-pulse` : 'bg-white/5 border-white/10 hover:bg-white/10'}`}
            data-testid={`midi-learn-${key}`}
          >
            {isLearning ? 'Touch it…' : 'Learn'}
          </button>
          {/*
            The second Learn: the music (PLAN §5). It needs no controller, so
            it is live whether MIDI is on or not.
          */}
          <button
            onClick={() => setMusicOpen(open ? null : key)}
            disabled={notMusic !== null}
            title={notMusic ?? `Bind ${label} to the music`}
            aria-label={`Bind ${label} to the music`}
            aria-expanded={open}
            className={`flex h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 items-center justify-center rounded-md border disabled:opacity-65 ${open || heard.length ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'}`}
            data-testid={`sound-learn-${key}`}
          >
            <Music size={12} />
          </button>
        </div>
        {open && (
          <SoundLearnEditor
            target={target}
            label={label}
            existing={heard}
            onBind={(b) => { midi.learnSound(b); setMusicOpen(null); }}
          />
        )}
      </div>
    );
  };

  // A sheet rather than a left-edge drawer: under a desk the drawer covered
  // the cue list, which is the one column you need while teaching a pad to
  // fire cues.
  return (
    <Sheet embed={embed} title={<><Sliders size={16} /> MIDI</>} onClose={onClose} testId="midi-panel">
      {showSurface && (
        <ControllerSurface midi={midi} presets={presets} surface={surface} onClose={() => setShowSurface(false)} />
      )}
      <div className={`min-h-0 flex-1 overflow-y-auto scrollbar-hide text-white ${embed ? 'p-1' : 'p-6'}`}>
      <p className="text-[12px] leading-relaxed text-muted mb-4">
        Faders ride the show, pads cue looks and dyes, buttons fire the one-shots. Teach your controller here: choose what a control should do, then touch it.
        Or teach it to the music with the note beside Learn: a slider follows a drum or a band, a button fires on its hits.
        Both are kept in the same map and the same file.
      </p>

      {!midi.supported && (
        <p className="text-[12px] leading-relaxed text-amber-200/80 mb-4" data-testid="midi-unsupported">
          This browser has no Web MIDI. Chrome, Edge and Opera have it; Safari and Firefox do not.
        </p>
      )}

      {/*
        The state, and the way to the setup.

        Turning MIDI on, the port and the factory maps used to be drawn here
        and again in Settings' Controller section, so the same switch had two
        homes and a check that read one could pass while the other was off.
        The section is the home (it is where a controller gets plugged in and
        set up); this sheet is for teaching, so it says what is happening and
        sends the setup there.
      */}
      <div className="flex items-center gap-2 mb-3">
        <div
          className={`flex-1 flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium ${canLearn ? LIT : 'border-white/10 bg-white/5 text-white/60'}`}
          role="status"
          data-testid="midi-state"
          data-on={canLearn ? 'true' : 'false'}
        >
          <Radio size={14} />
          <span className="truncate">
            {midi.enabled
              ? `MIDI is on · ${midi.activeInputName ?? 'no device'}${dawStatus?.on ? ` · DAW (${dawInstanceLabel(dawStatus, { fallback: 'bridge', withRate: false })})` : ''}`
              : dawStatus?.on
                ? `DAW bridge is on · ${dawInstanceLabel(dawStatus, { fallback: 'plugin', withRate: false })}`
                : !midi.supported ? 'No Web MIDI here' : 'MIDI is off'}
          </span>
        </div>
        <button
          onClick={onSetup}
          className={chip(false)}
          title="Turn MIDI on, pick the port and its LEDs, load a factory map or auto-map a controller"
          data-testid="midi-setup-open"
        >
          Set up…
        </button>
        <span className={`h-2.5 w-2.5 rounded-full ${lastEvent && performance.now() - lastEvent.at < 400 ? 'bg-emerald-400' : canLearn ? 'bg-white/20' : 'bg-white/5'}`} title="Activity" data-testid="midi-activity" />
      </div>
      {midi.error && <p className="text-[12px] text-red-300 mb-3" data-testid="midi-error">{midi.error}</p>}
      {canLearn && lastEvent && (
        <p className="mb-3 text-[12px] font-mono text-dim" data-testid="midi-last">Last: {sourceLabel(lastEvent.source)} = {lastEvent.value}</p>
      )}
      <MidiActivityList presets={presets} />

      {/* Map: name, clear, file. The factory maps and Auto-map are Settings' Controller section. */}
      <div className="mb-4 rounded-xl border border-white/10 bg-white/5 p-3">
        <input value={midi.map.name} onChange={e => midi.rename(e.target.value)} className={`${inputCls} mb-2`} placeholder="Map name" data-testid="midi-map-name" />
        <div className="flex flex-wrap gap-1.5 mb-2">
          <button
            onClick={() => {
              if (bindingCount === 0) { midi.clearMap(); return; }
              if (!clearArmed) { setClearArmed(true); return; }
              setClearArmed(false);
              midi.clearMap();
            }}
            className={chip(clearArmed)}
            title="Remove every binding"
            data-testid="midi-clear"
          >
            <Trash2 size={11} className="inline -mt-0.5 mr-1" />
            {clearArmed ? `Clear all ${bindingCount} binding${bindingCount === 1 ? '' : 's'}?` : 'Clear'}
          </button>
        </div>
        <div className="flex gap-1.5">
          <button onClick={midi.exportMap} className={`${chip(false)} flex-1`} data-testid="midi-export"><Download size={11} className="inline -mt-0.5 mr-1" />Save file</button>
          <button onClick={() => fileRef.current?.click()} className={`${chip(false)} flex-1`} data-testid="midi-import"><FolderOpen size={11} className="inline -mt-0.5 mr-1" />Load file</button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" data-testid="midi-file"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              if (!f) return;
              setFileError(null);
              try { await midi.importFile(f); } catch (err) { setFileError(err instanceof Error ? err.message : 'Could not read that file.'); }
            }} />
        </div>
        <button
          onClick={() => setShowSurface(true)}
          className={`${chip(false)} w-full mt-1.5 flex items-center justify-center gap-1.5`}
          title="The controller drawn to scale: assign by touching a control, and keep the picture as a cheat sheet"
          data-testid="midi-surface-open"
        >
          <LayoutGrid size={11} /> {surface.name} picture
        </button>
        {fileError && <p className="text-[12px] text-red-300 mt-2" data-testid="midi-file-error">{fileError}</p>}
        <p className="text-[12px] text-dim mt-2" data-testid="midi-binding-count">
          {midi.map.bindings.length} bindings{midi.map.sound?.length ? ` · ${midi.map.sound.length} to the music` : ''}{midi.map.device ? ` · made on ${midi.map.device}` : ''}
        </p>
      </div>

      {/* The shift layer */}
      {midi.enabled && (
        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[12px] text-muted">Bank</span>
            <span className="font-mono text-[12px] text-dim" data-testid="midi-bank-count">
              {midi.map.bindings.filter(b => b.bank !== undefined).length} on a layer
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Bank">
            {Array.from({ length: midi.banks }, (_, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={midi.bank === i}
                onClick={() => midi.setBank(i)}
                data-testid={`midi-bank-${i}`}
                title={i === 0 ? 'The base layer: bindings here are live on every bank' : `Shift layer ${i + 1}`}
                className={`${chip(midi.bank === i)} min-h-9`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-dim">
            Nine faders cannot reach forty settings. Learn a control while a layer is chosen and it belongs to that layer;
            learn it on <span className="text-white/60">1</span> and it is live on all of them, which is where looks, dyes and the transport belong.
            Put <span className="text-white/60">Bank +</span> on a button to step them in the dark.
            Changing layer drops every fader out of soft takeover, so nothing jumps to where the hardware happens to be standing.
          </p>
        </div>
      )}

      {/*
        What the controller is doing, in the desk footer.

        The desk shows six rides, and a controller can reach ninety settings —
        so riding one of the other eighty-four meant either spending a ride
        slot on it or riding blind. This puts the last message beside the
        sound readout in the footer once a message arrives.
      */}
      <div className="mb-2">
        <Toggle
          label="Show what the controller is doing, on the desk"
          on={activity}
          onChange={onActivity}
          testId="midi-activity-toggle"
        />
      </div>

      {/* Fader manners */}
      <div className="mb-4 flex flex-col gap-1">
        <Toggle
          label="Soft takeover"
          on={midi.softTakeover}
          onChange={midi.setSoftTakeover}
          title="A fader does nothing until it passes through the value the setting is already at, so one left at the top does not slam the look back the moment it twitches — after a look loads, or after a bank change hands it a different setting. The cost is that a fader out of position waits, and the activity readout says which one and what it is waiting for. Turn this off and every fader takes hold the instant it moves."
          testId="midi-soft"
        />
        <Toggle
          label="Endless encoder"
          on={encoder}
          onChange={setEncoder}
          title="Learn the next setting as an endless encoder (relative nudges)"
          testId="midi-encoder"
        />
      </div>

      {/* Learn targets */}
      <div className="flex flex-wrap gap-1 mb-3" role="tablist" aria-label="Learn targets">
        {(['settings', 'actions', 'presets', 'setlist', 'dyes', 'tools', 'voices', 'addons'] as const).map(t => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`${chip(tab === t)} flex-1`} data-testid={`midi-tab-${t}`}>{{ settings: 'Settings', actions: 'Actions', presets: 'Looks', setlist: 'Set list', dyes: 'Dyes', tools: 'Tools', voices: 'Voices', addons: 'Add-ons' }[t]}</button>
        ))}
      </div>
      {midi.learning && (
        <p className="text-[12px] text-amber-200 mb-2 animate-pulse" data-testid="midi-learning">Move or press the control for “{labelOfTarget(midi.learning.target)}”…</p>
      )}
      <div className="mb-6" data-testid="midi-targets">
        {tab === 'settings' && LEARNABLE_SETTINGS.map(s => learnButton({ kind: 'setting', key: s.key, min: s.min, max: s.max }, s.label, `setting-${String(s.key)}`))}
        {tab === 'actions' && (Object.keys(ACTION_LABELS) as MidiAction[]).map(a => learnButton({ kind: 'action', action: a }, ACTION_LABELS[a], `action-${a}`))}
        {tab === 'presets' && presets.map(p => learnButton({ kind: 'preset', presetId: p.id }, p.name, `preset-${p.id}`))}
        {tab === 'setlist' && (setItems.length > 0
          ? setItems.map(item => learnButton({ kind: 'setlist', index: item.index }, `#${item.index + 1} · ${item.name}`, `setlist-${item.index}`))
          : <p className="text-[12px] text-dim">No items in the set list.</p>)}
        {tab === 'dyes' && PALETTE.map((c, i) => learnButton({ kind: 'dye', paletteIndex: i }, c.name, `dye-${i}`))}
        {tab === 'tools' && (
          <>
            {ACTIVE_AMOUNT_TOOLS.map(t => learnButton({ kind: 'toolAmount', tool: t }, `${AMOUNT_TOOL_LABELS[t]} Amount`, `toolAmount-${t}`))}
            {RIG_MIDI_PARAMS.map(p => learnButton({ kind: 'rig', param: p }, RIG_MIDI_LABELS[p], `rig-${p}`))}
          </>
        )}
        {tab === 'voices' && (
          <div>
            {learnButton(
              { kind: 'voices', tool: 'dropper', attack: VOICE_DEFAULTS.attack, release: VOICE_DEFAULTS.release, cap: VOICE_DEFAULTS.cap },
              'Notes as voices (channel)',
              'voices',
            )}
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              Play any note on a channel to learn that channel. Each note-on lets go one drop placed by pitch along Melody Walk’s line, its size by velocity; a held note pours with its attack and release, up to the channel’s voice cap.
            </p>
          </div>
        )}
        {tab === 'addons' && (() => {
          const dials = addonRows.flatMap(row => row.dials.map(({ dial }) => ({ row, dial })));
          if (dials.length === 0) {
            return <p className="text-[12px] text-dim">No add-ons with dials yet. Add one in the Add-ons panel.</p>;
          }
          return dials.map(({ row, dial }) => learnButton(
            { kind: 'addon', addon: row.id, dial: dial.key },
            `${row.name} · ${dial.name}`,
            `addon:${row.id}:${dial.key}`,
          ));
        })()}
      </div>

      {/* Bindings */}
      <h3 className="text-[12px] text-muted mb-2">Bindings</h3>
      <div data-testid="midi-bindings">
        {midi.map.bindings.length === 0 && !midi.map.sound?.length && <p className="text-[12px] text-dim">None yet.</p>}
        {midi.map.bindings.map(b => (
          <div key={b.id} className={`py-1.5 border-b border-white/5 text-[12px] ${b.bank !== undefined && b.bank !== midi.bank ? 'opacity-65' : ''}`} data-testid="midi-binding" data-midi-key={b.target.kind === 'voices' ? 'voices' : undefined}>
            <div className="flex items-center gap-2">
              <span className="font-mono text-muted w-28 shrink-0">{b.target.kind === 'voices' ? `Ch ${b.source.channel + 1}` : sourceLabel(b.source)}</span>
              <span className="flex-1 truncate">{labelOfTarget(b.target)}</span>
              {(b.target.kind === 'setting' || b.target.kind === 'toolAmount' || b.target.kind === 'addon' || b.target.kind === 'rig') && b.source.kind === 'cc' && (
                <button onClick={() => midi.setBindingMode(b.id, b.mode === 'relative' ? 'absolute' : 'relative')} className="text-[12px] uppercase text-dim hover:text-white" title="Absolute fader or endless encoder">{b.mode === 'relative' ? 'enc' : 'abs'}</button>
              )}
              <button
                onClick={() => midi.setBindingBank(b.id, b.bank === undefined ? 1 : b.bank + 1 >= midi.banks ? undefined : b.bank + 1)}
                className="w-8 shrink-0 text-[12px] uppercase text-dim hover:text-white"
                title="Which shift layer this binding answers on — 'all' is every one"
              >
                {b.bank === undefined ? 'all' : `bk${b.bank + 1}`}
              </button>
              <button onClick={() => midi.removeBinding(b.id)} className="flex items-center justify-center p-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-dim hover:text-red-300" aria-label="Remove binding"><Trash2 size={11} /></button>
            </div>
            {b.target.kind === 'voices' && (() => {
              const vt = b.target;
              return (
                <div className="mt-2 flex flex-col gap-1.5 rounded-lg border border-white/10 bg-white/5 p-2" data-testid={`midi-voices-${b.id}`}>
                  <div className="flex items-center gap-2">
                    <label className="flex flex-1 items-center gap-1.5 text-[12px] text-white/60">
                      Tool
                      <select
                        value={vt.tool ?? 'dropper'}
                        aria-label="Voice tool"
                        onChange={e => midi.updateBinding(b.id, { ...vt, tool: e.target.value as VoiceTool })}
                        className="min-h-6 flex-1 rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[12px] text-white outline-none"
                        data-testid={`midi-voices-tool-${b.id}`}
                      >
                        <option value="dropper">Drop</option>
                        <option value="pour">Pour</option>
                        <option value="spray">Spray</option>
                        <option value="splatter">Splatter</option>
                      </select>
                    </label>
                    <label className="flex flex-1 items-center gap-1.5 text-[12px] text-white/60">
                      Liquid
                      <select
                        value={vt.liquid ?? ''}
                        aria-label="Voice liquid"
                        onChange={e => midi.updateBinding(b.id, { ...vt, liquid: e.target.value || undefined })}
                        className="min-h-6 flex-1 rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[12px] text-white outline-none"
                        data-testid={`midi-voices-liquid-${b.id}`}
                      >
                        <option value="">Look’s own</option>
                        {DEFAULT_LIQUID_TYPES.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </label>
                  </div>
                  {([
                    ['attack', 'Attack', 0, 2, 0.05, vt.attack ?? VOICE_DEFAULTS.attack, (v: number) => `${v.toFixed(2)} s`],
                    ['release', 'Release', 0, 4, 0.05, vt.release ?? VOICE_DEFAULTS.release, (v: number) => `${v.toFixed(2)} s`],
                    ['cap', 'Voices', 1, 8, 1, vt.cap ?? VOICE_DEFAULTS.cap, (v: number) => `${Math.round(v)}`],
                  ] as const).map(([k, lbl, min, max, step, val, fmt]) => (
                    <label key={k} className="flex items-center gap-2 text-[12px] text-white/60">
                      <span className="w-12 shrink-0">{lbl}</span>
                      <input
                        type="range" min={min} max={max} step={step} value={val}
                        aria-label={lbl}
                        onChange={e => midi.updateBinding(b.id, { ...vt, [k]: Number(e.target.value) })}
                        className="h-5 flex-1 accent-white"
                        data-testid={`midi-voices-${k}-${b.id}`}
                      />
                      <span className="w-11 text-right font-mono text-[12px] text-white/80">{fmt(val)}</span>
                    </label>
                  ))}
                </div>
              );
            })()}
          </div>
        ))}
        {/* What the music is bound to, in the same list: one set of bindings, whichever hand is on them. */}
        {(midi.map.sound ?? []).map(b => (
          <div key={b.id} className="flex items-center gap-2 py-1 border-b border-white/5 text-[12px]" data-testid={`sound-binding-${b.id}`}>
            <span className="w-28 shrink-0 truncate font-mono text-amber-100/80" title={MUSIC_SOURCE_LABELS[b.source]}>{'♪'} {MUSIC_SOURCE_LABELS[b.source]}</span>
            <span className="flex-1 truncate">{targetLabel(b.target, presetName, setItemName)}</span>
            <span className="shrink-0 font-mono text-[12px] text-white/60">{isMapping(b) ? depthLabel(b.depth) : 'on hit'}</span>
            <button
              onClick={() => midi.removeSound(b.id)}
              className="flex h-6 w-6 pointer-coarse:h-11 pointer-coarse:w-11 shrink-0 items-center justify-center text-dim hover:text-red-300"
              aria-label="Remove binding"
            >
              <Trash2 size={11} />
            </button>
          </div>
        ))}
      </div>
      </div>
    </Sheet>
  );
}
