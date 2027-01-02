import { Zap, Layers, Projector, Image, Shapes } from 'lucide-react';
import { BlendMode, LedMode, SimResolution } from '../../types';
import { groupOf } from '../../lib/settingsMap';
import { Info } from '../Info';
import { MappingPanel, OutputPanel } from '../OutputPanel';
import { SwitchPill, Toggle, LIT } from '../ui';
import { LightsOutRow } from '../ui/LightsOutRow';
import { readEngineStatus } from '../../lib/readout';
import { isProLicenseUnlocked } from '../../lib/platform';
import { isFreeTierGated, isTierGatingEnforced } from '../../lib/tierGates';
import { TierLockBanner } from '../TierLock';
import { Slider, PinChips } from './controls';
import { GpuPassReadout } from './GpuPassReadout';
import { askLogoReveal, LOGO_REVEAL_BEATS } from '../../lib/logoReveal';
import { showShowWarning } from '../../lib/showWarning';
import { closeWallWindow, openWallWindow, useProjectorNow } from '../../app/projectorNow';
import { SavedLogoShelf } from './SavedLogoShelf';
import type { SectionCtx } from './props';

/*
  Stage: the room and the machine. The wall, the mapping, the logo and titles, the
  simulation and the plates and the LED. The Stage sheet draws only these.

  Each section is the markup that sat inline in `SettingsPanel`'s `sections` tree,
  moved verbatim (PLAN 19ai-9): its `{keep(id) && (<section ...>)}` is unchanged, so
  a desk panel, the Stage sheet and the full sheet draw it exactly as before, and
  it takes the panel's props and locals as one object (`SectionCtx`, in
  `props.ts`), destructuring only the names its markup reads. `npm run panel`
  reads this file with the panel (`scripts/settingsSource.mjs`).
*/
export const ProjectorsSection = ({ c }: { c: SectionCtx }) => {
  const {
    projectorMode, onProjectorMode, projectorName, wall, wakeLock,
    focusSection, phone, keep, shown, CARD, GRID, TITLE,
  } = c;
  const { output, onOutput, onOutputReset, wallTest, onWallTest } = wall ?? {};
  const projNow = useProjectorNow();
  const casting = !!projNow.cast?.casting;
  return (
    <>

      {/*
        Wall

        The id is still `projectors`, which is what the Wall dot and every
        deep link open. The section is only the wall now: where the picture
        goes and what shape it arrives in, set once at load-in. The look
        effects that shared it are under Lamp & Light, and the film projector
        is an input of its own.
      */}
      {keep('projectors') && (
      <section id="settings-projectors" className={`${CARD} ${shown('projectors') ? GRID : 'hidden'} ${focusSection === 'projectors' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('projectors')} data-section="projectors">
        <h3 className={TITLE}>
          <Projector size={12} /> Wall
        </h3>
        {!phone && (
          <div className="mb-4 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => { openWallWindow(); }}
              data-testid="wall-open-window"
              className="flex-1 rounded-lg border border-accent-border bg-accent-soft px-3 py-1.5 text-[13px] font-medium text-accent transition-all hover:bg-accent/25"
            >
              {casting ? 'Bring wall window forward' : 'Open wall window (⌘⏎)'}
            </button>
            {casting && (
              <button
                type="button"
                onClick={() => { closeWallWindow(); }}
                data-testid="wall-close-window"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[13px] font-medium text-white/80 transition-all hover:bg-white/10"
              >
                Close
              </button>
            )}
          </div>
        )}
        {onProjectorMode && (
          <div className="flex flex-col gap-2 mb-5">
            <div className="text-[13px] font-medium text-text">Second Screen</div>
            <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Second Screen">
              {([['ask', 'Ask'], ['auto', 'Automatic'], ['off', 'Off']] as const).map(([m, label]) => (
                <button
                  role="radio"
                  aria-checked={projectorMode === m}
                  key={m}
                  onClick={() => onProjectorMode(m)}
                  className={`py-1.5 rounded-lg text-[13px] font-medium border transition-all ${projectorMode === m ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'}`}
                  data-testid={`projector-mode-${m}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Info>
              A projector on HDMI is a second screen. <span className="text-white/70">Ask</span> offers to send the show there; <span className="text-white/70">Automatic</span> sends it the moment the projector is connected, on your next click or key press (the browser needs one), fullscreen with nothing but the plate on it, and the laptop keeps the controls.{projectorName ? ` Connected now: ${projectorName}.` : ' Chrome asks once for permission to see your screens.'}
            </Info>
          </div>
        )}
        {output && onOutput && onOutputReset && (
          <OutputPanel output={output} onChange={onOutput} onReset={onOutputReset} wakeLock={wakeLock} test={wallTest} onTest={onWallTest} />
        )}
        <LightsOutRow touch={phone} testId={phone ? 'phone-lights-out' : 'lights-out'} />
      </section>
      )}
    </>
  );
};

export const MappingSection = ({ c }: { c: SectionCtx }) => {
  const { wall, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  const { output, onOutput } = wall ?? {};
  return (
    <>

      {/* Mapping Section */}
      {keep('mapping') && (
      <section id="settings-mapping" className={`${CARD} ${shown('mapping') ? GRID : 'hidden'} ${focusSection === 'mapping' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('mapping')} data-section="mapping">
        <h3 className={TITLE}>
          <Shapes size={12} /> Mapping
        </h3>
        {output && onOutput && <MappingPanel output={output} onChange={onOutput} />}
      </section>
      )}
    </>
  );
};

export const MarkSection = ({ c }: { c: SectionCtx }) => {
  const {
    settings, onUpdate, markLoaded, onMarkFile, onMarkClear, focusSection, markInputRef, keep,
    shown, CARD, GRID, TITLE,
  } = c;
  return (
    <>

      {/* Simulation Section */}
      {/*
        Logo & Titles

        The one thing on the wall that is not the plate. `injectImage` already
        existed and pours a picture into the liquid as dye, which is the lovely
        thing to do with an image and the wrong thing to do with the mark of
        whoever is paying for the room: it dissolves in about four seconds.
        This one sits over the top and stays put for three hours.
      */}
      {keep('mark') && (
      <section id="settings-mark" className={`${CARD} ${shown('mark') ? GRID : 'hidden'} ${focusSection === 'mark' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('mark')} data-section="mark">
        <h3 className={TITLE}>
          <Image size={12} /> Logo &amp; Titles
        </h3>
        {isFreeTierGated() ? (
          <div className="mb-5 flex flex-col gap-2.5">
            <TierLockBanner
              feature="custom-logo"
              summary="On the free site, the logo layer displays the ChromaGlass mark. Unlocked by ChromaGlass Home or Pro to load your own band mark or SVG."
              dataAttrs={{
                'data-cg-free-logo-mark': 'ChromaGlass',
                'data-cg-app-tile': 'custom-logo',
              }}
            />
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="80" viewBox="0 0 420 80"><text x="210" y="52" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="38" font-weight="600" letter-spacing="2">ChromaGlass</text></svg>`;
                  onMarkFile?.(new File([svg], 'chromaglass-mark.svg', { type: 'image/svg+xml' }));
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-2 py-2 text-[13px] font-medium hover:bg-white/10"
                data-testid="mark-load"
              >
                <Image size={13} /> {markLoaded ? 'ChromaGlass mark active' : 'Show ChromaGlass mark'}
              </button>
              <button
                onClick={() => onMarkClear?.()}
                disabled={!markLoaded}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[13px] font-medium hover:bg-white/10 disabled:opacity-65"
                data-testid="mark-clear"
              >
                Take it off
              </button>
            </div>
          </div>
        ) : (
          <>
          <div className="flex gap-2 mb-3">
            <input
              ref={markInputRef}
              id="mark-file"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onMarkFile?.(f); e.target.value = ''; }}
            />
            <button
              onClick={() => markInputRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-2 py-2 text-[13px] font-medium hover:bg-white/10"
              title="A PNG with transparency sits on the plate; uploaded logos are automatically added to Saved Logos below"
              data-testid="mark-load"
            >
              <Image size={13} /> {markLoaded ? 'Add / Replace' : 'Add / Load logo'}
            </button>
            <button
              onClick={() => onMarkClear?.()}
              disabled={!markLoaded}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[13px] font-medium hover:bg-white/10 disabled:opacity-65"
              data-testid="mark-clear"
            >
              Take it off
            </button>
          </div>
          <SavedLogoShelf markLoaded={!!markLoaded} onSelectFile={onMarkFile} />
          </>
        )}
        <Slider label="Logo Opacity" value={settings.markMix ?? 1} min={0} max={1} step={0.01}
          onChange={(v: number) => onUpdate({ markMix: v })} settingKey="markMix" />
        <Slider label="Logo Size" value={settings.markScale ?? 0.22} min={0.03} max={1} step={0.01}
          onChange={(v: number) => onUpdate({ markScale: v })} settingKey="markScale" />
        <Slider label="Logo Across" value={settings.markX ?? 0.5} min={0} max={1} step={0.005}
          onChange={(v: number) => onUpdate({ markX: v })} settingKey="markX" />
        <Slider label="Logo Up" value={settings.markY ?? 0.12} min={0} max={1} step={0.005}
          onChange={(v: number) => onUpdate({ markY: v })} settingKey="markY" />
        <Info>
          Laid over the finished frame, so it reaches the projector window, a cast to another screen, a recording and
          another machine capturing this one — not just the laptop's own screen. A PNG with transparency is what you
          want; the plate shows through wherever the file is transparent. It sits under nothing, including the house
          dimmer, so a blackout leaves the mark on the wall. Its own opacity is the control for taking it off.
        </Info>
        {/*
          The song's title (PLAN 37x-10, 37x-10j): when the ear names a new
          song, its credit goes up as the corner caption. Here beside the logo
          because both are what the wall says about the show, and in Play's
          Live Show set by the phone's Title switch too. It could be poured as
          ink instead, with its colour, size, height and sweep here, until the
          owner shelved the ink on 2026-11-12 (37x-10m: "this poured option
          never really worked"). Those settings stay in the settings, unread
          by any title, and their controls are gone: a dial that changes
          nothing on the plate is a dial a performer turns mid-set for no
          reason. The logo melt below still pours through the ink (37x-11).
        */}
        <div className="mt-5 flex flex-col gap-3 border-t border-white/[0.07] pt-4" data-testid="ink-title">
          <Toggle label="Song titles" on={!!settings.inkTitle} onChange={(v) => onUpdate({ inkTitle: v })} testId="ink-title-switch"
            title="When a new song is named, its artist, title and album go up in the bottom-left corner for seven seconds, on the screen and in the live stream" />
          <Info>
            The caption is the card a music channel put over a video in the early 1980s: white letters low in the left
            corner, the artist, the song in quotes, the album and the label, up for seven seconds and gone. It is laid over
            the picture, on this screen and burned into the live stream; the plate under it is untouched.
          </Info>
          {/* The logo melted at the start of a film (PLAN 37x-11, lib/logoMelt.ts): the same ink and rinse as a title. */}
          <Toggle label="Logo melt" on={!!settings.logoMelt} onChange={(v) => onUpdate({ logoMelt: v })} testId="logo-melt-switch"
            title="When the Live Show goes on air, a recording starts or a song film renders, the ChromaGlass logo is poured big across the plate as ink, then melts into the show" />
          {/*
            The Logo Reveal (PLAN 37x-12, lib/logoReveal.ts): the mark loaded above,
            poured into the plate as thick ink, held for Logo hold's beats, let go on
            the next kick by rods drawn through it. The same press as the phone's, a MIDI pad's
            (Reveal Logo) and a song show's Reveal the logo.
          */}
          <button
            type="button"
            onClick={() => askLogoReveal()}
            disabled={!markLoaded}
            data-testid="logo-reveal"
            title={!markLoaded ? 'Load a logo above first' : settings.logoRevealKeep
              ? 'Pour the logo into the liquid and hold it until the next look starts, which sweeps it away'
              : 'Pour the logo into the liquid, hold it for the beats below, then let the flow carry it away on the next kick'}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[13px] font-medium text-text-2 hover:bg-white/10 disabled:opacity-65"
          >
            Reveal logo
          </button>
          <Slider
            label="Logo hold"
            value={settings.logoRevealBeats ?? LOGO_REVEAL_BEATS}
            min={1}
            max={32}
            step={1}
            onChange={(v: number) => onUpdate({ logoRevealBeats: v })}
            settingKey="logoRevealBeats"
          />
          {/*
            Logo keep (PLAN 37x-12d): the reveal held with no count until the next look
            starts (a Go, or the sequencer moving on), for the gap between songs, which
            has no tempo and no length. A switch, so MIDI does not learn it.
          */}
          <Toggle label="Logo keep" on={!!settings.logoRevealKeep} onChange={(v) => onUpdate({ logoRevealKeep: v })} testId="logo-reveal-keep-switch"
            title="Reveal logo holds the logo until the next look starts, and the change of look sweeps it away; off, it is held for Logo hold's beats" />
          {/* The photosensitivity warning at a show's start (PLAN 14r-7, lib/showWarning.ts): on the same two edges as the logo. */}
          <Toggle label="Show warning" on={settings.showWarning !== false} onChange={(v) => onUpdate({ showWarning: v })} testId="show-warning-switch"
            title="When the Live Show goes on air or a recording starts, a photosensitivity warning goes up across the top of the picture for nine seconds, on the screen and in the stream" />
          {/* Putting the warning up on demand (PLAN 14r-8): works whatever Show warning says. */}
          <button
            type="button"
            onClick={() => showShowWarning()}
            data-testid="show-warning-now"
            title="Put the photosensitivity warning across the top of the picture for nine seconds now, on the screen, the projector and the stream"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[13px] font-medium text-text-2 hover:bg-white/10"
          >
            Warn
          </button>
        </div>
      </section>
      )}
    </>
  );
};

export const SimulationSection = ({ c }: { c: SectionCtx }) => {
  const {
    settings, onUpdate, engineStatus, focusSection, live, showFrameSplit, keep, shown, CARD, GRID,
    TITLE, phone,
  } = c;
  /*
    The 1024² grid (QA-33b-6). It solves four times the cells of 512², every
    pass of the step four times the work, so it is the grid for a render or a
    still setup, not for holding 60 frames a second live: the owner found it
    offered on the phone with nothing saying what it costs. A phone's GPU
    cannot hold it at all, so the phone layout leaves it out of the list,
    unless it is already the saved grid (a look saved on the laptop), when it
    stays in the list, shown as chosen and greyed, so the menu never claims a
    grid that is not the one asked for. No millisecond figures here: they
    move with every speed PR and the machine, and the readout above (on a
    `?debug` visit) gives the live ones.
  */
  const grid = settings.simResolution ?? 'auto';
  const gridLocked = isTierGatingEnforced() && !isProLicenseUnlocked();
  return (
    <>

      {keep('simulation') && (
      <section id="settings-simulation" className={`${CARD} ${shown('simulation') ? GRID : 'hidden'} ${focusSection === 'simulation' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('simulation')} data-section="simulation">
        <h3 className={TITLE}>
          <Zap size={12} /> Simulation
        </h3>
        <div className="flex flex-col gap-2 mb-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-text">Fluid Grid</span>
            {engineStatus && (() => {
              const info = readEngineStatus(live ?? engineStatus);
              return (
                <span className={`text-[12px] font-mono ${info.tone === 'warn' ? 'text-amber-300/80 opacity-90' : 'opacity-60'}`} title={info.tooltip} data-testid="stage-engine-status">
                  {info.text}
                </span>
              );
            })()}
          </div>
          {/*
            Where a frame actually goes, on a `?debug` visit. Cost that does
            not fall when the grid falls is not the grid's cost, and that is
            the whole question a grid sweep is trying to answer — so put both
            halves next to the control that changes the grid, rather than
            behind a console command typed once per reading.

            `solver` is the CPU time to submit one step across every layer,
            not the GPU time to run it, which the governor now reads from
            timestamp queries instead.
          */}
          {showFrameSplit && engineStatus && (
            <div className="text-[12px] font-mono text-dim leading-relaxed">
              solver {(live ?? engineStatus).simMs.toFixed(1)} ms/step
              {' · '}other {(live ?? engineStatus).otherMs.toFixed(1)} ms/frame
              {' · '}{Math.round((live ?? engineStatus).stepsPerSec)} of {Math.round((live ?? engineStatus).stepRate || 60)} steps/s
            </div>
          )}
          {showFrameSplit && engineStatus && <GpuPassReadout passes={(live ?? engineStatus).gpuPasses} />}
          <select
            value={String(grid)}
            onChange={(e) => {
              const v = e.target.value;
              if (v === '1024' && (phone || gridLocked)) return;
              onUpdate({ simResolution: (v === 'auto' ? v : Number(v)) as SimResolution });
            }}
            className="bg-white/10 border border-white/20 rounded px-2 py-1 text-sm focus:outline-none focus:border-white/50"
            title="Grid the fluid is solved on. Finer grids resolve thinner filaments and real cell structure; Auto leaves the choice to the governor, which measures the GPU's own frame cost."
          >
            <option value="auto">Auto</option>
            <option value="256">GPU · 256² (light)</option>
            <option value="384">GPU · 384²</option>
            <option value="512">GPU · 512²</option>
            <option value="768">GPU · 768² (heavy)</option>
            {(!phone || grid === 1024) && (
              <option value="1024" disabled={phone || gridLocked}>{phone ? 'GPU · 1024² (not on a phone)' : 'GPU · 1024² (Pro · 4× the cells, slow live)'}</option>
            )}
          </select>
          {!phone && grid === 1024 && (
            <p className="text-[12px] leading-snug text-amber-300/90" data-testid="sim-1024-cost">
              1024² solves four times the cells of 512². Use Auto or 512² for a live show at 60 fps; keep 1024² for song renders and still setups.
            </p>
          )}
          <Info>
            Finer grids let the physics form the filaments and cells itself instead of the closeup synthesising them.
            Auto measures the frame rate and picks the largest grid this machine holds at 60 fps
            {engineStatus?.governed && engineStatus.steppedDown ? ' — it has stepped down on this machine.' : '.'}
            {phone
              ? ' 1024² is left out on a phone, whose GPU cannot hold it live.'
              : ' 1024² solves four times the cells of 512²: it is for song renders and still setups more than a live show at 60 fps.'}
            {engineStatus && ` Running ${engineStatus.tier === 'hosted' ? 'from the web' : engineStatus.tier === 'native' ? 'natively' : 'locally'}; ${engineStatus.gpu === 'software' ? 'software GL' : `${engineStatus.gpu} GPU`}.`}
          </Info>
          {!phone && ((engineStatus?.governed && engineStatus.steppedDown) || engineStatus?.gpuUnavailable) && !isProLicenseUnlocked() && (
            <TierLockBanner
              feature="grid-1024"
              className="mt-1"
              dataAttrs={{ 'data-cg-grid-upgrade-pro': '' }}
            />
          )}
        </div>
      </section>
      )}
    </>
  );
};

export const LayersSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, backLook, focusSection, blendModes, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>

      {/* Mixer Section */}
      {keep('layers') && (
      <section id="settings-layers" className={`${CARD} ${shown('layers') ? GRID : 'hidden'} ${focusSection === 'layers' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('layers')} data-section="layers">
        <h3 className={TITLE}>
          <Layers size={12} /> Plates &amp; LED
        </h3>
        <Slider
          label="Layers"
          value={settings.layerCount}
          min={1}
          max={2}
          step={1}
          onChange={(v: number) => onUpdate({ layerCount: Math.round(v) })}
          settingKey="layerCount"
        />
        {/* The look's own count, which a back plate with a look of its own
            (PLAN.md §16a) keeps at two on the stage whatever it says, so the
            slider at 1 with two plates showing is explained, not a fault. */}
        {backLook && (settings.layerCount ?? 1) < 2 && (
          <p className="col-span-full text-[12px] text-dim" data-testid="settings-back-plate-on">
            The back plate is on {backLook}, so it stays on the stage until it follows the front again.
          </p>
        )}
        <div className="mb-4 mt-4">
          <Toggle
            label="LED Platform"
            on={!!settings.ledPlatform}
            onChange={v => onUpdate({ ledPlatform: v })}
            testId="led-platform-toggle"
          />
        </div>
        {settings.ledPlatform && (
          <div className="flex flex-col gap-4 mb-4">
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-text">LED Mode</span>
              <select
                value={settings.ledMode}
                onChange={(e) => onUpdate({ ledMode: e.target.value as LedMode })}
                className="bg-white/10 border border-white/20 rounded px-2 py-1 text-sm focus:outline-none focus:border-white/50"
              >
                <option value="single">Single Color</option>
                <option value="rainbow">Rainbow Wheel</option>
                <option value="ocean">Ocean Depths</option>
                <option value="fire">Fire Pit</option>
                <option value="cyberpunk">Cyberpunk</option>
              </select>
            </div>
            
            {settings.ledMode === 'single' && (
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-text">LED Color</span>
                <input
                  type="color"
                  value={settings.ledColor}
                  onChange={(e) => onUpdate({ ledColor: e.target.value })}
                  className="w-full h-8 rounded cursor-pointer bg-transparent border-none p-0"
                />
              </div>
            )}
            
            <Slider
              label="LED Rotation Speed"
              value={settings.ledSpeed}
              min={0}
              max={2.0}
              step={0.05}
              onChange={(v: number) => onUpdate({ ledSpeed: v })}
          settingKey="ledSpeed"
        />
          </div>
        )}
        <Slider
          label="Center Gravity (Concave)"
          value={settings.centerGravity}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ centerGravity: v })}
          settingKey="centerGravity"
        />
        <Slider
          label="Comet Flow"
          value={settings.cometSpeed}
          min={0}
          max={2.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ cometSpeed: v })}
          settingKey="cometSpeed"
        />
        {(settings.cometSpeed ?? 0) > 0 && (
          <div className="pl-4 border-l-2 border-white/10 ml-2">
            <Slider
              label="Flow Direction"
              value={settings.cometAngle}
              min={0}
              max={360}
              step={5}
              onChange={(v: number) => onUpdate({ cometAngle: v })}
              settingKey="cometAngle"
            />
          </div>
        )}
        <Slider
          label="Gooey Blending"
          value={settings.gooeyEffect}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ gooeyEffect: v })}
          settingKey="gooeyEffect"
        />
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-text">Blend Mode</span>
          <select
            value={settings.blendMode}
            onChange={(e) => onUpdate({ blendMode: e.target.value as BlendMode })}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-[12px] focus:outline-none focus:border-white/30 transition-all"
          >
            {blendModes.map((mode) => (
              <option key={mode} value={mode} className="bg-gray-900">
                {mode}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-between mt-4">
          <span className="text-[13px] font-medium text-text">Two Projectors</span>
          <div className="flex items-center gap-2">
            <PinChips settingKey="twoProjectors" />
            <button
              type="button"
              role="switch"
              aria-checked={settings.twoProjectors > 0.5}
              aria-label="Two Projectors"
              onClick={() => onUpdate({ twoProjectors: settings.twoProjectors > 0.5 ? 0 : 1 })}
              className="flex h-8 w-11 shrink-0 items-center justify-center rounded-md p-1"
              data-testid="two-projectors-toggle"
            >
              <SwitchPill on={settings.twoProjectors > 0.5} />
            </button>
          </div>
        </div>
      </section>
      )}
    </>
  );
};
