import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { LIT } from './ui';
import { useEscape } from '../hooks/useEscape';
import { APP_VERSION } from '../lib/appVersion';
import { ReleaseChannelLink } from './ReleaseChannelLink';
import {
  X, BookOpen, Play, Layers, Droplets, Palette, Activity, Aperture,
  Zap, Microscope, Projector, Video, Sliders, GitMerge, History, ClipboardList, Wrench,
} from 'lucide-react';
import { GigCardView, SymptomToFixView } from './PerformerGuide';

/**
 * About ChromaGlass: the manual, in the app.
 *
 * Everything here is either something a person has to be told before the app
 * makes sense, or something they cannot find out by moving a slider — what a
 * control is in solver terms, which other control it fights with, and why the
 * app is shaped the way it is. What a slider does on its own is already in its
 * own tooltip; repeating that here would be a list of labels.
 *
 * The section that earns the panel is "How they interact". A liquid light show
 * has about eighty controls and perhaps a dozen real couplings between them,
 * and the couplings are what the panel is for: raising Evaporation to keep the
 * plate clear while Automation pours faster is two hands on the same rope.
 *
 * Kept as data rather than one long slab of JSX so the nav and the body cannot
 * drift apart — a section that is not in the list cannot be scrolled to.
 */

interface GuidePanelProps {
  /** A section id to open at, for anything that sends you here to read one thing. */
  focus?: string | null;
  onClose: () => void;
}

// ── Small presentational pieces ──────────────────────────────────────

const H = ({ children }: { children: ReactNode }) => (
  <h4 className="text-[12px] font-bold uppercase tracking-[0.2em] text-white/90 mt-6 mb-2 first:mt-0">{children}</h4>
);

const P = ({ children }: { children: ReactNode }) => (
  <p className="text-[12px] leading-[1.75] text-white/75 mb-3">{children}</p>
);

/** A control and what it actually is, rather than what its label says. */
const Rows = ({ items }: { items: [string, ReactNode][] }) => (
  <dl className="mb-4 border-t border-white/5">
    {items.map(([term, def]) => (
      <div key={term} className="flex flex-col sm:flex-row gap-1 sm:gap-4 py-2 border-b border-white/5">
        <dt className="sm:w-44 shrink-0 text-[12px] font-semibold text-white/90">{term}</dt>
        <dd className="flex-1 text-[12px] leading-[1.7] text-white/70">{def}</dd>
      </div>
    ))}
  </dl>
);

/** Something worth knowing that is not a control. */
const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-[12px] leading-[1.7] text-amber-100/85 border-l-2 border-amber-300/40 pl-3 my-4">{children}</p>
);

const C = ({ children }: { children: ReactNode }) => (
  <span className="font-mono text-[12px] text-white/90 bg-white/10 rounded px-1 py-0.5">{children}</span>
);

const Em = ({ children }: { children: ReactNode }) => (
  <em className="text-white/80 not-italic font-medium">{children}</em>
);

// ── The guide ────────────────────────────────────────────────────────

interface Section {
  id: string;
  title: string;
  icon: ReactNode;
  body: ReactNode;
}

const SECTIONS: Section[] = [
  // ─────────────────────────────────────────────────────────────────
  {
    id: 'gig-card',
    title: 'Gig card',
    icon: <ClipboardList size={13} />,
    body: <GigCardView compact />,
  },
  // ─────────────────────────────────────────────────────────────────
  {
    id: 'symptoms',
    title: 'Symptom to fix',
    icon: <Wrench size={13} />,
    body: <SymptomToFixView />,
  },
  // ─────────────────────────────────────────────────────────────────
  {
    id: 'start',
    title: 'Getting started',
    icon: <Play size={13} />,
    body: (
      <>
        <P>
          ChromaGlass is a liquid light show. Not a shader that looks like one — a fluid
          solver running the same arithmetic the real thing obeys, with dye between two
          sheets of glass over a lamp, and a projectionist's hands on it. Everything in
          the app is either a hand, a property of the liquid, or a property of the light.
        </P>
        <H>The first two minutes</H>
        <Rows items={[
          ['1. Press Play', <>The plate starts moving. It is seeded with the <Em>Lava Pop</Em> preset — round cells of oil in a coloured water, lit from below by the lamp: the 1960s clock-glass dish.</>],
          ['2. Give it sound', <>The quickest is <Em>A band in a box</Em>: a synthesised kick, snare, hats, bass and pad at 122 bpm, played silently into the analyser. No device, so no permission prompt and nothing to ask. <Em>Audio input</Em>, <Em>Another tab</Em> (or <Em>System audio</Em> in the Mac app) and <Em>Your file</Em> are the real inputs.</>],
          ['3. Pick a look', <>Click <Em>Look</Em> in the top bar or use the <Em>Looks</Em> panel on the desk. The built-in looks come in groups — Light show, Liquid physics, Photograph, Closeup, the Moiré pack and Stacked — plus any you have saved.</>],
          ['4. Put a hand on it', <>The <Em>Drop</Em> tool adds dye, <Em>Blow</Em> is your breath: drag and it runs along the surface the way you dragged, a long plume ahead of your hand that keeps going that way while you hold; press without moving on layer 1 and it is a straw, one round bubble that grows while you hold, <Em>Press</Em> holds the top glass down so the film thins and the dye runs out in a ring.</>],
        ]} />
        <H>Your first show, in order</H>
        <P>
          The order matters more than it looks: each step is hard to undo once a room is
          watching, and easy before.
        </P>
        <Rows items={[
          ['1. Sound first', <>Pick the input and let <Em>room calibration</Em> settle for a minute (Settings → Feed → Sound, or the <Em>Sound</Em> dot in the top bar). It learns this room's floor and ceiling, so the plate reacts to where the music sits between them rather than to an absolute level. Skip it and the show is either dead or frantic all night.</>],
          ['2. Then the projector', <>Open <Em>Wall</Em> in Settings → Stage (or press <C>⌘K</C> → <Em>Send the show to a window</Em>). Do it before you tune anything: the projector announces its resolution and the plate re-renders at it, so a look tuned on the laptop alone can arrive coarser or finer than you expected.</>],
          ['3. Then the look', <>Switch the plate bar to <Em>Preview</Em> while you tune, where <Em>Load</Em> on a look lands on clean glass without clearing the room's wall. Save anything you like with <Em>Save</Em> (<C>⌘S</C>): it keeps the settings, the dyes, the injection styles and the liquids together.</>],
          ['4. Plan the songs', <>On the <Em>Sequence</Em> tab (<Em>Songs</Em> and <Em>Sequences</Em>), give each song a look — a built-in or one you saved — and say what happens while it plays: the title poured on the first note, a burst every four kicks, in close for each chorus, a drain before the end. Pick them from <Em>Add an action</Em> and change the numbers; keep a list that works as an <Em>action set</Em> for the next song. With <Em>Follow songs</Em> on, a song's show starts when the song is recognised; <Em>Run now</Em> starts it by hand.</>],
          ['5. Switch to Wall', <>Flip the plate bar back to <Em>Wall</Em> on the <Em>Perform</Em> tab so the desk drives the wall. From here, change looks by queuing them into <Em>Cues</Em> and pressing <Em>Go</Em>, never by Load — Load clears the plate, which on a wall is a cut to black.</>],
          ['6. Clean Screen last', <><C>⌘K</C> → <Em>Clean screen</Em> (or the eye button on a phone) hides every panel and the cursor for the projection. <C>Esc</C> brings them back, or a finger held still on a touch screen.</>],
        ]} />
        <P>
          <Em>Record</Em>, the red control on the plate bar (<C>R</C>), writes the plate and its music to a{' '}
          <C>.webm</C> file (the Plate video), keeps your strokes as a Take, or both: the sliders button beside it says which. <C>T</C> records a Take on its own. <C>B</C> is blackout — the thing to hit when something goes
          wrong, because it fades rather than cuts.
        </P>
        <H>When something is wrong</H>
        <Rows items={[
          ['Nothing is moving', <>In this order: is the plate playing; can the show hear anything (the audio level in the bottom status bar, or Settings → Feed → Sound); is the <Em>Dimmer</Em> up. <C>B</C> is blackout and it is easy to leave on — the status bar says <Em>Blackout</Em> in red when it is.</>],
          ['It moves but ignores the music', <>Raise <Em>Sound Drive</Em>. If it still will not, check the bands in Settings → Feed → Sound under What the sound moves, and check that the patches in Settings → Feed → Patches are still in place.</>],
          ['It is being thrown around', <>Lower <Em>Sound Drive</Em>. Turning <Em>Evolve</Em> on adds automated dye drops and breaths on top of what the patches already push.</>],
          ['The plate has gone flat', <>It is saturated: there are no boundaries left to see. Lower <Em>Dye Budget</Em> — counter-intuitively that makes it look fuller, because empty glass is what makes the colour read.</>],
          ['A slider does nothing', <>The usual cause: Focus, Aperture, Bloom, Chromatic Aberration and Refraction are the lens's — they do nothing with <Em>Lens</Em> (Settings → Look → Lens) at zero. A slider that cannot do anything says why in place of its label description.</>],
          ['The wall went dark on a look change', <>You used Load rather than Cue and Go. Load clears the plate on purpose; Go never does.</>],
          ['It got slow', <>The bottom status bar names the rung the governor settled on. Set <Em>Fluid Grid</Em> in Settings → Stage → Simulation to a fixed number rather than auto if a look depends on a particular grid, and expect the governor to step auto back down on a machine that cannot hold it.</>],
        ]} />
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'plate',
    title: 'The plate',
    icon: <Layers size={13} />,
    body: (
      <>
        <P>
          Worth two minutes, because every control in the app is a control on one of
          these four things.
        </P>
        <Rows items={[
          ['Velocity', <>Which way the liquid is going, everywhere at once. Almost everything that looks like motion is something adding to this field: a blow, a beat, turbulence, the room, a rocking plate.</>],
          ['Dye', <>How much colour is where, as three absorptions plus a thickness. Colour is <Em>subtractive</Em> — the dye takes light out of the lamp behind it rather than adding light of its own, which is why two dyes over each other read as a third rather than as a brighter version of either.</>],
          ['Heat', <>Warmth from the lamp. Warm liquid rises, which is what makes a plate left alone keep breathing.</>],
          ['The gap', <>How far apart the two sheets of glass are. Pressing squeezes it, and liquid has to go somewhere — this is the squeeze-film flow that makes the ring under a palm.</>],
        ]} />
        <H>How it advances</H>
        <P>
          The solver steps at a fixed 1/60 s in <Em>wall-clock</Em> time, not once per
          rendered frame, so the show runs at the same speed on a 30 fps laptop, a 60 fps
          desktop and a 120 Hz display. A slow frame catches up by taking several steps,
          capped so a stall cannot spiral.
        </P>
        <P>
          On a GPU it solves at whatever grid the quality governor picks (Settings → Stage →
          Simulation, <Em>Fluid Grid</Em>); without float render targets it falls back
          to a 192² solver in JavaScript. Both run the same scheme, so a preset looks like
          itself on either — a finer grid resolves thinner filaments and real cell
          structure, it does not change the physics.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'liquids',
    title: 'Liquids',
    icon: <Droplets size={13} />,
    body: (
      <>
        <P>
          The shelf holds fourteen bottles, and they are not fourteen colours. Five put dye
          and weight on the glass (<Em>Water</Em>, <Em>Oil</Em>, <Em>Alcohol</Em>, <Em>Ink</Em>,{' '}
          <Em>Syrup</Em>); four also write into a second field the plate carries and keep acting
          long after the drop (<Em>Soap</Em>, <Em>Milk</Em>, <Em>Silicone</Em>, <Em>Glycerine</Em>);
          and five are special reagents (<Em>Turing Reagent</Em>, <Em>Acid</Em>, <Em>Base</Em>,{' '}
          <Em>BZ Activator</Em>, <Em>Ferrofluid</Em>).
        </P>
        <H>Colour and weight</H>
        <P>
          <Em>Water</Em>, <Em>Oil</Em>, <Em>Alcohol</Em>, <Em>Ink</Em> and <Em>Syrup</Em> differ
          in how wide the drop is, how much dye it lays down and how much warmth it brings.
          Alcohol is thin and hot, syrup is small and heavy, ink spreads wide and pale.
        </P>
        <H>Liquids that change the plate</H>
        <Rows items={[
          ['Soap', <>Breaks the surface film. Colour runs <Em>away</Em> from it as long as the soap is there to make a gradient, and the plate's own vorticity curls the front into filaments. It also thins the film it broke, which is the clear disc a drop of soap opens in a plate of dye. Fades over about six seconds — a surfactant spreads until it is too thin to lower anything, which is why soap is a moment rather than a state.</>],
          ['Milk', <>Holds its own edge instead of feathering out, and drags slightly. Not a pull toward the middle — it takes away the flow that is <Em>escaping</Em> the pool, and nothing else. Lasts about twenty-five seconds.</>],
          ['Silicone', <>The cell maker: soap's displacement without soap's colour. It shoulders dye aside into a ring rather than colouring one, which is where every cell in a pour painting comes from.</>],
          ['Glycerine', <>Thick. It crawls where it lands while the plate flows past it, so a patch of it shears against everything around it. Lasts about twenty seconds.</>],
        ]} />
        <Note>
          Milk's <Em>behaviour</Em> is real; its <Em>optics</Em> are not there yet. Colour still
          transmits through it rather than sitting on top of it, because the dye texture
          has no channel left for an opaque ground. That is the one part of the reference
          photographs this does not reach.
        </Note>
        <H>What is in the dish</H>
        <P>
          Every preset names the liquids its automation may pour, and the list doubles as
          the dilution: the app picks from it evenly, so the inert entries are how a preset
          says <Em>mostly nothing, once in a while something</Em>.{' '}
          <C>water, water, soap</C> is a plate broken open every third dose;{' '}
          <C>soap, silicone</C> (Acid Trip's) never stops reacting. Lava Pop
          pours <C>oil, water, oil</C>, the two that will not mix.
        </P>
        <P>
          A show that runs itself adds liquid for hours and pours none of it out, so each
          automated dose is scaled by how much room the plate has left. A plate that is
          thick everywhere is not a thick plate, it is a stopped one — and soap spread
          evenly over the whole plate has no gradient left to pull with at all. A hand on
          the dropper is never limited this way.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'presets',
    title: 'Presets and dyes',
    icon: <Palette size={13} />,
    body: (
      <>
        <P>
          A preset is a complete plate: every setting, the dyes it may use, how the
          automation injects them and what liquid they are. Applying one clears the glass
          and lays the new plate; the sequencer can also <Em>adopt</Em> one, taking on the new
          dyes and liquids without wiping what is already there.
        </P>
        <H>Palette contracts</H>
        <P>
          Each preset names the colours it may use, and everything that adds colour stays
          inside that set: seeding, automation, beat hits, the slow harmony rotation, a
          song's identity. Most carry five or six dyes of one family of neighbouring hues
          and an accent, with five on the plate at once: neighbours meeting make the hues
          between them, where opposites meeting make mud. A few looks keep two or three,
          where their liquids, their chemistry or their print make the colour.
        </P>
        <Rows items={[
          ['Hue Journey', <>Settings → Look → Show. Minutes per step. The set drifts its colours over the length of a set, one dye draining as the next arrives, never a jump. At zero the old behaviour stays: a re-pick every forty-five seconds or so.</>],
          ['Palette lock', <>Pin a harmony and it wins outright — over drains, seeds, auto-rotation and the music. Persists across sessions.</>],
          ['Save / Save as…', <>Writes the look, its dyes, its injection styles and its liquids to your library and to a <C>.chromaglass-preset.json</C> file. Load a friend's the same way.</>],
          ['For this song', <>A saved preset can be attached to the track that was playing. It is applied whenever that song is identified again.</>],
        ]} />
        <Note>
          The looks live in the <Em>Looks</Em> panel and the top-bar <Em>Look</Em> menu, and nowhere
          else. They used to be duplicated in Settings too, which meant two lists that could
          disagree about which one was active.
        </Note>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'sound',
    title: 'Sound',
    icon: <Activity size={13} />,
    body: (
      <>
        <H>Where it listens</H>
        <Rows items={[
          ['Audio input', <>The microphone or audio interface chosen in Settings → Feed → Sound. The app never opens it on load — it only comes back where the browser already says granted.</>],
          ['Another tab / System audio', <>Audio from another browser tab, or system audio in the Mac app, for music playing on this machine.</>],
          ['Your file', <>A music file played here, with its own small player.</>],
          ['A band in a box', <>A synthesised band — kick, snare, hats, bass and pad in verses and choruses at 122 bpm — played silently into the analyser. It is a real audio stream, so the analyser, the room calibration, the beat clock's tempo lock and every mapping run exactly as they do on a microphone.</>],
        ]} />
        <H>The controls</H>
        <Rows items={[
          ['Sensitivity', <>How hard the analysis drives everything downstream. The first thing to reach for in a room that is louder or quieter than the last one.</>],
          ['Bass Boost', <>A gain on the bass's push: the glass presses deeper under each kick and bass note and every kick throws more dye, at up to three times the strength, while the beat detection is untouched. A PA with no low end is fixed here rather than by re-tuning every slider.</>],
          ['Speed', <>How fast the whole plate lives, independent of the music. In Settings → Play → Master, with the house lights.</>],
          ['Dimmer / Blackout', <>The house lights for the plate, in Settings → Play → Master (and the desk header). <C>B</C> fades to black and back, as does the Blackout button on the phone or a controller.</>],
          ['Room calibration', <>Learns this room's noise floor and dynamics and drives the visuals from where the music sits between them, rather than from an absolute level. A quiet room and a loud one then look the same.</>],
          ['Beat Prediction', <>A phase-locked beat clock. The microphone hears a kick after it happens, so the clock learns the tempo and fires the next one <Em>early</Em>. <Em>Beat Lead</Em> is how early, in milliseconds.</>],
        ]} />
        <H>What the sound moves</H>
        <P>
          Four destinations — velocity, density, colour, rotation — each fed by one of
          eight features: volume, bass, mid, treble, energy, timbre, complexity, or none.
          This is the coarse wiring, at the foot of Settings → Feed → Sound. <Em>Sound Drive</Em>, at the top of Sound, is how
          hard the result lands, and it is the slider to move when the plate is either ignoring
          the music or being shoved around by it. Any sound feature onto any other control is a
          patch, in Settings → Feed → Patches.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'look',
    title: 'The look',
    icon: <Aperture size={13} />,
    body: (
      <>
        <H>Liquid Texture</H>
        <Rows items={[
          ['Turbulence Scale / Detail', <>Multi-octave curl noise added to the velocity field. Scale is how strong, Detail is how many octaves — structure from whole-blob motion down to ripple and filament trails.</>],
          ['Granulation / Grain Fineness', <>Pigment that separates the way real pigment does, and travels <Em>with</Em> the dye rather than sitting on the screen. Fineness up is smaller grain.</>],
          ['Dye Budget', <>How full the plate is allowed to get. As it fills toward saturation, evaporation ramps up hard, so injection and removal find an equilibrium with empty glass left. A saturated plate has no boundaries and reads as a flat colour wash.</>],
          ['Lacing', <>The dark dendritic threads that outline a boundary, drawn by the strain across it.</>],
          ['Bubbles', <>Air between the plates. A bubble is not drawn over the dye — it takes the liquid's place in the gap, so the dye moves out to its rim and the liquid flows round it.</>],
          ['Boundary Glow', <>A bright line where two distinct dyes meet — the oil-water interface, without a multi-fluid solve.</>],
        ]} />
        <H>Light Show Look</H>
        <Rows items={[
          ['Sharpness', <>How hard the boundary between two dyes is held. High values keep a boundary a boundary instead of letting diffusion soften it into a gradient.</>],
          ['Edge Relief', <>The meniscus: the little bright lip where dye meets clear glass.</>],
          ['Plate Rock', <>A hand tipping the dish with the music: one way on the one, back on three, the axis turning a little each time. The heavier colour runs downhill through the clear liquid each way. It never jolts on the kick; that is Beat Squeeze and Kick Bloom.</>],
          ['Beat Squeeze', <>Each kick presses a thin sheet laid on the liquid where the kick lands. The dent is as wide as the sheet bends over the liquid while it is held: wide on a thin oil, a fingertip on syrup. Let go, the colour runs back in, fingering where Fingering is up. On a look that may move the frame (Frame Sway) it is the whole glass pressed instead.</>],
          ['Slosh', <>Tip the plate one way and then back (the Tip pad beside the tools, Gravity and Tilt Direction, or the phone's tilt) and the liquid piles to the low side, runs back past the middle and mixes. Only your hand drives it, never the sound; thin liquid rings, thick liquid creeps.</>],
          ['Saturation / Glossiness / Post Blur', <>The final grade. Glossiness steepens the liquid's surface as the lens sees it: zero is the real surface, and up from there its slopes bend more of the lamp out of the lens, so ripples and edges darken. Lit from beneath, nothing on the plate shines.</>],
        ]} />
        <H>Film Stock &amp; Lens: two render styles</H>
        <P>
          <Em>Light show</Em> is dye as light on black — the projected image. <Em>Photograph</Em> is
          a two-pass render with a camera over the plate and lit paper behind it (Settings → Effects → Film Stock),
          which is what the Oil on Water and Colorful Cosmos looks are. <Em>Lens</Em> (Settings → Look → Lens)
          is how much of a camera is over either: Focus, Aperture, Bloom, Chromatic Aberration and
          Refraction are its controls, and do nothing with it at zero.
        </P>
        <H>Lamp &amp; Light</H>
        <P>
          One lamp lights everything. <Em>Light Play</Em> is how much it matters, <Em>Lamp
          Motion</Em> walks it about, <Em>Hot-Spot</Em> is the bright centre a real projector has,
          and <Em>Second Lamp</Em> adds another from a different angle. Bubbles act as lenses
          for it and dye rims are lit from wherever it happens to be. The same section holds the
          other machines a crew put in front of the lamp — see <Em>The other projectors</Em>.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'physics',
    title: 'Physics',
    icon: <Zap size={13} />,
    body: (
      <>
        <H>Fluid Physics</H>
        <Rows items={[
          ['Diffusion Rate', <>How fast dye bleeds into its neighbours. Near zero keeps pinpoints sharp; up high everything becomes a wash.</>],
          ['Buoyancy', <>How strongly warm liquid rises. This and the lamp's <Em>Heat</Em> (Settings → Look → Lamp &amp; Light) are what make a plate left alone keep moving.</>],
          ['Advection', <>How far the dye is carried per step. Raise it and the plate sweeps; lower it and motion becomes local churn.</>],
          ['Momentum', <>How much velocity survives each step (the setting is still <C>damping</C>; up keeps more of the motion, which is less friction, not more). This is how long a gesture lasts — at 0.99 a blow is still visible half a minute later, at 0.95 it is gone in a second.</>],
        ]} />
        <H>Squish Plate</H>
        <Rows items={[
          ['Plate Pressure', <>A standing radial spread from the middle, as if the glass were slightly bowed.</>],
          ['Glass Smear', <>Slides the cover glass at a chosen speed, dragging the liquid in the gap along with it.</>],
          ['Glass Direction', <>Which way the cover glass slides when <Em>Glass Smear</Em> or a cord moves it, in degrees.</>],
          ['Rain Drip', <>Heavy colour runs downhill in streaks, as far as the plate is tipped (Gravity). Flat, nothing runs.</>],
          ['Shear Thinning', <>Settings → Chemistry → Squish Plate, under Thickness. How much the liquid thins where it moves fast, as paints and polymer inks do (Carreau's law). Up, a push runs further and fingers narrow and branch; at 0 it is a plain oil.</>],
          ['Fingering', <>Settings → Look → Show (or the <Em>Press</Em> tool's options chip). With it up, a press does not thin evenly: the film thins more along a ring of spokes and the outflow follows them, so the front breaks into radial fingers instead of a smooth ring. The physics is Saffman–Taylor — thin liquid shooting through thick.</>],
        ]} />
        <H>Heat and mixing</H>
        <Rows items={[
          ['Evaporation Rate', <>How fast dye leaves the plate. Paired with Dye Budget — see the interaction section.</>],
          ['Heat Decay', <>How long warmth lingers. High keeps a gentle convection going between events.</>],
          ['Hold Apart', <>How hard two colours hold apart, plate-wide. At 0, the real value and every look's start, two dyes in the same water are one liquid: they mix as dyes do, and where they overlap each takes its own light out. Turned up, the edge between two colours pulls tight the way an oil's does against water, so pools round, streaks draw back and colours keep to bodies; an edge that has blurred holds less than a sharp one. It replaces Polarity and Blob Surface Tension.</>],
        ]} />
        <H>Simulation</H>
        <P>
          <Em>Fluid Grid</Em> (Settings → Stage → Simulation) is the grid the solver runs on. <C>auto</C> hands the choice to
          a frame-time governor that climbs when there is headroom and steps down when
          there is not; <C>cpu</C> is the 192² JavaScript fallback; a pinned number is
          honoured up to the graphics card's texture limit.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'macro',
    title: 'Macro closeup',
    icon: <Microscope size={13} />,
    body: (
      <>
        <P>
          A tracking camera that magnifies the plate and chases a single travelling bead
          of liquid, from 1× to 16×. <C>+</C> and <C>−</C>, the wheel over the plate, or the
          <Em>Macro Zoom</Em> slider (Settings → Look → Macro Closeup, or the microscope button on a phone). It is a different subject, not a zoom: at 8× the frame is
          the liquid itself, shaded as a thick film under a low lamp, in the dye's own
          colour. Paint cells and lacing are opt-in, off unless you turn them up; of the
          shipped looks only Lacing Run draws lacing.
        </P>
        <Rows items={[
          ['Chase Speed / Shot Length', <>How eagerly the camera follows its subject, and how long it stays on one before cutting.</>],
          ['Music Sync', <>The camera cuts on kicks. Its punch on the bass, push with the energy and tremor from the treble are the frame moving with the music, so they ride Frame Sway (Show), which is 0 unless you turn it up.</>],
          ['Paint Cells / Cell Size', <>Opt-in, off by default: synthesised cells at magnification, the rings a pour painting makes. No shipped look turns them on.</>],
          ['Macro Lacing / Relief', <>Lacing is opt-in, off by default (Lace Run turns it on): the filaments between cells. Relief is the apparent thickness of the film, which is always on.</>],
          ['Depth / Focus', <>Shallow depth of field, the way a real macro lens has no choice about.</>],
        ]} />
        <Note>
          The closeup overrides <Em>Dye Budget</Em> while it is running and holds the plate much
          emptier than a wide shot would. A macro frame needs bare glass around its
          subject; a full plate at 8× is a colour field.
        </Note>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'projectors',
    title: 'The other projectors',
    icon: <Projector size={13} />,
    body: (
      <>
        <P>
          A real light show was never one projector. These are the others, each able to
          run under or over the dye. Lumia, Chemistry, the gel wheel, Lamp Warmth and Exposure
          are in Settings → Look → Lamp &amp; Light; the film projector is an input of its own,
          Settings → Feed → Video (or the <Em>Video</Em> dot in the top bar).
        </P>
        <Rows items={[
          ['Lumia', <>Thomas Wilfred's aurora: coloured lamps thrown off slowly turning bent metal, their folds of light drifting under a nearly clear plate. No beat, no dye to speak of, minutes-long evolutions.</>],
          ['Chemistry', <>Reaction–diffusion that grows coral and cells on the plate, the way Mark Boyle's Sensual Laboratory projected reactions on the platen instead of oil in a dish.</>],
          ['Gel Wheel', <>A rotating colour wheel over the lamp, in revolutions per minute. Half a turn a minute is the Optikinetics look.</>],
          ['Film projector', <>A video file on a loop, a live camera or another window, played <Em>through</Em> the dye rather than beside it. <Em>Film Mix</Em> and <Em>Film Key</Em> set how much and what it keys on; <Em>Film Drive</Em> lets the reel's own motion move the liquid.</>],
          ['Lamp Warmth / Exposure', <>The halogen grade, for the looks that sit under the lamp, and how hot the whole image is driven.</>],
          ['Dish Spread / Round Dish', <>Settings → Look → Show. Each layer gets its own dish on a black screen, circular the way a real clock face is. The Fillmore East, 1969 preset is three of them at once.</>],
        ]} />
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'room',
    title: 'Motion camera',
    icon: <Video size={13} />,
    body: (
      <>
        <P>
          A camera pointed at the floor, read back rather than shown. The movement in
          front of it stirs the liquid, everyone it can hold becomes a hand on the glass,
          and any feature of the room can ride any control a MIDI fader can learn. To put
          a camera&rsquo;s picture on the plate instead, use Webcam in the film&rsquo;s
          Source; each has its own camera picker.
        </P>
        <Rows items={[
          ['Room Drive', <>The optical-flow lattice upsampled onto the grid and added as velocity every solver step. A wave of an arm reaches the plate about 100 ms after it happens.</>],
          ['Hands', <>Everyone the sensor holds becomes a projectionist: standing still is a palm on the top glass (so <Em>Fingering</Em> breaks it into spokes), moving is a puff of air the way they are going, arriving is a drop. A track keeps its identity, so the same dancer keeps the same dye across a set.</>],
          ['Patches', <>How busy the floor is, how suddenly it moves and how long it has been busy, how many people, how spread out, where they are, which way they are going, how light the room is and what colour — any of them on any control, each with its own depth, under one master <Em>Room Impact</Em>. The patch bay is a section of its own, Settings → Feed → Patches, because it reads the film, the sound and the shapes as well.</>],
          ['Flip Camera', <>For a camera facing the room, so a hand moved left moves the dye left.</>],
          ['Deadzone / Smoothing', <>What counts as nothing, and how much the reading is smoothed before it is used. A room is a noisy sensor.</>],
        ]} />
        <Note>
          Frames are read in the page and never leave it, and nothing is recorded. Which
          camera is watching lives in local storage rather than in the settings, so loading
          someone else's preset cannot open your camera.
        </Note>
        <P>
          The preset <Em>Crowd Plate</Em> is built for this: a plate deliberately calm to start
          with so what the room adds is what is seen moving, the music turned down so it is
          not the loudest hand, and six dyes so there are enough to hand out.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'live',
    title: 'Playing it live',
    icon: <Sliders size={13} />,
    body: (
      <>
        <H>Hands</H>
        <Rows items={[
          ['MIDI', <>Plug the controller in and click the <Em>MIDI</Em> dot in the header, or open Settings → Feed → Controller: if we recognise the port, its factory map is one button. Factory maps for APC mini mk2, APC40 mkII, nanoKONTROL2, Launchpad and Launch Control XL, or teach yours: choose what a control should do, then touch it. Soft takeover, endless encoders and LED feedback. The panel draws your controller to scale, which doubles as a printable cheat sheet. Maps save as <C>.chromaglass-midi.json</C>.</>],
          ['Game controller', <>Sticks move a cursor and blow, triggers drop dye, shoulders cycle the dye, d-pad steps presets and plates, face buttons fire the one-shots.</>],
          ['Phone / iPad', <>A projectionist's pad: drag to blow, tap to drop, pick a dye, pick which plate you are working, tilt the device to rock the plate. On an iPad it is two columns — the pad on the left, the dials and sequencer on the right. A pen's pressure sets how much dye and its lean sets which way the air goes.</>],
          ['OSC', <>Addresses like <C>/chromaglass/preset galaxy</C> or <C>/chromaglass/setting/dimmer 0.5</C> for Resolume, TouchDesigner, a lighting desk or a laptop running a show-control app, on UDP port 9000 (Pro; the Mac app's Show → OSC input turns it on). Every address, with a starter Resolume map and a TouchDesigner script: <C>docs/osc.md</C> on ChromaGlass's GitHub.</>],
        ]} />
        <H>The show over time</H>
        <Rows items={[
          ['Evolve', <>Dye drops and air blows driven by the music. <Em>Evolve Speed</Em> is how often: small drops and soft breaths, from one every several seconds to about one a second. Evolve drifts; it never floods the plate.</>],
          ['Sequencer', <>Script how the show evolves over a song or a set: stages with their own presets and durations, saved as <C>.chromaglass-sequence.json</C> with any of your presets it needs, so it arrives whole on another laptop.</>],
          ['Mixer', <>Every picture on the wall in one stack: the LED ring, the gel wheel, the lumia, the front and back plates, the video and the logo. Move a source up or down the stack, and give each its own <Em>level</Em>, <Em>brightness</Em>, <Em>contrast</Em>, <Em>saturation</Em> and <Em>hue</Em>. What is under the front plate is the lamp; above it, the LED ring and the lumia are beams of their own and the gel is a filter on the lens. On the Perform desk under <Em>Rides → Mixer</Em>, in Settings → Play → Mixer, and on the phone's Mix sheet. Each row but the front plate also has a <Em>blend</Em>, in its Grade drawer: its own way in, or screen, add, multiply or key. Pads can raise a source a row at a time, or step its blend. The <Em>Fade</Em> button beside a row's level takes it out over its <Em>fade time</Em>, in bars (in the Grade drawer; 0 is a cut), and brings it back to where it was; a pad does the same.</>],
          ['Plates & LED', <>A second plate composited over the first with screen, lighter, exclusion, multiply, overlay or filter (coloured glass in the front plate’s light), each turning its own way. <Em>Layer Scale Variety</Em> gives the second its own magnification, which is what two projectors at different throws actually look like.</>],
          ['Music intelligence', <>The first listen to a song is recorded and analysed offline into a map — verse and chorus structure, pitch and energy curves — cached locally. On every later listen the show is driven by known structure rather than by the last half-second: choruses surge, intros and outros calm. Lyrics come from LRCLIB, with themed word triggers and a per-section sentiment arc.</>],
        ]} />
        <H>Changing look mid-song, step by step</H>
        <P>
          This is the one sequence worth having in your fingers, because it is what the
          desk is for and it is not obvious from the buttons alone.
        </P>
        <Rows items={[
          ['Arm / Cue it', <>Pick a look in the <Em>Looks</Em> panel (or click <Em>Look</Em> at the top left) and queue it into <Em>Cues</Em>. Nothing changes on the wall until you fire it.</>],
          ['Set the fade', <>The fade selector on <Em>Cues</Em>: cut, 1, 2, 4 or 8 seconds. Two is a good default; eight is a scene change; cut is for when you mean it.</>],
          ['Go', <>Press <Em>Go</Em> (<C>Space</C>) to crossfade to the next queued look without wiping the plate.</>],
          ['Back', <><C>⌫</C> (or <C>⌘K</C> → <Em>Back</Em>) returns to the look before the last Go, at the same fade.</>],
        ]} />

        <H>The keyboard</H>
        <Rows items={[
          ['B', <>Blackout — fades the plate down and back. The panic button, and the one to leave your hand near.</>],
          ['+ / −', <>Macro zoom, 1× to 16×, the closeup's one control. <C>+</C> from the plate comes in gently; <C>−</C> down to 1× is the whole plate again.</>],
          ['[ / ]', <>Less or more of the tool in hand: the dye a drop lays, the pressure of a press, the wind, the drag, the magnet's pull. Each tool keeps its own <Em>Amount</Em>; 1× is the usual.</>],
          ['Alt-drag', <>In the closeup, pans the camera; <C>Alt</C>-click fixes it on the spot under the pointer.</>],
          ['?', <>Opens the Keyboard Shortcuts sheet. (Use <C>⌘K</C> → <Em>Guide</Em>, or <Em>More › Guide</Em> on a phone, for this manual.)</>],
          ['Esc', <>Brings the overlays back after Clean Screen; with them up, closes whatever menu, sheet or modal is open.</>],
          ['Wheel over the plate', <>Zooms the closeup while it is running. It will not turn it on — a trackpad brush must not become a camera cut.</>],
        ]} />

        <H>Out of the laptop</H>
        <P>
          <Em>Second display</Em> opens a window on a projector that mirrors this canvas pixel
          for pixel — one render, at the projector's own resolution, with the laptop
          keeping the controls. <Em>Network display</Em> gives an https address any browser on
          the same Wi-Fi can open; its browser warns once that the connection is not private
          (Advanced, then Proceed), since the GPU runs only on a secure page. <Em>Chromecast</Em> uses Chrome's own picker.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'interact',
    title: 'How they interact',
    icon: <GitMerge size={13} />,
    body: (
      <>
        <P>
          Eighty controls, and about a dozen real couplings between them. These are the
          ones worth knowing, because each is a case where moving one slider makes another
          stop behaving the way its label suggests.
        </P>

        <H>Dye Budget ↔ Evaporation ↔ Evolve Speed</H>
        <P>
          These three are one loop. The plate removes dye faster the fuller it gets, so
          Dye Budget is a <Em>target</Em>, not a cap, and the equilibrium is wherever injection
          and removal meet. Turning Evolve Speed up does not make the plate fuller for long —
          it adds more small changes at the same fullness. To actually get a fuller plate,
          raise the budget; to get a sparser one with the same activity, lower it and leave
          Evolve Speed alone.
        </P>

        <H>Turbulence × Momentum × Advection</H>
        <P>
          Turbulence makes structure, Momentum decides how long it survives, Advection
          decides how far it travels before it dies. High turbulence with low momentum is a
          boil; high turbulence with high momentum and high advection is a sweep with detail
          in it. Turbulence alone, with momentum low, mostly produces noise that vanishes.
        </P>

        <H>Heat × Buoyancy × Heat Spread × Heat Decay</H>
        <P>
          The lamp's <Em>Heat</Em> (Settings → Look → Lamp &amp; Light) does nothing visible
          without <Em>Buoyancy</Em> to turn warmth into rising motion. <Em>Heat Spread</Em> diffuses
          warmth across the dish, and <Em>Heat Decay</Em> sets how long warmth lingers between
          events — a plate that will not settle usually has Heat Decay near 1.
        </P>

        <H>The liquids are local; the sliders are plate-wide</H>
        <P>
          <Em>Hold Apart</Em> is a tension between colours everywhere. Milk's edge-holding is{' '}
          <Em>where the milk is</Em>. They compose rather than duplicate, which is the point —
          a plate at Hold Apart 0 with a pool of milk in it has one thing that will not
          blend and everything else that will, and that contrast is not reachable from the
          sliders alone.
        </P>

        <H>Sound Drive × Automation</H>
        <P>
          Automation roughly doubles the punch of every audio-driven injection on top of
          whatever Sound Drive is set to. A plate tuned to taste with automation off will
          be about twice as emphatic when it is turned on.
        </P>

        <H>Room Drive × Sound Drive</H>
        <P>
          Both are hands on the same plate, and the loudest one wins the look. Crowd Plate
          sets the music down to 0.35 on purpose: with the music at its usual strength, an
          arm waved in front of the camera is invisible against what the bass is already
          doing.
        </P>

        <H>Who gets to pick the colour</H>
        <P>
          In order of precedence: a <Em>palette lock</Em> beats everything, on the front plate (a back plate with a look of its own keeps that look's dyes). Otherwise the preset's{' '}
          <Em>contract</Em> is the set, and within it the <Em>hue journey</Em> (or a random re-pick, if
          the journey is off) chooses, and a <Em>song's identity</Em> can steer — but only ever
          inside the contract. Nothing can introduce a colour the preset did not name.
        </P>

        <H>The lens gates the camera's controls</H>
        <P>
          Focus, Aperture, Bloom, Chromatic Aberration and Refraction are what the lens does,
          and do nothing with <Em>Lens</Em> at zero.
        </P>

        <H>Grid resolution is not a quality slider</H>
        <P>
          A finer grid resolves thinner filaments and real cell structure. It does not make
          a preset look better if that preset's structure is at a coarse scale anyway, and
          the frame-time governor will quietly step it back down if the machine cannot hold
          it. If a look depends on a specific grid, pin it rather than leaving it on auto.
        </P>

        <H>Macro overrides the plate</H>
        <P>
          Turning the closeup on replaces Dye Budget with a much lower target and changes
          what the frame is about. A preset tuned wide will not look like itself at 8×,
          which is why there are presets composed for the closeup specifically.
        </P>
      </>
    ),
  },

  // ─────────────────────────────────────────────────────────────────
  {
    id: 'history',
    title: 'History',
    icon: <History size={13} />,
    body: (
      <>
        <H>1.0.0 — April 2026 — the solver</H>
        <P>
          Real-time Navier–Stokes with squeeze-film flow, buoyancy, dyes that mix as dyes do and
          fingering. Microphone and system audio through a 1024-point FFT split into bass,
          mid and treble. Ten presets, five compositing layers, an LED platform, the
          dropper and blow tools, automation, and a settings panel with every parameter
          exposed.
        </P>

        <H>1.1.0 — July 2026 — it stopped looking like a screensaver</H>
        <P>
          The rendering was rebuilt around the tradition rather than around 3D. Multi-octave
          curl-noise turbulence gave structure at every scale; blob surface tension traded
          cohesion for shear so blobs elongated and pinched instead of sitting there as
          circles; a bright interface line faked the oil–water boundary without a
          multi-fluid solve. The decisive change was making the specular highlight optional
          and defaulting it <Em>off</Em>: flat, evenly lit matte dye is the projected look, and
          glossy spheres are not.
        </P>

        <H>1.2.0 — July 2026 — the show knows what it is playing</H>
        <P>
          Song identification, and then something more interesting than identification:
          each first listen is recorded and analysed offline into a song map — verse and
          chorus structure, pitch and energy curves — so that every later listen can be
          driven by known structure instead of by the last half-second of audio. Local
          fingerprinting recognises repeat listens in seconds, offline. Synced lyrics,
          themed word triggers and a sentiment arc arrived with it. The grid went 128 → 192,
          and the self-regulating dye budget fixed the saturation washout that had made
          long shows drift to a flat colour field.
        </P>

        <H>August 2026 — the macro camera, and a real GPU</H>
        <P>
          A tracking camera that magnifies the plate and chases one travelling bead, which
          turned out to be a different instrument rather than a zoom. Room calibration so a
          quiet room and a loud one look the same. Then the solver moved to the GPU with
          MacCormack advection, and a frame-time governor that picks the grid by what the
          machine can actually hold.
        </P>

        <H>September 2026 — out of the laptop</H>
        <P>
          Most of this month was about the show leaving the browser window. The phone
          remote, then casting that works on a real second screen, then a network display
          any browser on the Wi-Fi can open. Presets and sequences as files, so a look can
          be given to someone. MIDI controllers with factory maps and learn, game
          controllers, the iPad as a plate, OSC, recording, a dimmer and a blackout.
        </P>

        <H>September 2026 — the other projectors, and the photograph</H>
        <P>
          A real light show was never one projector: a Wilfred lumia layer, a
          reaction–diffusion chemistry mode after Mark Boyle, a rotating gel wheel, a film
          projector playing through the dye. Then a second render path entirely — the
          photograph, with a camera over the plate and lit paper behind it, which is what
          the Oil on Water and Colorful Cosmos presets are. Bubbles were rebuilt as air
          <Em> between</Em> the plates rather than sprites over the dye. Fillmore East, 1969
          arrived as three projectors at once.
        </P>

        <H>September 2026 — judging it by numbers</H>
        <P>
          A plan with gates, and harnesses to meet them, because "it looks better" had
          stopped being a usable answer. Sharp liquid, pigment granulation that travels
          with the dye, and lacing — the dark threads that outline a boundary — each
          measured against filmed liquid rather than against an impression.
        </P>

        <H>September 2026 — the room, and liquids that stay liquids</H>
        <P>
          The camera had always been able to show <Em>through</Em> the dye; it is read back now
          instead, so a room full of people stirs the plate and each dancer is a hand on the
          glass with a dye of their own. A synthesised band so a show can be built with no
          microphone and no permission prompt. And the liquids stopped being nine names for
          the same drop: soap, milk, silicone and glycerine now write into a field the plate
          carries and keeps acting on, and every preset says what is in its dish.
        </P>
      </>
    ),
  },
];

type GuideMode = 'manual' | 'gig-card' | 'symptoms';

export function GuidePanel({ focus = null, onClose }: GuidePanelProps) {
  useEscape(onClose);
  const initialMode: GuideMode = focus === 'gig-card' ? 'gig-card' : focus === 'symptoms' ? 'symptoms' : 'manual';
  const [mode, setMode] = useState<GuideMode>(initialMode);
  // Opened at a topic when something sent you here to read one thing — the
  // Phone dot, for instance. The guide is fifteen sections long and landing at
  // the top of it is landing nowhere.
  const [active, setActive] = useState(focus ?? SECTIONS[0].id);
  const bodyRef = useRef<HTMLElement | null>(null);
  /**
   * While a click-scroll is in flight the observer would light up every
   * section the view passes through on the way, so the nav flickers down the
   * list and lands on the right one. This holds it to the section that was
   * asked for until the scrolling stops.
   */
  const jumpingTo = useRef<string | null>(null);

  const go = (id: string) => {
    setActive(id);
    jumpingTo.current = id;
    if (mode !== 'manual') {
      setMode('manual');
      requestAnimationFrame(() => {
        document.getElementById(`guide-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }
    document.getElementById(`guide-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /*
    Land on the topic, not just light it in the nav.

    `useState(focus)` alone highlighted the right row and left the reader at
    the top of the document, which is the same as not having been sent
    anywhere. Without smooth scrolling, because there is nothing to follow —
    the panel was not on screen a moment ago.
  */
  useEffect(() => {
    if (!focus || initialMode !== 'manual') return;
    document.getElementById(`guide-${focus}`)?.scrollIntoView({ block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * The nav follows the reading, not just the clicking.
   *
   * Without this the highlight only ever moved when a heading was clicked, so
   * scrolling from Liquids down into Physics left the nav still claiming
   * Liquids — the one thing a contents column is for is saying where you are.
   *
   * The band is the top third of the view: a section counts as the one being
   * read once its heading reaches there, which is how a person would answer
   * the question themselves.
   */
  useEffect(() => {
    if (mode !== 'manual') return;
    const root = bodyRef.current;
    if (!root) return;
    const seen = new Map<string, number>();
    const io = new IntersectionObserver(
      entries => {
        for (const e of entries) seen.set(e.target.id.replace('guide-', ''), e.intersectionRatio);
        // The topmost section that is meaningfully in view wins, so a long
        // section stays lit while it is being read rather than handing over
        // to whatever is peeking in at the bottom.
        const inView = SECTIONS.map(s => s.id).filter(id => (seen.get(id) ?? 0) > 0);
        const next = inView[0];
        if (!next) return;
        if (jumpingTo.current) {
          if (next === jumpingTo.current) jumpingTo.current = null;   // arrived
          return;
        }
        setActive(next);
      },
      { root, rootMargin: '0px 0px -67% 0px', threshold: [0, 0.01] },
    );
    for (const s of SECTIONS) {
      const el = document.getElementById(`guide-${s.id}`);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [mode]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-0 sm:p-6"
      onClick={onClose}
      data-testid="guide-backdrop"
    >
      <motion.div
        initial={{ scale: 0.97, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.97, y: 12 }}
        transition={{ type: 'spring', damping: 26, stiffness: 240 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-5xl h-full sm:h-[88vh] bg-neutral-950/95 border border-white/10 sm:rounded-2xl overflow-hidden flex flex-col text-white shadow-2xl"
        data-testid="guide-panel"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-lg font-bold tracking-tighter flex items-center gap-2">
              <BookOpen size={17} /> Performer Guide
            </h2>
            {/* Which build this is, by the release's name (lib/appVersion.ts): the one place a performer reads it on the web and the phone, as the Mac app's About box is on the Mac. */}
            <p className="text-[12px] uppercase tracking-[0.2em] text-white/65 mt-0.5">Offline stage reference · <span data-testid="guide-version">{APP_VERSION}</span></p>
            <ReleaseChannelLink />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Guide pages">
              {([
                ['manual', 'Full guide'],
                ['gig-card', 'Gig card'],
                ['symptoms', 'Symptom to fix'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={mode === key}
                  onClick={() => {
                    setMode(key);
                    if (bodyRef.current) bodyRef.current.scrollTop = 0;
                  }}
                  data-testid={`guide-tab-${key}`}
                  className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                    mode === key
                      ? LIT
                      : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center p-2 hover:bg-white/10 rounded-full transition-colors"
              aria-label="Close the guide"
              data-testid="guide-close"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 flex min-h-0">
          {mode === 'manual' && (
            /* Nav — a column on a laptop, a scrolling row on a phone */
            <nav className="hidden sm:block w-52 shrink-0 border-r border-white/10 overflow-y-auto scrollbar-hide py-3">
              {SECTIONS.map(s => (
                <button
                  key={s.id}
                  onClick={() => go(s.id)}
                  ref={el => { if (el && active === s.id) el.scrollIntoView({ block: 'nearest' }); }}
                  aria-current={active === s.id ? 'true' : undefined}
                  className={`w-full flex items-center gap-2.5 border-l-2 px-5 py-2 text-[12px] text-left transition-colors ${
                    active === s.id
                      ? LIT
                      : 'text-white/70 border-transparent hover:text-white hover:bg-white/5'
                  }`}
                  data-testid={`guide-nav-${s.id}`}
                >
                  <span className="opacity-80">{s.icon}</span>
                  {s.title}
                </button>
              ))}
            </nav>
          )}

          <div className="flex-1 flex flex-col min-w-0">
            {mode === 'manual' && (
              <div className="sm:hidden flex gap-1.5 overflow-x-auto scrollbar-hide px-4 py-2.5 border-b border-white/10 shrink-0">
                {SECTIONS.map(s => (
                  <button
                    aria-current={active === s.id ? 'true' : undefined}
                    key={s.id}
                    onClick={() => go(s.id)}
                    className={`shrink-0 min-h-[44px] px-3 py-1.5 rounded-full text-[12px] whitespace-nowrap border transition-colors ${
                      active === s.id ? LIT : 'bg-white/5 border-white/15 text-white/75'
                    }`}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            )}

            {/* Body */}
            <article
              ref={bodyRef}
              className="flex-1 overflow-y-auto scrollbar-hide px-5 sm:px-10 py-7"
              data-testid="guide-body"
            >
              {mode === 'gig-card' ? (
                <GigCardView />
              ) : mode === 'symptoms' ? (
                <SymptomToFixView />
              ) : (
                <>
                  {SECTIONS.map(s => (
                    <section key={s.id} id={`guide-${s.id}`} className="mb-12 scroll-mt-4">
                      <h3 className="text-[13px] font-bold uppercase tracking-[0.25em] text-white flex items-center gap-2 mb-4 pb-2 border-b border-white/10">
                        {s.icon} {s.title}
                      </h3>
                      {s.body}
                    </section>
                  ))}
                  {/* The art's home: ChromaGlass is one of the owner's computer-art projects, and
                      omnibrains.org is where they all live (the films, Chromesthesia). The link
                      goes only to that site's front page, which names the art first. */}
                  <p className="text-[12px] text-white/60 pb-8">
                    ChromaGlass is part of OmniBrains, a collection of computer art:{' '}
                    <a href="https://omnibrains.org" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-white/90">omnibrains.org</a>.
                  </p>
                </>
              )}
            </article>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
