import { Activity } from 'lucide-react';
import { isMapping } from '../../lib/midi';
import { groupOf } from '../../lib/settingsMap';
import { settingDisabledReason } from '../../lib/settingGate';
import { Info } from '../Info';
import { SwitchPill, Toggle, LIT } from '../ui';
import { TapPad } from '../ui/Playful';
import { OscOutRow } from '../ui/OscOutRow';
import { linkLine, tempoSourceName } from '../../lib/tempo';
import { canUseHomeFeature } from '../../lib/tierGates';
import { dawInstanceLabel } from '../../lib/dawBridge';
import { followDawInstance } from '../../app/dawNow';
import { Slider } from './controls';
import { OtherProgramsFold, SetupFold, useSettingsSearchQuery } from './SoundFolds';
import { ShuffleControls, shuffleSummary } from './ShuffleControls';
import type { SectionCtx } from './props';
import type { AudioData } from '../../hooks/useAudioAnalyzer';
import { musicRouteOf, withMusicRoute } from '../../lib/musicCords';
import type { AudioFeature } from '../../types';
import { useInputLost } from '../../app/inputLostNow';

type MusicRoute = 'velocity' | 'density' | 'color';
/** What each coarse route's cords are, for its label. */
const ROUTE_NAMES: Record<MusicRoute, string> = { velocity: 'the press', density: 'the pulse', color: 'the bottle' };
import { useEarView, type EarView } from '../../hooks/useEarView';

/*
  The room calibration's readout, a component of its own so it alone renders
  as the room is heard (hooks/useEarView.ts, PLAN.md 46f). The calibration is
  a new object on every reading, so selecting the whole object renders ten
  times a second even while the band holds steady and the rounded dB and bar
  only move 1 to 3 times a second (PLAN.md 46t-1). Selecting each displayed
  primitive lets React skip renders whenever what is shown has not changed,
  while still updating on every reading during the 3 s recalibration bar fill.
*/
const roomStateOf = (a: AudioData | null) => {
  const c = a?.calibration;
  return !c ? null : c.calibrating ? 'Listening to the room' : c.signal ? 'Calibrated' : 'Room is quiet';
};
const roomFloorOf = (a: AudioData | null) => (a?.calibration ? a.calibration.floorDb.toFixed(0) : '');
const roomPeakOf = (a: AudioData | null) => (a?.calibration ? a.calibration.peakDb.toFixed(0) : '');
const roomPctOf = (a: AudioData | null) => (a?.calibration ? Math.round(a.calibration.progress * 100) : 0);

function RoomReadout({ view }: { view: EarView }) {
  const state = useEarView(view, roomStateOf);
  const floor = useEarView(view, roomFloorOf);
  const peak = useEarView(view, roomPeakOf);
  const pct = useEarView(view, roomPctOf);
  if (!state) return <span className="text-[12px] text-dim">Waiting for audio</span>;
  const calibrating = state === 'Listening to the room';
  return (
    <>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[12px] text-muted">{state}</span>
        <span className="text-[12px] font-mono text-dim">
          {floor} → {peak} dB
        </span>
      </div>
      <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${calibrating ? 'bg-white/60' : 'bg-emerald-400/80'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </>
  );
}

/*
  Feed: Sound, the section that was the longest on its own (the device, the room's
  calibration, the tempo and how the plate hears the music).

  Each section is the markup that sat inline in `SettingsPanel`'s `sections` tree,
  moved verbatim (PLAN 19ai-9): its `{keep(id) && (<section ...>)}` is unchanged, so
  a desk panel, the Stage sheet and the full sheet draw it exactly as before, and
  it takes the panel's props and locals as one object (`SectionCtx`, in
  `props.ts`), destructuring only the names its markup reads. `npm run panel`
  reads this file with the panel (`scripts/settingsSource.mjs`).
*/
export const AudioInputSection = ({ c }: { c: SectionCtx }) => {
  const {
    settings, onUpdate, songDetection, onSongDetection, earView, onRecalibrate,
    audioSource, onAudioSource, audioInputs, audioInputId, onAudioInput, tempo: tempoPanel, readTempo,
    oscOut, onOscOut, midiClocked, timecode, focusSection, midi, dawStatus, soundSources, keep, shown, goTo, listens,
    embed, CARD, GRID, TITLE,
  } = c;
  const { tempo, onTap, onTempoClear, onTempoBpm, onLink, onLinkTransport } = tempoPanel ?? {};
  const isEmbed = !!embed;
  const searchQuery = useSettingsSearchQuery(isEmbed);
  const showLink = !!(tempo?.link?.available && onLink);
  const showDaw = !!(
    (tempo?.link?.available || dawStatus?.on || dawStatus?.locked || dawStatus?.error || audioSource === 'daw' || (dawStatus?.instances?.length ?? 0) > 0)
    && onAudioSource
  );
  const showOsc = !!(oscOut && onOscOut);
  const hasOtherPrograms = showLink || showDaw || showOsc;
  const newSongMode = settings.onNewSong ?? 'off';
  const newSongLabel = newSongMode === 'preset' ? 'New look' : newSongMode === 'random' ? 'Random look' : 'Keep';
  const setupSummary = `${settings.inputDelay ?? 0} ms \u00b7 ${newSongLabel}${shuffleSummary(settings)}`;
  /* The input: a USB interface fed from the desk, not the laptop's own microphone.
     Drawn under the Mic tile when the sources are here (PLAN 35c-7), else on its own. */
  // A chosen input that is not in the list still has its own line. Without it
  // the menu showed "Default input" for a choice that was something else,
  // and picking that line, already the one shown, changed nothing.
  const inputLost = useInputLost();
  const unlisted = !!audioInputId && !audioInputs.some(d => d.id === audioInputId);
  const inputPicker = onAudioInput && (
    <div className="mb-3.5 mt-3 flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-text">Input</span>
      <select
        value={audioInputId}
        onChange={(e) => onAudioInput(e.target.value)}
        className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white/40"
        data-testid="audio-input"
      >
        <option value="">Default input</option>
        {unlisted && <option value={audioInputId}>{inputLost ? `${inputLost.label} (not connected)` : 'The input chosen before'}</option>}
        {audioInputs.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
      </select>
      <Info>
        On stage, ask the sound desk for an aux send into a USB audio interface and pick it here: a clean feed heavy on kick, snare and bass drives the plate better than a microphone hearing the room.
      </Info>
    </div>
  );
  return (
    <>

      {/* Sound Section */}
      {keep('audio-input') && (
      <section id="settings-audio-input" className={`${CARD} ${shown('audio-input') ? GRID : 'hidden'} ${focusSection === 'audio-input' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('audio-input')} data-section="audio-input">
        <h3 className={TITLE}>
          <Activity size={12} /> Sound
        </h3>
        {/*
          One page for sound (PLAN 35c-7, the owner 2026-11-10: "I don't
          understand why there are two sound settings pages - can we put
          these all together and simplify things?"). Where the sound comes
          from first, the way a set-up goes: the sources, the shelf, the
          player and the drone, which were the Sound sheet (SoundPanel.tsx,
          whose comment has the history), with the Mic's input under the Mic.
          Then what the sound does to the plate, then the room, the beat and
          the songs. The sheet's "Change…" and this section's "Change in
          Sound…" each sent you to the other for half a job; both are gone.
        */}
        {soundSources ? soundSources(inputPicker) : inputPicker}
        <p className="mb-1.5 mt-0 text-[12px] font-bold uppercase tracking-widest text-muted">How it drives the plate</p>
        {/*
          Sound Drive: how hard the music moves the plate at all. First in
          Sound, which it joined with the rest of Sound Mappings (2026-10-10):
          on the desk Sound Mappings was a panel of this one knob.

          It is the headline ride — the first fader on every factory map and
          the one a hand is on through a chorus — and until now the only place
          it existed was the narrow-screen toolbar, which a desktop never
          draws. The panel that claims to hold every setting did not hold the
          most important one.
        */}
        <Slider
          label="Sound Drive"
          value={settings.audioImpact}
          min={0}
          max={1}
          step={0.01}
          icon={Activity}
          onChange={(v: number) => onUpdate({ audioImpact: v })}
          settingKey="audioImpact"
        />
        <Slider
          label="Sound Impact"
          disabled={!listens('sound') && !listens('bands') && !listens('hits') && !midi?.map.sound?.some(isMapping) && 'no patch reads the sound'}
          value={settings.soundImpact ?? 1}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ soundImpact: v })}
          settingKey="soundImpact"
        />
        <Slider
          label="Sensitivity"
          value={settings.sensitivity}
          min={0.1}
          max={3.0}
          step={0.1}
          onChange={(v: number) => onUpdate({ sensitivity: v })}
          settingKey="sensitivity"
        />
        <Slider
          label="Bass Boost"
          value={settings.bassBoost}
          min={0.25}
          max={5}
          step={0.1}
          onChange={(v: number) => onUpdate({ bassBoost: v })}
          settingKey="bassBoost"
        />

        {/* The beat, ahead of the microphone */}
        <Slider
          label="Beat Prediction"
          value={settings.beatPrediction ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ beatPrediction: v })}
          settingKey="beatPrediction"
        />
        <Slider
          label="Beat Lead"
          value={settings.beatLead ?? 0}
          min={0}
          max={250}
          step={5}
          onChange={(v: number) => onUpdate({ beatLead: v })}
          settingKey="beatLead"
        />
        <Info>
          A microphone hears late. Once the clock has locked onto the tempo, kicks fire from it, this many milliseconds ahead of the onset being heard; a breakdown or silence hands back to plain detection.
        </Info>

        {/* Somewhere to get the tempo from besides the microphone */}
        {onTap && (
          <div className="mb-1.5 mt-0 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-[13px] font-medium text-text">Tempo</span>
                <span className="font-mono text-[12px] text-dim" data-testid="tempo-readout">
                  {tempo?.source
                    ? `${tempo.bpm} bpm \u00b7 ${tempoSourceName(tempo.source)}`
                    : 'listening'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={60}
                  max={200}
                  step={1}
                  placeholder="bpm"
                  aria-label="Tempo in beats per minute"
                  data-testid="tempo-bpm"
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    const v = parseFloat((e.target as HTMLInputElement).value);
                    if (Number.isFinite(v)) onTempoBpm?.(v);
                  }}
                  onBlur={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) onTempoBpm?.(v);
                  }}
                  className="h-8 w-[72px] rounded-lg border border-white/10 bg-white/5 px-2.5 font-mono text-[12px] outline-none focus:border-accent-border"
                />
                <span className="text-[12px] text-dim">off the setlist</span>
              </div>
            </div>
            <div className="flex gap-1.5">
              <TapPad tempo={tempo} read={readTempo} onTap={onTap} />
              <button
                onClick={onTempoClear}
                disabled={!tempo?.source}
                data-testid="tempo-listen"
                title="Back to working the tempo out from what it can hear"
                className="min-h-9 flex-none rounded-lg border border-white/10 bg-white/5 px-3 text-[13px] font-medium transition-all hover:bg-white/10 disabled:cursor-not-allowed disabled:border-white/5 disabled:opacity-65"
              >
                Listen
              </button>
            </div>
            {hasOtherPrograms && (
              <OtherProgramsFold
                link={tempo?.link}
                audioSource={audioSource}
                dawStatus={dawStatus}
                oscOut={oscOut}
                searchQuery={searchQuery}
                alwaysOpen={isEmbed}
              >
                {/*
                  Ableton Link (PLAN.md 13.5-link): only where a show server is
                  there to join it (the Mac app, or `npm run show`), since a page
                  cannot. Off until switched on, and remembered once it is.
                */}
                {showLink && tempo?.link && onLink && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onLink(!tempo.link?.on)}
                      aria-pressed={tempo.link.on}
                      data-testid="tempo-link"
                      title="Follow the tempo and the bar of Live, Bitwig, Traktor or any app on this network that speaks Ableton Link"
                      className={`min-h-9 flex-none rounded-lg border px-3 text-[13px] font-medium transition-all ${tempo.link.on ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                    >
                      Link
                    </button>
                    <span className="text-[12px] text-dim" data-testid="tempo-link-says">{linkLine(tempo.link)}</span>
                    {/* Live's play and stop on the Sequence (13.5-link-transport): off until asked for. */}
                    {tempo.link.on && onLinkTransport && (
                      <button
                        onClick={() => onLinkTransport(!tempo.link?.follows)}
                        aria-pressed={!!tempo.link.follows}
                        data-testid="tempo-link-transport"
                        title="A stop in Live pauses the running Sequence, and Live's next play resumes it"
                        className={`ml-auto min-h-9 flex-none rounded-lg border px-3 text-[13px] font-medium transition-all ${tempo.link.follows ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                      >
                        Play/Stop
                      </button>
                    )}
                  </div>
                )}
                {/* DAW bridge (PLAN.md 13.7a, 13.7b-hostfirst): the plugin's status, instance switcher and ear switch when a show server or plugin is present. */}
                {showDaw && onAudioSource && (() => {
                  const dawLocked = !!(dawStatus?.locked || !canUseHomeFeature());
                  const instances = dawStatus?.instances ?? [];
                  const showSwitcher = !dawLocked && (instances.length > 1 || (!dawStatus?.on && instances.length > 0));
                  return (
                  <div className="flex flex-wrap items-center gap-2" data-testid="daw-bridge-row">
                    <button
                      onClick={() => onAudioSource(audioSource === 'daw' ? 'none' : 'daw')}
                      aria-pressed={audioSource === 'daw'}
                      disabled={dawLocked && audioSource !== 'daw'}
                      data-testid="daw-bridge-source"
                      title="Listen to the ChromaGlass Bridge plugin on a track in Logic or Ableton Live"
                      className={`min-h-9 flex-none rounded-lg border px-3 text-[13px] font-medium transition-all disabled:opacity-45 ${audioSource === 'daw' ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                    >
                      DAW
                    </button>
                    <span className="text-[12px] opacity-50" data-testid="daw-bridge-says">
                      {dawLocked
                        ? 'part of Home'
                        : dawStatus?.error
                          ? dawStatus.error
                          : dawStatus?.on
                            ? dawInstanceLabel(dawStatus, { fallback: 'plugin' })
                            : instances.length > 0
                              ? `${instances.length} waiting`
                              : 'waiting for the plugin on 127.0.0.1:9024'}
                    </span>
                    {showSwitcher && (
                      <select
                        value={dawStatus?.on ? (dawStatus.instance ?? '') : ''}
                        onChange={(e) => { if (e.target.value) followDawInstance(e.target.value); }}
                        aria-label="Followed DAW bridge instance"
                        data-testid="daw-bridge-instance"
                        className="min-h-9 max-w-full rounded-lg border border-white/10 bg-white/5 px-2 text-[12px] text-white outline-none hover:bg-white/10"
                      >
                        {!dawStatus?.on && <option value="" disabled>Switch to plugin…</option>}
                        {instances.map((inst) => (
                          <option key={inst.instance} value={inst.instance}>{dawInstanceLabel(inst)}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  );
                })()}
                {/* OSC out (PLAN.md 13.5-osc): offered, like Link, only where a show server is there to send it. */}
                {showOsc && oscOut && onOscOut && <OscOutRow oscOut={oscOut} onOscOut={onOscOut} />}
              </OtherProgramsFold>
            )}
            <Info>
              The beat clock works the tempo out from what it hears, which is the right answer on a clean feed from the desk and a hard one in a loud room. Three ways to tell it instead.
              {' '}<span className="text-white/70">MIDI clock</span> needs nothing set up: if the desk is sending it down the cable the faders are already on, the show locks to it{midiClocked ? ' \u2014 and it is arriving now' : ''}.
              {' '}<span className="text-white/70">Tap</span> sets the tempo *and* the bar, so tap on the downbeats and the plate is pressed on the downbeats; one tap on its own re-phases a tempo that is already running, which is how to get back on the bar after a fill.
              {' '}A <span className="text-white/70">typed number</span> sets the tempo and leaves the bar alone.
              {tempo?.link?.available && <>{' '}<span className="text-white/70">Link</span> follows the tempo and the bar of Live, Bitwig, Traktor or an iPad's AUM on the same network, with no cable, and wins over the others while a session is playing; its bar line is the plate's one from the first bar. <span className="text-white/70">Play/Stop</span> lets Live's stop pause a running Sequence and its next play resume it (off, a stop between two tracks changes nothing). Listen switches Link off.</>}
              {oscOut && <>{' '}<span className="text-white/70">OSC out</span> goes the other way: it sends the plate's colour, the sound's levels and each beat the plate presses on to a VJ app, so its effects follow the plate (every address: docs/osc.md).</>}
              {' '}Any of them overrides the microphone until <span className="text-white/70">Listen</span>; a MIDI clock that stops sending hands back by itself.
            </Info>
            {/*
              Timecode is not a tempo, so it is its own line rather than a
              fourth way of setting one. Shown only while a desk is sending:
              a readout that says nothing all evening is worse than no readout.
            */}
            {timecode && (
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2" data-testid="timecode-readout">
                <span className="text-[13px] font-medium text-text">Timecode</span>
                <span className="font-mono text-[13px] tabular-nums">{timecode}</span>
                <span className="text-[12px] text-dim">the sequence is following the desk</span>
              </div>
            )}
          </div>
        )}

        {/* Room calibration: toggle and live readout together in one compact card (kept open for `renders.mjs`). */}
        <div className="mb-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Toggle
                label="Auto Calibrate"
                on={settings.autoCalibrate !== false}
                onChange={v => onUpdate({ autoCalibrate: v })}
                title="Learn this room's noise floor and dynamics, and drive the visuals from where the music sits between them"
                testId="auto-calibrate-toggle"
              />
            </div>
            {settings.autoCalibrate !== false && (
              <button
                onClick={() => onRecalibrate?.()}
                className="shrink-0 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[12px] font-medium text-text-2 transition-colors hover:bg-white/10 hover:text-text"
              >
                Recalibrate room
              </button>
            )}
          </div>
          {settings.autoCalibrate !== false && (
            <div className="mt-1" data-testid="room-readout">
              {earView ? <RoomReadout view={earView} /> : <span className="text-[12px] text-dim">Waiting for audio</span>}
            </div>
          )}
        </div>

        {/* Song detection: the master switch for everything that follows a song. It kept its name when automatic song identification was retired (2026-11-27, archive/song-id/): a song is named by hand now, and this still turns following it on and off. */}
        {onSongDetection && (
          <div className="mb-1.5 mt-0 flex items-center justify-between gap-3" data-testid="song-detection">
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-text">Song Detection</div>
              <div className="text-[12px] leading-snug text-muted">Follow the song playing once it is named (the Track panel's tag, Listen's Name it), so set items, song shows and looks made for a song go up on their own.</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!!songDetection}
              onClick={() => onSongDetection(!songDetection)}
              className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md p-1"
              title={songDetection ? 'On: the song named is followed' : 'Off: nothing is followed'}
              data-testid="song-detection-toggle"
            >
              <SwitchPill on={!!songDetection} />
            </button>
          </div>
        )}

        {/* Set up once: input delay compensation and new-song switching behavior, folded in the sheet and open on a desk panel. */}
        <SetupFold summary={setupSummary} searchQuery={searchQuery} alwaysOpen={isEmbed}>
          <Slider
            label="Input Delay"
            value={settings.inputDelay ?? 0}
            min={0}
            max={80}
            step={5}
            onChange={(v: number) => onUpdate({ inputDelay: v })}
            settingKey="inputDelay"
          />
          <Info>
            Lands every pad hit, and every controller and phone gesture, this many milliseconds after it began, timed from a MIDI controller's own clock. The mouse on this screen is not delayed. A steady lag the hands learn, in place of a shorter one that wobbles by a frame; 0 lands it on arrival.
          </Info>

          {/* A new song, a new look */}
          <div className="mb-2 mt-1 flex flex-col gap-2">
            <div className="text-[13px] font-medium text-text">On a New Song</div>
            <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="On a New Song">
              {([['off', 'Keep'], ['preset', 'New look'], ['random', 'Random look']] as const).map(([mode, label]) => (
                <button
                  role="radio"
                  aria-checked={newSongMode === mode}
                  key={mode}
                  onClick={() => onUpdate({ onNewSong: mode })}
                  className={`py-1.5 rounded-lg text-[13px] font-medium border transition-all ${
                    newSongMode === mode ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                  title={mode === 'off' ? 'Keep the look across songs' : mode === 'preset' ? 'Switch to another preset when a new song starts' : 'Roll a random look when a new song starts'}
                  data-testid={`new-song-${mode}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Info>
              A new song is heard as the last one falling away into the next, even a half-second gap, or named by song recognition when one song crossfades into another. The new look comes in on a beat: quickly after a gap, slowly under a crossfade. The sequencer keeps control while it is running.
            </Info>
          </div>
          {/* Shuffle (PLAN 14z-8): the modes and the note are ShuffleControls'; the dial is drawn here, where `npm run panel` reads this sheet's ranges. */}
          <ShuffleControls settings={settings} onUpdate={onUpdate}>
            <Slider
              label="Shuffle Every"
              value={settings.lookShuffleEvery ?? 60}
              min={10}
              max={600}
              step={5}
              onChange={(v: number) => onUpdate({ lookShuffleEvery: v })}
              disabled={settingDisabledReason('lookShuffleEvery', settings)}
              settingKey="lookShuffleEvery"
            />
          </ShuffleControls>
        </SetupFold>

        {/* What each band of the sound moves: Sound Mappings, as was. */}
        <span className="mb-1.5 mt-1 block text-[12px] font-medium uppercase tracking-wide text-dim">What the sound moves</span>
        {/*
          The selects below are the coarse wiring: which reading the look's
          music cords take (PLAN 38v-1, lib/musicCords.ts). Velocity is what
          the Press cord reads, density the pulse's pour and heat, colour the
          Bottle cord that picks which dye pours. They were read by the
          frame loop's own hands until those became cords; now each select
          rewires its cords, which are on the patch bay with every other, and
          "none" leaves them plugged in reading nothing. Sound Impact, the
          master over every sound cord, sits with the patch bay under Patches;
          Sound Drive, above, is the master over these.

          Rotation was a fourth select here, the same `audioMappings.rotation`
          as Plate Spin's "Driven by": two drawings of one route, the one here
          with no word of what it turned (PLAN 35c-5). It lives with the motor
          it adds to, and this list says where.
        */}
        <div className="mb-2 flex flex-col gap-1.5">
          {['velocity', 'density', 'color'].map((param) => (
            <div key={param} className="flex items-center justify-between gap-3">
              <span className="min-w-0 text-[13px] font-medium text-text">{param} <span className="text-dim font-normal">({ROUTE_NAMES[param as MusicRoute]})</span></span>
              <select
                value={musicRouteOf(settings.sceneMappings, param as MusicRoute)}
                data-testid={`sound-route-${param}`}
                onChange={(e) => onUpdate({
                  audioMappings: {
                    ...settings.audioMappings,
                    [param]: e.target.value
                  },
                  sceneMappings: withMusicRoute(settings, param as MusicRoute, e.target.value as AudioFeature, null),
                })}
                className="h-8 w-36 shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[12px] outline-none transition-all focus:border-white/30"
              >
                {['none', 'volume', 'bass', 'mid', 'treble', 'energy', 'timbre', 'complexity'].map((feature) => (
                  <option key={feature} value={feature} className="bg-gray-900">
                    {feature}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <p className="mb-1 text-[12px] leading-snug text-dim">
          Turning the plates with the music is in {goTo('spin', 'sound')}. Any sound feature onto any other control is a patch, in {goTo('patches', 'sound')}.
        </p>
      </section>
      )}
    </>
  );
};
