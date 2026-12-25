/*
 * The Mac app's hands and ear, straight to the plate's helper, and how long
 * each takes to get there (PLAN 13-native-6b-4, 6b-15, 6b-2).
 *
 *   npm run enginehop                  the lanes' logic, then the helper on Dawn with no screen (cloud: Mesa's Vulkan)
 *   npm run enginehop -- --lane-only   the lanes' logic alone (no GPU, a second)
 *
 * What it asks. Two paths changed for the native Mac app. A finger on the
 * MacBook Pro's touch screen went Swift → page → pointer → page's `hands` →
 * Swift → helper; now Swift also writes each batch to the helper as a
 * `fingers` line, and the helper's finger lane (src/engine/fingerLane.ts)
 * moves the engine's hand from it once the page has claimed the finger with
 * its `down`. The ear reached the helper ten times a second as the page's
 * `ear`; now the page reads the AudioWorklet's port itself
 * (src/engine/macEar.ts) and sends every reading on, sixty a second and on
 * every hit. Two halves, as `npm run enginehelper` has them.
 *
 * The lanes' logic, no GPU. The finger lane: without a map every page sample
 * passes (the old path, byte for byte); Swift's points are held until the
 * page's down claims the finger, and then the held point follows the down at
 * once; Swift's moves go after the claim and the page's own moves for that
 * finger are dropped (counted); Swift's end lets the hand go and the page's
 * later up is dropped, so a hand is let go exactly once; a finger the page
 * never claims is left to it; an id the lane never held (the mouse) passes;
 * the page's all-hands cancel hands every finger back. The placement is the
 * pointer's own arithmetic (pointerOnPlate) on a turned, zoomed camera, and
 * the control, the same finger with the picture moved 40 px, lands elsewhere
 * (a lane that ignored the map would land the same). The stamps: a move's
 * `at` is the helper's now on the page's clock, and a Swift hop is read
 * from the wall clock. The ear: no line before the page's first bands; then
 * each worklet message is one `ear` line and the page's own ten-a-second
 * messages are held back while the port is live, a room's stream as a track's
 * (50d-5e-6c); a port gone quiet gives the page its messages back.
 *
 * The helper on Dawn. Seven runs of one seeded plate (Classic with the
 * camera in to 1.8 and aimed off the middle, so a lane that skipped the
 * camera would land elsewhere; a finger tool), the same frames, differing in
 * what is sent between them:
 *  - bare, twice: nothing. The two differ by the plate's own noise, the
 *    floor the stir is measured over (it must be ten times that).
 *  - fingers: the page's map, a Swift `start` for finger 7 and the page's
 *    `down` for it, then each frame a Swift move along an arc and a page move
 *    for the same finger to a far corner. The page's moves must all be
 *    dropped and the engine's pointer must be down where the last Swift move
 *    maps (pointerOnPlate on the plate's own camera), within two cells, more
 *    than ten from where the square-on camera would put it, and far from the
 *    corner; the plate must differ from the bare run's.
 *  - control: the same lines with no map. The lane owns nothing, so the
 *    page's moves pass and the pointer ends at the corner: what makes the
 *    fingers run's position the Swift lane's work, not the page's.
 *  - ear: an `ear` line every frame, made by makeMacEar reading a port as
 *    the Mac page does (the synthetic band's reading, each a sixtieth of a
 *    second on, and fixed bands). The engine must hear those bands (its
 *    debug `heard`), read a fresh reading on the frames after, and count a
 *    kick from each line (`heardKicks`).
 *  - earBands: the same lines with no reading. `heard` reads the bands
 *    alone, so it is this run that says the reading crossed: it counts no
 *    kicks.
 *  - asApp: the ear's lines once more, on a helper whose two surfaces are
 *    made as an import is (CG_HELPER_SURFACES=import), the cloud's stand-in
 *    for the Mac app's IOSurfaces, which no `read` can read back.
 * The lane's own word (54i-13f): `{"lane":true}` answers what a `read` reply
 * says under `lane` with no pixel read, which is how the Mac app, whose
 * surfaces `read` refuses, gets the ear's hops and the tap's age into its
 * results file. Each of the first six runs asks it once beside its `read`
 * and the two must hold the same fingers and the same keys. The asApp run's
 * `read` must be refused and its `lane` must still count a tap age for every
 * line. Then that run sends two thousand more `ear` lines, which fill the
 * ear's two lists to their cap, and times twenty asks: each list must hold
 * exactly two thousand and the median ask must take under 2 ms, because an
 * ask holds the helper's one line of work and a frame behind it waits.
 * And the hops (6b-2), printed: milliseconds from a Swift batch's wall-clock
 * stamp, a page hand's stamp and an `ear` line's stamp to the helper reading
 * it, median and 95th percentile. In this harness all three cross the same
 * pipe, so they measure the helper's own queue (a line waits while a frame is
 * drawn); the web view's hops on the MacBook Pro are owed to its readings
 * (docs/plan/needs/13-native-6b-2-mbp.md). The bars on them are that each was
 * read once per line, that none is earlier than it was sent (past the clocks'
 * skew) and that none is later than the helper's answer to the next draw,
 * which it cannot read the line after: a clock on the wrong origin fails one
 * or the other. A hop is a measurement, not a pass mark.
 */
import { build } from 'esbuild';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { MessageChannel } from 'node:worker_threads';
import { ENGINE_WIRE_VERSION } from './dawnplate-engine.ts';
import { makeFingerLane, hopStats } from '../src/engine/fingerLane.ts';
import { makeMacEar } from '../src/engine/macEar.ts';
import { makeHeardClock, bindHeardClock, heardClockOf, TAP_CLOCK_PIECES } from '../src/lib/tapClock.ts';
import { ALL_HANDS } from '../src/engine/hands.ts';
import { wireReading, wireEar } from '../src/engine/messages.ts';
import { pointerOnPlate } from '../src/lib/pointerPlate.ts';
import { attachPagePointer } from '../src/engine/pointer.ts';
import { pictureLines } from './enginehop-picture.mjs';
import { GRID_SIZE } from '../src/sim/constants.ts';
import { AnalyserEmulator, AudioFeatures } from '../src/lib/audioFeatures.ts';
import { renderBand } from './band.mjs';
import { drawsLine, helperQuery } from './helperdraws.mjs';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';

const root = process.cwd();
const args = process.argv.slice(2);
let failed = 0;
const line = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const fmt = (h) => (h ? `median ${h.median} ms, p95 ${h.p95} ms (n ${h.n})` : 'none');

/*
 * The ear's reading as the page's ear makes one (the analyser emulator over
 * the synthetic band, sixty a second): the one with the most onsets after two
 * seconds, so its hits are filled, as `npm run enginewire` takes it.
 */
function earReading() {
  const sr = 48000, seconds = 4;
  const { pcm } = renderBand(seconds, sr);
  const an = new AnalyserEmulator(sr);
  const features = new AudioFeatures();
  let best = null, bestHits = -1;
  for (let i = 1; i < seconds * 60; i++) {
    const t = i / 60;
    const { bins, timeDomainData } = an.frame(pcm, Math.round(t * sr), 1 / 60);
    const r = features.update({ bins, timeDomainData, scale: 'db', sampleRate: sr, fftSize: an.fftSize }, t, false);
    const hits = Object.values(r.onsets).filter((o) => o.hit).length;
    if (hits > bestHits && t > 2) { bestHits = hits; best = structuredClone(r); }
  }
  return best;
}
const reading = earReading();
const bands = { volume: 0.61, bass: 0.72, mid: 0.44, treble: 0.31, energy: 0.58, spectralCentroid: 2140.5, timbre: 0.36, complexity: 0.29, passage: 0.52 };

// ── The finger lane, no GPU ────────────────────────────────────────────
{
  const map = { left: 40, top: 20, width: 400, height: 300, layer: 0, spread: 0, reach: false };
  const shot = { cx: 0.47, cy: 0.53, zoom: 1.6, turns: [0.9, 0], layer1View: { zoom: 1, dx: 0, dy: 0 } };
  // The helper's clock 5 s after the page's (origins in ms), the helper's now 1000 ms in.
  const clock = { now: 1000, origin: 1_700_000_005_000, pageOrigin: 1_700_000_000_000 };
  const pageNow = clock.now + clock.origin - clock.pageOrigin; // 6000: the helper's now on the page's clock
  const expect = (x, y, m = map) => {
    const p = pointerOnPlate(x - m.left, y - m.top, m.width, m.height, m.layer, shot.turns[m.layer], shot.cx, shot.cy, shot.zoom, m.spread, shot.layer1View, GRID_SIZE, m.reach);
    return { x: p.x / GRID_SIZE, y: p.y / GRID_SIZE };
  };
  const mouse = { id: 0, phase: 'move', x: 0.3, y: 0.3, at: 5990 };

  // No map: the page's samples pass untouched, and Swift's batches send nothing.
  {
    const lane = makeFingerLane();
    const s0 = lane.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 7, x: 100, y: 100 }] }, shot, clock);
    const page = [{ id: 7, phase: 'down', x: 0.1, y: 0.1, at: 5990 }, { id: 7, phase: 'move', x: 0.2, y: 0.2, at: 5991 }];
    const out = lane.page(page, clock);
    line(s0.length === 0 && JSON.stringify(out) === JSON.stringify(page) && lane.counts().dropped === 0,
      `no map: Swift's start sends nothing and the page's down and move pass unchanged (${out.length} of 2)`);
  }

  const lane = makeFingerLane();
  lane.map(map);
  const start = lane.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 7, x: 200, y: 150 }], epoch: clock.origin + clock.now - 3 }, shot, clock);
  const heldMove = lane.swift({ type: 'fingers', phase: 'move', fingers: [{ id: 7, x: 230, y: 170 }] }, shot, clock);
  line(start.length === 0 && heldMove.length === 0, 'held: Swift\'s start and a move before the page\'s down send nothing');
  const down = { id: 7, phase: 'down', x: 0.11, y: 0.12, at: 5980 };
  const claimed = lane.page([down, mouse], clock);
  const e1 = expect(230, 170);
  line(claimed.length === 3 && claimed[0] === down && claimed[1].phase === 'move' && near(claimed[1].x, e1.x) && near(claimed[1].y, e1.y) && claimed[2] === mouse,
    `claim: the page's down passes, then the held point at once (${claimed[1]?.x?.toFixed(4)}, ${claimed[1]?.y?.toFixed(4)} = pointerOnPlate's ${e1.x.toFixed(4)}, ${e1.y.toFixed(4)}), and the mouse passes`);
  line(claimed[1]?.at === pageNow, `the held point is stamped with the helper's now on the page's clock (${claimed[1]?.at}, want ${pageNow})`);
  const live = lane.swift({ type: 'fingers', phase: 'move', fingers: [{ id: 7, x: 260, y: 90 }] }, shot, clock);
  const e2 = expect(260, 90);
  const shifted = expect(260, 90, { ...map, left: map.left + 40 });
  // The control goes through a lane of its own, told the picture is 40 px over: a lane that ignored its map would land both the same.
  const laneShifted = makeFingerLane();
  laneShifted.map({ ...map, left: map.left + 40 });
  laneShifted.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 7, x: 200, y: 150 }] }, shot, clock);
  laneShifted.page([{ ...down }], clock);
  const liveShifted = laneShifted.swift({ type: 'fingers', phase: 'move', fingers: [{ id: 7, x: 260, y: 90 }] }, shot, clock);
  const apart = live[0] && liveShifted[0] ? Math.hypot(live[0].x - liveShifted[0].x, live[0].y - liveShifted[0].y) * GRID_SIZE : NaN;
  line(live.length === 1 && near(live[0].x, e2.x) && near(live[0].y, e2.y) && liveShifted.length === 1 && near(liveShifted[0].x, shifted.x) && near(liveShifted[0].y, shifted.y) && apart > 5,
    `live: Swift's move goes to the engine where the pointer maps it; control, a lane told the picture is 40 px over, lands it ${apart.toFixed(1)} cells away, where the pointer maps that`);
  const pageMoves = lane.page([{ id: 7, phase: 'move', x: 0.9, y: 0.9, at: 5995 }, { id: 7, phase: 'move', x: 0.91, y: 0.9, at: 5996 }, mouse], clock);
  line(pageMoves.length === 1 && pageMoves[0] === mouse && lane.counts().dropped === 2, `the page's own moves for a live finger are dropped (${lane.counts().dropped}) and the mouse's pass`);
  const end = lane.swift({ type: 'fingers', phase: 'end', fingers: [{ id: 7, x: 260, y: 90 }] }, shot, clock);
  const late = lane.page([{ id: 7, phase: 'move', x: 0.9, y: 0.9, at: 5997 }, { id: 7, phase: 'up', x: 0.9, y: 0.9, at: 5998 }], clock);
  line(end.length === 1 && end[0].phase === 'up' && late.length === 0 && lane.counts().droppedEnds === 1 && lane.counts().ended === 1,
    'Swift\'s end lets the hand go; the page\'s late move and up for it are dropped, so it is let go once');
  const again = lane.page([{ id: 7, phase: 'down', x: 0.4, y: 0.4, at: 6000 }, { id: 7, phase: 'move', x: 0.41, y: 0.4, at: 6001 }], clock);
  line(again.length === 2, 'the id comes back on the page\'s next down as the page\'s (an id the lane let go is not held against it)');
  const c = lane.counts();
  line(c.swiftHops.length === 1 && near(c.swiftHops[0], 3) && c.pageHops.length === 6,
    `hops: Swift's from its wall-clock stamp (${c.swiftHops[0]} ms, want 3), and one for each move line from the page, the mouse's too (${c.pageHops.length}, want 6)`);

  // Never claimed, and all hands.
  const lane2 = makeFingerLane();
  lane2.map(map);
  lane2.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 3, x: 200, y: 150 }, { id: 4, x: 210, y: 150 }] }, shot, clock);
  lane2.swift({ type: 'fingers', phase: 'end', fingers: [{ id: 3, x: 200, y: 150 }] }, shot, clock);
  const pinch = lane2.page([{ id: 3, phase: 'move', x: 0.5, y: 0.5, at: 6000 }], clock);
  line(pinch.length === 1 && lane2.counts().left === 1, 'a finger the page never claimed (it lifted first) is left to the page');
  lane2.page([{ id: 4, phase: 'down', x: 0.5, y: 0.5, at: 6000 }], clock);
  const all = lane2.page([{ id: ALL_HANDS, phase: 'cancel', x: 0, y: 0, at: 6001 }], clock);
  const after = lane2.page([{ id: 4, phase: 'move', x: 0.6, y: 0.6, at: 6002 }], clock);
  const swiftAfter = lane2.swift({ type: 'fingers', phase: 'move', fingers: [{ id: 4, x: 220, y: 150 }] }, shot, clock);
  line(all.length === 1 && after.length === 1 && swiftAfter.length === 0, 'the page\'s all-hands cancel passes and hands a live finger back to the page');

  /*
    The page's half of the map (PagePointer.fingerMap) against the page's own
    pointer (plateAt, the arithmetic the page's touches go through), on a
    letterboxed stage, a spread dish and a laying tool, so every field of the
    map matters: a fingerMap that forgot the letterbox, the spread or the
    edge band would put Swift's finger somewhere the page's would not be.
  */
  {
    globalThis.DOMRect ??= class { constructor(x = 0, y = 0, w = 0, h = 0) { Object.assign(this, { x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }); } };
    globalThis.window ??= { addEventListener() {}, removeEventListener() {}, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {} };
    const canvas = { getBoundingClientRect: () => new DOMRect(30, 50, 582, 606), addEventListener() {}, removeEventListener() {}, style: {} };
    const st = { ...DEFAULT_SETTINGS, dishSpread: 0.4, macroZoom: 1 };
    const turns = [0.7, 0];
    const view = { shot: () => ({ cx: 0.44, cy: 0.58, zoom: 1.3 }), turn: (l) => turns[l], layer1View: () => shot.layer1View, settings: () => st, layer: () => 0, tool: () => 'pour', size: () => ({ width: 1200, height: 800 }), boxed: () => true, aim: () => null, pinchZoom: () => null };
    const box = () => ({ current: null });
    const pp = attachPagePointer(canvas, view, { hand() {}, lend() {}, cover() {} }, { pinchRef: box(), aimDragRef: box(), aimProbeRef: box() });
    const m = pp.fingerMap();
    const laneP = makeFingerLane();
    laneP.map(m);
    const pShot = { cx: 0.44, cy: 0.58, zoom: 1.3, turns, layer1View: shot.layer1View };
    const at = [{ x: 40, y: 330 }, { x: 600, y: 120 }];
    laneP.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 2, ...at[0] }] }, pShot, clock);
    const got = laneP.page([{ id: 2, phase: 'down', x: 0.5, y: 0.5, at: 5990 }], clock).concat(laneP.swift({ type: 'fingers', phase: 'move', fingers: [{ id: 2, ...at[1] }] }, pShot, clock));
    const want = at.map((p) => pp.plateAt(p.x, p.y));
    const off = got.length === 3 ? Math.max(...want.map((w, i) => Math.hypot(got[i + 1].x - w.x, got[i + 1].y - w.y) * GRID_SIZE)) : NaN;
    const plain = pointerOnPlate(at[1].x - 30, at[1].y - 50, 582, 606, 0, 0.7, 0.44, 0.58, 1.3, 0, shot.layer1View, GRID_SIZE, false);
    const naive = Math.hypot(plain.x / GRID_SIZE - want[1].x, plain.y / GRID_SIZE - want[1].y) * GRID_SIZE;
    line(off < 1e-6 && m.reach === true && m.spread > 0 && naive > 5,
      `the page's fingerMap lands Swift's points where the page's own pointer does (${off.toExponential(1)} cells off, on a letterboxed stage, spread ${m.spread.toFixed(2)}, a pouring tool); the bare box would be ${naive.toFixed(1)} cells off`);
    pp.detach?.();
  }

  // No camera yet: the lane keeps nothing.
  const lane3 = makeFingerLane();
  lane3.map(map);
  lane3.swift({ type: 'fingers', phase: 'start', fingers: [{ id: 9, x: 200, y: 150 }] }, null, clock);
  const noShot = lane3.page([{ id: 9, phase: 'down', x: 0.5, y: 0.5, at: 6000 }, { id: 9, phase: 'move', x: 0.6, y: 0.5, at: 6001 }], clock);
  line(noShot.length === 2, 'before the plate has a camera, the page keeps the finger');

  const h = hopStats(Array.from({ length: 100 }, (_, i) => 100 - i));
  line(h?.n === 100 && h.min === 1 && h.median === 51 && h.p95 === 96 && hopStats([]) === null, `hopStats: 1..100 ms reads min ${h?.min}, median ${h?.median}, p95 ${h?.p95}; none reads null`);
}

// ── The Mac page's ear, no GPU ─────────────────────────────────────────
{
  let now = 10_000;
  const sent = [];
  const ear = makeMacEar((m) => sent.push(m), () => now);
  const ch = new MessageChannel();
  ear.port(ch.port2);
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const page = { type: 'ear', at: now, bands, reading: null };
  line(ear.page(page) === true, 'before the port speaks, the page\'s own `ear` goes to the helper');
  const silent = makeMacEar(() => sent.push('x'), () => now);
  const ch0 = new MessageChannel();
  silent.port(ch0.port2);
  ch0.port1.postMessage({ reading: structuredClone(reading), t: 1, hops: 1 });
  // Until the reading has arrived, not for a fixed 5 ms: with ten checks on four cores a port's first message
  // came later than that, and the line went red with nothing wrong (2026-12-25). One that never comes is still red.
  for (let i = 0; i < 200 && silent.state().arrivals < 1; i++) await tick();
  line(sent.length === 0 && silent.state().arrivals === 1, 'a reading before the page\'s first bands is not sent (it would be heard as silence)');
  silent.close(); ch0.port1.close();
  for (let i = 0; i < 60; i++) {
    ch.port1.postMessage({ reading: structuredClone(reading), t: 2 + i / 60, hops: 2 + i });
    await tick();
    now += 1000 / 60;
  }
  const s = ear.state();
  const hitsIn = Object.values(reading.onsets).filter((o) => o.hit).length;
  const firstHits = sent[0] ? Object.values(sent[0].reading.onsets).filter((o) => o.hit).length : -1;
  line(sent.length === 60 && s.live && sent.every((m) => m.type === 'ear' && m.bands === bands), `sixty worklet messages, sixty \`ear\` lines with the page's bands (${sent.length}), the port live`);
  line(firstHits === hitsIn && hitsIn > 0, `the first line carries the reading's ${hitsIn} hits (${firstHits})`);
  line(ear.page({ ...page, at: now }) === false && ear.state().held === 1, 'while the port is live the page\'s own `ear` is held back');
  now += 300;
  line(ear.page({ ...page, at: now }) === true, 'a port quiet past the stale limit gives the page its messages back');
  // Until 50d-5e-6c this line read the other way round: a room was left to the page's ten a second, because the operator's
  // own knocks could only be taken out there. They are taken out in this ear now (`seamwords`), so a microphone goes as a track does.
  ch.port1.postMessage({ reading: structuredClone(reading), t: 3, hops: 70, room: true });
  await tick();
  line(sent.length === 61 && sent[60].bands === bands && !!sent[60].reading && ear.page({ ...page, at: now }) === false,
    `a room's stream is sent as a track's is (${sent.length - 60} line for one message), and the page's own \`ear\` is held back again`);
  now += 300;
  line(ear.page({ ...page, at: now }) === true, 'a room\'s port quiet past the limit gives the page its messages back too');
  ear.close(); ch.port1.close();
}

// ── When the Mac heard it (54i-13a), no GPU ────────────────────────────
// The tap's stamps, scheduled as systemTap schedules them, and the Mac ear's lines stamped from them. Known
// answers: a packet of 1024 frames at 48 kHz scheduled at 2.000 s whose first frame was heard at wall W lasts
// 21.33 ms, so context time 2.010 s was heard at W + 10 ms; the next packet, scheduled late after a gap at
// 2.100 s (systemTap's cushion after a wire that ran late), holds 2.110 s at its own W2 + 10, not W + 110.
{
  const D = 1024 / 48000, W = 1_700_000_000_000, W2 = W + 70;
  const clock = makeHeardClock();
  clock.scheduled(2, D, W);
  clock.scheduled(2.1, D, W2);
  const a = clock.heardAt(2.01), b = clock.heardAt(2.11), gap = clock.heardAt(2.05), before = clock.heardAt(1.9);
  line(near(a, W + 10, 1e-6) && near(b, W2 + 10, 1e-6) && gap === null && before === null,
    `tap clock: 2.010 s heard at W+${(a - W).toFixed(3)} ms (want 10), 2.110 s at W2+${(b - W2).toFixed(3)} (want 10, the second packet's own stamp), a gap between packets and a time before the first read null (${gap}, ${before})`);
  // 1e-3 ms: a wall near 1.7e12 ms is held to about 2e-4 ms by a double, so 1e-6 would ask for digits it has not got.
  const ring = makeHeardClock();
  for (let i = 0; i < TAP_CLOCK_PIECES + 8; i++) ring.scheduled(i * D, D, W + i * D * 1000);
  const last = TAP_CLOCK_PIECES + 7;
  line(ring.heardAt(0.5 * D) === null && near(ring.heardAt((last + 0.5) * D), W + (last + 0.5) * D * 1000, 1e-3),
    `the ring keeps the newest ${TAP_CLOCK_PIECES} packets: the first, pushed out, reads null; the newest reads its own stamp`);
  const ctx = {}, other = {};
  bindHeardClock(ctx, clock);
  line(heardClockOf(ctx) === clock && heardClockOf(other) === undefined && heardClockOf(null) === undefined, 'a context finds its own tap\'s clock, any other context none');

  // makeMacEar with the clock: each line's `heard` is the wall it maps to less the page's origin; without one, no `heard`.
  let now = 50_000;
  const ORIGIN = W - 40_000;
  const sent = [];
  const ear = makeMacEar((m) => sent.push(m), () => now, () => ORIGIN);
  ear.page({ type: 'ear', at: now, bands, reading: null });
  const ch = new MessageChannel();
  ear.port(ch.port2, clock);
  const tick = () => new Promise((r) => setTimeout(r, 5));
  ch.port1.postMessage({ reading: structuredClone(reading), t: 2.01, hops: 1 });
  await tick();
  ch.port1.postMessage({ reading: structuredClone(reading), t: 2.05, hops: 2 });
  await tick();
  const plain = [];
  const ear2 = makeMacEar((m) => plain.push(m), () => now, () => ORIGIN);
  ear2.page({ type: 'ear', at: now, bands, reading: null });
  const ch2 = new MessageChannel();
  ear2.port(ch2.port2);
  ch2.port1.postMessage({ reading: structuredClone(reading), t: 2.01, hops: 1 });
  await tick();
  const want = W + 10 - ORIGIN;
  line(sent.length === 2 && near(sent[0].heard, want, 1e-6) && !('heard' in sent[1]) && plain.length === 1 && !('heard' in plain[0]),
    `the Mac ear's line says when the Mac heard it: heard ${sent[0]?.heard?.toFixed(3)} on the page's clock (want ${want.toFixed(3)}, ${(now - sent[0]?.heard).toFixed(1)} ms before the line); a reading in a gap has none, nor has a line with no tap clock (${JSON.stringify(Object.keys(plain[0] ?? {}))})`);
  // The page sends each of those lines through wireEar on its way to the helper (plateWorker.ts postEar). The
  // first MacBook Pro reading found that copy dropped `heard`, so tapAge read null in the app: the line must
  // come out of the wire form with its `heard`, and a line with none must not gain one.
  const onWire = sent[0] && JSON.parse(JSON.stringify(wireEar(sent[0])));
  const bare = plain[0] && wireEar(plain[0]);
  line(onWire && onWire.heard === sent[0].heard && !('heard' in bare),
    `the Mac ear's line keeps its heard on the wire: ${onWire?.heard?.toFixed(3)} (sent ${sent[0]?.heard?.toFixed(3)}); a line with none crosses with none (${JSON.stringify(Object.keys(bare ?? {}))})`);
  ear.close(); ch.port1.close(); ear2.close(); ch2.port1.close();
}

// Where a hand lands once the app's plate stops filling its box, and how often the camera's line goes (13-native-1h-2c).
await pictureLines(line);

if (args.includes('--lane-only')) { console.log(failed ? `\n${failed} failed` : '\nall ok'); process.exit(failed ? 1 : 0); }

// ── The helper on Dawn ─────────────────────────────────────────────────
const cache = join(root, 'node_modules/.cache/dawnplate');
mkdirSync(cache, { recursive: true });
await build({ entryPoints: [join(root, 'scripts/dawnplate-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: join(cache, 'plate.mjs'), logLevel: 'warning' });
const dir = join(cache, 'npm-0.6.2'), index = join(dir, 'node_modules', 'webgpu', 'index.js');
if (!existsSync(index)) {
  const r = spawnSync('npm', ['install', '--prefix', dir, '--no-save', '--no-audit', '--no-fund', 'webgpu@0.6.2'], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('npm could not install webgpu');
}
const N = 256, size = 256, before = 4, after = 12;
const QUERY = helperQuery();
/*
 * Classic, with the camera in and off the middle (the closeup's zoom, held
 * where it is aimed): Classic's own camera is the whole plate, square on,
 * where a lane that skipped the camera altogether would land a finger in the
 * same cell as one that used it.
 */
const classic = { ...DEFAULT_SETTINGS, ...PRESETS.find((p) => p.id === 'classic').settings, macroZoom: 1.8, macroCamera: 'hold', macroAimX: 0.64, macroAimY: 0.38 };
const desk = { activeLayer: 0, selectedLiquid: 'oil', activeTool: 'finger', toolAmount: 0.5, isActive: true, isAutomated: false, output: null, soundBindings: [] };

/**
 * One helper, opened on Classic: `before` frames, then `each(frame)`'s lines before each of `after` frames, then the lane asked
 * for by its own word (`lane`, 54i-13f) and the last frame read back. The helper answers its lines in order, so the `lane` answer
 * is in hand before the read's, or before the read's refusal where `env` gives the helper surfaces it cannot read.
 *
 * With `cost`, the word is timed before the read is asked: `cost.lines` more of the ear's lines (`cost.fill(i)`) fill the
 * helper's readings, one ask says they are all read (the helper works through its lines in order), and then `cost.asks` asks go
 * one at a time, each sent when the last was answered. `timed.trips` are those asks' milliseconds from the send to the answer,
 * which is the helper's own work on the ask and the pipe both ways: more than a frame behind the ask would wait, never less.
 */
function session(each, env = {}, cost = null) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: QUERY, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const got = [], trips = [];
    let buf = '', frame = 0, lines = 0, sentAt = null, wait = 0, words = 0, asked = 0;
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, k); buf = buf.slice(k + 1);
        let m;
        // Mesa's own shader messages land on standard output (see enginehelper): passed on, not parsed.
        try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
        got.push(m);
        // The helper reads its lines in order, so a line sent before a draw is read before that draw's answer: no hop can be longer than this wait.
        if (sentAt !== null) { wait = Math.max(wait, performance.now() - sentAt); sentAt = null; }
        if (m.type === 'ready' || m.drawn !== undefined) {
          if (frame >= before && frame < before + after) {
            const batch = each(frame - before);
            if (batch.length) sentAt = performance.now();
            for (const msg of batch) { send(msg); lines++; }
          }
          if (frame < before + after) send({ draw: frame++ % 2 });
          else { send({ lane: true }); if (!cost) send({ read: (frame - 1) % 2 }); }
        } else if (cost && m.lane !== undefined && m.read === undefined) {
          // The word's first answer is the run's own (what the bars on the word read); the second says the fill was all read.
          const now = performance.now();
          if (++words === 1) { for (let i = 0; i < cost.lines; i++) send(cost.fill(i)); send({ lane: true }); } else {
            if (words > 2) trips.push(now - asked);
            if (trips.length < cost.asks) { asked = performance.now(); send({ lane: true }); } else send({ read: (frame - 1) % 2 });
          }
        } else if (m.read !== undefined || m.error || m.type === 'fault') {
          send({ type: 'close' });
          child.stdin.end();
        }
      }
    });
    // The read's reply holds a `lane` of its own, so the word's answers are the lines with a `lane` and no `read`. A timed run's
    // `said` is its first alone, the run's own; the fill's and the timed asks' answers are counted, and the last kept, in `timed`.
    child.on('exit', (code) => {
      const said = got.filter((m) => m.lane !== undefined && m.read === undefined).map((m) => m.lane);
      done({ code, draws: drawsLine(got, said[said.length - 1]), lines, wait, read: got.find((m) => m.read !== undefined), said: cost ? said.slice(0, 1) : said, timed: cost ? { trips, answers: said.length, last: said[said.length - 1] } : null, faults: got.filter((m) => m.type === 'fault' || m.error || m.gpuError) });
    });
    send({ type: 'hello', port: 'page', version: ENGINE_WIRE_VERSION, origin: performance.timeOrigin });
    send({ type: 'open', width: size, height: size, dpr: 1, target: { kind: 'surfaces', ids: [] }, role: 'show', settings: { ...classic, simResolution: N }, desk });
  });
}

/*
 * The finger: a 256 px picture at the window's corner, finger 7 drawn along
 * an arc off the middle by Swift, while the page (late, and wrong on purpose)
 * says it is at the far corner. The map has no reach, so the corner is the
 * plain map's.
 */
const fingerMap = { left: 0, top: 0, width: size, height: size, layer: 0, spread: 0, reach: false };
const arc = (i) => ({ x: 128 + 70 * Math.cos(0.6 + i * 0.12), y: 128 - 70 * Math.sin(0.6 + i * 0.12) });
const corner = { x: 0.04, y: 0.04 };
const wall = () => performance.timeOrigin + performance.now();
const fingerLines = (withMap) => (i) => {
  const at = performance.now();
  const out = [];
  if (i === 0) {
    if (withMap) out.push({ type: 'fingerMap', map: fingerMap });
    out.push({ type: 'fingers', phase: 'start', fingers: [{ id: 7, ...arc(0) }], epoch: wall() });
    out.push({ type: 'hands', samples: [{ id: 7, phase: 'down', ...corner, at }] });
  } else {
    out.push({ type: 'fingers', phase: 'move', fingers: [{ id: 7, ...arc(i) }], epoch: wall() });
    out.push({ type: 'hands', samples: [{ id: 7, phase: 'move', ...corner, at }] });
  }
  return out;
};
/*
 * The ear's lines as the Mac page makes them: makeMacEar reading a port, as
 * plateWorker does, each worklet message a reading whose kick lands a
 * sixtieth of a second after the last (so each is a new kick to the engine),
 * put on the wire as plateWorker's `send` puts it. Stamped again as each is
 * sent, since they are made before the helper opens. The control sends the
 * same lines with no reading: the bands alone, which is all `heard` reads,
 * and no kick.
 */
const made = [];
{
  const ear = makeMacEar((m) => made.push(m));
  const ch = new MessageChannel();
  ear.port(ch.port2);
  ear.page({ type: 'ear', at: performance.now(), bands, reading: null });
  for (let i = 0; i < after; i++) {
    const r = structuredClone(reading);
    for (const o of Object.values(r.onsets)) if (o.at !== null) o.at += i / 60;
    if (r.beat?.at != null) r.beat.at += i / 60;
    ch.port1.postMessage({ reading: r, t: 2 + i / 60, hops: 2 + i });
    await new Promise((res) => setTimeout(res, 5));
  }
  ear.close(); ch.port1.close();
}
// The `ear` run's lines say the tap heard their sound TAP_AGO ms before the page sent them (54i-13a), so the
// helper's tapAge must read the ear's hop plus that, line for line; the earBands run's carry none.
const TAP_AGO = 30;
const earLines = (withReading) => (i) => {
  if (!made[i]) return [];
  const at = performance.now();
  const m = { type: 'ear', at, bands: made[i].bands, reading: withReading && made[i].reading ? wireReading(made[i].reading) : null };
  if (withReading) m.heard = at - TAP_AGO;
  return [m];
};

const runs = {};
runs.bare = await session(() => []);
runs.bare2 = await session(() => []);
runs.fingers = await session(fingerLines(true));
runs.control = await session(fingerLines(false));
runs.ear = await session(earLines(true));
runs.earBands = await session(earLines(false));
// The app's case (54i-13f): the ear's lines again, into surfaces the helper cannot read back, as the app's IOSurfaces are not
// its own to read. Kept out of `runs`, whose every helper must answer its `read`: this one's `read` must be refused. And the
// word's cost, read on the same helper: the app asks every few seconds for as long as a show runs, with the helper's readings
// full (it keeps the last HELD of each), so the asks are timed with that many held.
const HELD = 2000, LANE_ASKS = 20;
const asApp = await session(earLines(true), { CG_HELPER_SURFACES: 'import' }, {
  lines: HELD,
  asks: LANE_ASKS,
  fill: (i) => { const at = performance.now(); return { type: 'ear', at, bands: made[i % made.length].bands, reading: null, heard: at - TAP_AGO }; },
});

const clean = Object.values(runs).every((r) => r.code === 0 && r.read && !r.faults.length);
line(clean, `${Object.keys(runs).length} helpers opened, drew and read back with no fault${clean ? '' : `: ${JSON.stringify(Object.values(runs).flatMap((r) => r.faults).slice(0, 2))}`}`);
const lane = (k) => runs[k].read?.lane;
// What the draw gate made of each run's draws (19ak-77c, scripts/helperdraws.mjs): the two bare runs must end on one picture,
// and they do not when one of them had a draw turned down and so, under lockstep, a step not taken. Numbers beside the bars, not a bar.
for (const k of Object.keys(runs)) console.log(`     ${k}: ${runs[k].draws}`);
const diff = (a, b) => (a && b ? a.thumb.reduce((s, v, i) => s + Math.abs(v - b.thumb[i]), 0) / a.thumb.length : NaN);

// Fingers.
{
  const f = lane('fingers')?.fingers, app = lane('fingers')?.app, shot = app?.shot;
  const p = app?.pointer;
  const last = arc(after - 1);
  // The plate's camera at the read; the lane placed the last move a frame before, and Classic's dish turns slowly.
  const want = shot ? pointerOnPlate(last.x, last.y, size, size, 0, shot.turns[0] || 0, shot.cx, shot.cy, shot.zoom, 0, { zoom: 1, dx: 0, dy: 0 }, GRID_SIZE, false) : null;
  const off = p && want ? Math.hypot(p.x - want.x, p.y - want.y) : NaN;
  const fromCorner = p ? Math.hypot(p.x - corner.x * GRID_SIZE, p.y - corner.y * GRID_SIZE) : NaN;
  line(f?.claimed === 1 && f?.dropped === after - 1 && f?.sent === after, `the page's down claimed finger 7, Swift's ${f?.sent} moves went to the engine (want ${after}: the held point and ${after - 1}) and the page's ${f?.dropped} were dropped (want ${after - 1})`);
  // Where a lane that ignored the camera would put it: the picture's own point, square on.
  const square = pointerOnPlate(last.x, last.y, size, size, 0, 0, 0.5, 0.5, 1, 0, { zoom: 1, dx: 0, dy: 0 }, GRID_SIZE, false);
  const fromSquare = p ? Math.hypot(p.x - square.x, p.y - square.y) : NaN;
  line(p?.down === true && off <= 2 && fromCorner > 30 && fromSquare > 10,
    `the engine's hand is down where Swift's last point maps: (${p?.x?.toFixed(1)}, ${p?.y?.toFixed(1)}) cells, ${off.toFixed(2)} from pointerOnPlate's on the camera at zoom ${shot?.zoom?.toFixed(2)} (${want?.x?.toFixed(1)}, ${want?.y?.toFixed(1)}), ${fromSquare.toFixed(1)} from the square-on point, ${fromCorner.toFixed(1)} from the page's corner`);
  const pc = lane('control')?.app?.pointer;
  const ctlCorner = pc ? Math.hypot(pc.x - corner.x * GRID_SIZE, pc.y - corner.y * GRID_SIZE) : NaN;
  const cf = lane('control')?.fingers;
  line(pc?.down === true && ctlCorner <= 2 && cf?.sent === 0 && cf?.dropped === 0,
    `control, no map: the lane owns nothing (${cf?.sent} sent, ${cf?.dropped} dropped) and the hand follows the page to the corner (${pc?.x?.toFixed(1)}, ${pc?.y?.toFixed(1)}), ${ctlCorner.toFixed(2)} cells off`);
  const dBare = diff(runs.fingers.read, runs.bare.read), dCtl = diff(runs.fingers.read, runs.control.read), floor = diff(runs.bare2.read, runs.bare.read);
  line(floor < 0.1 && dBare > 0.5 && dBare > 10 * floor && dCtl > 0.5 && dCtl > 10 * floor,
    `the finger stirred the plate: ${dBare.toFixed(2)} levels from the bare run, ${dCtl.toFixed(2)} from the control's stir at the corner (two bare runs differ by ${floor.toFixed(3)})`);
  const w = runs.fingers.wait;
  line(f?.swiftHop?.n === after && f?.pageHop?.n === after - 1 && [f.swiftHop, f.pageHop].every((h) => h.min > -2 && h.p95 <= w + 2),
    `hops timed for every line, none before it was sent nor after the helper answered the next draw (${w.toFixed(1)} ms at most): Swift min ${f?.swiftHop?.min}, ${fmt(f?.swiftHop)}; page min ${f?.pageHop?.min}, ${fmt(f?.pageHop)}`);
}

// Ear.
{
  const l = lane('ear'), app = l?.app, e = l?.fingers?.earHop;
  const hBare = lane('bare')?.app?.hearing, hEar = app?.hearing;
  line(app?.heard && near(app.heard.volume, bands.volume, 1e-6) && near(app.heard.energy, bands.energy, 1e-6),
    `the engine hears the line's bands: volume ${app?.heard?.volume}, energy ${app?.heard?.energy} (sent ${bands.volume}, ${bands.energy}; bare run heard ${JSON.stringify(lane('bare')?.app?.heard)})`);
  line(hEar && hEar.fresh >= after - 1 && hEar.fresh > (hBare?.fresh ?? 0),
    `a fresh reading on the frames after each line: ${hEar?.fresh} of ${hEar?.frames} frames (bare run ${hBare?.fresh} of ${hBare?.frames})`);
  const kicks = app?.kicks, kicksBands = lane('earBands')?.app?.kicks;
  line(made.length === after && kicks >= after - 1 && kicks > (kicksBands ?? 0),
    `the engine counts a kick from each of makeMacEar's ${made.length} lines: ${kicks} (the same lines with no reading: ${kicksBands})`);
  line(e?.n === runs.ear.lines && e.min > -2 && e.p95 <= runs.ear.wait + 2, `ear hop timed for every line (${e?.n} of ${runs.ear.lines}), within the wait for the next draw (${runs.ear.wait.toFixed(1)} ms): min ${e?.min}, ${fmt(e)}`);
  const t = l?.fingers?.tapAge, tBands = lane('earBands')?.fingers?.tapAge;
  line(t?.n === e?.n && near(t.min - e.min, TAP_AGO, 0.02) && near(t.median - e.median, TAP_AGO, 0.02) && tBands === null,
    `tap age read for every stamped line (${t?.n} of ${e?.n}), the ear's hop plus the ${TAP_AGO} ms the lines say the tap heard them before: min ${t?.min} (hop ${e?.min}), ${fmt(t)}; lines with no stamp read ${JSON.stringify(tBands)}`);
  console.log(`     the ear's lines moved the plate ${diff(runs.ear.read, runs.bare.read).toFixed(2)} levels from the bare run (not a bar: Classic's sound bindings decide that)`);
}

// The lane's own word (54i-13f).
{
  // What was wrong: `tapAge` and `earHop` left the helper only inside a `read` reply, and the Mac app never sends `read` (its
  // surfaces are IOSurfaces, which `read` refuses), so the MacBook Pro's readings of 54i-13a and 54i-13e each needed a print
  // added to the helper by hand. `{"lane":true}` answers the same lane with no pixels read. Two bars. The word says what the
  // read says: on every run the two `fingers` are the same text and the two lanes hold the same keys (no line is handled
  // between the two asks, so a difference is the word's own; the lanes' other values are not compared, the engine's steps a
  // second among them is a clock's). And the word needs no surface of the helper's own: on the app's kind the read is refused,
  // which is what says the run is the app's case, and the word still counts every line's tap age.
  const text = (o) => (o === undefined ? 'nothing' : JSON.stringify(o));
  const keys = (o) => Object.keys(o ?? {}).sort().join(' ');
  const same = Object.keys(runs).filter((k) => {
    const said = runs[k].said, read = lane(k);
    return said.length === 1 && !!said[0]?.fingers && !!read?.fingers && text(said[0].fingers) === text(read.fingers) && keys(said[0]) === keys(read);
  });
  const t = runs.ear.said[0]?.fingers?.tapAge;
  line(same.length === Object.keys(runs).length && t?.n === runs.ear.lines,
    `\`lane\` answers once on each of the ${Object.keys(runs).length} helpers with the fingers and the keys its \`read\` holds (${same.length} of ${Object.keys(runs).length}: ${same.join(', ') || 'none'}); on the ear's run it says tap age ${t ? `min ${t.min}, ${fmt(t)}` : text(t)}`);
  const a = asApp.said[0]?.fingers, at = a?.tapAge, ae = a?.earHop;
  const refused = asApp.faults.length === 1 && /not the helper's own to read/.test(asApp.faults[0].error ?? '');
  line(asApp.code === 0 && !asApp.read && refused && asApp.said.length === 1 && at?.n === asApp.lines && asApp.lines === after && !!ae && near(at.min - ae.min, TAP_AGO, 0.02),
    `on surfaces the helper cannot read back (as the app's IOSurfaces) \`read\` is refused (${text(asApp.faults[0]?.error ?? asApp.faults[0])}) and \`lane\` still answers (${asApp.said.length} of 1): tap age for ${at?.n} of ${asApp.lines} lines, ${at ? `min ${at.min} (hop ${ae?.min}), ${fmt(at)}` : text(at)}`);
  // What an ask costs. The helper does one thing at a time, so a frame asked for behind a `lane` waits for it: the word sorts
  // each of the lane's readings for its median (four lists, the ear's two full here) and writes one line. The bar is 2 ms an
  // ask at the median of LANE_ASKS, a quarter of a frame at 120 a second, on this machine's processor and through the pipe both
  // ways; the app asks once in five seconds (DawnPlate.swift, `laneEvery`). The count of readings is a bar of its own: a list
  // that grew past HELD would make the ask dearer the longer a show ran, which no five-minute check would see.
  const LANE_BAR = 2;
  const c = asApp.timed, full = c?.last?.fingers;
  const trips = [...(c?.trips ?? [])].sort((x, y) => x - y), mid = trips.length ? trips[trips.length >> 1] : NaN;
  line(c?.answers === 2 + LANE_ASKS && trips.length === LANE_ASKS && full?.tapAge?.n === HELD && full?.earHop?.n === HELD && mid < LANE_BAR,
    `asked ${LANE_ASKS} times more with the ear's readings full (${HELD + asApp.lines} lines sent, tap age n ${full?.tapAge?.n}, ear hop n ${full?.earHop?.n}, each ${HELD} kept), \`lane\` answers each (${trips.length} of ${LANE_ASKS}) in ${Number.isNaN(mid) ? 'no time read' : `${mid.toFixed(2)} ms at the median, ${trips[trips.length - 1].toFixed(2)} ms at the most`} (bar ${LANE_BAR} ms)`);
}

console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
