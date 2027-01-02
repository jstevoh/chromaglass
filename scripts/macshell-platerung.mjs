/**
 * The size of the surfaces a projector wall is fed while the engine's governor holds the
 * plate below the wall's own pixels (PLAN 13-native-1h-2d). Part of `npm run macshell`.
 *
 * What it is for. A lowered rung was drawn up over a full-size surface with a plain bilinear
 * read, so the wall's own enlarger, MetalFX, was handed a picture that was already the
 * wall's size and never ran. The rule that lets it run, `PlateRung` in the core, sits
 * between two faults that both look like a working app from here: a rung followed too
 * readily makes a new set of surfaces at every step of the governor and holds the wall's
 * frames each time, and one forgotten too late leaves a wall fed small surfaces for ever,
 * soft with nothing to say why. So the rule is asked through the probe with answers worked
 * by hand, and the places the app asks it are held to their text, because that file is
 * AppKit code the core build leaves out.
 *
 * What it does not prove: that MetalFX enlarges (the wall check's app lines on a Mac with a
 * projector), or that the helper's engine answers `canvas` and `outgrew` as the rule expects
 * (`npm run enginehelper`, which runs that engine).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dawnPlateSource } from './dawnPlateSource.mjs';

export function rungCore({ check, probeSays, root }) {
  const run = (events) => {
    const r = probeSays('platerung', JSON.stringify(events));
    if (r.status !== 0) throw new Error(`cgshell-probe platerung: status ${r.status} ${r.stderr || r.stdout}`);
    const { said } = JSON.parse(r.stdout.trim().split('\n').pop());
    if (said.length !== events.length) throw new Error(`cgshell-probe platerung: ${said.length} answers to ${events.length} events`);
    return said.map((s) => `${s.refits ? `${s.refits}@${s.at} ` : ''}${s.size ? s.size.join('x') : 'stage'}`);
  };
  // Each answer reads `<new sets asked for>@<the frame the first was asked at> <size held after>`,
  // the first part left out where no set was asked for; `stage` is the stage's whole size.
  const is = (name, steps) => {
    const got = run(steps.map(([event]) => event));
    const want = steps.map(([, answer]) => answer);
    check(`plate rung: ${name}`, got.every((g, i) => g === want[i]), `says ${got.join(', ')}; want ${want.join(', ')}`);
  };
  const wall = [['stage', 3840, 2160], 'stage'];
  const whole = (n) => ['drew', 3840, 2160, n];
  const three = (n) => ['drew', 2880, 1620, n];
  const half = (n) => ['drew', 1920, 1080, n];

  is('a smaller canvas held 120 frames sizes the surfaces, at the 120th and not the 119th, and is said once',
    [wall, [whole(300), 'stage'], [three(119), 'stage'], [three(1), '1@1 2880x1620'], [three(1000), '2880x1620']]);
  is('a rung passed through on the way down (90 frames, the governor\'s wait between two steps at 60 Hz) buys no set of its own',
    [wall, [three(90), 'stage'], [half(500), '1@120 1920x1080']]);
  is('a rung left before it is held starts its count again',
    [wall, [three(119), 'stage'], [whole(1), 'stage'], [three(119), 'stage'], [three(1), '1@1 2880x1620']]);
  is('a second fall is followed from the first',
    [wall, [three(120), '1@120 2880x1620'], [half(119), '2880x1620'], [half(1), '1@1 1920x1080']]);
  is('a climb is followed at its first outgrown frame, to the rung it climbed to',
    [wall, [half(120), '1@120 1920x1080'], [['outgrew', 2880, 1620], '1@1 2880x1620'], [['outgrew', 2880, 1620], '2880x1620'], [three(500), '2880x1620']]);
  is('a climb to the top is the whole stage again, said once',
    [wall, [three(120), '1@120 2880x1620'], [['outgrew', 3840, 2160], '1@1 stage'], [['outgrew', 3840, 2160], 'stage'], [whole(500), 'stage']]);
  is('a larger stage lets its surfaces go up with it, and a rung of the last one is not carried over',
    [wall, [three(120), '1@120 2880x1620'], [['stage', 3840, 2400], 'stage']]);
  is('an outgrown frame with no rung held is late news and asks nothing',
    [wall, [['outgrew', 3840, 2160], 'stage'], [['outgrew', 2880, 1620], 'stage']]);
  is('a canvas of another shape never sizes the surfaces (the plate\'s box, a stage just left)',
    [wall, [['drew', 1326, 684, 500], 'stage'], [['drew', 2880, 1800, 500], 'stage']]);
  // Three quarters of 1366 x 768 is 1024.5 x 576, and of 1080 x 1922, 810 x 1441.5: the engine
  // rounds each side by itself, and a rung must still be known by its shape after that, on a
  // tall wall as on a wide one. The controls are the same canvases one
  // pixel past what rounding can do on the wide wall, and two off on the tall one. The third
  // wall is one where each side rounds its own way (three quarters of 1050 is 787.5).
  is('a side rounded by the engine is still the stage\'s shape, on a wide wall',
    [[['stage', 1366, 768], 'stage'], [['drew', 1025, 575, 500], 'stage'], [['drew', 1025, 576, 120], '1@120 1025x576']]);
  is('and on a tall one',
    [[['stage', 1080, 1922], 'stage'], [['drew', 808, 1442, 500], 'stage'], [['drew', 810, 1442, 120], '1@120 810x1442']]);
  is('and where only the height falls between two pixels',
    [[['stage', 1680, 1050], 'stage'], [['drew', 1260, 788, 120], '1@120 1260x788']]);
  is('the same stage said again keeps the rung',
    [wall, [three(120), '1@120 2880x1620'], [['stage', 3840, 2160], '2880x1620']]);
  is('another stage, no stage, and an engine that opens each forget it',
    [wall, [three(120), '1@120 2880x1620'], [['stage', 1920, 1080], 'stage'], [['drew', 960, 540, 120], '1@120 960x540'], [['stage'], 'stage'],
      wall, [half(120), '1@120 1920x1080'], [['open'], 'stage'], [half(119), 'stage'], [half(1), '1@1 1920x1080']]);
  is('an engine that opens starts a count part way through again',
    [wall, [three(119), 'stage'], [['open'], 'stage'], [three(1), 'stage']]);
  is('with no wall no canvas ever sizes the surfaces',
    [[half(500), 'stage'], [['outgrew', 3840, 2160], 'stage'], [['stage'], 'stage'], [half(500), 'stage']]);
  is('a canvas of nothing is no rung', [wall, [['drew', 0, 0, 500], 'stage']]);

  // The wiring, held to its text as `stageCore`'s is and for the same reason (see there).
  // Comments go first, so a line put behind `//` is a line gone.
  const lines = (text) => text.replace(/(^|[^:"])\/\/.*$/gm, '$1').replace(/\s+/g, '');
  const tight = (path) => lines(readFileSync(join(root, path), 'utf8'));
  // The plate's class whole, every `DawnPlate*.swift` (dawnPlateSource.mjs, 13-native-6b-22d).
  const plate = lines(dawnPlateSource(root));
  const glue = tight('mac/Sources/ChromaGlassNative/DawnPlateRung.swift');
  const plumbing = tight('mac/Sources/ChromaGlassNative/DawnPlatePlumbing.swift');
  const projector = tight('mac/Sources/ChromaGlassNative/MetalProjector.swift');
  const recorder = tight('mac/Sources/ChromaGlassNative/SurfaceRecorder.swift');
  const pin = (name, ok) => check(`plate rung, the app: ${name}`, ok, ok ? '' : 'the text this line holds is gone from the Swift source');
  pin('every frame the helper answers tells the rung its canvas, and a change fits the surfaces on the main thread',
    // In this order: a frame that was kept leaves the function on the next line, and those
    // are the ones that say a canvas has climbed.
    plate.includes('asked[i]=niltookRung(m)ifm["kept"]as?Bool==true{')
    && glue.includes('letrefit=m["outgrew"]as?Bool==true?rung.outgrew(c[0],c[1]):m["kept"]as?Bool!=true&&rung.drew(c[0],c[1])ifrefit{DispatchQueue.main.async{[weakself]inself?.fitToPlace()}}'));
  pin('the surfaces are compared with the held rung\'s size and made at it',
    plate.includes('letpx=atRung(whole)') && glue.includes('{frames.sync{rung.size}??px}')
    && plate.includes('letat=atRung(px)guardmakeSurfaces(width:at.width,height:at.height)'));
  pin('the Preview\'s plate never follows a rung', plate.includes('frames.sync{rung.stage(options.draft?nil:to)}'));
  pin('an open forgets the rung before its surfaces are compared, and again when it is answered',
    plate.includes('heldOpen=nilframes.sync{rung.opened()}if!fits(px),!makeSurfaces(') && plate.includes('self?.rung.opened()'));
  pin('a frame the canvas climbed past is counted for the fed wall, and the count reaches the report',
    glue.includes('ifm["outgrew"]as?Bool==true{feed?.outgrew()}')
    && projector.includes('outgrew:{[weakself]inself?.plateOutgrew()}') && projector.includes('queue.sync{stats.outgrown+=1}')
    && projector.includes('"outgrown":s.outgrown'));
  pin('a take is the stage\'s size whenever there is one, and every surface fills its frame',
    glue.includes('returnoptions.draft?own:PlateStage.pixels(stage:stage,box:own,inside:false)')
    && plumbing.includes('guardletsize=takeSize()else{return"nosurfaces"}') && plumbing.includes('width:size.width,height:size.height,half:')
    && recorder.includes('letacross=CGFloat(width)/CGFloat(texture.width),down=CGFloat(height)/CGFloat(texture.height)')
    && recorder.includes('CGAffineTransform(a:across,b:0,c:0,d:-down,tx:0,ty:CGFloat(height))'));
}
