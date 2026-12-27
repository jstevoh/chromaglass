/*
 * The Mac app's fingers, straight to the helper (PLAN 13-native-6b-4).
 *
 * What was slow. On the MacBook Pro's touch screen a finger is seen first by
 * Swift (mac/Sources/ChromaGlassNative/Fingers.swift), which hands it to the page as a
 * script call; the page makes a touch event of it (nativeFingers.ts), the
 * pointer (pointer.ts) maps it onto the plate, the page posts a `hands`
 * message, the web view hands that to Swift again, and Swift writes it to the
 * helper that draws the plate (scripts/dawnplate-host.mjs). Four hops, two of
 * them through the page's main thread, which also runs the desk and React:
 * every move of every finger waits its turn behind whatever the page is doing.
 *
 * What changed. Swift also writes each batch of fingers to the helper itself,
 * as a `fingers` line, and the helper maps a finger's moves onto the plate
 * here, with the page's own map of the picture (`FingerMap`, sent by the page
 * with each down) and the plate's live camera (the helper's engine's own
 * `shot`, fresher than the page's copy of it). The moves of a finger the lane
 * owns then reach the engine one hop after Swift saw them; the page's own
 * moves for it, arriving later, are dropped.
 *
 * Why the page still decides. A finger is not always a hand: two fingers that
 * land together are a pinch or the grab's chord (nativeFingers.ts counts them
 * for a few milliseconds before it says anything), a finger on the desk's
 * glass is a button, and a tool may take a down for itself. Only the page
 * knows, so a finger's moves go through here only after the page has sent a
 * `down` for its id: until then Swift's points are held (the latest one), and
 * when the page's down comes the held point follows it at once, so a finger
 * that moved while the page was deciding is where Swift last saw it. A finger
 * the page never claims (it lifted first, or was a pinch) is left to the page,
 * and an id the lane has never heard of (the grab, a check's synthetic hand,
 * the mouse in a browser) passes untouched. The ups are the page's too, unless
 * the lane already sent one from Swift's end, so a hand is let go exactly once.
 *
 * The pointer's press comes this way too (PLAN 13-native-6b-4b): AppKit has one
 * pointer, whatever moves it (the trackpad's finger, a mouse, a pen), and Swift
 * sends its press under the page's id for it, `MOUSE_HAND`. That id is the one
 * that is not new at every landing, so a second press can begin while the page
 * has still to tell of the first (two quick clicks at a page busy for a tenth
 * of a second). Held as a touch is, the second press's place was claimed by the
 * page's down for the first, and a line was drawn from one click to the other;
 * or the first's late moves were let through as the second's. So a press that
 * begins with the last one unsettled is the page's from end to end, slower and
 * right, and the page's up for the last one clears the id: the next press is
 * the lane's again.
 *
 * A cleared id is not proof that the page has caught up, though: two clicks
 * behind, it clears the id for the first with the second still to tell, and a
 * third press held in between was claimed by the second's down (17.8 cells of
 * line). Counting the presses would not settle it, because the page never
 * speaks of the ones it does not make hands of. The place does: a press is
 * claimed only by a down where it began, to within `CLAIM_CELLS`. Any other
 * down is another press's, and the held one becomes the page's.
 *
 * Without a map (the page has not sent one) the lane owns nothing and every
 * page sample passes: the old path, unchanged.
 *
 * The clocks. A hand's `at` is the page's `performance.now()`, which the
 * helper's engine reads as its own (`hands.ts` takes the earlier of the two),
 * so a move the lane makes is stamped on the page's clock too: the helper's
 * now, moved by the two clocks' origins (the page's from its `hello`). Swift
 * stamps each batch with the wall clock (`epoch`, ms since 1970), as the page's
 * `at` plus its origin is, so the readback can say, for the same machine,
 * how long each path took from the finger to the helper (`hops`).
 */
import type { HandSample } from './messages';
import { hypot } from '../lib/hypot';
import { pointerOnPlate } from '../lib/pointerPlate';
import { GRID_SIZE } from '../sim/constants';
import { ALL_HANDS, MOUSE_HAND } from './hands';

/** Where the page's picture sits and how its hands map (pointer.ts `fingerMap`), in the page's CSS pixels. */
export interface FingerMap {
  left: number; top: number; width: number; height: number;
  /** The desk's layer, the layers spread into dishes (used only while the shot does not say), and whether the tool lays (the edge band reaches). */
  layer: number; spread: number; reach: boolean;
}

/** A batch from Fingers.swift, as it hands the page: web-view CSS pixels, y down, and Swift's wall-clock stamp. */
export interface SwiftFingers {
  type: 'fingers';
  phase: 'start' | 'move' | 'end' | 'cancel';
  fingers: { id: number; x: number; y: number }[];
  epoch?: number;
}

/** The plate's camera the map needs (a `shot`'s fields). */
export interface FingerShot {
  cx: number; cy: number; zoom: number; turns: number[];
  /** The dishes as the frame draws them, cords and all (50d-5e-1e). */
  dishSpread?: number;
  layer1View: { zoom: number; dx: number; dy: number };
}

/** The clocks, all in milliseconds: the helper's now, its origin, and the page's origin (null before its `hello`). */
export interface FingerClock { now: number; origin: number; pageOrigin: number | null }

type Own = 'held' | 'live' | 'page' | 'gone';

export interface FingerLane {
  map: (m: FingerMap) => void;
  /** Swift's batch: the samples to hand the engine now (a live finger's moves and ends). */
  swift: (m: SwiftFingers, shot: FingerShot | null, clock: FingerClock) => HandSample[];
  /** The page's `hands`: what of it still goes to the engine, and the held point after a claimed down. */
  page: (samples: HandSample[], clock: FingerClock) => HandSample[];
  /** For the readback and the checks. */
  counts: () => FingerCounts;
}

export interface FingerCounts {
  swiftBatches: number;
  /** Moves the lane sent from Swift, ends it sent, page moves dropped for it, page ends dropped. */
  sent: number; ended: number; dropped: number; droppedEnds: number;
  /** Fingers the page claimed while the lane held them, and fingers left to the page. */
  claimed: number; left: number;
  /** Milliseconds from Swift's stamp to the helper (Swift's path), and from the page's stamp to the helper (the page's), newest last. */
  swiftHops: number[]; pageHops: number[];
}

const HOPS_KEPT = 2000;

/**
 * How far, in cells, the page's down may be from where the pointer's press
 * began and still be that press. The two are the same point through the same
 * map; what parts them is the plate having turned or the closeup having moved
 * between Swift's reading of the camera and the page's. Three cells is a
 * finger's ordinary step between two moves (`npm run nativefingers`), so a down
 * wrongly taken for a press's own can draw no line longer than one of those,
 * and a plate turning faster than that only sends the press the page's way.
 */
const CLAIM_CELLS = 3;

export function makeFingerLane(): FingerLane {
  let fingerMap: FingerMap | null = null;
  const own = new Map<number, Own>();
  const held = new Map<number, HandSample>();
  // Where the pointer's held press began (a touch's id is its own, so any down under it claims it).
  let began: HandSample | null = null;
  const c: FingerCounts = { swiftBatches: 0, sent: 0, ended: 0, dropped: 0, droppedEnds: 0, claimed: 0, left: 0, swiftHops: [], pageHops: [] };
  const keep = (list: number[], ms: number) => { list.push(ms); if (list.length > HOPS_KEPT) list.splice(0, list.length - HOPS_KEPT); };
  // The helper's now on the page's clock (see the header); the helper's own when the page has not said hello.
  const pageAt = (k: FingerClock) => (k.pageOrigin === null ? k.now : k.now + k.origin - k.pageOrigin);

  const place = (f: { id: number; x: number; y: number }, phase: HandSample['phase'], shot: FingerShot, map: FingerMap, at: number): HandSample => {
    const p = pointerOnPlate(f.x - map.left, f.y - map.top, map.width, map.height, map.layer, shot.turns[map.layer] || 0,
      shot.cx, shot.cy, shot.zoom, shot.dishSpread ?? map.spread, shot.layer1View, GRID_SIZE, map.reach);
    return { id: f.id, phase, x: p.x / GRID_SIZE, y: p.y / GRID_SIZE, at };
  };

  return {
    map: (m) => { fingerMap = m; },
    swift(m, shot, clock) {
      c.swiftBatches++;
      if (typeof m.epoch === 'number') keep(c.swiftHops, clock.origin + clock.now - m.epoch);
      const out: HandSample[] = [];
      const at = pageAt(clock);
      for (const f of m.fingers) {
        const state = own.get(f.id);
        if (m.phase === 'start') {
          // Without a map or a camera there is nothing to place a move with: the page keeps the finger.
          if (!fingerMap || !shot) { own.set(f.id, 'page'); continue; }
          /*
            The last press under this id is not settled with the page yet (only the
            pointer's can be: see the header). One already let go from here stays
            gone, so the page's late moves of it still go nowhere; any other is the
            page's now, this press with it.
          */
          if (state !== undefined) { if (state !== 'gone') { own.set(f.id, 'page'); held.delete(f.id); } continue; }
          own.set(f.id, 'held');
          const start = place(f, 'move', shot, fingerMap, at);
          held.set(f.id, start);
          if (f.id === MOUSE_HAND) began = start;
        } else if (m.phase === 'move') {
          if (!fingerMap || !shot) continue;
          if (state === 'held') held.set(f.id, place(f, 'move', shot, fingerMap, at));
          else if (state === 'live') { out.push(place(f, 'move', shot, fingerMap, at)); c.sent++; }
        } else {
          // An end: a live finger's hand is let go from here; a held one was never the lane's.
          if (state === 'live' && fingerMap && shot) {
            out.push(place(f, m.phase === 'end' ? 'up' : 'cancel', shot, fingerMap, at));
            own.set(f.id, 'gone'); c.ended++;
          } else if (state === 'held') { own.set(f.id, 'page'); held.delete(f.id); c.left++; }
          else if (state === 'live') { own.set(f.id, 'page'); }
        }
      }
      return out;
    },
    page(samples, clock) {
      const out: HandSample[] = [];
      const pageOrigin = clock.pageOrigin;
      for (const s of samples) {
        if (pageOrigin !== null && s.phase === 'move') keep(c.pageHops, clock.origin + clock.now - (pageOrigin + s.at));
        if (s.id === ALL_HANDS) {
          // Every hand let go (a cancel the page sends when the window loses its fingers): the engine forgets the lane's too, so the page decides any that carry on.
          out.push(s);
          for (const [id, st] of own) if (st === 'live' || st === 'held') { own.set(id, 'page'); held.delete(id); }
          continue;
        }
        const state = own.get(s.id);
        if (state === undefined) { out.push(s); continue; } // the grab, a hover, a check's hand: never Swift's
        if (s.phase === 'down') {
          out.push(s);
          if (state === 'held' && s.id === MOUSE_HAND && began && hypot(s.x - began.x, s.y - began.y) * GRID_SIZE > CLAIM_CELLS) {
            own.set(s.id, 'page'); held.delete(s.id); c.left++; // an earlier press's down (see the header)
          } else if (state === 'held') {
            own.set(s.id, 'live'); c.claimed++;
            const p = held.get(s.id);
            held.delete(s.id);
            if (p) { out.push({ ...p, at: Math.max(p.at, s.at) }); c.sent++; }
          } else if (state === 'gone') own.set(s.id, 'page');
        } else if (s.phase === 'move') {
          // A live finger's moves came from Swift; a gone one's, late behind Swift's end, would bring a let-go hand back.
          if (state === 'live' || state === 'gone') c.dropped++;
          else out.push(s);
        } else if (state === 'gone') {
          c.droppedEnds++;
          own.delete(s.id);
        } else {
          // The page's own end (the lane never sent one): the finger is done whoever held it, and a held point the page never claimed goes with it.
          out.push(s);
          own.delete(s.id); held.delete(s.id);
        }
      }
      return out;
    },
    counts: () => ({ ...c, swiftHops: c.swiftHops.slice(), pageHops: c.pageHops.slice() }),
  };
}

/** The median and 95th percentile of a list of milliseconds, to a hundredth (null when empty). */
export function hopStats(ms: number[]): { n: number; min: number; median: number; p95: number } | null {
  if (!ms.length) return null;
  const s = ms.slice().sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))];
  return { n: s.length, min: Math.round(s[0] * 100) / 100, median: Math.round(at(0.5) * 100) / 100, p95: Math.round(at(0.95) * 100) / 100 };
}
