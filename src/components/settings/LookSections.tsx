import { useEffect, useState } from 'react';
import { Palette, Microscope, Film, Clapperboard, Lightbulb, Aperture } from 'lucide-react';
import { VisualizerSettings } from '../../types';
import { groupOf } from '../../lib/settingsMap';
import { settingDisabledReason } from '../../lib/settingGate';
import { physicalLight } from '../../lib/lightModel';
import { RAY_LAMP_DEFAULT, raysLamp, raysTier } from '../../lib/rays';
import { metalProjectorState, metalRaysAvailable, subscribeMetalProjector } from '../../lib/metalProjector';
import { Info } from '../Info';
import { Segmented, LIT, Toggle } from '../ui';
import { Slider, PinChips } from './controls';
import { LENS_TYPE_OPTIONS, lensTypeIndex } from '../../lib/lensUi';
import { decodeOwnLens } from '../../lib/lensFile';
import { LensDesigner } from '../LensDesigner';
import { macroZoomForScale, plateScaleOf, scaleZoomOf, withPlateScale } from '../../lib/plateScale';
import type { PlateScale } from '../../types';
import type { SectionCtx } from './props';

/*
  Look: what the light does to the picture. The look, the show, the lens, the film
  stock, the lamp and the macro closeup.

  Each section is the markup that sat inline in `SettingsPanel`'s `sections` tree,
  moved verbatim (PLAN 19ai-9): its `{keep(id) && (<section ...>)}` is unchanged, so
  a desk panel, the Stage sheet and the full sheet draw it exactly as before, and
  it takes the panel's props and locals as one object (`SectionCtx`, in
  `props.ts`), destructuring only the names its markup reads. `npm run panel`
  reads this file with the panel (`scripts/settingsSource.mjs`).
*/
export const LookSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, backLook, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>

      {/* Light Show Look Section */}
      {keep('look') && (
      <section id="settings-look" className={`${CARD} ${shown('look') ? GRID : 'hidden'} ${focusSection === 'look' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('look')} data-section="look">
        <h3 className={TITLE}>
          <Palette size={12} /> Light Show Look
        </h3>
        <Slider
          label="Turbulence Scale"
          value={settings.turbulenceScale}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ turbulenceScale: v })}
          settingKey="turbulenceScale"
        />
        <Slider
          label="Turbulence Detail"
          value={settings.turbulenceDetail}
          min={1}
          max={4}
          step={1}
          onChange={(v: number) => onUpdate({ turbulenceDetail: Math.round(v) })}
          settingKey="turbulenceDetail"
        />
        <Slider
          label="Sharpness"
          value={settings.sharpness ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ sharpness: v })}
          settingKey="sharpness"
        />
        {/*
          Dye carried by particles (H1). The grid keeps the body of colour and
          these add the structure a grid cannot hold, so it reads as detail
          appearing rather than as a different plate — and at 0 the solver
          allocates none of them, which is where every look made before this
          sits.
        */}
        <Slider
          label="Dye Particles"
          value={settings.particles ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ particles: v })}
          settingKey="particles"
        />
        <Slider
          label="Particle Colour"
          disabled={settingDisabledReason('particleMix', settings)}
          value={settings.particleMix ?? 0.6}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ particleMix: v })}
          settingKey="particleMix"
        />
        <Slider
          label="Granulation"
          value={settings.granulation ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ granulation: v })}
          settingKey="granulation"
        />
        {/* "Fineness", not "Size": the number is grain cells across the
            plate, so up is finer grain, not bigger. */}
        <Slider
          label="Grain Fineness"
          disabled={settingDisabledReason('grainScale', settings)}
          value={settings.grainScale ?? 320}
          min={20}
          max={1200}
          step={20}
          onChange={(v: number) => onUpdate({ grainScale: v })}
          settingKey="grainScale"
        />
        <Slider
          label="Dye Budget"
          value={settings.dyeBudget ?? 0.85}
          min={0.1}
          max={1.2}
          step={0.05}
          onChange={(v: number) => onUpdate({ dyeBudget: v })}
          settingKey="dyeBudget"
        />
        <Slider
          label="Edge Relief"
          value={settings.edgeRelief ?? 0.4}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ edgeRelief: v })}
          settingKey="edgeRelief"
        />
        <Slider
          label="Crisp Edges"
          value={settings.crispEdges ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ crispEdges: v })}
          settingKey="crispEdges"
        />
        <Slider
          label="Projector Focus"
          value={settings.projectorFocus ?? 0.5}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ projectorFocus: v })}
          settingKey="projectorFocus"
        />
        <Slider
          label="Dye Index Boost"
          value={settings.dyeIndexBoost ?? 1}
          min={1}
          max={4000}
          step={1}
          onChange={(v: number) => onUpdate({ dyeIndexBoost: v })}
          settingKey="dyeIndexBoost"
        />
        <Slider
          label="Lacing"
          value={settings.lacing ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ lacing: v })}
          settingKey="lacing"
        />
        <Slider
          label="Bubbles"
          value={settings.bubbles ?? 0.5}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbles: v })}
          settingKey="bubbles"
        />
        {/*
          How fast that air dissolves (PLAN 38b-2). Beside Bubbles because
          with no clock a look's bubbles leave only by the rim, a merge or
          this, so it is how fast the plate turns its air over.
        */}
        <Slider
          label="Bubble Melt"
          value={settings.bubbleMelt ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ bubbleMelt: v })}
          settingKey="bubbleMelt"
        />
        <Slider
          label="Frame Sway"
          value={settings.frameSway ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ frameSway: v })}
          settingKey="frameSway"
        />
        <Slider
          label="Layer Scale Variety"
          disabled={settingDisabledReason('layerScaleVariety', settings, { backLook: !!backLook })}
          value={settings.layerScaleVariety ?? 0.5}
          min={0}
          max={2}
          step={0.05}
          onChange={(v: number) => onUpdate({ layerScaleVariety: v })}
          settingKey="layerScaleVariety"
        />
        <Slider
          label="Boundary Glow"
          disabled={settingDisabledReason('boundaryContrast', settings, { backLook: !!backLook })}
          value={settings.boundaryContrast}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ boundaryContrast: v })}
          settingKey="boundaryContrast"
        />
        <Slider
          label="Saturation"
          value={settings.saturationBoost}
          min={0}
          max={3}
          step={0.05}
          onChange={(v: number) => onUpdate({ saturationBoost: v })}
          settingKey="saturationBoost"
        />
        {/* How solid the colour reads: a tint the light shows through, or a body of colour. */}
        <Slider
          label="Colour Body"
          value={settings.colourBody ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ colourBody: v })}
          settingKey="colourBody"
        />
        {/* The plate printed as a comic: flat inks, black outlines, the tints in even dots. The Roy look's own control. */}
        <Slider
          label="Ben-Day Dots"
          value={settings.benDay ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ benDay: v })}
          settingKey="benDay"
        />
        <Slider
          label="Glossiness"
          value={settings.glossiness}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ glossiness: v })}
          settingKey="glossiness"
        />
        <Slider
          label="Post Blur"
          disabled={settingDisabledReason('postBlurRadius', settings)}
          value={settings.postBlurRadius}
          min={0}
          max={1.5}
          step={0.05}
          onChange={(v: number) => onUpdate({ postBlurRadius: v })}
          settingKey="postBlurRadius"
        />
      </section>
      )}
    </>
  );
};

export const ShowSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, backLook, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>

      {/* Show Section */}
      {keep('show') && (
      <section id="settings-show" className={`${CARD} ${shown('show') ? GRID : 'hidden'} ${focusSection === 'show' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('show')} data-section="show">
        <h3 className={TITLE}>
          <Clapperboard size={12} /> Show
        </h3>
        <Info>
          How the show moves over minutes, not seconds: the set walking its hues, the rhythm plate pressed on the kick, a slow loop behind the live plate, and the round dish and spread of the projected clock faces. The Show Sequencer scripts these over a song.
        </Info>
        <Slider
          label="Hue Journey"
          value={settings.hueJourney ?? 0}
          min={0}
          max={30}
          step={0.5}
          onChange={(v: number) => onUpdate({ hueJourney: v })}
          settingKey="hueJourney"
        />
        <Slider
          label="Kick Bloom"
          value={settings.kickBloom ?? 1}
          min={0}
          max={4}
          step={0.05}
          onChange={(v: number) => onUpdate({ kickBloom: v })}
          settingKey="kickBloom"
        />
        <Slider
          label="Melody Walk"
          value={settings.melodyWalk ?? 0}
          min={0}
          max={2}
          step={0.05}
          onChange={(v: number) => onUpdate({ melodyWalk: v })}
          settingKey="melodyWalk"
        />
        <Info>
          Kick Bloom is the dye each kick throws outward from the bass spot. Melody Walk lets each note of a tune go as a drop, low notes on one side of the plate and high ones on the other, so a played line draws itself across it. Beat Squeeze presses a thin sheet on the liquid where the kick lands: a dent as wide as the sheet bends over this liquid, wide on thin oil, a fingertip on syrup. Press the Whole Glass makes the kick bear on the cover glass across the dish instead, as a projectionist's hand did: the liquid squeezes out across the picture and draws back on every kick. Plate Rock is the slow one: a hand tipping the dish on the one and three, the heavier colour running downhill each way.
        </Info>
        <Slider
          label="Beat Squeeze"
          value={settings.beatSqueeze ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ beatSqueeze: v })}
          settingKey="beatSqueeze"
        />
        <Toggle
          label="Press the Whole Glass"
          on={!!settings.kickGlass}
          onChange={(v) => onUpdate({ kickGlass: v })}
          testId="kick-glass-toggle"
          title="Each kick presses the whole clock glass down and lets it back up, so the picture breathes on the beat"
        />
        <Slider
          label="Accent the One"
          value={settings.beatAccent ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ beatAccent: v })}
          settingKey="beatAccent"
        />
        <Info>
          Accent the One weighs each kick's squeeze and rock by where it falls in the bar: the one pressed hardest, three lighter, two, four and the offbeat left to the plate. The show counts the bar from the music as it plays; until it is sure, every kick lands alike. 0 is every kick alike.
        </Info>
        <Slider
          label="Fingering"
          value={settings.fingering ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ fingering: v })}
          settingKey="fingering"
        />
        <Info>
          A press (the tool, a finger, the pad) goes down round and comes up in fingers: as the glass lifts, the rim it pushed out breaks into radial fingers drawn back toward the centre, the Fillmore sunburst. 0 is a round press that lifts round.
        </Info>
        <Slider
          label="Oil Beads"
          value={settings.beads ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ beads: v })}
          settingKey="beads"
        />
        <Slider
          label="Drops"
          disabled={(settings.beads ?? 0) <= 0 && 'needs Oil Beads'}
          value={settings.beadDrops ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ beadDrops: v })}
          settingKey="beadDrops"
        />
        <Info>
          Drops turns the oil beads from dark-rimmed rings into drops of colour: each takes a dye from the look, is a lens over the liquid under it, presses flat against its neighbours, gathers a ring of droplets, and keeps a smaller drop it swallowed visible inside it.
        </Info>
        <Slider
          label="Plate Cells"
          value={settings.cells ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ cells: v })}
          settingKey="cells"
        />
        <Slider
          label="Background Loop"
          disabled={settingDisabledReason('backgroundLoop', settings, { backLook: !!backLook })}
          value={settings.backgroundLoop ?? 0}
          min={0}
          max={1.4}
          step={0.05}
          onChange={(v: number) => onUpdate({ backgroundLoop: v })}
          settingKey="backgroundLoop"
        />
        <Slider
          label="Round Dish"
          value={settings.dishVignette ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ dishVignette: v })}
          settingKey="dishVignette"
        />
        <Slider
          label="Dish Spread"
          value={settings.dishSpread ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ dishSpread: v })}
          settingKey="dishSpread"
        />
        <Info>
          Each layer its own dish, spread apart on a black screen the way two or three projectors overlap: the lead plate large and right of centre, the second smaller at the left.
        </Info>
      </section>
      )}
    </>
  );
};

export const CameraSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, pins, keep, shown, CARD, GRID, TITLE } = c;
  // What the Mac app says of the rays (drawing, or why not), as it changes: the line under Rays reads it.
  const [rays, setRays] = useState(() => metalProjectorState().rays);
  useEffect(() => subscribeMetalProjector((m) => setRays(m.rays)), []);
  return (
    <>

      {/* Camera Section */}
      {keep('camera') && (
      <section id="settings-camera" className={`${CARD} ${shown('camera') ? GRID : 'hidden'} ${focusSection === 'camera' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('camera')} data-section="camera">
        <h3 className={TITLE}>
          <Aperture size={12} /> Lens
        </h3>
        <Info>
          The macro photograph instead of the projected show: a lit paper backdrop, dye as transmission, every drop a dome with a softbox in it, then a real lens over the picture — refraction, a focal plane, bloom, colour fringing, the sensor's roll-off.
        </Info>
        <div className="flex flex-col gap-2 mb-4">
          <div className="text-[13px] font-medium text-text">Render Style</div>
          <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Render Style">
            {(['show', 'photo'] as const).map((style) => (
              <button
                role="radio"
                aria-checked={(settings.renderStyle ?? 'show') === style}
                key={style}
                onClick={() => onUpdate({ renderStyle: style })}
                className={`py-1.5 rounded-lg text-[13px] font-medium border transition-all ${
                  (settings.renderStyle ?? 'show') === style ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
                title={style === 'show' ? 'The projected light show: dye as light on black' : 'The photograph: dye over lit paper'}
                data-testid={`render-${style}`}
              >
                {style === 'show' ? 'Light show' : 'Photograph'}
              </button>
            ))}
          </div>
        </div>
        {(settings.renderStyle ?? 'show') === 'photo' && (
          <div className="grid grid-cols-2 gap-2 mb-4">
            {(['paperA', 'paperB'] as const).map((key) => (
              <label key={key} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5">
                <span className="text-[13px] font-medium opacity-60">{key === 'paperA' ? 'Paper A' : 'Paper B'}</span>
                <input
                  type="color"
                  value={settings[key] ?? '#000000'}
                  onChange={(e) => onUpdate({ [key]: e.target.value } as Partial<VisualizerSettings>)}
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            ))}
          </div>
        )}
        {/*
          Light (PLAN 52-2): which path the picture takes to the screen, and
          on the Physical one how far under the screen's white the lamp's own
          white is shown, which is the room left for anything brighter. A
          dial and not a switch because the first look drawn both ways showed
          what a switch costs: a plate that is mostly bare lamp went 31 levels
          grey to make room for highlights it did not have. At 0 it is
          Classic, the picture every look was made with, and that stays the
          default until the owner has judged films of both.
        */}
        <Slider label="Light" value={settings.lightModel ?? 0} min={0} max={1} step={0.05} onChange={(v: number) => onUpdate({ lightModel: v })}
          settingKey="lightModel"
        />
        <p className="-mt-2 mb-3 text-[12px] text-muted" data-light-model={physicalLight(settings) ? 'physical' : 'classic'}>
          {physicalLight(settings)
            ? 'Physical: light brighter than the lamp keeps its shape and colour. Further right the lamp\'s white sits lower, leaving more room above it.'
            : 'Classic: the picture every look was made with, cut flat at the lamp\'s white.'}
        </p>
        {/*
          Rays (PLAN 52-13d): the projector drawn by the Mac app's ray tracer
          from the solver's own state, bubbles as the spheres they are. Steps
          and not a dial because each step is a different tier of the tracer
          (src/lib/rays.ts), and Off is the plate shader, as everywhere but the
          Mac app. The lamp is a choice of three for the same reason: in the
          scene they are only where the lamps stand and what colour.
          Shown only in a Mac app that can draw them, or once they are on (a
          look that carries them): still in development (PLAN 52-13v).
        */}
        {(metalRaysAvailable() || raysTier(settings) !== 'off') && (<>
        <Slider label="Rays" value={settings.rays ?? 0} min={0} max={4} step={1} onChange={(v: number) => onUpdate({ rays: v })}
          settingKey="rays"
        />
        <Slider disabled={raysTier(settings) === 'off' && 'needs Rays above Off'} label="Rays Lamp" value={settings.raysLamp ?? RAY_LAMP_DEFAULT} min={0} max={2} step={1} onChange={(v: number) => onUpdate({ raysLamp: v })}
          settingKey="raysLamp"
        />
        <p className="-mt-2 mb-3 text-[12px] text-muted" data-rays={raysTier(settings)}>
          {raysTier(settings) === 'off'
            ? 'Off: the plate shader draws the projector. Above Off, the Mac app draws its Metal projector by rays (an M3 or later).'
            : `${raysTier(settings)[0].toUpperCase()}${raysTier(settings).slice(1)} under ${({ bright: 'bright field', dark: 'dark field', gels: 'dark field with gels' })[raysLamp(settings)]}${rays?.reason ? `: not drawing, ${rays.reason}` : rays?.drawing ? ', drawing the projector.' : ', on the Mac app\'s projector drawn by Metal.'}`}
        </p>
        </>)}
        {/*
          "Lens", not "Camera": the section is called Camera, the room has a
          camera and the film has one too, and this is none of them — it is
          how much of the photograph's lens is over the picture.
        */}
        <Slider label="Lens" value={settings.camera ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ camera: v })}
          settingKey="camera"
        />
        <div className="flex flex-col gap-2 mb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[13px] font-medium text-text">Lens Type</div>
            {pins && <PinChips settingKey="lensType" />}
          </div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3" role="radiogroup" aria-label="Lens Type" data-testid="lens-type-picker">
            {LENS_TYPE_OPTIONS.map((opt) => (
              <button
                role="radio"
                aria-checked={!decodeOwnLens(settings.lensOwn) && lensTypeIndex(settings.lensType) === opt.index}
                key={opt.id}
                onClick={() => onUpdate({ lensOwn: '', lensType: opt.index })}
                className={`py-1.5 px-2 rounded-lg text-[13px] font-medium border transition-all ${
                  !decodeOwnLens(settings.lensOwn) && lensTypeIndex(settings.lensType) === opt.index ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
                data-testid={`lens-type-${opt.id}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {/*
            An own lens (31f-5) is drawn instead of the built-in, so a lit
            built-in button would say the wrong thing: none is lit while one
            is on, and pressing a built-in puts the own lens away. The
            designer below holds the shelf, the files and the Pro gate.
          */}
          <LensDesigner settings={settings} onUpdate={onUpdate} />
        </div>
        <Slider disabled={settingDisabledReason('lensFNumber', settings)} label="f-number" value={settings.lensFNumber ?? 0} min={0} max={22} step={0.1} onChange={(v: number) => onUpdate({ lensFNumber: v })}
          settingKey="lensFNumber"
        />
        <Slider disabled={settingDisabledReason('lensDistortion', settings)} label="Distortion" value={settings.lensDistortion ?? 1} min={0} max={3} step={0.05} onChange={(v: number) => onUpdate({ lensDistortion: v })}
          settingKey="lensDistortion"
        />
        <Slider disabled={settingDisabledReason('lensDispersion', settings)} label="Dispersion" value={settings.lensDispersion ?? 1} min={0} max={3} step={0.05} onChange={(v: number) => onUpdate({ lensDispersion: v })}
          settingKey="lensDispersion"
        />
        <Slider disabled={settingDisabledReason('prismAngle', settings)} label="Prism Turn" value={settings.prismAngle ?? 0} min={-180} max={180} step={1} onChange={(v: number) => onUpdate({ prismAngle: v })}
          settingKey="prismAngle"
        />
        <Slider disabled={(settings.camera ?? 0) <= 0.001 && 'needs Lens above 0'} label="Focus" value={settings.focus ?? 0.5} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ focus: v })}
          settingKey="focus"
        />
        <Slider disabled={(settings.camera ?? 0) <= 0.001 && 'needs Lens above 0'} label="Aperture" value={settings.aperture ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ aperture: v })}
          settingKey="aperture"
        />
        <Slider disabled={(settings.camera ?? 0) <= 0.001 && 'needs Lens above 0'} label="Bloom" value={settings.bloom ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ bloom: v })}
          settingKey="bloom"
        />
        <Slider disabled={(settings.camera ?? 0) <= 0.001 && 'needs Lens above 0'} label="Chromatic Aberration" value={settings.chromaticAberration ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ chromaticAberration: v })}
          settingKey="chromaticAberration"
        />
        <Slider disabled={(settings.camera ?? 0) <= 0.001 && 'needs Lens above 0'} label="Refraction" value={settings.refraction ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ refraction: v })}
          settingKey="refraction"
        />
        <Slider label="Micro-Droplets" value={settings.microDroplets ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ microDroplets: v })}
          settingKey="microDroplets"
        />
        <Slider label="Thin Film" value={settings.thinFilm ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ thinFilm: v })}
          settingKey="thinFilm"
        />
        {/* The film's colours: the rainbow at 0, as every look was made; a
            real soap film's at 1 (black where thinnest, straw, purple, blue,
            gold, washing out as it thickens), and on the plate the pale
            tint a projector throws through one. Thin Film and the bubbles'
            Iridescence both draw through it. */}
        <Slider label="Film Physics" disabled={settingDisabledReason('filmPhysics', settings)} value={settings.filmPhysics ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ filmPhysics: v })}
          settingKey="filmPhysics"
        />
        {/* The frame's own soap film over the plate (PLAN 32d): a film with a
            thickness that drains under gravity, is blown about by the plate's
            flow, goes black from the top and is drawn again. Its colour is its
            thickness's, seen in reflection. Drain Rate runs its clock; Film
            Angle is where it is seen from (every band moves thicker). */}
        <Slider label="Soap Film" value={settings.soapFilm ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ soapFilm: v })}
          settingKey="soapFilm"
        />
        {(settings.soapFilm ?? 0) > 0.001 && (
          <>
            <Slider label="Drain Rate" value={settings.soapFilmRate ?? 1} min={0.25} max={8} step={0.25} onChange={(v: number) => onUpdate({ soapFilmRate: v })}
              settingKey="soapFilmRate"
            />
            <Slider label="Film Angle" value={settings.soapFilmAngle ?? 0} min={0} max={70} step={1} onChange={(v: number) => onUpdate({ soapFilmAngle: v })}
              settingKey="soapFilmAngle"
            />
            <Slider label="Frame Tilt" value={settings.soapFilmTilt ?? 90} min={0} max={90} step={1} onChange={(v: number) => onUpdate({ soapFilmTilt: v })}
              settingKey="soapFilmTilt"
            />
          </>
        )}
        {/* The water's glow (PLAN 48c): plankton in the plate's water flash
            blue where a stroke shears it past Glow Shear, and spend their
            light doing it, refilling over Glow Recharge seconds. It is
            light the liquid makes, so it shows with the lamp low; the
            music's hands (Patches) make the strokes. */}
        <Slider label="Glow" value={settings.glow ?? 0} min={0} max={2} step={0.05} onChange={(v: number) => onUpdate({ glow: v })}
          settingKey="glow"
        />
        {(settings.glow ?? 0) > 0.001 && (
          <>
            <Slider label="Glow Shear" value={settings.glowShear ?? 30} min={5} max={200} step={1} onChange={(v: number) => onUpdate({ glowShear: v })}
              settingKey="glowShear"
            />
            <Slider label="Glow Recharge" value={settings.glowRecharge ?? 8} min={0.5} max={60} step={0.5} onChange={(v: number) => onUpdate({ glowRecharge: v })}
              settingKey="glowRecharge"
            />
          </>
        )}
        {/* Glitter suspended in the liquid, and while there is any the lens's
            stop (PLAN 47e, 47d): the specks ride the gap's flow at their own
            depth, flip in its shear and glint in the side lamp; off the focal
            plane (Projector Focus) they are discs of the aperture's shape,
            and in focus a bright one is a six-pointed star. */}
        <Slider label="Glitter" value={settings.glitter ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ glitter: v })}
          settingKey="glitter"
        />
        {(settings.glitter ?? 0) > 0.001 && (
          <Slider label="Lens Stop" value={settings.lensStop ?? 4} min={1.4} max={22} step={0.1} onChange={(v: number) => onUpdate({ lensStop: v })}
            settingKey="lensStop"
          />
        )}
        {/* The tank seen through its side instead of the dish from above
            (PLAN 47n): heavy dye falls from a nozzle at the surface, thins to
            a thread as gravity speeds it and runs along the floor. Tank is
            its glow; the rest are the nozzle's feed and place, the dye's
            weight, the floor's drain and the dye's colour. */}
        <Slider label="Tank" value={settings.tank ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ tank: v })}
          settingKey="tank"
        />
        <Info>
          Switches the view to a dark-water tank seen from the side: starts black until the falling dye plume spreads from the top nozzle over several seconds.
        </Info>
        {(settings.tank ?? 0) > 0.001 && (
          <>
            <Slider label="Feed" value={settings.tankFeed ?? 1.5} min={0} max={6} step={0.1} onChange={(v: number) => onUpdate({ tankFeed: v })}
              settingKey="tankFeed"
            />
            <Slider label="Dye Weight %" value={settings.tankWeight ?? 0.5} min={0.05} max={3} step={0.05} onChange={(v: number) => onUpdate({ tankWeight: v })}
              settingKey="tankWeight"
            />
            <Slider label="Nozzle" value={settings.tankNozzle ?? 0.5} min={0} max={1} step={0.01} onChange={(v: number) => onUpdate({ tankNozzle: v })}
              settingKey="tankNozzle"
            />
            <Slider label="Drain" value={settings.tankDrain ?? 1} min={0} max={1} step={0.05} onChange={(v: number) => onUpdate({ tankDrain: v })}
              settingKey="tankDrain"
            />
            <Slider label="Glow Hue" value={settings.tankHue ?? 205} min={0} max={360} step={1} onChange={(v: number) => onUpdate({ tankHue: v })}
              settingKey="tankHue"
            />
          </>
        )}
      </section>
      )}
    </>
  );
};

export const StockSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  // The stock's own buttons sit under the same gate as its sliders (the stock pass returns at stock ≤ 0.001, post.ts), cords counted.
  const stockOff = settingDisabledReason('stockGrain', settings) !== false;
  return (
    <>

      {/* Film stock — what the whole show is photographed on (F1). */}
      {keep('stock') && (
      <section id="settings-stock" className={`${CARD} ${shown('stock') ? GRID : 'hidden'} ${focusSection === 'stock' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('stock')} data-section="stock">
        <h3 className={TITLE}>
          <Film size={12} /> Film Stock
        </h3>
        <Info>
          The texture of the era&apos;s projected film. Light shows ran 16mm loops and slides beside the liquid plates, all projected, and the plate itself sat on an overhead projector — so this is not a filter over the picture, it is what the picture was photographed on. A characteristic curve so highlights roll off instead of clipping, a per-channel dye crossover for the stock&apos;s cast, grain in three layers heaviest through the mid-tones, and a gate that wanders and has its own soft edge. The plate&apos;s own granulation gives way to it, so there is never two grains at once.
        </Info>
        <Slider
          label="Film Stock"
          value={settings.stock ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ stock: v })}
          settingKey="stock"
        />
        <div className={`flex flex-col gap-2 mb-4 ${stockOff ? 'opacity-65' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] uppercase tracking-widest font-bold text-muted">Stock</span>
            {stockOff && (
              <span className="text-[12px] text-text-2" data-disabled-reason="">needs Film Stock above 0</span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Stock">
            {['16mm', 'Slide', 'Faded', 'Super 8', 'Mono'].map((name, i) => (
              <button
                role="radio"
                aria-checked={(settings.stockType ?? 0) === i}
                disabled={stockOff}
                key={name}
                onClick={() => onUpdate({ stockType: i })}
                className={`py-2 rounded-lg text-[12px] uppercase tracking-wider font-bold border transition-colors disabled:cursor-not-allowed ${
                  (settings.stockType ?? 0) === i ? LIT : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
                title={stockOff ? 'needs Film Stock above 0' : [
                  '16mm reversal: cool and saturated, with a hard shoulder',
                  'A slide stock: warm, deep blacks, a long shoulder',
                  'Faded sixties negative: magenta cast and lifted blacks',
                  'Super 8: soft, warm, and grainy enough that the grain is the look',
                  'Monochrome reversal, toned',
                ][i]}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <Slider
          label="Grain"
          disabled={settingDisabledReason('stockGrain', settings)}
          value={settings.stockGrain ?? 0}
          min={0}
          max={3}
          step={0.05}
          onChange={(v: number) => onUpdate({ stockGrain: v })}
          settingKey="stockGrain"
        />
        <Slider
          label="Grain Size"
          disabled={settingDisabledReason('stockGrainSize', settings)}
          value={settings.stockGrainSize ?? 2}
          min={1}
          max={16}
          step={0.5}
          onChange={(v: number) => onUpdate({ stockGrainSize: v })}
          settingKey="stockGrainSize"
        />
        <Slider
          label="Gate Weave"
          disabled={settingDisabledReason('stockWeave', settings)}
          value={settings.stockWeave ?? 0}
          min={0}
          max={12}
          step={0.1}
          onChange={(v: number) => onUpdate({ stockWeave: v })}
          settingKey="stockWeave"
        />
        <Slider
          label="Gate Edge"
          disabled={settingDisabledReason('stockGate', settings)}
          value={settings.stockGate ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ stockGate: v })}
          settingKey="stockGate"
        />
      </section>
      )}
    </>
  );
};

export const LampSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>

      {/* Lamp & Light Section */}
      {keep('lamp') && (
      <section id="settings-lamp" className={`${CARD} ${shown('lamp') ? GRID : 'hidden'} ${focusSection === 'lamp' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('lamp')} data-section="lamp">
        <h3 className={TITLE}>
          <Lightbulb size={12} /> Lamp &amp; Light
        </h3>
        <Info>
          One lamp under the plate, and every material lit from where it sits: bubbles shaded as lenses with a caustic arc on the far side, dye rims bright toward the lamp and shadowed away from it. The lamp wanders, and rocks with the plate; a second lamp from the other side puts two lights across everything. Lamp Ground is what the dye is seen on: at 0 the dye glows on black, as a light show's slides always were drawn here; at 1 the lamp shines up through it, as a projector does, so clear liquid is the lamp's white and dense dye deepens and then goes dark.
        </Info>
        {/* The lamp under the dish shining up through the dye (PLAN 18b), or the dye as light on black. */}
        <Slider
          label="Lamp Ground"
          value={settings.lampGround ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ lampGround: v })}
          settingKey="lampGround"
        />
        <Slider
          label="Light Play"
          value={settings.lightPlay ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ lightPlay: v })}
          settingKey="lightPlay"
        />
        <Slider
          label="Lamp Motion"
          value={settings.lampMotion ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ lampMotion: v })}
          settingKey="lampMotion"
        />
        <Slider
          label="Hot-Spot"
          value={settings.lampHotspot ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ lampHotspot: v })}
          settingKey="lampHotspot"
        />
        <Slider
          label="Heat"
          value={settings.heat ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ heat: v })}
          settingKey="heat"
        />
        <Slider
          label="Second Lamp"
          value={settings.secondLamp ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ secondLamp: v })}
          settingKey="secondLamp"
        />
        {/* A coloured lamp low beside the dish (PLAN 47b-side): its colour on the
            dye and on the walls facing it, falling off across the stage, and
            the glints on the glitter. Its colour and its place while it is on. */}
        <Slider label="Side Light" value={settings.sideLight ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ sideLight: v })}
          settingKey="sideLight"
        />
        {(settings.sideLight ?? 0) > 0.001 && (
          <>
            <Slider label="Side Colour" value={settings.sideLightHue ?? 30} min={0} max={360} step={5} onChange={(v: number) => onUpdate({ sideLightHue: v })}
              settingKey="sideLightHue"
            />
            <Slider label="Side Angle" value={settings.sideLightAngle ?? 160} min={0} max={360} step={5} onChange={(v: number) => onUpdate({ sideLightAngle: v })}
              settingKey="sideLightAngle"
            />
          </>
        )}
        {/* Dark field and Rheinberg light (PLAN 47b): the lamp moved to a ring
            outside the lens's pupil, so level liquid goes black and only light
            the liquid bends reaches the wall; two gels in the ring, and the
            bend picks which one. The gels while the ring is lit. */}
        <Slider label="Dark Field" value={settings.darkField ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ darkField: v })}
          settingKey="darkField"
        />
        {(settings.darkField ?? 0) > 0.001 && (
          <>
            <Slider label="Ring Colour" value={settings.rheinberg ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ rheinberg: v })}
              settingKey="rheinberg"
            />
            <Slider label="Inner Hue" value={settings.rheinbergInner ?? 330} min={0} max={360} step={5} onChange={(v: number) => onUpdate({ rheinbergInner: v })}
              settingKey="rheinbergInner"
            />
            <Slider label="Outer Hue" value={settings.rheinbergOuter ?? 205} min={0} max={360} step={5} onChange={(v: number) => onUpdate({ rheinbergOuter: v })}
              settingKey="rheinbergOuter"
            />
            {/* The back plate as the next layer down (PLAN 47b-11): its borders glow through the black cells, soft by the lens's defocus at that depth. */}
            <Slider label="Back Depth" value={settings.backDepth ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ backDepth: v })}
              settingKey="backDepth"
            />
          </>
        )}
        {/* Foam Optics (PLAN 47b-12): a foam drawn by its own light, bubble caps
            mirroring the ring light and borders bending the dark-field ring;
            its Plateau radius while it is on. */}
        <Slider label="Foam Optics" value={settings.foamOptics ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ foamOptics: v })}
          settingKey="foamOptics"
        />
        {(settings.foamOptics ?? 0) > 0.001 && (
          <Slider label="Foam Border" value={settings.foamBorder ?? 0.5} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ foamBorder: v })}
            settingKey="foamBorder"
          />
        )}
        {/* Polarised light (PLAN 31p-1): a polariser under the plate and an
            analyser at the lens; the liquid shows Michel-Levy colours where its
            flow stretches it. The analyser and the liquid's strength while the
            sheets are in. */}
        <Slider label="Polarisers" value={settings.polariser ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ polariser: v })}
          settingKey="polariser"
        />
        {(settings.polariser ?? 0) > 0.001 && (
          <>
            <Slider label="Analyser" value={settings.analyserAngle ?? 90} min={0} max={180} step={5} onChange={(v: number) => onUpdate({ analyserAngle: v })}
              settingKey="analyserAngle"
            />
            <Slider label="Quarter Wave" value={settings.quarterWave ?? 1} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ quarterWave: v })}
              settingKey="quarterWave"
            />
            <Slider label="Birefringence" value={settings.birefringence ?? 0.3} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ birefringence: v })}
              settingKey="birefringence"
            />
            {/* The dish's own frozen moulding stress (PLAN 31p-3): rings round the gate, a pale wall, the cross with plane sheets. */}
            <Slider label="Dish Stress" value={settings.dishStress ?? 0} min={0} max={1.0} step={0.05} onChange={(v: number) => onUpdate({ dishStress: v })}
              settingKey="dishStress"
            />
            {/* Cellophane sheets laid on the plate (PLAN 31p-3b): 400 nm per layer, stacked to climb the orders, turned to swing the colours. */}
            <Slider label="Cellophane" value={settings.cellophaneLayers ?? 0} min={0} max={6} step={1} onChange={(v: number) => onUpdate({ cellophaneLayers: Math.round(v) })}
              settingKey="cellophaneLayers"
            />
            {(settings.cellophaneLayers ?? 0) > 0 && (
              <Slider label="Cellophane Angle" value={settings.cellophaneAngle ?? 45} min={0} max={180} step={5} onChange={(v: number) => onUpdate({ cellophaneAngle: v })}
                settingKey="cellophaneAngle"
              />
            )}
          </>
        )}
        <Slider
          label="Iridescence"
          value={settings.iridescence ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ iridescence: v })}
          settingKey="iridescence"
        />
        {/*
          The other machines a crew stacked in front of the lamp.

          These were the back half of Projectors, after the corner pin and the
          masks: a section set once at load-in and then left alone, holding six
          controls that are ridden during a song. They colour the light, so
          they are here with the lamp rather than with the wall.
        */}
        <div className="mt-6 mb-3 text-[13px] font-medium text-text">The other machines</div>
        <Info>
          What else a light show crew stacked on the screen: Thomas Wilfred’s lumia rig, a reaction growing on the platen, a gel wheel turning over the lamp, and a sealed oil wheel’s halogen grade and exposure.
        </Info>
        <Slider
          label="Lumia"
          value={settings.lumia ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ lumia: v })}
          settingKey="lumia"
        />
        <Slider
          label="Gel Wheel"
          value={settings.gelWheel ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ gelWheel: v })}
          settingKey="gelWheel"
        />
        <Slider
          label="Gel Speed (rpm)"
          disabled={(settings.gelWheel ?? 0) <= 0.001 && 'needs Gel Wheel above 0'}
          value={settings.gelSpeed ?? 0.5}
          min={0}
          max={30}
          step={0.1}
          onChange={(v: number) => onUpdate({ gelSpeed: v })}
          settingKey="gelSpeed"
        />
        <Slider
          label="Lamp Warmth"
          value={settings.lampWarmth ?? 0}
          min={0}
          max={3.75}
          step={0.05}
          onChange={(v: number) => onUpdate({ lampWarmth: v })}
          settingKey="lampWarmth"
        />
        {/* How the lamp meets the dye: at 0 each dye is one flat colour at any
            depth; toward 1 the light goes through it, so thin washes are pale
            and thick pools deep, and overlaps darken. */}
        <Slider
          label="Light Through Dye"
          value={settings.transmission ?? 1}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ transmission: v })}
          settingKey="transmission"
        />
        <Slider
          label="Layer Depth"
          value={settings.thicknessOptics ?? 1}
          min={1}
          max={3}
          step={0.05}
          onChange={(v: number) => onUpdate({ thicknessOptics: v })}
          settingKey="thicknessOptics"
        />
        <Slider
          label="Spectral Mix"
          value={settings.spectralOptics ?? 0}
          min={0}
          max={1}
          step={0.05}
          onChange={(v: number) => onUpdate({ spectralOptics: v })}
          settingKey="spectralOptics"
        />
        <Slider
          label="Exposure"
          value={settings.exposure ?? 0}
          min={0}
          max={1.0}
          step={0.05}
          onChange={(v: number) => onUpdate({ exposure: v })}
          settingKey="exposure"
        />
      </section>
      )}
    </>
  );
};

export const MacroSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, GRID, TITLE } = c;
  return (
    <>

      {/* Macro Closeup Section */}
      {keep('macro') && (
      <section id="settings-macro" className={`${CARD} ${shown('macro') ? GRID : 'hidden'} ${focusSection === 'macro' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('macro')} data-section="macro">
        <h3 className={TITLE}>
          <Microscope size={12} /> Macro Closeup
        </h3>
        {/*
          Zoom first, and never hidden.

          It used to sit behind the Bead Camera switch, so the slider a desk or
          a pin draws — which has no switch next to it — did nothing at all
          until somebody found this panel and turned the camera on. The zoom is
          the control: at 1 the frame is the whole plate, and pushing it in is
          the closeup arriving rather than a cut to it.
        */}
        <div className="mb-3">
          <div className="text-[12px] opacity-60 mb-1">Scale</div>
          <Segmented
            value={plateScaleOf(settings)}
            options={[['regular', 'Regular'], ['macro', 'Macro']]}
            onChange={(v) => onUpdate(withPlateScale(settings, v as PlateScale))}
            testId="plate-scale"
            settingKey="plateScale"
          />
        </div>
        <Slider
          label="Macro Zoom"
          value={scaleZoomOf(settings)}
          min={1}
          max={2}
          step={0.05}
          onChange={(v: number) => {
            const plateScale = plateScaleOf(settings);
            const mz = macroZoomForScale(plateScale, v);
            onUpdate({ macroZoom: mz, macroMode: mz > 1.05, plateScale });
          }}
          settingKey="macroZoom"
        />
        {plateScaleOf(settings) === 'regular' && (settings.macroZoom ?? 1) <= 1.05 && (
          <Info>
            Regular shows the whole dish with a short 1× to 2× zoom. Switch to Macro to cut straight to the close-up
            (also 1× to 2×, with no zoom ramp between the two).
          </Info>
        )}
        {(plateScaleOf(settings) === 'macro' || (settings.macroZoom ?? 1) > 1.05) && (
          <>
            {/*
              Who moves the camera. It used to be the camera alone: it picked a
              subject, held it a few seconds and cut to another, so a closeup
              could not be kept on anything. Now it goes where it is aimed
              (Hold), rides what it is aimed at (Follow), or roams (Auto).
              Alt-drag on the plate pans it and Alt-click fixes it on a spot;
              Random Evolve wanders the aim when it is on.
            */}
            <div className="mb-3">
              <div className="text-[12px] opacity-60 mb-1">Camera</div>
              <Segmented
                value={settings.macroCamera ?? 'hold'}
                options={[['hold', 'Hold'], ['follow', 'Follow'], ['auto', 'Auto']]}
                onChange={(v) => onUpdate({ macroCamera: v as 'hold' | 'follow' | 'auto' })}
              />
            </div>
            {(settings.macroCamera ?? 'hold') !== 'auto' && (
              <>
                <Slider
                  label="Macro Aim Across"
                  value={settings.macroAimX ?? 0.5}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(v: number) => onUpdate({ macroAimX: v })}
          settingKey="macroAimX"
        />
                <Slider
                  label="Macro Aim Up"
                  value={settings.macroAimY ?? 0.5}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(v: number) => onUpdate({ macroAimY: v })}
          settingKey="macroAimY"
        />
                <Info>
                  Arrow keys pan the camera (Shift for a whole frame); Alt-drag (Option-drag) on the plate pans it too; Alt-click fixes it on the spot under the pointer.
                  {(settings.macroCamera ?? 'hold') === 'follow' ? ' Follow locks onto the liquid there and rides with it.' : ''}
                  {' '}With Evolve on, the aim wanders slowly.
                </Info>
              </>
            )}
            <Slider
              label="Chase Speed"
              value={settings.macroChase}
              min={0}
              max={3}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroChase: v })}
          settingKey="macroChase"
        />
            {(settings.macroCamera ?? 'hold') === 'auto' && (
            <Slider
              label="Shot Length"
              value={settings.macroHold}
              min={1}
              max={60}
              step={0.5}
              onChange={(v: number) => onUpdate({ macroHold: v })}
          settingKey="macroHold"
        />
            )}
            {/* Honest about what it does: with Frame Sway at 0 the music times Auto's cuts and
                moves nothing else, so in Hold and Follow there is nothing for it to do until Frame Sway is up. */}
            <Slider
              disabled={(settings.macroCamera ?? 'hold') !== 'auto' && (settings.frameSway ?? 0) <= 0.001 && 'needs Frame Sway'}
              label="Music Sync"
              value={settings.macroSync ?? 0.6}
              min={0}
              max={1}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroSync: v })}
          settingKey="macroSync"
        />
            <Slider
              label="Paint Cells"
              value={settings.macroCells}
              min={0}
              max={2}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroCells: v })}
          settingKey="macroCells"
        />
            <Slider
              label="Cell Size"
              value={settings.macroCellScale}
              min={0.15}
              max={3}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroCellScale: v })}
          settingKey="macroCellScale"
        />
            <Slider
              label="Macro Lacing"
              value={settings.macroLacing}
              min={0}
              max={1}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroLacing: v })}
          settingKey="macroLacing"
        />
            <Slider
              label="Depth / Focus"
              value={settings.macroDepth}
              min={0}
              max={1}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroDepth: v })}
          settingKey="macroDepth"
        />
            <Slider
              label="Relief / 3D"
              value={settings.macroRelief}
              min={0}
              max={1}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroRelief: v })}
          settingKey="macroRelief"
        />
            <Slider
              label="Fine Detail"
              value={settings.macroFine}
              min={0}
              max={1}
              step={0.05}
              onChange={(v: number) => onUpdate({ macroFine: v })}
          settingKey="macroFine"
        />
          </>
        )}
      </section>
      )}
    </>
  );
};
