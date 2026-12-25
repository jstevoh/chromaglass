import { MIX_CONTROLS, MIX_GRADES, MIX_SOURCE_INFO, fadeKey, gradeKey, type MixGrade, type MixSource } from './mixer.ts';
import { FADE_ROWS } from './mixFade.ts';
import { KALEIDO_MAX_FOLDS, KALEIDO_MIN_FOLDS } from './kaleido.ts';

/*
  What each knob and fader does, in one line, for the hover card on the desk
  and the press-and-hold card on the phone (PLAN.md 8j).

  Why it exists: a knob is 58 px wide, so its name is cut to "Magnet …" and
  "Chromat…", and the card that replaced it while you dragged hid the rest.
  The owner could not tell which of the Fluid Physics knobs was under the
  hand. The name now stays on the knob, and the whole of it, with this line, is
  one hover away.

  The rule for a line: say what moves on the plate when it goes up, in the
  words a person who has stood at a liquid light show would use, and name the
  real thing where there is one (surface tension, Marangoni flow, Beer-Lambert).
  Nothing here describes the range, which the value on the knob already
  shows. One sentence, under about 110 characters so the card stays a card.

  Keyed by the setting, the same key `midiKey` carries, so a knob or a fader
  finds its own line without its caller passing one. `npm run panel` fails on
  a pinnable control with no line here, so a setting added later cannot reach
  the desk unexplained.
*/
export const CONTROL_HELP: Record<string, string> = {
  // Master and sound
  dimmer: 'The house dimmer for the whole picture. Down is blackout.',
  stageMode: 'Darkens the desk and phone around the plate so the screen does not light your face.',
  deskBrightness: 'Dims the desk controls for a dark room without changing the plate.',
  closestViewers: 'How near the front row sits. Nearer makes presses, flicks, Plate Rock, sway and spin smaller; the liquid\'s own flow stays.',
  audioImpact: 'How hard the music moves the plate. At zero the plate ignores the sound.',
  automateRate: 'How fast Evolve wanders the look on its own. At zero it stays where you left it.',
  globalSpeed: 'How fast everything on the plate moves. It is a gentle curve, so most of the useful range is at the low end.',
  tempoSync: 'Lets the song set the plate\'s pace instead of the look. At the top, the music alone decides.',
  sensitivity: 'How loud the sound has to be before the plate notices it.',
  bassBoost: 'Gives the low end extra weight, so kicks and bass notes land harder.',
  beatPrediction: 'Fires kicks from the tempo clock a hair early rather than waiting to hear each one. Zero listens only.',
  inputDelay: 'How long after a pad hit or controller gesture begins it lands: a steady lag the hands learn. 0 lands it on arrival.',
  beatLead: 'How far ahead of a heard beat a predicted kick fires, to make up for the sound\'s trip through the room and the mic.',

  // Look
  dyeBudget: 'How full the plate runs, from mostly clear glass to wall to wall colour. The picked bottle leans as room drops.',
  turbulenceScale: 'Adds stirring to the flow: swirls at many sizes, from lazy to churning.',
  turbulenceDetail: 'How many sizes of swirl are stirred in, from broad eddies only to fine curls on top.',
  plateRock: 'A hand tips the dish with the beat, and the heavier colour runs downhill each way.',
  frameSway: 'Lets the music move the whole frame, not just the liquid. Kept at zero unless you want the picture itself to move.',
  plateTiltX: 'A hand tipping the flat plate: up dips the right edge, so heavy colour runs right and light oil rises. The middle is level.',
  plateTiltY: 'A hand tipping the flat plate: up dips the top edge, so heavy colour runs up the screen. The middle is level.',
  faradayHz: 'Sits the dish on a speaker at this frequency (under 10 plays as 10); shaken hard enough, the water stands in waves. Off at 0.',
  faraday: 'How hard the speaker shakes the dish, in g. Past the water\'s threshold the waves grow; a cord from the bass shakes it.',
  faradayHz2: 'Adds a second tone to the speaker (under 10 plays as 10) so two rings of waves lock into quasi-crystal stars. Off at 0.',
  faraday2: 'How hard the second tone shakes the dish, in g. Past threshold beside the first tone, squares open into rosettes.',
  faradayRock: 'Slips the strobe off the waves, in Hz, so crests and troughs slowly trade places and the pattern breathes. At 0 it stands still.',
  faradayGain: 'How strongly the waves bend the light on the wall: 1 is real water, higher racks the lens back so a bass pulse reads clearly.',
  logoRevealBeats: 'How many beats a revealed logo is held still to be read before rods drawn through it on the next kick tear it into streaks.',
  cutGels: 'Coloured gel or black card laid on the glass, moved by hand. 0 takes it off.',
  cutSpeed: 'How fast the hand moves the pieces: 1× is a move every two seconds.',
  cutCount: 'How many strips and dots, or how many tiles across.',
  cutSize: 'How large the pieces are cut.',
  cutHue: 'The first gel\'s colour, round the wheel. The others follow it.',
  cutSpread: 'How far the other gels\' colours sit from the first: 0 is one colour.',
  cutLiquid: 'How much dye lies on the glass with the pieces: 0 is clean glass and the bare lamp.',
  cutLift: 'How far off the glass the pieces lie: 0 is sharp, more is out of focus.',
  cutKick: 'The part the kick plays: it taps the big disc and its hoop up off the glass. Rests at 0 for a cord to move.',
  cutSnare: 'The part the snare plays: the strips fan open, or the half discs kick round. Rests at 0 for a cord to move.',
  cutHats: 'The part the hats play: the dots hop. Rests at 0 for a cord to move.',
  slitScan: 'A camera with a slit for a shutter films the liquid, and its film is shown as a tunnel. 0 is off.',
  slitSpeed: 'How fast the film runs. A cord from the level makes the tunnel run faster as the song builds.',
  slitReach: 'How much film is in view: how deep the tunnel is.',
  slitAt: 'Where on the liquid the slit stands: the ring\'s size, or the line\'s place.',
  slitSweep: 'How far the slit is carried across the liquid and back as the film runs. 0 holds it still, and the walls are plain streaks.',
  slitTurn: 'Turns the camera as the film runs: the tunnel winds into a spiral, the walls roll.',
  slitFlash: 'Brightens the lamp behind the slit: a hit is a bright band that runs down the tunnel. Rests at 0 for a cord to move.',
  slitGel: 'Drops a pink gel over part of the slit: a hit is a band of another colour down the tunnel. Rests at 0 for a cord.',
  slitShut: 'The shutter crosses the slit once each time this rises: a hit is one dark hairline down the tunnel. Rests at 0 for a cord.',
  vortexRings: 'Two smoke rings fired head on through the water over the plate, in three dimensions; the Vortex Rings look turns it on.',
  vortexEdge: 'Stretching against the water\'s thickness: low, the rings dim as they meet; high, their cores spin up about three times first.',
  vortexSpeed: 'How hard each ring is fired: faster rings meet sooner and, like a thinner liquid, spin up more. The bass adds to the next ring\'s speed.',
  vortexAngle: 'Tips the two rings opposite ways so they meet off axis: one side touches first and the rings twist as they meet.',
  vortexLight: 'How bright the rings\' light is. A ring glows brighter as its core spins faster (as the spin to the power 0.4).',
  vortexHold: 'Holds the rings where they are, and fires none on its own, until let go.',
  vortexHueA: 'The first ring\'s dye and light.',
  vortexHueB: 'The second ring\'s dye and light.',
  slosh: 'How much the dish\'s own momentum carries when it is tilted: the colour piles on the low edge and a wave rings back.',
  bubbles: 'Trapped air bubbles on the plate. A few go a long way.',
  bubbleMelt: 'How fast the bubbles\' air dissolves into the liquid, the small ones first. Off is nature\'s rate, where a bubble stays all night.',
  bubbleDrift: 'Bubbles wander by themselves, toward the deep middle of the dish and warm or soapy liquid. Halfway is nature; off, they ride the flow.',
  bubbleRaft: 'Bubbles pull each other into rafts and stay apart longer before two become one. Halfway is nature; off, they ignore each other.',
  saturationBoost: 'Colour strength of the finished picture, from washed out to vivid.',
  edgeRelief: 'The curved rim where a blob of liquid meets the glass: a dark edge and a bright refracted highlight.',
  dyeIndexBoost: 'How much the dye bends light. ×1 is real dye, too faint to see; turn it up for bright and dark lines at every dye edge out of focus.',
  crispEdges: 'Draws the line where oil meets water as sharp as a real dish shows it, instead of a soft band a few pixels wide.',
  projectorFocus: 'Moves the projector\'s focus off the liquid, so each drop bends the lamp\'s light into dark edges, bright rims and cores.',
  lacing: 'Pale threads along the line where two colours meet, finer where the flow pulls them apart.',
  benDay: 'Prints the picture as a comic: flat inks with the tones laid down as even dots.',
  sharpness: 'Sharpens soft colour gradients over solver steps so edges stay crisp; already-sharp oil rims barely change.',
  particles: 'Carries the dye on tiny particles, so fine structure survives instead of blurring away within a second.',
  particleMix: 'How far a particle\'s own colour is trusted over the grid\'s. Needs Dye Particles.',
  granulation: 'Pigment separating into a fine speckle that travels with the dye. Off by default: dye in solution is smooth.',
  grainScale: 'How fine that speckle is. Higher is a finer grain. Needs Granulation above 0.',
  layerScaleVariety: 'Shows the second layer magnified and drifting, so one frame carries two scales of pattern. Needs 2 Layers.',
  boundaryContrast: 'How strongly edges show with Projector Focus off 50%, from half way up on one layer, and the back plate\'s rim with 2 Layers.',
  glossiness: 'Steepens the surface the lens sees. Zero is real. On dye alone it shows only with Dye Index Boost up; oil and pours show it at once.',
  colourBody: 'How solid the colour reads. Zero is the dye\'s own thin tint, one is an opaque body of colour.',
  postBlurRadius: 'A final soft blur that runs the shapes together. Needs Gooey Blending above 0.',
  melodyWalk: 'Each note of a tune lets go of a drop, low notes at one side of the plate and high ones at the other. Zero lays none.',
  kickBloom: 'Each kick throws a ring of dye outward from the bass spot. Zero is no ring.',
  beatSqueeze: 'Each kick presses a dent into the liquid, as if the top glass were pushed down on the beat.',
  beatAccent: 'Lets the press and the tip follow the bar: the one hits hardest, three lighter, the rest let go.',
  fingering: 'A press pushes the liquid out in radial fingers, the way a thin liquid does when it is squeezed (Saffman-Taylor).',
  beads: 'Hundreds of small dark-rimmed oil droplets riding the flow.',
  beadDrops: 'Turns the bead rings into round drops, each its own colour and acting as a lens.',
  dishSpread: 'Gives each layer its own dish, spread apart like projectors aimed at one screen.',
  cells: 'A fine network of cells on the lead plate, strongest in the middle of the dish.',
  openingVariety: 'How differently the look\'s first picture is set down each time it opens. At zero the pools go where the look has them.',
  hueJourney: 'Minutes per step of a slow walk through the look\'s dyes. At zero the hues are not walked.',
  backgroundLoop: 'Runs the layers behind the lead slower and calmer, a backdrop the live plate plays over.',
  dishVignette: 'The round edge of a projected dish: dark beyond the rim and a thin bright ring at it.',

  // Lamp
  lightPlay: 'Up close, a softbox above the glass: its reflection in each bubble\'s curved wall, by Fresnel\'s law. 0 is the light box alone.',
  lampMotion: 'How far the light the gloss catches wanders, so highlights keep moving over the liquid. The projector\'s own light stays put.',
  lampHotspot: 'The projector\'s lamp lever: at 0 the plate is lit evenly; off its mark the lens clips the corners, a hot spot with a coloured edge.',
  secondLamp: 'A second, cooler bulb beside the first: its light adds to one side of the hot spot.',
  lampGround: 'What the dye is seen on. Zero paints it as light on black, one has the lamp shining up through it.',
  heat: 'The projector lamp\'s heat in the dish: hold a finger on the glass to block the fan\'s air and boil the spot.',
  iridescence: 'Thin-film colour round bubbles: the camera sees the film\'s reflected rainbow, the projected plate the paler colours it lets through.',
  lampWarmth: 'The lamp\'s colour: neutral 6500 K down to a 3200 K halogen, with a soft vignette. Warmer is dimmer; lift Exposure.',
  transmission: 'How light passes through the dye: thin pale, thick deep. Zero is a flat glow.',
  exposure: 'On the lamp, the camera\'s iris: more light, every colour keeping its contrast. On black, thin dye reads as bare glass.',
  lumia: 'Coloured lamps thrown off slowly turning sheets of bent metal, as Wilfred\'s lumia was: soft folds of light, no beat, no dye.',
  gelWheel: 'A rotating four-colour gel over the lamp.',
  lumiaSpeed: 'How fast the lumia\'s metal turns: 1 is its own slow pace, higher drifts the folds of light sooner, 0 holds them. Needs Lumia above 0.',
  gelSpeed: 'How many turns a minute the gel wheel makes.',
  moireAmount: 'Two printed line sheets on the stage, multiplied into moiré fringes; 0 takes them off.',
  moireAngle: 'Turns the upper sheet against the lower: a few degrees makes the widest fringes.',
  moireSpin: 'Spins the upper sheet on its own, turns a minute; negative turns it back.',
  moireSlide: 'Slides the upper sheet sideways across the lower one.',
  moireRatio: 'The upper sheet\'s line spacing against the lower\'s: a little off 1 beats into rings.',
  moireDensity: 'How many lines each sheet prints across the frame\'s height.',
  moireGap: 'How far each sheet sits from the liquid: blurs the fine lines and lets the liquid bend the lower sheet.',
  moireCurl: 'The designs\' shape dial: the spokes\' sweep, the spiral\'s starts, the waves\' height, the groove\'s wiggle.',
  chemistry: 'A reaction-diffusion field grows patterns that deposit dye, like a chemistry bench rather than a clock.',
  chemistryPattern: 'Which pattern the reaction grows, from spots through stripes to a labyrinth.',
  chemistryWidth: 'How wide the reaction\'s stripes and spots run.',
  turingPrint: 'Draws the reaction as starch-iodine does, blue-black on the lamp.',
  turingInk: 'The print\'s colour. Zero is the starch\'s own indigo, above that a hue round the wheel.',
  turingDrift: 'How far the print\'s feed and kill rates wander over a minute or so, so the pattern keeps changing.',

  // Camera
  camera: 'The lens as a whole: refraction, depth of field, bloom and the sensor\'s roll-off. Zero is off.',
  lensType: 'Which lens the light goes through: projector types change the show, camera types the photo; Classic is today\'s picture.',
  cameraShutter: 'How long the camera\'s shutter stays open: what moves smears along its path. 1/48 s is film; Off is sharp.',
  lensFNumber: 'Sets the lens f-number directly (Nominal uses the chosen Lens Type stop and Aperture in the camera pass).',
  lensDistortion: 'Scales radial distortion: 1 is the lens glass itself, 0 is flat, higher ramps past real.',
  lensDispersion: 'Scales lateral chromatic dispersion from the glass Abbe number: 1 is real glass, 0 is achromatic.',
  prismAngle: 'Turns the multi-facet prism attachment around the lens axis, in degrees.',
  focus: 'Where the focal plane sits, from the glass at zero to the top of the thickest domes at one.',
  aperture: 'How quickly things go soft away from the focal plane. Wide is a shallow focus.',
  bloom: 'Glow spilling out around the brightest highlights.',
  rays: 'Mac app, M3 or later: the Metal projector drawn by rays, each bubble a real sphere. Off, then Still to Max, slower and finer.',
  raysLamp: 'The rays\' lamp: bright field, dark field (only bent light shows, as rims) or dark field under azure and rose gels.',
  lightModel: '0 is Classic, cut flat at the lamp\'s white. Above it highlights roll off like a photograph, with more room the higher it is.',
  chromaticAberration: 'Colour fringing at refracting edges and the corners of the frame.',
  refraction: 'How much the dye and the bubbles bend what is under them.',
  microDroplets: 'Satellite droplets on the glass, hundreds of tiny lenses.',
  thinFilm: 'Interference colour where the dye runs thin between bright dye and bare glass.',
  filmPhysics: 'The thin-film colours, from a plain rainbow at zero to a real soap film\'s at one.',
  soapFilm: 'A real soap film in the frame: it drains, swirls with the flow, goes black from the top and is drawn again.',
  soapFilmRate: 'How fast the soap film runs: drains, swirls and is drawn again. One is a real film\'s pace sped up for the stage.',
  soapFilmAngle: 'The angle the soap film is seen from. Leaning it moves every band of colour to a thicker film.',
  soapFilmLamp: 'A lamp on the soap film alone. The iris closes for it, so the film\'s colours carry the picture and the plate behind dims.',
  soapFilmThin: 'How much thinner the soap film is drawn, in nanometres. A thinner film shows the strong first colours: gold, magenta, deep blue.',
  soapFilmTilt: 'How the soap film\'s frame is held: 90 hangs it, so gravity drains it into level bands; toward 0 it lies flat, and it keeps its swirls.',
  glow: 'Water plankton glow blue past Glow Shear and tire; subtle on a bright lamp, vivid with Lamp Ground low.',
  glowShear: 'Shear stress the plankton need to fire, in mPa (30 is a stir in water; syrup fires sooner).',
  glowRecharge: 'Seconds the glow takes to refill once it has flashed. Short and every stroke lights fully; long and a busy plate goes dark.',
  glitter: 'Flakes that ride and flash in Side Light or Macro Closeup\'s Light Play; tiny dark specks on a plain lamp.',
  lensStop: 'The lens\'s f-number. Wide open, glitter out of focus is big soft discs; stopped down, small discs and long six-pointed stars.',
  sideLight: 'A coloured lamp low beside the dish: glints on the glitter, its colour on the dye and the walls facing it. Clear liquid is untouched.',
  sideLightHue: 'The side lamp\'s colour: 30 is amber, 0 red, 320 magenta.',
  sideLightAngle: 'Where round the dish the side lamp stands, in degrees from the right.',
  darkField: 'Moves the lamp outside the lens: flat liquid goes black and only bent light glows, at bubble rims, foam borders and ink fronts.',
  foamOptics: 'Draws a foam by its own light: clear domed bubbles mirroring the ring light, thin borders bending the lamp into two lines.',
  foamBorder: 'How wet the foam is: how far each bubble\'s corners round off and how wide the glassy borders stand between them.',
  backDepth: 'Lays the back plate deeper under Dark Field: its borders glow softly through the black cells, as a deeper foam does.',
  rheinberg: 'Coloured gels in the dark-field ring: 0 is white light, 1 deep colour. A gentle curve takes the inner colour, a steep one the outer.',
  rheinbergInner: 'The colour a gentle curve catches in dark field (330 is pink).',
  rheinbergOuter: 'The colour only a steep curve reaches in dark field (205 is blue).',
  polariser: 'Polarising sheets under the plate and at the lens: where the flow stretches the liquid, it turns into rainbow bands.',
  analyserAngle: 'The top sheet\'s turn. 90 crossed: dark until the liquid flows. 0 parallel: white, with the opposite colours.',
  quarterWave: 'Quarter-wave plates. Full: bands with no dark lines. Down: dark pinwheel arms where the flow lines up with a sheet.',
  birefringence: 'How strongly the liquid\'s stretch turns the light. Low gives greys and straw; higher climbs the rainbow\'s orders to pinks and greens.',
  dishStress: 'The stress frozen into the moulded dish: rainbow rings round its middle, a pale bright rim, and a dark cross with Quarter Wave down.',
  cellophaneLayers: 'Cellophane sheets laid on the dish: each adds 400 nm of retardation, climbing through the rainbow orders as you stack them.',
  cellophaneAngle: 'The cellophane roll\'s slow axis in degrees: turn it to swing the colours or cancel part of the dish.',
  tank: 'Side-view dark-water tank in place of the dish: starts black until falling dye fills it over several seconds.',
  tankFeed: 'How fast the nozzle feeds dye into the tank. More feed, a thicker jet.',
  tankWeight: 'How much heavier the dye is than water. Heavier dye falls faster and thins to a finer thread.',
  tankNozzle: 'Where the nozzle sits across the top of the tank. Holding a finger on the plate carries it there too.',
  tankDrain: 'How much of the water fed in drains out through the floor. At none the dye pools on the floor and fills the tank.',
  tankHue: 'The colour the dye glows.',

  // Macro
  macroZoom: 'Zoom inside the current scale, from 1× to 2×. Switch between Regular and Macro to cut between the whole dish and the close-up.',
  macroSync: 'How much the close-up camera follows the music: cuts on kicks, with bass, energy and treble moving the frame.',
  macroChase: 'How fast the camera follows what it is looking at, from a lazy drift to a whip.',
  macroHold: 'Seconds spent on one bead before the camera cuts to the next. Auto camera only.',
  macroAimX: 'Where the close-up camera points across the plate.',
  macroAimY: 'Where the close-up camera points up the plate.',
  macroCells: 'How much paint-cell and bubble structure shows up close.',
  macroCellScale: 'How big those cells are. Small is many tiny cells.',
  macroLacing: 'Dark filaments along the edges of the dye, seen up close.',
  macroDepth: 'The close-up camera\'s depth of field: how fast the liquid goes soft away from the point it is focused on.',
  macroFine: 'Dye finer than the grid up close, carried without blur: stirring folds it into fine threads. 0 is the grid magnified.',
  macroRelief: 'Depth up close: focused just past the liquid, swells gather the light from beneath and hollows spread it; steep walls go dark.',
  dropLight: 'Turns the close-up ferrofluid drop\'s key light around the plate from upper left, keeping its height. Zero is the default light.',

  // Mirror rig
  kaleidoscope: `Mirrors the plate into ${KALEIDO_MIN_FOLDS} to ${KALEIDO_MAX_FOLDS} folds. Zero is off.`,
  kaleidoSpin: 'How fast the mirror rig turns, and which way. Zero holds it still.',
  kaleidoZoom: 'How much plate feeds each wedge. Low is a few huge shapes, high is fine and busy.',

  // Film, room, patches, scenes
  filmDrive: 'How hard the film\'s own motion stirs the liquid. At zero the film is only a slide.',
  filmMix: 'How strongly a loaded film loop or the camera shows through the dye.',
  filmKey: 'Brightness below which the film turns transparent, a black key.',
  filmImpact: 'The master depth over every patch that reads the film.',
  filmZoom: 'How big the video is on the plate. 1 fills it, cropping what does not fit; below 1 shows the whole frame smaller, with black round it.',
  filmX: 'Slides the video left or right on the plate. 0 is centred.',
  filmY: 'Slides the video down or up on the plate. 0 is centred.',
  filmRing: 'Puts the video on the spinning LED platform under the dish: the picture turns with LED Rotation Speed and lights the glass from below.',
  soundImpact: 'The master depth over every patch that reads the sound.',
  shapeImpact: 'The master depth over every patch driven by a slow wave or an envelope.',
  sceneImpact: 'The master depth over every patch that reads the room.',
  sceneDrive: 'How hard the room\'s motion stirs the liquid. Zero is off.',
  sceneHands: 'How strongly the people the camera sees press and blow on the plate.',
  sceneDeadzone: 'Movement below this counts as the room breathing, not a person.',
  sceneSmooth: 'How much the room\'s motion is smoothed over time.',

  // Analogue video
  tape: 'The picture played off a worn tape on an old set: soft, smeared and torn. 0 is off.',
  tapeTear: 'How badly the lines are timed: the lean at the top, and a band that has lost its tracking. Needs Worn Tape above 0.',
  tapeRoll: 'The vertical hold let go: the picture slides up or down past its black bar. Needs Worn Tape above 0.',
  tapeSmear: 'How far colour runs to the right of the thing it belongs to. Needs Worn Tape above 0.',
  tapeSnow: 'Noise in the picture, and white dropouts where the tape has shed. Needs Worn Tape above 0.',
  tapeLines: 'The set\'s scan lines, thinner where the picture is dim. Needs Worn Tape above 0.',
  glitch: 'The set loses its sync: stretches of the picture lean away in a curve and come back, ghosted, their hues running. 0 is off.',
  colorizer: 'Throws the dye\'s colours away and gives each step of brightness one of its own. 0 is off.',
  colorizerBands: 'How many steps of brightness get a colour. Needs Colouriser above 0.',
  colorizerTurn: 'Turns the colouriser\'s colours round the wheel. Needs Colouriser above 0.',
  raster: 'The picture drawn in scan lines that its own light lifts, so the liquid stands up as a landscape. 0 is off.',
  rasterLines: 'How many lines the relief is drawn with. Needs Scan Relief above 0.',
  rasterHeight: 'How far bright liquid lifts a line. Needs Scan Relief above 0.',
  rasterSmooth: 'Averages a line\'s lift along it: fine-grained liquid draws smooth ridges, not a sawtooth. Needs Scan Relief above 0.',
  // Video feedback
  feedback: 'A camera pointed at the wall and its picture shown on it: the plate films itself. 0 is off.',
  feedbackZoom: 'The size the picture comes back at each trip: under 100% it recedes, over it comes at you. Needs Video Feedback above 0.',
  feedbackTurn: 'The camera turned on its axis: each trip comes back turned this much, winding a spiral. Needs Video Feedback above 0.',
  feedbackShiftX: 'The camera slid sideways, so the tunnel runs off to one side. Needs Video Feedback above 0.',
  feedbackShiftY: 'The camera raised or lowered, so the tunnel runs up or down. Needs Video Feedback above 0.',
  feedbackDelay: 'How long one trip round the loop takes: short smears, long leaves separate copies marching in step. Needs Video Feedback above 0.',
  feedbackFocus: 'The camera\'s focus: how much each trip blurs. With Loop Peaking it sets how wide a maze\'s lines are. Needs Video Feedback above 0.',
  feedbackPeaking: 'How far the screen overshoots at an edge. Turned up, the loop grows mazes and spots of its own. Needs Video Feedback above 0.',
  feedbackContrast: 'The screen\'s contrast: bright parts last and dim ones go out. Needs Video Feedback above 0.',
  feedbackGain: 'How much brightness each trip keeps: under 100% a trail fades, over it the loop feeds itself. Needs Video Feedback above 0.',
  feedbackHue: 'The screen\'s colour knob: each trip comes back this much round the colour wheel. Needs Video Feedback above 0.',
  feedbackKey: 'How bright the liquid must be to cover the loop; below 0, how dark; at either end it is cut out. Needs Video Feedback.',
  feedbackGlass: 'A half-silvered glass folds in a second, mirrored view: tunnels become snowflakes. Needs Video Feedback above 0.',
  feedbackGlassTurn: 'Turns the mirrored view on its own. Needs Half Mirror above 0.',
  feedbackEdge: 'The screen falls away round and soft at its edge, so a zoomed-out loop shows no straight frame. Needs Video Feedback above 0.',
  // Film stock
  stock: 'What the whole show is photographed on, from clean digital to a film stock.',
  stockGrain: 'How much film grain is laid over the whole picture. Needs Film Stock above 0.',
  stockGrainSize: 'How coarse each grain is. Needs Film Stock and Grain above 0.',
  stockWeave: 'The picture wandering a little in the projector\'s gate, as old film does. Needs Film Stock above 0.',
  stockGate: 'The dark soft edge of the film gate around the frame. Needs Film Stock above 0.',

  // Automation, pacing
  pacing: 'How much a running sequence plays each stage as a scene: a swell, a rest, and the light going down between.',
  songFollow: 'How far a paced scene follows the song\'s shape: a drop opens its big swell, a build holds it back.',
  surge: 'How much the plate breathes: surges of activity with rests between them. Zero is one steady rate.',

  // Physics
  mazeDetail: 'How fine the ferrofluid maze\'s stripes are, from the width they always were to a third of it.',
  magnetSize: 'How big the hedgehog of spikes grows under a held magnet.',
  magnetStrength: 'How strong the magnet under the plate is.',
  magnetHeight: 'How far below the glass the magnet sits. Close is a tight, hard point, far is a broad soft pull.',
  magnetX: 'Where the magnet sits across the plate.',
  magnetY: 'Where the magnet sits up the plate.',
  magnetWalk: 'How far the magnet wanders on its own around where you put it. Zero holds it still.',
  phaseAmount: 'How much ferrofluid a pour lays down. Zero keeps it off the plate.',
  phaseScale: 'How big the ferrofluid\'s domains are, from small beads at zero to big hands at one.',
  phaseSharp: 'How hard the ferrofluid refuses to blur into a grey wash.',
  phaseDisplace: 'How much the ferrofluid shoves the dye aside, so colour packs along its edge instead of hiding under it.',
  ferroLabyrinth: 'The field coil under the dish: past 0.47 the ferrofluid fingers into a maze, wide stripes near onset, narrower as the field rises.',
  oilBodies: 'Oil and water each keep their own colour, and an oil body\'s colour travels with it. Needs Oil Tension.',
  oilThickness: 'How thick the oil is: left, a lamp\'s thin molten wax that sinks freely; right, a thick oil that lags the water.',
  waxGlow: 'Lights the oil as a lava lamp\'s wax: cloudy bodies glowing from a bulb under the glass, hot near it. Needs Oil Tension.',
  oilWeight: 'How heavy the oil is against the water. Right, it sinks like a lava lamp\'s wax and the lamp lifts it. Needs Gravity.',
  meniscus: "Draws each drop's edge as the curved wall it is between the glasses: foam borders become two glass lenses with a clear core.",
  foamCoarsen: 'Ages a foam as a real one ages: gas seeps through the films, so few-sided cells shrink away and the rest grow. Needs Film Hold.',
  satellites: 'Tiny air bubbles held in the borders between a foam\'s cells, riding the flow, each a small lens: a ring of light under Dark Field.',
  filmHold: 'The water film between two oil drops holds them apart, so they crowd without merging until pressed. Needs Oil Tension.',
  oilTension: 'Surface tension between oil and water, at 1 the poured oil\'s own: oil rounds into drops, threads break into beads, drops merge.',
  clearFilm: 'Lays a clear oil film that tears into lace. Shows bright on Lamp Ground; darkens on black ground unless dyed.',
  clearFilmDye: 'Dyes the clear film, so the lace takes a colour, deeper where it is thick, and its holes show the water.',
  thinGap: 'Treats the plate as a thin gap between two glasses, so a push coasts and viscosity matters.',
  gapThickness: 'How thick the liquid is in the thin gap, from water to glycerine. Sets how long a push lasts.',
  shearThinning: 'How much the liquid thins where it moves fast, as paints do. Up, a push runs further and fingers narrow and branch. 0 is a plain oil.',
  liquidMl: 'How much liquid is under the cover glass. More lifts the glass; past what its edge holds, the extra squeezes out over the rim.',
  coverWeight: 'How heavy the cover glass is. A heavier glass sits lower and squeezes out what its edge cannot hold.',
  dryTime: 'Seconds for the clear liquid to dry to bare glass, lowering its wet film and refractive path. Off keeps the dish wet.',
  plateCurve: 'How much deeper the liquid lies between the two clock glasses in the middle than at the rim. Below zero they touch in the middle.',
  glassGrooves: 'How deep the winding channels in the glass are. Liquid runs along them and creeps over the ridges between. 0 is plain glass.',
  depthDrag: 'How much the gap\'s depth slows the liquid, so it creeps where the glasses are close.',
  layerDepth: 'How deep the pool under a poured drop is, in mm. Shallow, and the drop drags the water out into a ring. 0 is deep water.',
  platePressure: 'How hard the top glass presses the liquid when it is squeezed.',
  plateSpring: 'How quickly the glasses spring apart again after a press.',
  glassSmear: 'Slides the top glass, dragging the liquid with it. Still at 0; a look that drifts slides it on an LFO cord.',
  glassSmearAngle: 'Which way the top glass slides when Glass Smear moves it, in degrees from the right.',
  rainDrip: 'Heavy drops run down the glass in streaks, as rain does on a window. Needs the plate tipped (Gravity): flat, nothing runs.',
  holdApart: 'How hard two colours hold apart. 0 is real: dyes in one water mix. Up, their edge pulls tight and pools round.',
  vorticityConfinement: 'Spins small eddies back up that a grid solver smooths away. Flair rather than physics.',
  surfactantFlow: 'Soap drops the tension and the surface streams away, carrying dye. It stays: on a plate soaped all over, more does nothing.',
  soapBreakdown: 'How fast soap on the plate is taken up by the oil or washed through the trough, as a half-life. Zero keeps all of it.',
  alcoholBurst: 'Alcohol lowers the tension and the surface streams away, carrying dye, until it evaporates; a Blow dries it fast. 1 is real.',
  solutalBuoyancy: 'Dye makes the liquid heavier. Upright, it sinks in fingers; flat, it slumps out along the glass.',
  plateUpright: 'How far the plate stands up, from flat on the projector to upright on the wall, which sets what gravity can do.',
  tiltDirection: 'Which way the tilted plate runs downhill, as a compass on the screen. Zero is toward the top.',
  doubleDiffusion: 'Heat spreads faster than dye, as in real water. With Dye Weight it makes salt fingers.',
  phIndicator: 'The dye changes colour with acidity, like red cabbage: pink in acid, green in base.',
  bzReaction: 'The Belousov-Zhabotinsky reaction in a gel: waves that curl into spirals, in red and blue.',
  liesegang: 'A reagent diffusing into a gel precipitates in rings spaced ever wider apart.',
  waterGlass: 'From the next Clear the dish\'s water holds sodium silicate, so a Metal Salt poured in grows walls the flow must go round.',
  thicknessOptics: 'Colour depth follows the gap between the glasses: a press pales the dye, a deep pool saturates (Beer-Lambert; ×1 is real).',
  spectralOptics: 'Mixes dyes across six bands of the spectrum rather than three, for cleaner mixtures.',
  evaporationRate: 'How fast the liquid dries off the plate.',
  heatDecay: 'How quickly heat on the plate dies away. Near one it lingers.',
  airVelocity: 'A draught across the whole plate: its gusts turn the liquid in eddies that stay in the dish. Separate from the Blow tool.',
  vibrationFrequency: 'A steady shaking of the dish that keeps the surface restless.',
  dropHeight: 'How far a dropped liquid falls. Zero lays it on the plate, one splashes.',
  pourSweep: 'How much of a poured colour a milk or glycerine film drags to its edge. At 1 all of it; lower keeps the middle coloured.',
  diffusionRate: 'How fast dye spreads into its surroundings. It costs speed, so it stays small.',
  buoyancy: 'How strongly heat lifts the liquid.',
  advection: 'How strongly the flow carries the dye along. Low and the dye lags behind the liquid.',
  damping: 'How much of the motion survives each step. Up is more momentum and less friction.',

  // Logo
  markMix: 'How opaque the logo or title is over the finished frame. Zero takes it off.',
  markScale: 'How wide the logo is, as a share of the frame.',
  markX: 'Where the logo\'s centre sits across the frame.',
  markY: 'Where the logo\'s centre sits up the frame.',

  // Layers and the dish's motor
  twoProjectors: 'Lays the layers over each other as two projectors on one screen, so their light adds.',
  projLampA: 'The front projector\'s lamp on its variac: down, it dims steeply and goes amber as a real lamp does; past 100% it overdrives.',
  projLampB: 'The back projector\'s lamp on its variac (with Two Projectors): dims and warms as a real lamp does.',
  projShutterA: 'A vane over the front projector\'s lens: closes in 80 ms and dims the whole picture evenly, the lamp staying lit.',
  projShutterB: 'A vane over the back projector\'s lens (with Two Projectors).',
  projFocusA: 'Racks the front projector\'s head out of focus: sharp at the middle, either way a soft glow the lamp\'s shape, past halfway a melt.',
  projFocusB: 'Racks the back projector\'s head out of focus (with Two Projectors), so one layer can go soft while the other stays sharp.',
  projRack: 'Each Go with a fade racks the projectors out and back, the look changing behind the blur: half the real rack, past it a glow.',
  projDeck: 'Decks: each Go with a fade goes to the dark projector, and the crossfade carries the light over to it (with Two Projectors).',
  projCross: 'Fades the wall from projector A to projector B, linear in light so the middle is no brighter than the ends (with Two Projectors).',
  layerCount: 'How many plates are stacked, one or two.',
  rotationSpeed: 'How fast the dish turns.',
  spinImpulse: 'How hard one flick of the dish hits.',
  spinDrag: 'What the dish rests on. Low coasts for seconds after a flick, high stops it almost at once.',
  spinDirection: 'Which way the dish turns.',
  spinWander: 'How much the motor drifts off its set speed, now and then turning back on itself.',
  spinAudioDepth: 'How hard a band of the music pushes the dish round.',
  spinRpm: 'The dish\'s own motor in turns a minute. Negative turns it the other way.',
  spinAuto: 'Whether the motor runs on its own, from the beat clock or steady.',
  spinBeats: 'How many beats the dish takes to make one turn.',
  ledSpeed: 'How fast the LED ring turns.',
  centerGravity: 'Pulls the liquid toward the middle of a concave dish.',
  cometSpeed: 'A steady pull on the heavy dye, as a tilt or a wind would give, so it trails into comets.',
  cometAngle: 'The direction of that pull, in degrees.',
  gooeyEffect: 'Blends blobs together like metaballs, so two that touch fuse.',
  lfo1Bars: 'How many bars LFO 1 takes to complete one cycle against the tempo.',
  lfo1Shape: 'The waveform LFO 1 traces across its cycle.',
  lfo1Restart: 'What restarts LFO 1 at the beginning of its cycle when heard or struck.',
  lfo2Bars: 'How many bars LFO 2 takes to complete one cycle against the tempo.',
  lfo2Shape: 'The waveform LFO 2 traces across its cycle.',
  lfo2Restart: 'What restarts LFO 2 at the beginning of its cycle when heard or struck.',
  lfo3Bars: 'How many bars LFO 3 takes to complete one cycle against the tempo.',
  lfo3Shape: 'The waveform LFO 3 traces across its cycle.',
  lfo3Restart: 'What restarts LFO 3 at the beginning of its cycle when heard or struck.',
  lfo4Bars: 'How many bars LFO 4 takes to complete one cycle against the tempo.',
  lfo4Shape: 'The waveform LFO 4 traces across its cycle.',
  lfo4Restart: 'What restarts LFO 4 at the beginning of its cycle when heard or struck.',
  env1Attack: 'How long Envelope 1 takes to rise to its peak once triggered.',
  env1Decay: 'How long Envelope 1 takes to fall back after reaching its peak.',
  env1On: 'Which drum hit or MIDI strike fires Envelope 1.',
  env2Attack: 'How long Envelope 2 takes to rise to its peak once triggered.',
  env2Decay: 'How long Envelope 2 takes to fall back after reaching its peak.',
  env2On: 'Which drum hit or MIDI strike fires Envelope 2.',
};

const GRADE_HELP: Record<MixGrade, (n: string) => string> = {
  Bright: n => `Brightness of the ${n} on its own strip, before it is mixed in.`,
  Contrast: n => `Contrast of the ${n} on its own strip, before it is mixed in.`,
  Sat: n => `Colour strength of the ${n} on its own strip, before it is mixed in.`,
  Hue: n => `Turns the ${n}'s colours round the wheel.`,
};

/** Every channel strip's controls, built from the mixer's own source names. */
function mixerHelp(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, info] of Object.entries(MIX_SOURCE_INFO) as [MixSource, (typeof MIX_SOURCE_INFO)[MixSource]][]) {
    const n = info.name.toLowerCase();
    for (const g of MIX_GRADES) out[gradeKey(id, g)] = GRADE_HELP[g](n);
  }
  for (const c of MIX_CONTROLS) if (c.key.endsWith('Level')) out[c.key] = `How much of the ${MIX_SOURCE_INFO[c.source].name.toLowerCase()} reaches the picture.`;
  for (const id of FADE_ROWS) {
    out[fadeKey(id)] = `How many bars the ${MIX_SOURCE_INFO[id].name.toLowerCase()} takes to fade in or out when its row is taken.`;
  }
  return out;
}

const ALL: Record<string, string> = { ...mixerHelp(), ...CONTROL_HELP };

/** The line for a setting, by its key or the `setting:` key a control carries; undefined for a control with none. */
export function helpFor(key: string | null | undefined): string | undefined {
  if (!key) return undefined;
  return ALL[key.startsWith('setting:') ? key.slice('setting:'.length) : key];
}

/**
 * Ground note for Clear Film when neither Lamp Ground nor Film Dye is raised: on a black
 * ground there is no lamp behind the dish, so thinning the water path darkens instead of
 * glowing white.
 */
export function clearFilmGroundNote(lampGround?: number, clearFilmDye?: number): string | undefined {
  if ((lampGround ?? 0) > 0.001 || (clearFilmDye ?? 0) > 0.001) return undefined;
  return 'Black ground has no lamp behind the plate: Clear Film thins the water path under it instead of showing white. Raise Film Dye or turn on Lamp Ground to see the lace.';
}
