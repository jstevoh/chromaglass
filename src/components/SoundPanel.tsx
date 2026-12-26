import React, { useRef, type ReactNode } from 'react';
import { Mic, Monitor, FileAudio, Drum, Slash, Play, Pause, Repeat, Waves, Square, Radio } from 'lucide-react';
import { LIT, SwitchPill } from './ui';
import { canUseHomeFeature } from '../lib/tierGates';
import { VuMeter } from './ui/Playful';
import { LIBRARY, librarySeconds, clock, credits, type Track } from '../lib/musicLibrary';
import { SCALES, NOTES, type DroneParams, type ScaleName, type Wave } from '../lib/plateDrone';
import { isDesktopApp } from '../lib/platform';
import { SystemSoundNote } from './SystemSoundNote';
import { InputLostNote } from './InputLostNote';
import { InputFactsNote } from './InputFactsNote';
import { useInputLost } from '../app/inputLostNow';

/**
 * Sound: where the show's music comes from, in one place you can find.
 *
 * It was not in one place, and it was not findable. The sources lived in a
 * strip gated on `showControls && !showSettings && !deskUp` — so it hid when
 * Settings opened, and hid again whenever either desk was up, which is where
 * the work happens. A shelf of music shipped into that strip and the owner
 * could not find it, which is the correct outcome for a control nobody can
 * reach: it may as well not have been built.
 *
 * So sound is a tab, beside Perform, Design and Songs, because that is what it
 * is — one of the things you set up before a room fills.
 *
 * And then it was two places again (PLAN 35c-7, the owner 2026-11-10: "I
 * don't understand why there are two sound settings pages"). This sheet held
 * where the sound comes from, the shelf, the player and the drone; Settings →
 * Sound held how hard it drives the plate, the device, the calibration, the
 * tempo and the songs; and the Setup tab put both on screen side by side, as
 * "Sound" and "Music & Drone", each sending you to the other for half of a
 * job (the Mic's button to the device there, its link back here). Now this is the
 * top of Settings → Sound, drawn inside that section (`SoundSection.tsx`):
 * one page, read from the top, where the sound comes from first and what it
 * does to the plate after. Every door that opened the sheet opens that
 * section, and a desk layout saved with the "Music & Drone" panel opens with
 * Sound in its place (`MERGED_SECTIONS`).
 */

export type AudioSource = 'none' | 'microphone' | 'system' | 'file' | 'simulated' | 'drone' | 'daw';

export const SOUND_SOURCES: ReadonlyArray<{
  id: AudioSource; label: string; icon: typeof Mic; blurb: string;
}> = [
  { id: 'none', label: 'Silent', icon: Slash,
    blurb: 'No sound drives the plate. It still moves — the automation pours and stirs on its own.' },
  // "Audio input", not "Microphone": the owner, with an audio interface on the
  // Mac and looking for it (2026-12-24), asked whether it sat under System audio.
  { id: 'microphone', label: 'Audio input', icon: Mic,
    blurb: 'A microphone, or an audio interface fed by a mixer or a player: pick which one under Input. Taken raw: no echo cancellation, no noise suppression, no auto gain. Those are tuned for speech on a call and treat a steady groove as noise to duck.' },
  { id: 'system', label: 'Another tab', icon: Monitor,
    blurb: 'Share a tab that is playing music and the show listens to it in stereo. The sound stays in that tab, so a video call sharing *this* tab will not carry it.' },
  { id: 'daw', label: 'DAW', icon: Radio,
    blurb: 'Direct 32-bit float audio from the ChromaGlass Bridge plugin on a track in Logic or Ableton Live, over localhost with no loopback device.' },
  { id: 'file', label: 'Your file', icon: FileAudio,
    blurb: 'Play a track from this machine. It plays out of this tab, so a shared tab carries the music too.' },
  { id: 'drone', label: 'The plate', icon: Waves,
    blurb: 'The glass plays itself: a pad keyed by its colour, a bass paced by its flow, bells where dye arrives and air as it stirs. It sounds out of this tab, so a shared tab carries it.' },
  { id: 'simulated', label: 'A band in a box', icon: Drum,
    blurb: 'A synthesised band — kick, snare, hats, bass and a pad, in verses and choruses. No device, no permission, nothing to be asked for.' },
];

/** The sound sources, with System audio replacing Another tab in the desktop app. */
export function soundSourcesFor(desktop: boolean) {
  return SOUND_SOURCES.map(s => (
    s.id === 'system' && desktop
      ? {
          ...s,
          label: 'System audio',
          blurb: 'Whatever this Mac plays (a streaming app, a music library, a DAW), heard directly in stereo with no tab to share.',
        }
      : s
  ));
}

export function SoundPanel({
  source, onSource, inputPicker,
  playing, time, loop, onLoop, onToggle, onSeek,
  nowPlaying, onPickFile, onPickTrack, drone, onDrone, droneRunning, onDroneToggle,
  ambientMode = false, onAmbientMode,
  readLevel, deaf = false,
}: {
  source: AudioSource;
  onSource: (s: AudioSource) => void;
  /** The section's microphone or interface picker, drawn under the sources while the Mic is the source (PLAN 35c-7) or its input is missing (14g-1). */
  inputPicker?: ReactNode;
  playing: boolean;
  time: { t: number; d: number };
  loop: boolean;
  onLoop: (on: boolean) => void;
  onToggle: () => void;
  onSeek: (t: number) => void;
  nowPlaying: { name: string; track?: Track } | null;
  onPickFile: (f: File) => void;
  onPickTrack: (t: Track) => void;
  drone: DroneParams;
  onDrone: (p: Partial<DroneParams>) => void;
  /** Whether the instrument is sounding, and its start/stop. */
  droneRunning: boolean;
  onDroneToggle: () => void;
  ambientMode?: boolean;
  onAmbientMode?: (on: boolean) => void;
  /** The plate's volume right now, 0 to 100, or null with no ear: what the VU needle is moved by. */
  readLevel: () => number | null;
  /** Listening, but nothing is arriving: the needle rests on its stop and the dial says so. */
  deaf?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const inputLost = useInputLost();
  const desktop = isDesktopApp();
  const sources = soundSourcesFor(desktop);
  const chosen = sources.find(s => s.id === source) ?? sources[0];

  return (
    <div className="@container mb-0" data-testid="sound-panel-box">
      <div>
        <input
          ref={fileRef} type="file" accept="audio/*" className="hidden" data-testid="sound-file-input"
          onChange={e => { const f = e.target.files?.[0]; if (f) onPickFile(f); e.target.value = ''; }}
        />

        {/*
          The meter that says the plate hears: a needle with a VU's 300 ms
          rise (PLAN 35f). Today's dot only says listening or deaf; a needle
          that moves with the kick says the band is getting in.
        */}
        <div className="mb-1.5 flex items-end justify-between gap-3">
          <p className="text-[12px] font-bold uppercase tracking-widest text-muted">Where the sound comes from</p>
          <VuMeter read={readLevel} listening={source !== 'none'} deaf={deaf && source !== 'none'} />
        </div>
        <div className="grid grid-cols-2 gap-1.5 @lg:grid-cols-3 @4xl:grid-cols-6" role="radiogroup" aria-label="Where the sound comes from">
          {sources.map(s => {
            const Icon = s.icon;
            const on = source === s.id;
            const locked = s.id === 'daw' && !canUseHomeFeature();
            return (
              <button
                role="radio"
                aria-checked={on}
                key={s.id}
                disabled={locked && !on}
                title={locked ? 'Part of Home' : undefined}
                onClick={() => (s.id === 'file' ? fileRef.current?.click() : onSource(s.id))}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2.5 py-2 transition-colors disabled:opacity-45 ${
                  on ? LIT : 'border-border text-muted hover:bg-hover hover:text-text'
                }`}
                data-testid={`sound-source-${s.id}`}
              >
                <Icon size={16} />
                <span className="text-[12px] font-medium">{s.label}</span>
                {locked && <span className="text-[11px] text-amber-200/80">Home</span>}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 min-h-[28px] text-[12px] leading-snug text-muted">{chosen.blurb}</p>
        {/* The Mac app's System audio has heard nothing, or could not start (PLAN.md 13-native-3a). */}
        <SystemSoundNote className="mt-1.5 text-[12px]" testId="sound-system-unheard" />
        {/* A knocked audio input cable waiting to come back (PLAN.md 14g, 14ad-1, 24.2). */}
        <InputLostNote className="mt-1.5 text-[12px]" testId="sound-input-lost" />
        {/* What the input hands over, and whether it is clipping: the show-day check (PLAN.md 14g-1c). */}
        {source === 'microphone' && <InputFactsNote className="mt-1.5 text-[12px]" testId="sound-input-facts" />}

        {onAmbientMode && (
          <div className="mt-1.5 flex items-center justify-between gap-2.5 rounded-xl border border-border px-3 py-1.5" data-testid="sound-ambient-row">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-text">Ambient TV mode (cool &amp; quiet)</p>
              <p className="text-[12px] leading-tight text-faint">Caps the draw at 60 Hz, steps the liquid at 30 Hz and holds the opening rung so the fan stays off over a long listening session.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={ambientMode}
              onClick={() => onAmbientMode(!ambientMode)}
              data-testid="sound-ambient-toggle"
              className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md p-1"
              title={ambientMode ? 'On: caps draw at 60 Hz and liquid at 30 Hz' : 'Off: normal rate'}
            >
              <SwitchPill on={ambientMode} />
            </button>
          </div>
        )}

        {source === 'drone' && (
          <div className="mt-3 rounded-xl border border-border p-3" data-testid="drone-controls">
            <div className="mb-3 flex items-center gap-3">
              <button
                aria-pressed={droneRunning}
                onClick={onDroneToggle}
                className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-[12px] font-bold transition-colors ${
                  droneRunning
                    ? `${LIT} hover:opacity-90`
                    : 'border-border-strong text-text-2 hover:bg-hover'
                }`}
                aria-label={droneRunning ? 'Stop the instrument' : 'Start the instrument'}
                data-testid="drone-toggle"
                data-running={droneRunning ? 'true' : 'false'}
              >
                {droneRunning ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                {droneRunning ? 'Stop' : 'Play'}
              </button>
              <p className="text-[12px] font-bold uppercase tracking-widest text-muted">The instrument</p>
              <span className="ml-auto text-[12px] text-faint">{droneRunning ? 'playing the plate' : 'stopped'}</span>
            </div>
            <div className="grid gap-3 @lg:grid-cols-2">
              <label className="flex items-center gap-2 text-[12px] text-muted">
                <span className="w-20 shrink-0">Key</span>
                <select
                  value={drone.root}
                  onChange={e => onDrone({ root: Number(e.target.value) })}
                  className="flex-1 rounded-lg border border-border bg-black/30 px-2 py-1.5 text-text"
                  data-testid="drone-root"
                >
                  {NOTES.map((n, i) => <option key={n} value={i}>{n}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-[12px] text-muted">
                <span className="w-20 shrink-0">Scale</span>
                <select
                  value={drone.scale}
                  onChange={e => onDrone({ scale: e.target.value as ScaleName })}
                  className="flex-1 rounded-lg border border-border bg-black/30 px-2 py-1.5 text-text"
                  data-testid="drone-scale"
                >
                  {Object.keys(SCALES).map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-[12px] text-muted">
                <span className="w-20 shrink-0">Shape</span>
                <select
                  value={drone.wave}
                  onChange={e => onDrone({ wave: e.target.value as Wave })}
                  className="flex-1 rounded-lg border border-border bg-black/30 px-2 py-1.5 text-text"
                  data-testid="drone-wave"
                >
                  {(['sine', 'triangle', 'sawtooth', 'square'] as const).map(w => <option key={w} value={w}>{w}</option>)}
                </select>
              </label>
              {([
                ['voices', 'Voices', 1, 4, 1, (v: number) => String(v)],
                ['octave', 'Octave', 0, 4, 1, (v: number) => String(v)],
                ['cutoff', 'Tone', 120, 6000, 20, (v: number) => `${Math.round(v)} Hz`],
                ['resonance', 'Edge', 0.5, 14, 0.1, (v: number) => v.toFixed(1)],
                ['sub', 'Weight', 0, 1, 0.01, (v: number) => `${Math.round(v * 100)}%`],
                ['drift', 'Drift', 0, 60, 1, (v: number) => `${Math.round(v)}¢`],
                ['reverb', 'Room', 0, 6, 0.1, (v: number) => (v < 0.05 ? 'dry' : `${v.toFixed(1)}s`)],
                ['level', 'Level', 0, 1, 0.01, (v: number) => `${Math.round(v * 100)}%`],
                ['bass', 'Bass', 0, 1, 0.01, (v: number) => `${Math.round(v * 100)}%`],
                ['bells', 'Bells', 0, 1, 0.01, (v: number) => `${Math.round(v * 100)}%`],
                ['air', 'Air', 0, 1, 0.01, (v: number) => `${Math.round(v * 100)}%`],
              ] as const).map(([key, label, min, max, step, fmt]) => (
                <label key={key} className="flex items-center gap-2 text-[12px] text-muted">
                  <span className="w-20 shrink-0">{label}</span>
                  <input
                    type="range" min={min} max={max} step={step}
                    value={drone[key] as number}
                    onChange={e => onDrone({ [key]: Number(e.target.value) } as Partial<DroneParams>)}
                    className="h-6 flex-1 accent-white"
                    data-testid={`drone-${key}`}
                  />
                  <span className="w-14 text-right font-mono text-[12px] text-faint">{fmt(drone[key] as number)}</span>
                </label>
              ))}
            </div>
            {/*
              Said out loud, because it is the one surprising thing about this
              source: it listens to the plate it is driving.
            */}
            <p className="mt-3 text-[12px] leading-relaxed text-faint">
              Four parts, all played by the plate: a pad keyed by the colour on the glass, a bass
              that pulses faster as the plate is stirred, bells rung wherever fresh dye arrives round
              the ring, and air that breathes with the flow. The plate voices this and this drives the
              plate, which is a loop — so the pad glides rather than steps, and follows the plate's
              weather over seconds. Playing a track or a file stops it.
            </p>
          </div>
        )}

        {/*
          Which microphone or interface, picked right under the Mic that hears
          it (PLAN 35c-7). It was said here and picked in Settings → Sound,
          one click on (35c-5), because two pickers for one device could be
          changed one while the other was read. With the sheet folded into
          that section there is one picker again, the section's, and this is
          where it is drawn: under the source it belongs to, not after the
          shelf.
        */}
        {/* Also while an input is missing, when the source reads Off: this is where another one is chosen. */}
        {(source === 'microphone' || inputLost) && inputPicker}

        <div className="my-5 border-t border-border" />

        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-[12px] font-bold uppercase tracking-widest text-muted">The shelf</p>
          <span className="font-mono text-[12px] text-faint">{clock(librarySeconds())} · plays from this tab</span>
        </div>
        <div className="rounded-xl border border-border" role="radiogroup" aria-label="The shelf">
          {LIBRARY.map((t, i) => {
            const on = nowPlaying?.track?.src === t.src;
            return (
              <button
                role="radio"
                aria-checked={on}
                key={t.src}
                onClick={() => onPickTrack(t)}
                className={`flex w-full items-baseline gap-3 px-3 py-2.5 text-left transition-colors ${
                  i ? 'border-t border-border' : ''
                } ${on ? LIT : 'text-muted hover:bg-hover hover:text-text'}`}
                data-testid={`sound-track-${t.src.split('/').pop()?.replace('.mp3', '')}`}
              >
                {on && playing ? <Pause size={13} /> : <Play size={13} />}
                <span className="text-[13px] font-medium">{t.title}</span>
                <span className="text-[12px] text-faint">{t.artist}</span>
                <span className="ml-auto font-mono text-[12px] text-faint">{clock(t.seconds)}</span>
                <span className="w-24 text-right font-mono text-[12px] text-faint">{t.licence}</span>
              </button>
            );
          })}
        </div>
        {/*
          The credit is on screen because the licence asks for it where the work
          is used, and a projector in a room full of people is where it is used.
        */}
        <p className="mt-2 text-[12px] leading-relaxed text-faint">
          Music by {credits()}, and public-domain pieces by Thomas Park. Re-encoded and level-matched
          for a room. Sources on <a href="https://archive.org/details/netlabels" target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center underline hover:text-muted">archive.org</a>.
          Nothing here carries a non-commercial or no-derivatives restriction.
        </p>

        {nowPlaying && (
          <>
            <div className="my-5 border-t border-border" />
            <div className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5" data-testid="sound-transport">
              <button onClick={onToggle} className="rounded-full p-2 hover:bg-hover" aria-label={playing ? 'Pause' : 'Play'} data-testid="sound-play">
                {playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-text">{nowPlaying.name}</p>
                {nowPlaying.track?.mustCredit && (
                  <p className="truncate text-[12px] text-faint" data-testid="sound-credit">
                    {nowPlaying.track.artist} · {nowPlaying.track.licence}
                  </p>
                )}
              </div>
              <span className="font-mono text-[12px] text-faint">{clock(time.t)}</span>
              <input
                type="range" min={0} max={Math.max(1, time.d)} step={0.1}
                value={Math.min(time.t, time.d || 0)}
                onChange={e => onSeek(parseFloat(e.target.value))}
                className="h-6 w-48 accent-white" aria-label="Seek" data-testid="sound-seek"
              />
              <span className="font-mono text-[12px] text-faint">{clock(time.d)}</span>
              <button
                aria-pressed={loop}
                onClick={() => onLoop(!loop)}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold uppercase tracking-wider ${
                  loop ? LIT : 'border-border text-faint hover:text-muted'
                }`}
                title={nowPlaying.track
                  ? 'Hand over to the next track on the shelf when this one ends, and round again'
                  : 'Play this file again when it ends, so the room is never left in silence'}
                data-testid="sound-loop"
              >
                <Repeat size={11} />
                {nowPlaying.track ? 'rolls on' : 'repeats'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
