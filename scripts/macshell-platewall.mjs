// The projector wall fed by the Metal plate's own frames (PLAN 13-native-1h): the parts of
// `npm run macshell` that ask about it. Kept beside macshell.mjs (which is over the size
// the repository lets a file grow past) and apart from macshell-plate.mjs, which two other
// pieces of work were editing on the day this was written.
//
// What was wrong. With the plate drawn by the Metal helper the page makes no GPU ask and
// its present step never runs, and that step was the only thing that painted a projector
// wall: the web-view wall through `__chromaglassMirror`, the Metal wall through the same
// tap and a read-back of the page's canvas. The dry run on the show Mac (2026-12-24) read
// both walls black under the helper's plate, and the Metal wall under the page's plate at
// 1280 x 720 enlarged to its 1920 x 1080 cap, which on a 4K projector the owner called
// grainy. The app now hands each surface the helper finishes to the projector's wall as
// well as to the plate under the page.
//
// Three parts:
//
//  wallsCore   no window, no GPU: the rule for which surface the helper may draw into
//              next when two walls show its frames (`PlateWalls.free`, asked through
//              `cgshell-probe platewalls`). Known answers, each with the case that would
//              pass a wrong rule named beside it.
//
//  stageCore   no window, no GPU: the size the plate is drawn at while a wall is up
//              (PLAN 13-native-1h-2; `PlateStage`, asked through `cgshell-probe
//              platestage`): which of the page's lines is a stage, the pixels a stage
//              and a box make for the show's plate and for the Preview's, and the
//              pixels of a wall's screen. Known answers.
//
//  pageCore    no window, no GPU: the page's two rules (src/lib/wallKind.ts, built here
//              from the source the site is built from): which wall a state calls for,
//              and when a wall drawn by Metal is told a new stage, the plate's wall
//              among them since 13-native-1h-2. Then the
//              judge of the part below, on a passing reading and on each way the wall
//              could be wrong, so a judge that lost a term cannot read green unnoticed.
//
//  wallInTheApp  the real app on a Mac that has a dawn.node (CG_DAWN_NODE, built by
//              mac/dawn/build.sh): the show is sent to the wall from the palette under
//              the helper's plate, and the wall must be fed by the plate (no bytes
//              through the frame door, no tap on the page), at the plate's own pixels,
//              present frames, raise no GPU error and be lit.

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dawnPlateSource } from './dawnPlateSource.mjs';

export function wallsCore({ check, probeSays }) {
  const free = (carried, busy, taken = []) => {
    const r = probeSays('platewalls', 'free', JSON.stringify(carried), JSON.stringify(busy), JSON.stringify(taken));
    if (r.status !== 0) throw new Error(`cgshell-probe platewalls free: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop()).free;
  };
  const is = (name, got, want) => check(`plate walls: ${name}`, got === want, `free ${got}, want ${want}`);

  // One wall is the rule the plate has always run: the surface shown longest ago that the
  // wall no longer holds. Surface 1 carried frame 5 (the oldest), and the wall still holds 5.
  is('one wall, the oldest surface it no longer holds', free([[7, 5, 6, 8]], [[5, 8]]), 2);
  is('one wall, an unshown surface before any shown one', free([[7, 0, 6, 0]], [[]]), 1);
  is('one wall, equal numbers go by index (the answer is the same every run)', free([[0, 0, 0, 0]], [[]], [0]), 1);
  is('a surface asked of the helper or held by a take is skipped', free([[1, 2, 3, 4]], [[]], [0, 1]), 2);
  is('one wall holding every frame: none is free', free([[1, 2, 3]], [[1, 2, 3]]), null);

  // Two walls. The control for each line is the same input with the second wall's busy
  // set empty, which a rule that asked only the first wall would answer the same way.
  // Surface 0 is the oldest on the first wall and free there, but the projector (the
  // second wall, numbering its own frames) still holds the frame it carried there, 41.
  const carried = [[3, 4, 5, 6], [41, 42, 43, 44]];
  is('two walls, control: the second wall holds nothing', free(carried, [[6], []]), 0);
  is('two walls, a surface the second wall still holds is not free', free(carried, [[6], [41]]), 1);
  is('two walls, the second wall holding two frames (a slow projector)', free(carried, [[6], [41, 42]]), 2);
  is('two walls, between them every surface held: none is free', free(carried, [[5, 6], [41, 42]], []), null);
  // The two walls number their frames apart, so the same number on both means nothing:
  // the first wall's 41 must not be read against the second wall's busy set.
  is('two walls, a number is read only against its own wall', free([[41, 50], [9, 8]], [[], [41]]), 0);
  // A wall that has only just joined has carried nothing (zeros): it holds no surface.
  is('two walls, a wall that just joined holds nothing', free([[3, 4, 5], [0, 0, 0]], [[3], [7, 8]]), 1);
  // A second wall's list that is short (a set of surfaces remade under it) is read as zeros.
  is('two walls, a short list is read as unshown', free([[3, 4, 5], [9]], [[], [9]]), 1);
  is('no wall at all: nothing to draw for', free([], []), null);

  // How many surfaces there are to go round (PLAN 13-native-1h-4). The number was fixed when
  // the plate had one wall, and since 13-native-1h-2n a fed wall keeps two frames waiting and
  // one on the GPU: three it holds, one the helper is drawing (one ask in flight) and one the
  // laptop's wall is showing is all five. The first line is the control: one wall is the pool
  // the plate has always had.
  const pool = (inFlight, walls) => {
    const r = probeSays('platewalls', 'pool', String(inFlight), String(walls));
    if (r.status !== 0) throw new Error(`cgshell-probe platewalls pool: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop()).pool;
  };
  const many = (name, got, want) => check(`plate walls: ${name}`, got === want, `${got} surfaces, want ${want}`);
  many('one wall and two asks in flight has the five surfaces it always had', pool(2, 1), 5);
  many('one wall and one ask in flight, four as before', pool(1, 1), 4);
  many('a second wall adds one surface', pool(2, 2), 6);
  many('no wall counted is read as one, never a smaller pool', pool(2, 0), 5);
  // And what the sixth is for, asked of the rule that hands surfaces out: the projector holds
  // three (41, 42 and 43), the helper is drawing into one, a take is still copying one. Of five
  // surfaces none is left, which skips a frame on both screens; of six, one is. The laptop's
  // frame (3) is the newest of the projector's three, since the same frame goes to both walls
  // at once and the laptop's screen refreshes at least as often. A laptop that fell a frame
  // behind and held one of its own is the last line: that refresh finds none, by design, since
  // a seventh surface would be 66 MB for a stall that is already on the glass.
  const worst = (n, laptop) => free([Array.from({ length: n }, (_, i) => i + 1), Array.from({ length: n }, (_, i) => i + 41)], [[laptop], [41, 42, 43]], [3, 4]);
  is('two walls and a take, five surfaces: none is free (the fault)', worst(5, 3), null);
  is('two walls and a take, the pool for two walls: one is free', worst(pool(2, 2), 3), 5);
  is('and with the laptop a frame behind, on a surface of its own, none is', worst(pool(2, 2), 6), null);

  // A wall fed by a half-float plate is read back as sixteen-bit floats (MetalProjector's
  // look). The decode is by hand, so it has its own known answers: white, black, a half,
  // twice white (headroom the look clamps), a negative, the smallest value there is, the
  // largest, and the two that are not numbers. A decode that dropped the hidden one of
  // the fraction would read 0x3e00 (1.5) as 0.5; one that used the wrong bias would read
  // white as 2 or as a half.
  const r = probeSays('platewalls', 'half', '15360', '0', '14336', '16384', '48128', '1', '31743', '31744', '32256', '15872');
  if (r.status !== 0) throw new Error(`cgshell-probe platewalls half: status ${r.status} ${r.stderr || r.stdout}`);
  const got = JSON.parse(r.stdout.trim().split('\n').pop()).values;
  const want = [1, 0, 0.5, 2, -1, 2 ** -24, 65504, 'inf', 'nan', 1.5];
  check('plate walls: half, a sixteen-bit float read by hand gives the value it holds (ten known answers)',
    want.every((w, i) => got[i] === w), `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

}

// ── the size the plate is drawn at while a wall is up (PLAN 13-native-1h-2) ─────────
//
// `PlateStage` in the core is three small rules, and each has a way to be wrong that
// reads as a soft wall or a refused helper on the show Mac and as nothing in the cloud,
// so each is asked here through the probe with answers worked by hand.
//
//  word    which line from the page is the engine's STAGE rule. The app reads it in
//          passing (the line still goes to the helper), so a line that is not that rule
//          must be `other`, or a pour or a setting would resize the plate.
//  pixels  the surfaces' size: the box's own pixels with no stage, the stage's whole
//          size for the plate the wall shows, and the stage's shape inside the box for
//          the Preview plate (which no wall shows, so the wall's pixels would be waste).
//  wall    the wall's whole pixels from its size in points and its scale, even on both
//          sides (a video encoder downstream takes only even sizes; an odd side goes down,
//          never to a pixel the wall has not got) and never longer than 8192 on a side.
export function stageCore({ check, probeSays, root }) {
  const ask = (...args) => {
    const r = probeSays('platestage', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe platestage ${args[0]}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  // The probe writes its keys in an order of its own, so the two are compared key by key:
  // the same keys, and the same value under each.
  const same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(b).every((k) => a[k] === b[k]);
  const is = (name, got, want) => check(`plate stage: ${name}`, same(got, want), `says ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  const line = (size, more = {}) => JSON.stringify({ type: 'command', at: 12.5, source: 'desk', command: { op: 'stage', size }, ...more });

  is('a stage line names its size', ask('word', line({ width: 3840, height: 2160 })), { word: 'at', width: 3840, height: 2160 });
  is('a size in fractions is rounded as the engine rounds it', ask('word', line({ width: 1919.6, height: 1080.4 })), { word: 'at', width: 1920, height: 1080 });
  is('a size past the longest side is held to it and keeps its shape', ask('word', line({ width: 16384, height: 4320 })), { word: 'at', width: 8192, height: 2160 });
  is('a stage of null lifts it', ask('word', line(null)), { word: 'lifted' });
  is('a side of nothing lifts it (a window between two screens)', ask('word', line({ width: 0, height: 2160 })), { word: 'lifted' });
  is('a side below nothing lifts it', ask('word', line({ width: 3840, height: -1 })), { word: 'lifted' });
  // The controls: lines of the same shape that are not the rule.
  is('another command is not a stage', ask('word', JSON.stringify({ type: 'command', at: 1, source: 'desk', command: { op: 'pour', size: { width: 3840, height: 2160 } } })), { word: 'other' });
  is('a line that is not a command is not a stage', ask('word', JSON.stringify({ type: 'settings', command: { op: 'stage', size: { width: 3840, height: 2160 } } })), { word: 'other' });
  is('a resize from the app itself is not a stage', ask('word', JSON.stringify({ resize: { width: 663, height: 342, dpr: 2 } })), { word: 'other' });

  const px = (stage, w, h, inside) => ask('pixels', JSON.stringify(stage), String(w), String(h), inside ? '1' : '0');
  is('no stage: the box\'s own pixels', px(null, 1326, 684, false), { width: 1326, height: 684 });
  is('no stage, the Preview plate: the box\'s own pixels', px(null, 1326, 684, true), { width: 1326, height: 684 });
  is('the plate a wall shows: the stage, whatever the box (the reading of 2026-12-24)', px([3840, 2160], 1326, 684, false), { width: 3840, height: 2160 });
  is('a stage smaller than the box is still the stage', px([1280, 720], 1326, 684, false), { width: 1280, height: 720 });
  is('the Preview plate: the stage\'s shape inside its box, held by height', px([3840, 2160], 1326, 684, true), { width: 1216, height: 684 });
  is('the Preview plate: held by width in a tall box', px([3840, 2160], 600, 800, true), { width: 600, height: 338 });
  is('the Preview plate: never enlarged past the stage', px([640, 360], 1326, 684, true), { width: 640, height: 360 });

  const wall = (w, h, scale) => ask('wall', String(w), String(h), String(scale));
  is('a 4K projector drawn 1920 x 1080 at 2x is 3840 x 2160', wall(1920, 1080, 2), { width: 3840, height: 2160 });
  is('a 1080p projector at 1x is itself', wall(1920, 1080, 1), { width: 1920, height: 1080 });
  is('an odd side is made even (downwards: never a pixel the wall has not got)', wall(1365, 767, 1), { width: 1364, height: 766 });
  is('a wall past the longest side keeps its shape inside it', wall(5120, 1440, 2), { width: 8192, height: 2304 });

  // The lines above prove the rule and nothing about whether the app follows it: the two
  // files that call it are AppKit code the core build leaves out, so no probe can run them.
  // A review of this check (2026-12-24) broke the wiring five ways and every line stayed
  // green: the stage line read and dropped, the engine never told, the telling not
  // forgotten at a new open, an open made at the stage's pixels (the helper faults: its
  // new engine has no stage yet), and a wall that went leaving the stage held. So each of
  // those places is held to its text, as `surfacesCore` holds the surfaces' (macshell-plate.mjs):
  // the source with its white space taken out, comments and all, so a comment inside one of
  // these spans breaks its pin and belongs in the doc comment above the function (the plate's
  // class is read whole, every `DawnPlate*.swift`: dawnPlateSource.mjs, 13-native-6b-22d). The
  // behaviour itself is read where it can run: `enginehelper` for the helper's half, the
  // wall check's app lines on a Mac for the whole.
  const tight = (path) => readFileSync(join(root, path), 'utf8').replace(/\s+/g, '');
  const plate = dawnPlateSource(root).replace(/\s+/g, '');
  const projector = tight('mac/Sources/ChromaGlassNative/MetalProjector.swift');
  const pin = (name, ok) => check(`plate stage, the app: ${name}`, ok, ok ? '' : 'the text this line holds is gone from the Swift source');
  pin('a stage line from the page sets the stage, and a lifted one lifts it',
    plate.includes('case.lifted:staged(nil,by:m);return') && plate.includes('case.at(letwidth,letheight):staged((width,height),by:m);return'));
  pin('the engine is told the stage it is owed, once, with the pixels about to be drawn',
    plate.includes('letwant=stage==nil?nil:px')
    && plate.includes('ifwant?.width==stageTold?.width,want?.height==stageTold?.height{returnnil}')
    && plate.includes('command["size"]=want.map{["width":$0.width,"height":$0.height]asAny}??NSNull()line["command"]=commandstageTold=wantreturnline}'));
  pin('the stage goes to the helper on the line before the resize that names its pixels',
    plate.includes('frames.sync{resizing=true}ifletline=stageOwed(px){send(line)}')
    && plate.includes('ifstage!=nil{ask["pixels"]=[at.width,at.height]}ifat!=px{ask["rung"]=true}send(["resize":ask])'));
  pin('a new open forgets what the last engine was told', plate.split('stageTold=nil').length - 1 === 1 && plate.includes('stageTold=nilframes.async{[weakself]inself?.asking=false}frames.async{[weakself]inself?.rung.opened()}'));
  pin('an open is made at the box\'s pixels, never the stage\'s', plate.includes('letpx=heldOpen!=nil?p.pixels(scale:pageDpr):PlateStage.pixels(stage:stage,box:p.pixels(scale:pageDpr),inside:options.draft)'));
  pin('a wall that goes lifts the stage', plate.includes('ifto==nil,stage!=nil{staged(nil,by:nil)}'));
  pin('a wall the plate feeds asks for its own whole pixels', projector.includes('ifbyPlate{returnPlateStage.wall(width:Double(shown.width),height:Double(shown.height),scale:Double(scale))}'));
  pin('the plate tells the fed wall the size its engine drew before each surface',
    plate.includes('ifletc=m["canvas"]as?[Int],c.count==2{canvas=(c[0],c[1])feed?.drew(c[0],c[1])}ifletfeed,i<fedCarried.count{fedCarried[i]=feed.push(surfaces[i])}')
    && projector.includes('drew:{[weakself]width,heightinself?.plateDrew(width,height)}')
    && projector.includes('"drawn":s.drawn,"drawnLeast":s.drawnLeast'));
}

// ── which refresh asks for the frames ───────────────────────────────────────
//
// `PlateClock` in the core (PLAN 13-native-1h-2h). The plate at the wall's whole size was
// read on the show Mac on 2026-12-24 and fell from 3840 x 2160 to 1920 x 1080 within thirty
// seconds, because its frames were asked on the laptop's 120 Hz refresh and a 60 Hz
// projector was shown half of them while the engine gave up pixels to keep the pace. The
// rule is that the fed wall's refresh asks while a wall is fed, and the laptop's takes the
// asking back only when that wall has said nothing for a quarter of a second.
//
// The answers are counts over a made second, worked by hand below. The times are whole
// microseconds, and the fed link is put a millisecond off the laptop's, so that no
// refresh lands on the quarter second's edge itself: 29/60 s + 0.25 s is 88/120 s
// exactly, and which side of the edge a tie falls would be the floating point's to say.
//
//   the laptop's link   120 Hz: refresh j at j x 8,333 us, j = 0..119
//   the wall's link      60 Hz: refresh k at k x 16,667 us + 1,000 us, k = 0..59
export function clockCore({ check, probeSays, root }) {
  const run = (events) => {
    const r = probeSays('plateclock', JSON.stringify(events));
    if (r.status !== 0) throw new Error(`cgshell-probe plateclock: status ${r.status} ${r.stderr || r.stdout}`);
    const asks = JSON.parse(r.stdout.trim().split('\n').pop()).asks;
    const ticks = events.filter(([what]) => what === 'own' || what === 'fed');
    if (!Array.isArray(asks) || asks.length !== ticks.length) throw new Error(`cgshell-probe plateclock answered ${asks?.length} refreshes of ${ticks.length}`);
    const count = (what) => ticks.reduce((n, [w], i) => n + (w === what && asks[i] === 1 ? 1 : 0), 0);
    return { own: count('own'), fed: count('fed') };
  };
  const own = (from = 0, to = 120) => Array.from({ length: to - from }, (_, i) => ['own', (from + i) * 8333]);
  const fed = (from = 0, to = 60) => Array.from({ length: to - from }, (_, i) => ['fed', (from + i) * 16667 + 1000]);
  // In the order the refreshes happen; a change ("on", "off") goes before a refresh of the same microsecond.
  const change = ([what]) => (what === 'on' || what === 'off' ? 0 : 1);
  const second = (...lists) => lists.flat().map((e, i) => [e, i]).sort(([a, i], [b, j]) => a[1] - b[1] || change(a) - change(b) || i - j).map(([e]) => e);
  const is = (name, got, want) => check(`plate clock: ${name}`, got.own === want.own && got.fed === want.fed,
    `frames asked by the laptop's refresh ${got.own} and by the wall's ${got.fed}, want ${want.own} and ${want.fed}`);

  // The control: no wall, and the plate is asked on every one of the laptop's refreshes as it always was.
  is('with no wall fed, every refresh of the laptop\'s screen asks (120 in the second)', run(second(own())), { own: 120, fed: 0 });
  // A wall's refresh that arrives with no wall fed (a callback on its way as the wall closed) asks nothing.
  is('a wall\'s refresh asks nothing when no wall is fed', run(second(own(), fed())), { own: 120, fed: 0 });
  // The reading's case: a 60 Hz wall fed beside a 120 Hz laptop is asked 60 frames, not 120 and not 180.
  is('a 60 Hz wall fed beside a 120 Hz laptop: the wall\'s 60 refreshes ask and the laptop\'s 120 do not',
    run(second([['on', 0]], own(), fed())), { own: 0, fed: 60 });
  // The wall's link stops after its 30th refresh (k = 29, at 484,343 us). The laptop asks
  // again from its first refresh more than 250,000 us later: j x 8,333 > 734,343, so j = 89..119, 31 refreshes.
  is('a fed wall whose link stops: the laptop\'s refresh asks again a quarter of a second after the wall\'s last',
    run(second([['on', 0]], own(), fed(0, 30))), { own: 31, fed: 30 });
  // And gives it up when the wall is heard again: the wall's link silent for k = 30..49,
  // back at k = 50 (834,350 us). The laptop asks for j = 89..100 (j x 8,333 < 834,350
  // up to j = 100, at 833,300), 12 refreshes, and none after; the wall asks 30 + 10.
  is('the wall\'s link heard again takes the asking back from the laptop',
    run(second([['on', 0]], own(), fed(0, 30), fed(50, 60))), { own: 12, fed: 40 });
  // A wall fed whose link never starts is silent from the moment it was fed: the laptop
  // asks from j x 8,333 > 250,000, so j = 31..119 (30 x 8,333 is 249,990), 89 refreshes.
  is('a fed wall whose link never starts: the laptop asks after the first quarter second',
    run(second([['on', 0]], own())), { own: 89, fed: 0 });
  // The wall goes at 500,000 us. Before it the wall's refreshes k = 0..29 ask; after it
  // the laptop's ask at once (j = 61..119: 60 x 8,333 is 499,980, before the wall went), 59,
  // and the wall's own late refreshes k = 30..59 ask nothing.
  is('a wall that goes hands the asking back to the laptop at its next refresh, with no quarter second\'s wait',
    run(second([['on', 0]], own(), fed(), [['off', 500000]])), { own: 59, fed: 30 });
  // A 30 Hz wall (the old cord's link): its 30 refreshes ask, 33,333 us apart, well inside the quarter second.
  is('a 30 Hz wall is asked 30 frames and the laptop stays quiet',
    run(second([['on', 0]], own(), Array.from({ length: 30 }, (_, k) => ['fed', k * 33333 + 1000]))), { own: 0, fed: 30 });

  // The rate a take is told (PLAN 13-native-1h-2j): the rate of the screen that is asking.
  // The laptop's 120 was written on every take, also while a 60 Hz projector asked for the
  // frames, so the encoder was promised twice the frames it got.
  const rates = (events, own, fed) => {
    const r = probeSays('plateclock', JSON.stringify(events), String(own), String(fed));
    if (r.status !== 0) throw new Error(`cgshell-probe plateclock rate: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop()).rates;
  };
  const told = (name, got, want) => check(`plate clock: ${name}`, JSON.stringify(got) === JSON.stringify(want), `${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  told('a take with no wall fed is told the laptop\'s rate', rates([['rate', 1000]], 120, 60), [120]);
  told('a take while a 60 Hz wall asks is told 60, and the laptop\'s 120 again once the wall goes',
    rates([['on', 0], ['fed', 1000], ['rate', 2000], ['off', 3000], ['rate', 4000]], 120, 60), [60, 120]);
  told('a take while the fed wall has gone silent is told the laptop\'s rate, since the laptop asks',
    rates([['on', 0], ['fed', 1000], ['rate', 251000], ['rate', 252000], ['fed', 300000], ['rate', 301000]], 120, 60), [60, 120, 60]);
  // Every case above has the wall as the slower screen, which the lesser of the two rates also answers.
  told('a take on a 60 Hz laptop while a 120 Hz wall asks is told 120', rates([['on', 0], ['fed', 1000], ['rate', 2000]], 60, 120), [120]);
  told('a wall that cannot say its rate leaves the laptop\'s', rates([['on', 0], ['fed', 1000], ['rate', 2000]], 120, 0), [120]);

  // As with the stage: the rule above runs in the probe, and the app's two files that
  // call it are AppKit code no probe can run, so each place is held to its text (white
  // space out, comments in: a comment inside one of these spans breaks its pin). What
  // the rule does to the wall is the show Mac's reading (the plan log has it).
  const tight = (path) => readFileSync(join(root, path), 'utf8').replace(/\s+/g, '');
  const plate = dawnPlateSource(root).replace(/\s+/g, '');
  const projector = tight('mac/Sources/ChromaGlassNative/MetalProjector.swift');
  const pin = (name, ok) => check(`plate clock, the app: ${name}`, ok, ok ? '' : 'the text this line holds is gone from the Swift source');
  pin('every refresh of either link is put to the rule before anything is asked or counted',
    plate.includes('privatefunctick(target:CFTimeInterval,stamped:Bool,fromlink:PlateClock.Link=.own){')
    && plate.includes('guardclock.asks(link,at:CACurrentMediaTime())else{return}')
    && plate.indexOf('guardclock.asks(link,at:CACurrentMediaTime())else{return}') < plate.indexOf('refreshes+=1'));
  pin('a wall fed is the clock from that moment, and the wall before it is let go of',
    plate.includes('frames.sync{feed?.clock(nil)feed=tofedCarried=Array(repeating:0,count:carried.count)clock.feed(timed!=nil,at:CACurrentMediaTime())}'));
  pin('the fed wall\'s refresh reaches the plate\'s tick as the fed link, on the frames queue',
    plate.includes('timed?.clock({[weakself]targetinself?.frames.async{self?.tick(target:target,stamped:true,from:.fed)}})'));
  pin('the plate\'s own refresh still asks as its own link', plate.includes('self?.frames.async{self?.tick(target:target,stamped:true)}'));
  pin('the control clock (--clock view) is never handed a wall\'s', plate.includes('lettimed=options.wallClock?to:nil'));
  pin('the projector hands its wall\'s refresh to the plate, and takes it back',
    projector.includes('ifletrefresh{self.wall.onRefresh={target,_inrefresh(target)}}else{self.wall.onRefresh=nil}'));
  // The rate itself has to follow the screen (13-native-1h-9): each wall was told one rate as
  // it was made, and a wall that opens on the laptop and is moved to the projector, or a
  // projector whose mode changes, kept counting skipped refreshes at the first one.
  // Two notices, since neither covers the other: a window moved between screens of one scale
  // changes nothing the layout hears, and a mode change moves no window.
  // Comments out for these: a line that only a comment still holds is a line that does nothing.
  const lines = (text) => text.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '');
  const code = (path) => lines(readFileSync(join(root, path), 'utf8'));
  const rate = code('mac/Sources/ChromaGlassNative/WallRate.swift');
  const takes = code('mac/Sources/ChromaGlassNative/DawnPlatePlumbing.swift');
  const sized = lines(dawnPlateSource(root));
  pin('a wall is told its screen\'s rate when its window changes screens and when a screen changes mode',
    rate.includes('(NSWindow.didChangeScreenNotification,window)') && rate.includes('(NSApplication.didChangeScreenParametersNotification,nil)')
    && rate.includes('wall.refreshRate=Double(screen.maximumFramesPerSecond)}tell()letnotices'));
  pin('each notice tells it, and is kept to be taken back',
    rate.includes(']watching=notices.map{name,frominNotificationCenter.default.addObserver(forName:name,object:from,queue:.main){_intell()}}}')
    && rate.includes('deinit{foroneinwatching{NotificationCenter.default.removeObserver(one)}}'));
  pin('the projector\'s wall and the plate\'s wall under the page are both followed',
    projector.includes('rate=WallRate(window:window,wall:wall)') && plate.includes('wallRate=WallRate(window:window,wall:wall)'));
  pin('the projector tells the plate its wall\'s rate', projector.includes('rate:{[weakself]inself?.wall.refreshRate??0}'));
  pin('a take is told the rate of the screen that asks',
    plate.includes('frames.sync{clock.rate(own:wall.refreshRate,fed:feed?.rate(),at:CACurrentMediaTime())}') && takes.includes('letfps=askedRate()do{')
    && takes.includes('fps:stepped?options.filmStep:max(30,fps)'));
  pin('the pool is the rule\'s, counted again whenever the walls change', sized.includes('for_in0..<pool{') && sized.includes('surfaces.count>=pool')
    && sized.includes('privatevarpool:Int{PlateWalls.pool(inFlight:options.inFlight,walls:stage==nil||options.draft?1:2)}'));
}

// ── the page's rules ────────────────────────────────────────────────────────

export async function pageCore({ check, root, scratch }) {
  const { build } = await import('esbuild');
  const outfile = join(scratch, 'wallKind.mjs');
  await build({ entryPoints: [join(root, 'src/lib/wallKind.ts')], bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'silent' });
  const { wallWanted, stageMoved } = await import(pathToFileURL(outfile).href);

  const kind = (name, s, want) => { const got = wallWanted(s); check(`plate walls, the page: ${name}`, got === want, `${JSON.stringify(s)} gives ${got}, want ${want}`); };
  // No Metal projector at all (a browser, the Electron app): the web wall, whatever else is said.
  kind('with no Metal projector the wall is a web view, whatever else the state says', { available: false, chosen: true, byPlate: true }, 'web');
  // The case the whole item is for: the menu's tick is off (its default) and the helper
  // draws the plate. A rule that read the tick first answers 'web', the black wall.
  kind('under the helper\'s plate the wall is the plate\'s, with the menu\'s tick off', { available: true, chosen: false, byPlate: true }, 'plate');
  kind('under the helper\'s plate the wall is the plate\'s, with the menu\'s tick on', { available: true, chosen: true, byPlate: true }, 'plate');
  // The page's plate with the tick on is the wall there was before: read back from the canvas.
  kind('the page\'s plate with the tick on is the wall read back from the page', { available: true, chosen: true, byPlate: false }, 'page');
  kind('an app that says nothing of the plate (an older one) is read as the page\'s plate', { available: true, chosen: true }, 'page');
  kind('the page\'s plate with the tick off is the web view', { available: true, chosen: false, byPlate: false }, 'web');

  const moved = (name, k, s, told, want) => { const got = stageMoved(k, s, told); check(`plate walls, the page: ${name}`, JSON.stringify(got) === JSON.stringify(want), `gives ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
  const hd = { width: 1920, height: 1080 };
  // A projector that changed its resolution in the show (a second cable, a venue's
  // switcher): the wall's window follows the screen and says its new stage.
  moved('a wall fed from the page whose screen changed size is told the new stage', 'page', { open: true, width: 1280, height: 720 }, hd, { width: 1280, height: 720 });
  moved('the same stage said twice is told once (each telling remakes the canvas)', 'page', { open: true, width: 1920, height: 1080 }, hd, null);
  moved('one side changed is a change', 'page', { open: true, width: 1920, height: 1200 }, hd, { width: 1920, height: 1200 });
  moved('a wall never yet told is told', 'page', { open: true, width: 1920, height: 1080 }, null, hd);
  // The plate's wall has a stage since PLAN 13-native-1h-2, and this line said the
  // opposite until then ("a wall fed by the plate is never told a stage", wanting null):
  // with no stage the helper drew at the size of the plate's box in the laptop's window,
  // and a 4K wall showed 1326 x 684 enlarged 2.9 times. The stage is what tells the
  // plate the wall's size, so a projector that changes its mode must reach the page for
  // this kind as it does for the other. The two controls are the lines above and below:
  // the same state told twice is told once, and a web-view wall is still told nothing.
  moved('a wall fed by the plate whose screen changed size is told the new stage', 'plate', { open: true, width: 1280, height: 720 }, hd, { width: 1280, height: 720 });
  moved('a wall fed by the plate never yet told is told its whole size', 'plate', { open: true, width: 3840, height: 2160 }, null, { width: 3840, height: 2160 });
  moved('a wall fed by the plate told the same size twice is told once', 'plate', { open: true, width: 3840, height: 2160 }, { width: 3840, height: 2160 }, null);
  moved('a web-view wall is never told a stage', 'web', { open: true, width: 1280, height: 720 }, hd, null);
  moved('a closed wall is told nothing', 'page', { open: false, width: 1280, height: 720 }, hd, null);
  moved('a state with no size is told nothing', 'page', { open: true }, hd, null);
  moved('a size of nothing (a window between two screens) is told nothing', 'page', { open: true, width: 0, height: 720 }, hd, null);

  // The judge of the Mac's part, where Node runs.
  const good = {
    before: { available: true, chosen: false, open: false, byPlate: true },
    opened: { available: true, chosen: false, open: true, byPlate: true, width: 3024, height: 1890, fills: true, output: [3024, 1890] },
    hook: 'undefined', box: { width: 2652, height: 1368 },
    app: { projector: { receiver: { received: 0, refused: 0, bad: 0, surfaces: 1150, size: '3024x1890', drawn: '3024x1890', drawnLeast: '2268x1418', outgrown: 4 }, wall: { presented: 1100, gpuErrors: 0, repeats: 3, dropped: 50, poolFull: 0 } } },
    look: { width: 3024, height: 1890, max: 255, lit: 0.8, format: 'rgba16float' },
    after: { available: true, chosen: false, open: false, byPlate: true }, hookAfter: 'undefined',
  };
  const fails = (a) => judgeWall({ code: 0, answer: a }).filter(([, ok]) => !ok).length;
  const bent = (path, value) => {
    const c = structuredClone(good);
    const keys = path.split('.');
    let at = c;
    for (const k of keys.slice(0, -1)) at = at[k];
    at[keys.at(-1)] = value;
    return c;
  };
  // A rung held for two seconds sizes the surfaces, and the wall's MetalFX enlarges them.
  const held = bent('app.projector.receiver', { ...good.app.projector.receiver, size: '2268x1418', drawn: '2268x1418' });
  const receiver = (size, drawn, drawnLeast) => bent('app.projector.receiver', { ...good.app.projector.receiver, size, drawn, drawnLeast });
  const wrong = [
    ['the plate does not say it can feed a wall', bent('before.byPlate', false)],
    ['the wall opened fed from the page', bent('opened.byPlate', false)],
    ['the wall never opened', bent('opened.open', false)],
    ['the page put its tap in (it would read back an empty canvas)', bent('hook', 'function')],
    ['bytes came through the frame door', bent('app.projector.receiver.received', 300)],
    ['no surface came from the plate', bent('app.projector.receiver.surfaces', 0)],
    ['a trickle of surfaces (the wall held to a few a second)', bent('app.projector.receiver.surfaces', 40)],
    ['the wall is fed the old small picture', bent('app.projector.receiver.size', '1280x720')],
    ['the wall is fed at the plate\'s box and enlarged (what 13-native-1h read on the show Mac)', bent('app.projector.receiver.size', '2652x1368')],
    ['the wall never said its own size', bent('opened.output', null)],
    ['the surfaces never said a size', bent('app.projector.receiver.size', '')],
    ['surfaces the wall\'s size, the picture in them drawn at half of it', bent('app.projector.receiver.drawnLeast', '1512x945')],
    ['surfaces at a held rung of half the wall, the picture in them the same half', receiver('1512x945', '1512x945', '1512x945')],
    ['the wall stands on a rung the engine has climbed from (the last frame it got was that rung\'s, one to one, and none has come since)',
      bent('app.projector.receiver', { ...good.app.projector.receiver, size: '2268x1418', drawn: '2268x1418', outgrown: 290 })],
    ['small surfaces of the wall\'s shape at a share the engine has no rung for', receiver('2688x1680', '2688x1680', '2688x1680')],
    ['the app never said how many frames its surfaces were too small for', bent('app.projector.receiver.outgrown', undefined)],
    ['small surfaces that are no rung of the wall\'s (another shape), drawn one to one', receiver('2652x1500', '2652x1500', '2652x1500')],
    ['the helper never said the size it drew', bent('app.projector.receiver.drawnLeast', '')],
    ['the wall presented nothing', bent('app.projector.wall.presented', 0)],
    ['the GPU raised an error', bent('app.projector.wall.gpuErrors', 1)],
    ['a black wall', bent('look.max', 3)],
    ['a wall lit in one corner', bent('look.lit', 0.05)],
    ['nothing read back', bent('look', null)],
    ['the wall stayed open after the page closed it', bent('after.open', true)],
  ];
  const slipped = wrong.filter(([, a]) => fails(a) === 0).map(([name]) => name);
  check('plate walls, the judge: a passing reading passes, with whole surfaces and with a held rung\'s, and each of twenty-four wrong walls fails a line',
    fails(good) === 0 && fails(held) === 0 && slipped.length === 0, fails(good) || fails(held) ? `the passing reading failed ${fails(good)} lines, the held rung's ${fails(held)}` : slipped.length ? `read green: ${slipped.join('; ')}` : `${wrong.length} wrong walls, each red`);
  check('plate walls, the judge: an app that did not answer is one red line, not a throw', fails(null) === 1 && judgeWall({ code: 1, answer: null, said: 'x' }).length === 1, '');
}

// ── the wall in the app ─────────────────────────────────────────────────────

/*
  Asked of the page in the real app, launched with CG_METAL_PLATE=1 (the helper's plate
  for this run, whatever the data folder keeps) and without CG_METAL_PROJECTOR: the
  menu's tick for the Metal projector is off, as it is by default, and the wall must be
  the Metal one all the same, because under the helper's plate the web view's wall has
  no picture.

  It waits for the app to say the plate can feed a wall, not for the page's frame count
  as the page-fed question does: under the helper the page draws nothing and that count
  stays at nought. Then it sends the show to the wall the way a person does, from the
  palette, counts ten seconds, and has the app read the wall's own last frame back.
  The box is the plate's own canvas (`#liquid-canvas`) in device pixels, the one whose
  rect the page sends the app to lay the Metal layer under. Until PLAN 13-native-1h-2 it
  was the size the wall's surfaces had to be; since then the surfaces are the WALL's own
  pixels while a wall is up (the reading of 2026-12-24: a 4K wall shown 1326 x 684
  enlarged 2.9 times, soft), so the box is printed beside them as the size they must no
  longer be held to, and the bar is the wall's own drawable size, which the app reads off
  its Metal layer (`output`) and not off the stage it told. It was first read as the largest
  canvas on the page, and the first reading on the show Mac (2026-12-24, a 1440 x 830
  window at 2x) failed on that alone: surfaces 1326x684 against a "box" of 2880x1660.
  The large one is the song caption's canvas, hidden and laid over the whole window;
  the plate's is 663 x 342 points in that window (read from the built page at the same
  size), which was the surfaces' size to the pixel. So the question names its canvas
  instead of guessing it by size.
*/
const WALL_QUESTION = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  const m = window.__CHROMAGLASS_NATIVE__ && window.__CHROMAGLASS_NATIVE__.metalProjector;
  if (!m) return JSON.stringify({ error: 'no metalProjector on the bridge' });
  for (let end = performance.now() + 60000; performance.now() < end; await sleep(250)) { out.before = await m.state(); if (out.before && out.before.byPlate) break; }
  if (!out.before || !out.before.byPlate) return JSON.stringify(Object.assign(out, { error: 'the app never said the plate can feed a wall (the helper did not open, or the page has the plate)' }));
  await sleep(5000);
  const key = (k, o) => window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true }, o)));
  key('k', { ctrlKey: true });
  await sleep(400);
  if (!document.querySelector('[data-testid="palette-input"]')) { key('k', { metaKey: true }); await sleep(400); }
  const input = document.querySelector('[data-testid="palette-input"]');
  if (!input) return JSON.stringify(Object.assign(out, { error: 'the palette did not open' }));
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'send the show');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(400);
  const row = document.querySelector('[data-testid="palette-row-open-wall"]');
  if (!row) return JSON.stringify(Object.assign(out, { error: 'the palette has no Send the show row' }));
  row.click();
  for (let end = performance.now() + 10000; performance.now() < end; await sleep(200)) { out.opened = await m.state(); if (out.opened.open) break; }
  await sleep(3000);
  out.hook = typeof window.__chromaglassMirror;
  const plate = document.getElementById('liquid-canvas');
  const box = plate ? plate.getBoundingClientRect() : { width: 0, height: 0 };
  out.box = { width: Math.round(box.width * devicePixelRatio), height: Math.round(box.height * devicePixelRatio) };
  await m.stats(true);
  await sleep(10000);
  out.app = await m.stats(false);
  let look = null;
  for (let tries = 0; tries < 20 && !look; tries++) { look = (await window.webkit.messageHandlers.chromaglass.postMessage({ name: 'metal-projector', body: { op: 'look' } })).look; if (!look) await sleep(100); }
  out.look = look;
  out.closedFromPage = await m.close();
  await sleep(800);
  out.after = await m.state();
  out.hookAfter = typeof window.__chromaglassMirror;
  return JSON.stringify(out);
`;

/**
 * The lines, as [name, ok, detail]: pure, so `pageCore` can put wrong walls to it.
 *
 * The bars. Surfaces and presents: a hundred in the ten seconds, the bar the page-fed
 * wall's line has always had (ten a second: a wall that is fed at all, on any screen a
 * check runs on; the rate itself is printed, and what it should be on the show Mac is
 * the reading's to say, not a number guessed here). The size: the wall's surfaces within
 * two pixels of the wall's own drawable size (PLAN 13-native-1h-2; it was the plate's
 * box until then, and a wall fed at the box's size and enlarged is now one of the wrong
 * walls below, as the 1280 x 720 picture of the dry run always was). Two pixels because
 * the stage is held to even sides, rounded down, so an odd wall is one pixel short on a
 * side and no more. Smaller surfaces pass in one case (13-native-1h-2d): the governor holds
 * a lowered rung and the surfaces took its size, so that MetalFX enlarges it. They are then
 * exactly the canvas the engine drew, and three quarters of the wall each way: the only
 * share below the whole that the canvas is allowed here (`STAGE_SHARES`). A surface that is
 * small for any other reason (the box's, an old stage's) is one of the wrong walls. And a
 * wall may miss the few frames it takes to make larger surfaces when the canvas climbs, but
 * not half a second of them: what a wall was fed can only say what it was fed, so one left
 * standing on small surfaces is known by the frames that never came. Lit: the bar of the page-fed wall's line.
 */
export function judgeWall(got) {
  const a = got?.answer;
  const lines = [['plate walls, the app: under the helper\'s plate the app opens the show and answers', got?.code === 0 && !!a && !a.error, a?.error ?? (a ? '' : `exit ${got?.code}; the app said: ${got?.said}`)]];
  if (!a || a.error) return lines;
  const say = (name, ok, detail) => lines.push([`plate walls, the app: ${name}`, !!ok, detail]);
  say('with the menu\'s tick off the app says the plate can feed a wall, and none is open',
    a.before?.available === true && a.before?.byPlate === true && a.before?.open === false, JSON.stringify(a.before));
  say('Send to wall opens the Metal projector fed by the plate, and the page puts no tap in',
    a.opened?.open === true && a.opened?.byPlate === true && a.hook !== 'function',
    `open ${a.opened?.open}, by the plate ${a.opened?.byPlate}, the page's tap ${a.hook}; window ${a.opened?.width}x${a.opened?.height} (${a.opened?.fills ? 'over a projector screen' : 'a window on this screen'}), out ${JSON.stringify(a.opened?.output)}`);
  const r = a.app?.projector?.receiver ?? {};
  const w = a.app?.projector?.wall ?? {};
  const secs = 10;
  say('the plate\'s own surfaces reach the wall, and no bytes come through the frame door',
    r.surfaces >= secs * 10 && (r.received ?? 0) === 0 && (r.bad ?? 0) === 0,
    `in ${secs} s: ${r.surfaces} surfaces (${(r.surfaces / secs).toFixed(1)}/s), frames through the door ${r.received}, bad ${r.bad}`);
  const [sw, sh] = String(r.size ?? '').split('x').map(Number);
  const [ow, oh] = Array.isArray(a.opened?.output) ? a.opened.output.map(Number) : [];
  const wholeSize = Math.abs(sw - ow) <= 2 && Math.abs(sh - oh) <= 2;
  const heldRung = !wholeSize && r.size === r.drawn && Math.abs(sw - ow * 0.75) <= 2 && Math.abs(sh - oh * 0.75) <= 2;
  say('the surfaces the wall is fed are the wall\'s own size, or a held rung\'s three quarters of it, drawn one to one (not the plate\'s box enlarged, nor the page-fed wall\'s small stage)',
    sw > 0 && sh > 0 && ow > 0 && oh > 0 && (wholeSize || heldRung),
    `surfaces ${r.size || 'none'}${heldRung ? ' (a held rung)' : ''}, the wall's own pixels ${ow ?? '?'}x${oh ?? '?'}, the plate's box ${a.box?.width}x${a.box?.height}`);
  // A surface's size is not the size of what was drawn into it. The engine opens a stage
  // of more than 2880 x 1620 pixels at three quarters of it each way (STAGE_OPEN_MAX_PX,
  // src/lib/platform.ts, PLAN 14c-4k) and its governor climbs to the whole stage or falls
  // to half of it with the frame times, and the helper draws that canvas up over the
  // whole surface until the rung has been held for 120 frames and the surfaces take its
  // size (13-native-1h-2d). So the line above is green on a wall whose surfaces are 3840 x 2160
  // and whose picture was drawn at 1920 x 1080, which is the softness this work is
  // against (a review of this check, 2026-12-24). The helper says its canvas with every
  // frame and the wall keeps the last and the smallest since the reading began. The bar
  // is the share the engine opens a large stage at: a plate that never fell below it
  // was never drawn softer than the app chose to start at. One that fell is a wall
  // gone soft in front of the room and is red, with both sizes in the line; whether it
  // climbs to the whole wall is printed here and is the owner's Mac's to say (13-native-1h-2g).
  const size = (text) => String(text ?? '').split('x').map(Number);
  const [lw, lh] = size(r.drawnLeast);
  // Against the wall and not the surfaces: those follow a held rung down (13-native-1h-2d),
  // and a half-size picture in half-size surfaces would read as a whole one.
  const least = ow > 0 && oh > 0 && lw > 0 && lh > 0 ? Math.min(lw / ow, lh / oh) : 0;
  say('the engine drew every frame on the wall at three quarters of the wall\'s pixels each way or more',
    lw > 0 && lh > 0 && lw >= ow * 0.75 - 2 && lh >= oh * 0.75 - 2,
    `the engine's canvas: last ${r.drawn || 'not said'}, smallest ${r.drawnLeast || 'not said'}, ${(least * 100).toFixed(0)}% of the wall's ${ow ?? '?'}x${oh ?? '?'} each way`);
  // 30 frames is half a second of a 60 Hz wall. A climb costs the frames already asked and
  // those of the time it takes to make three surfaces and hear back from the helper.
  say('no more than half a second of frames were lost to surfaces the engine had outgrown',
    Number.isInteger(r.outgrown) && r.outgrown <= 30, `${r.outgrown ?? 'not said'} in ${secs} s (bar 30)`);
  say('the wall presents them, on the GPU without error',
    w.presented >= secs * 10 && (w.gpuErrors ?? 0) === 0,
    `presented ${w.presented} (${(w.presented / secs).toFixed(1)}/s), repeats ${w.repeats}, dropped ${w.dropped}, GPU errors ${w.gpuErrors}, pool full ${w.poolFull}`);
  const l = a.look;
  say('lit wall: what the wall drew, read back from the wall, is the plate and not black',
    !!l && l.max > 64 && l.lit > 0.3, l ? `${l.width}x${l.height} ${l.format}, brightest ${l.max}, ${(l.lit * 100).toFixed(0)}% lit` : 'no picture read back');
  say('closed from the page, the wall goes', a.after?.open === false && a.hookAfter !== 'function', `open ${a.after?.open}, hook ${a.hookAfter}`);
  return lines;
}

/**
 * The Mac's part. It needs a dawn.node that can import a surface (mac/dawn/build.sh,
 * twenty minutes the first time), which the Macs that build the app for a pull request
 * do not have: there it says so and asks nothing, and the reading is the show Mac's
 * (read green there on 2026-12-24, the plan log has the lines), run as
 * `CG_DAWN_NODE=$(bash mac/dawn/build.sh | tail -1) npm run macshell`.
 */
export async function wallInTheApp({ ask, check, note, root }) {
  const dawnNode = process.env.CG_DAWN_NODE ? resolve(root, process.env.CG_DAWN_NODE) : '';
  if (!dawnNode || !existsSync(dawnNode)) {
    note('plate walls, the app: left out, this Mac has no dawn.node (CG_DAWN_NODE names none). Build one with mac/dawn/build.sh and run this again for the wall under the helper\'s plate.');
    return;
  }
  const { buildPlateBundle } = await import('./dawnplate-pack.mjs');
  const bundle = join(root, 'node_modules/.cache/dawnplate/plate.mjs');
  await buildPlateBundle(bundle);
  const got = await ask(WALL_QUESTION, { offline: true, timeoutMs: 180_000, extra: { CG_METAL_PLATE: '1', CG_DAWN_NODE: dawnNode, CG_DAWNPLATE_BUNDLE: bundle } });
  for (const [name, ok, detail] of judgeWall(got)) check(name, ok, detail);
}
