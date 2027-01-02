/**
 * What is on the plate for each preset: its dyes, how the automation puts them
 * there, and what liquid they are.
 *
 * These three maps used to live inside `LiquidVisualizer`, next to the code
 * that reads them. They are here instead because they are data about every
 * preset in the app and nothing about them needs a browser — which means
 * `npm run plate` can check that they agree with `presets.ts` and with the
 * liquid list, and catch the one failure none of the others would: a liquid id
 * with a typo in it reads as "this preset has no liquid", silently, forever.
 */
import { DEFAULT_LIQUID_TYPES } from './types';
import { lookOpening } from './lib/lookOrigin';
import type { PhasePourShape } from './lib/phasePour';
import { MOIRE_LOOKS } from './presetsMoire';
import { CUT_LOOKS, LOGO_STENCIL_LOOK } from './presetsCut';
import { VIDEO_BASE } from './presetsVideo';
import { STACK_BASE } from './presetsStacked';
import { KIND_BASE } from './presetsKinds';
import { VORTEX_ON_HOLD } from './lib/vortexHold';

// ─── Palette contracts ───────────────────────────────────────────────
// Each preset names the palette indices it may use; seeding, automation,
// beat injection and the slow harmony rotation all pick from inside that
// set. A user's palette lock still wins outright.
//
// Most looks carry five or six dyes, as a family of neighbouring hues and an
// accent, in the order the hue walk visits them (PLAN 18l). They carried two
// or three, from the rule that a projected clock face shows two or three hues
// a frame (the show research of 2026-09-26, PLAN §10), and the hue walk shows
// one fewer than the set, so most looks had two dyes on the plate at once;
// the owner (2026-10-04): "there just aren't enough colours in the presets. I
// want a lot of colour subtlety between colour gradients." Neighbours, not a
// rainbow, because the dye mixes like filters: two neighbours meeting make
// the hues between them, two opposites meeting make mud, so a family gives a
// meeting of colours many in-between hues and the accent one dark seam.
// Left as they were: the looks other work owns (Velvet Underground, Lumia,
// Cell Bloom and the Fillmores get areas of their own; Sensual Laboratory is
// on the lamp; Clock Glass and the ferrofluid looks have their own pass),
// Roy's three printing inks, and the looks whose liquids or chemistry make
// the colour (Oil & Water, Red Cabbage, Chemical Clock).
/*
  How many of a look's dyes are on the plate at once, when nothing narrower
  is asked for (the sequencer's window, or the hue walk's one fewer than the
  set): `harmonyWithin` and `windowOf` in the visualizer. It was three, from
  the same two-or-three-hues rule; with five or six dyes to a family, three
  would hide half of each, and the in-between hues come from neighbours
  meeting on the plate.
*/
export const WORKING_DYES = 5;

/**
 * How many of a contract's n dyes are on the plate at once with nothing
 * narrower asked for: with the hue walk on, one fewer than the set (so the
 * walk shows), at least two and at most WORKING_DYES; with it off, the set,
 * at most WORKING_DYES. `harmonyFromContract` in the visualizer draws this
 * many, and `npm run colours` reads it per look.
 */
export function dyesOnPlate(n: number, journeyOn: boolean): number {
  if (journeyOn && n >= 3) return Math.min(WORKING_DYES, Math.max(2, n - 1));
  return Math.min(n, WORKING_DYES);
}

export const PRESET_CONTRACTS: Record<string, number[]> = {
  'classic':            [20, 1, 17, 0, 7],   // a magenta water; orange, amber and yellow oil, and an icy-blue accent (38w-1: the references are nine tenths warm)
  'comet':              [17, 21, 20, 18, 16, 7],  // amber head, coral, magenta, ultramarine, teal and icy tail (28i-7: one pink hue on black)
  'galaxy':             [7, 17, 18, 21, 20, 8],  // an ice-blue arm and a gold one (the seed's two arms are the first two), ultramarine, coral, magenta; 28i-7: blue-violet wisps read as Jellyfish Bloom
  'cyberpunk':          [2, 20, 10, 18, 7],       // hot pink, magenta, purple, ultramarine, ice: one neon arc (28i-7: lime and orange summed it to grey-teal)
  'acid-trip':          [2, 0, 16, 10, 1, 18],    // psychedelic neon: hot pink, yellow, teal, purple, orange, ultramarine
  'bass-drop':          [4, 11, 20, 18, 9, 7],
  'microscopic-chaos':  [16, 21, 17, 18, 2, 6],   // bioluminescent dark-field slide: teal, coral, amber, ultramarine, hot pink, emerald
  'aurora-borealis':    [19, 6, 16, 23, 20],      // oxygen's green low, nitrogen's violet and pink on the top edge; 28i-7: seven dyes kept the violet out of the window
  'solar-flare':        [17, 0, 1, 21, 3, 4],
  'jellyfish-bloom':    [20, 2, 23, 10, 16, 7],
  'fractal-dream':      [18, 10, 20, 7, 16, 23],  // cohesive cosmic jewel family: ultramarine, purple, magenta, icy blue, teal, lavender
  'velvet-underground': [18, 20, 11, 23, 21, 10],   // ultramarine, magenta, raspberry; then each pool's second: lavender, coral, purple (PLAN 25h)
  'neon-coral-reef':    [21, 2, 17, 0, 16, 7],
  'stardust-collapse':  [18, 16, 20, 10, 8],       // deep ultramarine, electric teal, nebula magenta, royal purple and cosmic blue-cyan (zero yellow/orange/brown)
  'turing-print':       [16, 17, 20, 8, 2],       // teal, amber, magenta, blue and hot pink pools for the print to carve through
  'poster-1969':        [1, 21, 17, 18, 10],
  'fillmore-wash':      [5, 10, 9],
  // The dye mixes like filters, so a set is chosen for what its overlaps make:
  // amber over teal is a flat green and amber over ultramarine is mud, which
  // is what the first gallery of this set showed on four plates.
  // The three that show off a part of the app nothing else used.
  'oil-and-water':      [17, 16],             // amber oil, teal water
  'red-cabbage':        [2, 20, 16, 19, 10],  // hot pink acid, violet neutral, teal-green base across the dish
  // Ferroin's red and blue fronts turn the plate as the waves sweep across it.
  'chemical-clock':     [16, 20, 19, 8, 3],   // teal, magenta, emerald, ultramarine and red indicator pools under the ferroin waves
  'magnet-garden':      [17, 1, 0],           // one warm family: a bright gold for the dark ferrofluid to stand on
  'ferro-paint':        [0, 1, 21, 7, 9],     // yellow, orange, coral, icy blue, cobalt: warm and cool kept in separate cells (PLAN 9ag; 28i-7 took cool out because alternating warm/cool cells went brown)
  'ferro-drop':         [16, 18, 20],          // jewel teal, ultramarine, vivid magenta: rich backlit contrast for thin deliberate ferrofluid channels (PLAN 29e)
  'lava-lamp':          [4, 1, 20, 17, 21, 11],  // the wax: crimson, orange, magenta, amber, coral, raspberry
  'roy':                [3, 0, 9],            // red, yellow, cobalt: the three a comic was printed in (the print snaps to them anyway)
  'home-movie':         [1, 21, 17, 0, 16, 19], // the colours a Super 8 cartridge loved
  'clock-glass':        [10, 3, 17, 9, 21, 16], // purple water; red, amber, cobalt, coral and teal oil (the seed lays the first as the water; 28i-7: a second family)
  'splodascope':        [9, 0, 6, 3, 2],        // thinner cobalt water (47z-1e, SPLOD_WASH = 0.18); yellow, green, red and hot pink oil
  'tide-pool':          [23, 11, 21, 17, 16, 18, 12, 22],  // a wash each of lavender, raspberry, coral, amber, teal and ultramarine, rust and midnight for the marks (lib/tideLay.ts names them in this order)
  'foam-cells':         [12, 7, 17, 23],           // rust water (sienna) in the films; pale icy blue, amber and lavender cells (47z-5)
  'foam-light':         [15, 15],                  // clear: Pure White is no dye, so every colour is Dark Field's ring (47b-6)
  'night-sea':          [18, 17, 16],              // a few ultramarine, amber and teal drops in the dark water, the glow's cyan the brightest thing (48c-5)
  'mica-silk':          [10, 6, 0, 19, 18],        // royal purple, electric green, sunshine yellow, deep jade and ultramarine silk (34a-11)
  'schlieren-plume':    [1, 16, 20, 18, 0],        // vivid rainbow knife-edge Schlieren: orange, teal, magenta, ultramarine, yellow (34a-11)
  'polymer-whip':       [7, 20, 17, 6, 18],        // electric cyan, magenta, amber, emerald and ultramarine polymer webs (34a-11)
  'oobleck-drop':       [18, 2, 16, 10, 1],        // ultramarine, vibrant hot pink, jewel teal, royal purple and molten orange speaker-cone fingers (34a-11)
  'living-silk':        [18, 17, 2, 16, 20, 6],    // rich multi-order Michel-Lévy birefringence: ultramarine, amber, hot pink, teal, magenta, emerald (34a-11)
  'black-opal':         [18, 16, 20, 6, 10],       // Australian Lightning Ridge black-opal obsidian fire: ultramarine, jewel teal, vivid magenta, electric emerald, royal purple (34a-11)
  'opal-lava':          [4, 16, 20, 10, 1, 6],     // rich obsidian-opal Bragg lava: deep crimson, electric teal, hot magenta, royal purple, molten orange and emerald (34a-11)
  'mica-tide':          [18, 16, 20, 9, 17],       // rich abyssal ultramarine, jewel teal, vivid magenta, deep cobalt and molten amber mica (34a-11)
  'schlieren-cinema':   [2, 7, 17, 18, 6],         // vibrant color-slide Schlieren thermal plumes: hot pink, icy cyan, amber, ultramarine, emerald (34a-11)
  'velvet-whip':        [7, 20, 17, 6, 18],        // dark-field ferrofluid labyrinth with electric cyan, hot magenta, molten gold, emerald and ultramarine (34a-11)
  'quantum-walkers':    [16, 10, 2, 18, 0],        // jewel teal, royal purple, hot magenta, ultramarine and gold pilot-wave corrals (34a-12)
  'chiral-edge':        [16, 20, 17, 18, 2, 7],    // multi-spectral jewel chiral edge waves: teal, magenta, gold, ultramarine, hot pink, cyan (34a-12)
  'glass-pearls':       [7, 20, 17, 16, 23],       // prismatic cyan, magenta, amber, teal and lavender refracting pearls (34a-12)
  'star-in-a-jar':      [7, 20, 18, 17, 10],       // electric cyan, magenta, ultramarine, amber and violet dyes, each a filter on the bubbles' white light (34a-12)
  'ebru-marble':        [9, 3, 17, 16, 15],        // cobalt, vermilion, ochre gold, teal and cream for combed Ebru marbling (34a-17)
  'glass-slip':         [9, 20, 1, 16, 18],        // deep cobalt, vivid magenta, molten orange, jewel teal and ultramarine stick-slip ribbons (34a-17)
  'magnetic-lattice':   [16, 2, 0, 18, 10],        // vibrant multi-hue crystal superlattice: electric teal, hot pink, sunshine yellow, ultramarine and royal purple (34a-18)
  'mercury-dew':        [18, 7, 22, 16, 23],       // abyssal indigo, chrome cyan, midnight, teal and lavender for 3D SSFR mercury droplets (34a-20)
  'xenon-caustics':     [15, 7, 17, 2, 16],        // xenon white, cyan, amber, hot pink and teal for forward chromatic photon caustics (34a-20)
  'opal-milk':          [21, 17, 23, 15, 11],      // warm coral, amber, lavender, pearl white and raspberry for dipole SSS emulsion (34a-20)
  'slime-veins':        [6, 17, 16, 18, 0],        // emerald, amber gold, teal, abyssal indigo and yellow for Physarum chemotaxis veins (34a-21)
  'frost-garden':       [7, 15, 16, 18, 23],       // icy blue, crystal white, teal, indigo and lavender for DLA frost crystal dendrites (34a-21)
  'fractal-tunnel':     [17, 20, 16, 10, 4, 6],    // molten gold, nebula magenta, electric teal, royal purple, crimson and emerald for 3D KIFS fractal corridor
  'glow-ink':           [2, 16, 0, 16],            // under the black light: hot pink glows orange, teal blue, lemon green, and blue again, so what mixes goes cyan and not olive (62-1)
  'embers':             [17, 1, 4, 21, 12],         // over a fire: amber and orange, crimson and coral, and sienna oil; one warm family, so what mixes stays an ember's colour (62-2)
  'edge-light':         [16, 20, 17, 18, 2],       // vivid jewel trace in the oil rims: teal, magenta, amber, ultramarine, hot pink (62-4)
  'night-rings':        [16, 18],                  // no dye laid at rest; luminol shines blue on the activator wave fronts alone (62-5)
  'chemical-garden':    [9, 16, 12, 19],           // cobalt, copper's teal, iron's sienna and nickel's green: each a salt's own colour (48t)
  'vortex-rings':       [22, 7],                   // the two rings' dyes, magenta and icy blue, as their light (56-1b)
  'louche':             [18, 16, 10],              // four ultramarine, teal and purple drops in the dark water (plainSeed), deep enough that the cloud's white is the brightest thing (48s, 48s-6, 48s-7)
  'spark-field':        [18, 20, 16, 17],          // rich lumia nebula behind the sparks: ultramarine, magenta, teal and amber (59-18)
  'fizz':               [7, 16, 18],               // ice, teal and ultramarine over Oil & Water's dish: on its amber the small bubbles read as dirt (59-18)
  'drifting-light':     [21, 18, 2, 16],           // coral folding into ultramarine through mauve, then hot pink and teal as the hue walk goes; coral with teal met in grey (59-18)
  // The owner's lace still: a pale lavender wash, cobalt, coral, and icy blue as the cobalt's
  // accent. The yellow lace is the film's own dye, not one of these: a yellow in the water
  // under a yellow film laid an olive-black blot in the lab.
  'saffron-lace':       [23, 9, 21, 7],
  'windblown':          [9, 23, 21, 17, 19, 22, 12], // cobalt, lavender, coral, amber, jade, midnight, sienna: what its paints are mixed from (sim/paintLay.ts, PAINTS)
  'spiral-galaxy':      [18, 0, 10, 20, 17],       // ultramarine arms, a yellow middle with a little amber (all amber went red in 15 s), purple, magenta round the middle (sim/areaLays.ts)
  // Fully saturated sets only: white and graphite wash out fast under
  // subtractive mixing, and at this magnification the highlights and the
  // blacks come from the cell rings and lacing, not from the dye. The three
  // used to share one warm set on three dark reds; each now has its own
  // ground and its own family, so the three read as three.
  'macro-bead':         [16, 17, 20, 1, 18, 2],
  'cell-bloom':         [20, 23, 18, 17],
  'lace-run':           [17, 20, 16, 1, 7, 18],    // molten amber, magenta, teal, orange, icy cyan and ultramarine lacing veins
  // Six dyes of six families rather than one: the point of this one is that
  // a person gets a colour of their own.
  'crowd-plate':        [17, 20, 16, 21, 18, 6],
  // The three built on the liquids. Food colouring for the marbling dish,
  // interference hues for the film, and slow deep dyes for the shear.
  'milk-marble':        [0, 17, 2, 20, 8, 16, 6],
  'soap-film':          [21, 17, 20, 2, 23, 16], // 28i-7: warmer until 28i-4 (was violet strands on black)
  // Derived looks with bespoke palettes so each reads with its own vivid identity:
  'moire-waves':        [16, 20, 17, 18, 7, 2],  // jewel teal, magenta, amber, ultramarine, cyan, hot pink
  'moire-ripple':       [3, 9, 7, 18, 16, 20],   // vivid red water base contrasted with abundant cobalt, icy blue, ultramarine, teal and magenta blobs
  'moire-groove':       [17, 2, 16, 18, 21, 0],  // high-contrast amber, hot pink, teal, ultramarine, coral, gold
  'gel-tiles':          [2, 16, 17, 18, 6, 20],  // rich multi-hue liquid under the turning gel tiles
  'slit-gate':          [20, 7, 17, 18, 2, 16],  // electric psychedelic star-gate streaks
  'slit-tunnel':        [18, 2, 17, 16, 7, 20],  // fast neon liquid streaks rushing down the tunnel
  // The owner's saved looks (presetsOwner.ts, PLAN 34b-7). Their saved dyes
  // could not be read off the Mac (the app's storage is closed to this, and a
  // set's file carries only looks in the set), so each is the family the
  // owner's own papers and LED already named: Classical Vibe's sienna and ice,
  // Mushy Mushy's lavender, cobalt and jade, Soapy Mess's amber and blue,
  // with the neighbours that keep a mix from going to mud.
  'classical-vibe':     [17, 16, 12, 7, 21],    // amber, teal, sienna, ice, coral: warm and cool, the plate as it played
  'mushy-mushy':        [23, 16, 20, 17, 9, 21], // rich lavender, teal, magenta, amber, cobalt, coral diversity
  'soapy-mess':         [17, 8, 20, 16, 7],     // amber, blue, magenta, teal, ice: a soap film's own orders of colour
};

/*
  The dye a look with no seed of its own opens on (fluidSimulation.ts
  layLook's last case): so many soft discs, of this radius in the plate's
  cells and this much dye at the middle, at seeded places, one of the look's
  dyes each. Every look but those named here keeps the five wide pools it
  always opened on (the discs are drawn from the plate's dice in the same
  order, so those looks' plates are what they were).

  Louche (PLAN 48s-6): its look is the ouzo's white, and the Mac's first film
  of it (2026-11-27) found the five pools spread over 40 to 60% of the dish
  in cyan, blue and violet, with the cloud a tenth of the frame beside them.
  Because the automation holds a look's dye at what its seed laid (lib/
  dyeTarget.ts lookTarget: the target is the seed's own mean below the
  look's budget), a smaller seed is also less dye poured for the rest of the
  show. Three small deep drops, one of each of its dyes, give the white
  something to lie over without being the picture.

  Then the middle (PLAN 48s-7). Filmed on the Mac, the three small drops
  (9% of the dish over 0.2) left it 72 to 80% near black with the purple
  barely there, and with so little colour for a drop to move the film's
  swells fell from 4.9 to 1.0 a minute. The owner asked for a version
  between the two: four drops of radius 9 and 1.6 at the middle colour
  24% of the dish at seed 1 (22 to 26% over seeds 1 to 3), against 9% and
  the pools' 61%, with a quarter of the pools' dye.
*/
const PLAIN_SEED: Record<string, readonly [number, number, number]> = {
  'louche': [4, 9, 1.6],
  // Chemical Garden (48t): four small spots of the salts' colours, so the dish opens dark and the walls are the picture.
  'chemical-garden': [4, 4, 1.4],
  // Drifting Light (59-18): clear glass. Two faint veils were tried and drew as a grey disc over the light.
  'drifting-light': [0, 0, 0],
  // Spark Field (59-18): clear water, so every spark is on black.
  'spark-field': [0, 0, 0],
  // Windblown: its paint is laid in strokes at the solver's own grid (sim/paintLay.ts), so no discs.
  'windblown': [0, 0, 0],
  // Glow Ink (62-1): clear water; its opening is a dozen strokes of its own needle (sim/solverLay.ts layPlainPreset).
  'glow-ink': [0, 0, 0],
  // Edge Light (62-4): clear water, so all that is between the rims is black.
  'edge-light': [0, 0, 0],
  // Night Rings (62-5): clear gel, so only the activator's luminol rings shine on black.
  'night-rings': [0, 0, 0],
  // Vortex Rings (56-1b): clear water; the rings paint the only dye there is.
  'vortex-rings': [0, 0, 0],
  // Tide Pool lays its own washes (lib/tideLay.ts), and nothing else is painted over them.
  'tide-pool': [0, 0, 0],
};
const PLAIN_SEED_DEFAULT = [5, 15, 2.0] as const;

/** How a look with no seed of its own lays its dye: [discs, radius in cells, dye at the middle]. */
export const plainSeed = (id: string): readonly [number, number, number] => PLAIN_SEED[id] ?? PLAIN_SEED_DEFAULT;

export const PRESET_INJECT_STYLES: Record<string, string[]> = {
  'classic':            ['drop'],
  'comet':              ['pour', 'streak'],
  'galaxy':             ['spray', 'streak'],
  'cyberpunk':          ['streak', 'splatter'],
  'acid-trip':          ['splatter', 'spray'],
  'bass-drop':          ['splatter', 'drop'],
  'microscopic-chaos':  ['pour'],
  'aurora-borealis':    ['streak', 'spray'],
  'solar-flare':        ['splatter', 'streak'],
  'jellyfish-bloom':    ['pour', 'drop'],
  'fractal-dream':      ['streak', 'spray'],
  'velvet-underground': ['pour', 'drop'],
  'neon-coral-reef':    ['streak', 'drop'],
  'stardust-collapse':  ['spray', 'splatter'],
  // These three had no entry and were quietly taking the 'drop' default —
  // found by `npm run plate`, which is the whole reason it exists.
  'turing-print':       ['drop'],                 // each drop of reagent a place a pattern grows from
  'poster-1969':        ['pour', 'drop'],
  'crowd-plate':        ['drop', 'pour'],
  'macro-bead':         ['drop', 'splatter'],
  'cell-bloom':         ['pour', 'drop'],
  'lace-run':           ['pour', 'streak'],
  'milk-marble':        ['drop'],
  'soap-film':          ['pour', 'drop'],
  'oil-and-water':      ['drop', 'pour'],
  'red-cabbage':        ['drop'],
  'chemical-clock':     ['drop'],
  'magnet-garden':      ['pour'],                 // a pour is what lays the ferrofluid
  'ferro-paint':        ['drop', 'pour'],
  'ferro-drop':         ['drop', 'pour'],
  'lava-lamp':          ['pour', 'drop'],         // wax poured in, a drop now and then to start a plume
  'roy':                ['pour', 'drop'],         // big flat shapes, and a drop now and then to break one
  'home-movie':         ['drop', 'pour'],
  'clock-glass':        ['drop'],                 // drops that find the middle of the dome on their own
  'splodascope':        ['drop'],                 // a drop at a time into the crowd, as an eyedropper does
  'tide-pool':          ['drop'],
  'foam-cells':         ['drop'],                 // a drop into the foam presses its neighbours aside
  'foam-light':         ['drop'],
  'glow-ink':           ['drop'],                 // a drop now and then; the needle draws the rest (62-1)
  'embers':             ['drop'],
  'edge-light':         ['drop'],
  'night-rings':        ['drop'],
  'night-sea':          ['drop'],                 // a drop now and then into the dark sea (48c-5)
  'mica-silk':          ['drop', 'pour'],
  'schlieren-plume':    ['drop'],
  'polymer-whip':       ['pour', 'drop'],
  'oobleck-drop':       ['drop', 'pour'],
  'living-silk':        ['drop'],
  'black-opal':         ['drop', 'pour'],
  'opal-lava':          ['drop'],
  'mica-tide':          ['drop'],
  'schlieren-cinema':   ['drop'],
  'velvet-whip':        ['drop', 'pour'],
  'quantum-walkers':    ['drop'],
  'chiral-edge':        ['drop', 'pour'],
  'glass-pearls':       ['drop'],
  'star-in-a-jar':      ['drop'],
  'ebru-marble':        ['drop', 'pour'],
  'glass-slip':         ['drop', 'pour'],
  'magnetic-lattice':   ['pour', 'drop'],
  'mercury-dew':        ['drop'],
  'xenon-caustics':     ['drop', 'pour'],
  'opal-milk':          ['drop', 'pour'],
  'slime-veins':        ['drop', 'pour'],
  'frost-garden':       ['drop'],
  'fractal-tunnel':     ['drop', 'pour'],
  'louche':             ['drop'],                 // a dropper's drops: each one a bloom or a window (48s)
  'chemical-garden':    ['drop'],                 // a dropper of salts: each drop a wall where it meets the water glass (48t)
  'vortex-rings':       ['drop'],                 // a drop if a hand adds one: the rings paint their own (56-1b)
  'spark-field':        ['drop'],
  'drifting-light':     ['drop'],                 // a hand's drop: nothing pours here by itself (59-18)
  'saffron-lace':       ['drop'],                 // an eyedropper's drops: each one a hole in the film, or more film
  'windblown':          ['drop'],
  'spiral-galaxy':      ['drop'],
  'classical-vibe':     ['pour', 'drop'],
  'mushy-mushy':        ['drop', 'splatter'],
  'soapy-mess':         ['pour', 'drop'],
};

/**
 * What is actually in the dish for each preset.
 *
 * Injection styles say how the automation puts colour on the plate. This says
 * what the colour *is* — and for four of the nine liquids that changes what
 * the plate does for the next half minute, not just how the drop looked going
 * in. Soap makes colour flee and curl; glycerine crawls where the plate flows;
 * milk holds its own edge; silicone opens a ring. The other five carry no
 * behaviour at all, and that is the point of listing them: a run of `water`
 * entries is how a preset says *mostly nothing, once in a while something*.
 * `['water', 'water', 'soap']` is a plate that gets broken open every third
 * dose; `['soap', 'silicone']` is a plate that never stops reacting.
 *
 * A preset with no entry here gets no liquid and behaves exactly as it did
 * before any of this existed, which is what every user preset saved before
 * today does.
 */
export const PRESET_LIQUIDS: Record<string, string[]> = {
  // ── The originals ────────────────────────────────────────────────
  // Oil and water, the thing being imitated done the way it was done: fresh
  // oil cells and now and then a drop of the water (38w-1). The old soap is
  // gone: soap lowers the tension the water films between cells rest on.
  'classic':            ['oil', 'water', 'oil'],
  'comet':              ['syrup', 'glycerine'],
  // Points of light that must not feather at the edge, and are white anyway.
  'galaxy':             ['water', 'milk'],
  // Syrup is heavier than the water it is in, so it goes down the slope
  // while everything else drifts — which is what depth looks like.
  // Neon wants hard edges and punched holes, not a soft wash.
  'cyberpunk':          ['water', 'silicone', 'reagent'],
  // A blob that crawls while the oil around it climbs — which is the lamp.
  // Alcohol is lighter than all of it and carries heat, so it is what goes
  // up: the lamp needs something to rise, not only something to sit.
  'acid-trip':          ['soap', 'silicone'],
  // Each hit blows a clear hole and the colour runs off the rim of it.
  'bass-drop':          ['water', 'soap'],
  // This one is about colour and rotation; the plate should stay out of it.
  'microscopic-chaos':  ['water', 'glycerine'],
  // Curtains have to drape rather than blow away: body, not tension.
  'aurora-borealis':    ['water', 'glycerine'],
  // Heat drives this one, and alcohol is the liquid that answers heat.
  'solar-flare':        ['water', 'soap', 'alcohol'],
  // A bell holds its shape and lags the water it is drifting in.
  'jellyfish-bloom':    ['water', 'milk'],
  'fractal-dream':      ['water', 'silicone', 'reagent'],
  // Three pools apart, one liquid each, poured into its own area of the
  // dish (lib/plateAreas.ts): glycerine that holds, soap the bass breaks
  // open, syrup that settles. Ink was here, and did nothing a pool showed.
  'velvet-underground': ['glycerine', 'soap', 'syrup'],
  // Filaments are what a Marangoni front curls into.
  'neon-coral-reef':    ['water', 'soap', 'silicone'],
  'stardust-collapse':  ['water', 'soap'],

  // ── The light-show and photographic looks ────────────────────────
  // Wilfred's plate is nearly clear; what moves it is thickness, not dye.
  // And soap, for the one of its three areas whose veil spreads and opens (lib/plateAreas.ts).
  // Boyle put reactions on the platen — cells growing, then carried off.
  // The reagent is what the reaction grows from (26c); water is the dish's own.
  'turing-print':       ['reagent', 'water'],
  // The flat hard-edged poster: two dyes that refuse to blend into a third.
  // This is the look the repel channel was written for.
  'poster-1969':        ['milk', 'ink'],
  // Round drops that stay round for as long as the photograph does.
  // Razor edges and lacing on the same bead.
  'macro-bead':         ['silicone', 'milk'],
  // Silicone oil is literally how a pour painter makes cells.
  'cell-bloom':         ['silicone', 'oil'],
  'lace-run':           ['soap', 'silicone'],
  // Hands on the glass: every dancer breaks the film a little.
  'crowd-plate':        ['water', 'soap'],

  // ── The two that only exist because the liquids do ───────────────
  'milk-marble':        ['milk', 'milk', 'soap'],
  'soap-film':          ['soap', 'water'],

  // ── The three that show off a part of the app ────────────────────
  // Oil will not wet the ferrofluid, so the pools stand apart from it.
  'oil-and-water':      ['oil', 'water', 'oil'],
  'red-cabbage':        ['acid', 'base', 'water'],
  'chemical-clock':     ['water', 'activator'],  // the gel's touches (PLAN 25i), in its areas
  'magnet-garden':      ['water', 'oil'],
  'ferro-paint':        ['water', 'oil', 'water'],
  'ferro-drop':         ['water', 'oil', 'water'],
  // Wax that is heavier than the liquid round it, and a liquid thick enough
  // that it falls in plumes rather than drops.
  'lava-lamp':          ['glycerine', 'water'],
  // Poster, 1969's pair: two dyes that hold their own edge and refuse to
  // blend into a third, so a shape stays one ink with a line round it.
  'roy':                ['milk', 'ink'],
  'home-movie':         ['water', 'water', 'soap'],
  // Oil that rounds into bodies, as a clock-glass dish is laid; syrup finds
  // the low point of a curved glass, which is the middle.
  'clock-glass':        ['oil', 'water', 'oil', 'syrup'],
  // More oil into the crowd, and now and then the soapy water that holds the films.
  'splodascope':        ['oil', 'oil', 'water'],
  // More oil presses a new cell in among the others; the water wets the films.
  'tide-pool':          ['oil'],                  // its bodies, which its lay pours itself (engine/lay.ts doses no more): a drop of water punches a hole through a wash
  'foam-cells':         ['oil', 'water'],
  'foam-light':         ['oil', 'water'],
  // Sea water with drifting plankton patches, thinned by clear water drops (PLAN 48c-1, 48c-2).
  'night-sea':          ['plankton', 'water', 'water'],
  'mica-silk':          ['glycerine', 'water'],
  'schlieren-plume':    ['syrup', 'water'],
  'polymer-whip':       ['glycerine', 'oil'],
  'oobleck-drop':       ['syrup', 'oil'],
  'living-silk':        ['oil', 'glycerine'],
  'black-opal':         ['oil', 'water'],
  'opal-lava':          ['oil', 'water', 'oil', 'syrup'],
  'mica-tide':          ['plankton', 'glycerine', 'water'],
  'schlieren-cinema':   ['syrup', 'water'],
  'velvet-whip':        ['ferrofluid', 'glycerine', 'oil'],
  'quantum-walkers':    ['oil', 'water'],
  'chiral-edge':        ['oil', 'glycerine'],
  'glass-pearls':       ['oil', 'syrup', 'water'],
  'star-in-a-jar':      ['water', 'glycerine'],
  'ebru-marble':        ['oil', 'water', 'oil', 'glycerine'],
  'glass-slip':         ['oil', 'syrup', 'water'],
  'magnetic-lattice':   ['ferrofluid', 'oil', 'water'],
  'mercury-dew':        ['oil', 'glycerine', 'water'],
  'xenon-caustics':     ['oil', 'water', 'glycerine'],
  'opal-milk':          ['milk', 'ouzo', 'oil'],
  'slime-veins':        ['oil', 'glycerine', 'water'],
  'frost-garden':       ['oil', 'water', 'glycerine'],
  'fractal-tunnel':     ['oil', 'water'],
  'glow-ink':           ['water'],
  'embers':             ['syrup', 'oil'],
  // A drop of oil is a new rim; the water between keeps the oils from closing into one.
  'edge-light':         ['oil', 'water'],
  // The gel's touches (62-5): activator drops in the kick's and snare's places.
  'night-rings':        ['water', 'activator'],
  // A third of the drops are Ouzo, which bloom white in the water; a third Alcohol, which thins a
  // bloom it lands on and clears it at the second drop (presetsOuzo.ts has the sums; PLAN 48s).
  // 48s-7: still half Ouzo, so the cloud leads, and a third Alcohol (a quarter before), which
  // dissolves the droplets where it lands: the oil the dish gathers late is cleared more often
  // and the white stays in thin ribbons, where 48s-6's film found it opaque by the half minute.
  'louche':             ['ouzo', 'ouzo', 'water', 'alcohol', 'alcohol', 'ouzo'],
  // The salt five drops in six, into a dish of water glass (Water Glass 1), and the bottle's own
  // water glass the sixth, so a garden that has used its silicate up is given more (presetsGarden.ts; PLAN 48t).
  'chemical-garden':    ['metalsalt', 'metalsalt', 'metalsalt', 'waterglass', 'metalsalt', 'metalsalt'],
  'vortex-rings':       ['water', 'water'],
  'spark-field':        ['water'],
  'drifting-light':     ['water'],
  // Oil poured onto a clear film joins it (it thickens where it lands, and tears again);
  // soap and alcohol are solvents that open a hole where they land (PLAN §20b); glycerine
  // is the lavender wash's body, which holds its place under the film.
  'saffron-lace':       ['glycerine', 'soap', 'oil', 'alcohol'],
  'windblown':          ['water', 'glycerine'],    // colour in the paint: a soap or an oil would open a hole in the strokes
  'spiral-galaxy':      ['glycerine', 'water'],    // colour only: soap and alcohol open the film, oil thickens it
  // The owner's looks: Classical Vibe a thin water, nothing but dye; Mushy Mushy
  // thick, with the activator that sets its reaction going; Soapy Mess soap on water.
  'classical-vibe':     ['water'],
  'mushy-mushy':        ['syrup', 'water', 'activator'],
  'soapy-mess':         ['soap', 'water', 'water'],
  'moire-ripple':       ['oil', 'oil', 'silicone', 'water'],
};

/*
  Vortex Rings is on hold (lib/vortexHold.ts, PLAN 56-1k) and so not laid as a
  look. Its rows above are kept for when it returns, but a row for a look the
  app does not have is a stale row (`npm run plate`: every key is a preset
  that exists), so while it holds they are taken out here, at load.
*/
if (VORTEX_ON_HOLD) {
  for (const table of [PRESET_CONTRACTS, PLAIN_SEED, PRESET_INJECT_STYLES, PRESET_LIQUIDS]) {
    delete (table as Record<string, unknown>)['vortex-rings'];
  }
}

/**
 * How each look pours its ferrofluid when it is laid (src/lib/phasePour.ts).
 *
 * Keyed by preset, as the dye's seed is (seedPreset), because it is the plate
 * as the look lays it and not a control: it acts once, when the look is laid
 * or the Ferrofluid slider pours onto a bare plate, and nothing is gained by
 * moving it mid-show. A look not listed pours the ring every look has always
 * poured. `npm run plate` checks every entry is a look that pours any.
 */
export const PRESET_PHASE_POUR: Record<string, PhasePourShape> = {
  // Colored I and II: ferrofluid worked through the colour edge to edge.
  'ferro-paint':        'scatter',
  // Ferro Drop (PLAN 29e): one body near the middle for the calm magnet walk.
  'ferro-drop':         'onedrop',
};
/**
 * The one place a look's pour is looked up, for the app and the lab alike.
 * By the built-in id, as the dye's seed is, so a look saved from Ferro Paint
 * under a new name pours the ring, as it lays the default dye.
 */
export const phasePourShape = (presetId: string): PhasePourShape => PRESET_PHASE_POUR[presetId] ?? 'ring';

/**
 * The looks that lay their own back plate (PLAN 47b-11, lib/backDepth.ts):
 * on a two-plate look the back plate is the front's twin, poured with its
 * dyes but laid with nothing, so a look whose picture is the next layer down
 * (Foam Light's deeper foam) lays its own seed on the back plate too. Each
 * plate draws from its own dice (`plate.fluid.<layer>`, FluidSimulation's
 * rng), so the back foam's cells are not the front's.
 */
export const LAYS_BACK: ReadonlySet<string> = new Set(['foam-light', 'tide-pool']);

/** Liquid id to its definition, for the dose the automation pours. */
export const LIQUIDS_BY_ID = new Map(DEFAULT_LIQUID_TYPES.map(l => [l.id, l]));

/**
 * How strong an automated dose is, against a hand on the dropper at 1.
 *
 * A person adds soap once and watches what it does. Automation adds something
 * every second or so for as long as the show runs, so each dose is a fraction
 * of a real one and is scaled again by whatever headroom the plate has left.
 */
export const AUTO_DOSE = 0.35;

/*
  A look of the moiré pack (presetsMoire.ts, PLAN 45a) is a house look with
  two printed sheets on the stage: the sheets are on the lamp's side of the
  glass, and the plate under them is the house look's, poured the same way.
  So its dyes, its pours, its dish and its ferrofluid's pour are its house
  look's, entered here under its own id, because every reader (the seed, the
  automation, the bottles, `npm run plate`) looks a look up by the id it has.
  Copied rather than written out again so the two cannot drift: retune Clock
  Glass's oils and Moiré Ripple's follow.
*/
/*
  A stacked look (presetsStacked.ts) is the same: its front plate is its front
  look, entered under its own id the same way. Its back plate is laid by the
  back look's own id, as any Go to Back Plate is. A kind look (presetsKinds.ts,
  PLAN 59-18) is a house look's dish with one machine in front of it or behind
  it, so its plate is its house look's too.
*/
const MOIRE_BASE: ReadonlyMap<string, string> = new Map([...MOIRE_LOOKS.map(m => [m.id, m.from] as const), ...CUT_LOOKS.map(m => [m.id, m.from] as const), [LOGO_STENCIL_LOOK.id, LOGO_STENCIL_LOOK.from] as const, ...STACK_BASE, ...VIDEO_BASE, ...KIND_BASE]);
/*
  28i-7: a pack look may name its own dyes above its house look's (the film of
  2026-11-11 found Star and Waves the same rainbow grid, both Classic's dyes):
  an entry already in a table is kept, and the seed lays it (seedPreset reads
  the look's own contract).
*/
for (const [id, from] of MOIRE_BASE) {
  for (const table of [PRESET_CONTRACTS, PRESET_INJECT_STYLES, PRESET_LIQUIDS, PRESET_PHASE_POUR] as Record<string, unknown>[]) {
    if (table[from] !== undefined && table[id] === undefined) table[id] = table[from];
  }
}

/**
 * The look whose plate a look lays: its house look for one of the moiré pack,
 * otherwise itself. The dye's seed (seedPreset) is written per house look, a
 * case for each, so a pack's look seeds as its house look does.
 */
// A saved look lays as the built-in it was saved from (lib/lookOrigin.ts, PLAN 59-53).
// And as the look whose opening picture it names, when it names one (lookOpening, PLAN 59-54).
export const plateLook = (id: string): string => MOIRE_BASE.get(lookOpening(id)) ?? lookOpening(id);
