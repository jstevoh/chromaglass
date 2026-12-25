#!/usr/bin/env node
/**
 * Does the score show the song's show where it fires, and does the nudge put
 * the show back in step? (PLAN 28h)
 *
 *   npm run score
 *
 * The score (`lib/songScore.ts`) draws each of a song show's actions where the
 * runtime will fire it. So this check does not compare the score with a list
 * of times written here: it plays the song through the runtime's own path, a
 * quarter-second at a time (`sectionsAt` and `dueActions`, as
 * `useSongShows` calls them), writes down when each action really fired, and
 * asks that the score drew every one of those, and nothing else, within a
 * step. A score that drew a cue at the second chorus while the scheduler
 * fired it at the third would fail here even if both looked plausible.
 *
 * Then the two things the score is for:
 *
 *   - **A live take.** Read through the position PLAN 28g's follower will
 *     hand over (the map's own seconds, slowed through a stretched verse,
 *     jumping a skipped bridge), each chorus's cue fires on the chorus as
 *     played and the skipped bridge's cue does not fire.
 *   - **The nudge.** A song map whose chorus edge is three seconds late (an
 *     estimate from one listen): without a nudge the chorus's cue fires three
 *     seconds after the song's chorus; "Next section now", pressed when the
 *     chorus is heard, fires it then. "Section starts now", pressed when the
 *     show got there early, takes the position back to the section's start
 *     and does not fire its cue a second time.
 *   - **The live clock.** Everything that acts on the song's place at an edge
 *     (the show's tick, a sequence, the nudge, the lanes) asks the live clock,
 *     never the position the page redraws with twice a second (PLAN 44f-3).
 */

import { readFileSync } from 'node:fs';
import { dueActions, sectionsAt, newId } from '../src/lib/songShows.ts';
import { scoreOf, playhead, nudgeFor, nudgeStep, pinWhen, sectionName, nudgeLabel, songDuration, SongPosition, remoteScoreMapOf, REMOTE_ENERGY_SAMPLES } from '../src/lib/songScore.ts';
import {
  clampLanePoint, normalizeLanePoints, parseAutomationLanes, withParsedLanes, sampleLane, sampleLanesAt,
  drawLaneSegment, addAutomationLane, hasActiveAutomation,
  MAX_AUTOMATION_LANES, MAX_AUTOMATION_POINTS, AUTOMATION_MIN_GAP_X,
} from '../src/lib/automationLanes.ts';
import { shiftSongMap } from '../src/lib/songMapLead.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const STEP = 0.25;
/** A three-minute song: intro, verse, chorus, verse, chorus, bridge, chorus, outro. */
const SECTIONS = [
  [0, 12, 'intro', 0.2], [12, 40, 'verse', 0.45], [40, 62, 'chorus', 0.85], [62, 90, 'verse', 0.5],
  [90, 112, 'chorus', 0.9], [112, 134, 'bridge', 0.4], [134, 164, 'chorus', 0.95], [164, 180, 'outro', 0.15],
].map(([start, end, label, energy]) => ({ start, end, label, energy }));
const DURATION = 180;
const MAP = { durationSec: DURATION, sections: SECTIONS, energyCurve: Array.from({ length: DURATION * 4 }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i / 40))) };

const act = (when, what = { do: 'burst' }) => ({ id: newId('act'), when, what });
const SHOW = {
  id: 'show-1', song: { title: 'Test Song', artist: 'Nobody' }, look: { kind: 'preset', id: 'classic' },
  actions: [
    act({ at: 'start' }, { do: 'title' }),
    act({ at: 'time', sec: 30 }, { do: 'dyes' }),
    act({ at: 'section', section: 'chorus' }, { do: 'zoom', zoom: 4, over: 3 }),
    act({ at: 'section', section: 'chorus', nth: 2 }, { do: 'kaleidoscope', folds: 6 }),
    act({ at: 'section', section: 'any', nth: 6 }, { do: 'drain' }),
    act({ at: 'section', section: 'verse' }, { do: 'zoom', zoom: 1, over: 3 }),
    act({ at: 'before-end', sec: 8 }, { do: 'blackout', over: 4 }),
    act({ at: 'kick', every: 4 }, { do: 'burst' }),
  ],
};

/**
 * Play a show as the runtime does: the position (map seconds) from `posAt`
 * at each real time, and what fired when. `posAt` is the clock the show
 * reads, so a nudge or a live take's warp is just a different `posAt`.
 */
function play(show, posAt, sections = SECTIONS, until = DURATION, duration = DURATION) {
  const fired = new Map();
  const log = [];
  const timed = { ...show, actions: show.actions.filter((a) => a.when.at !== 'kick') };
  for (let real = 0; real <= until + 1e-9; real += STEP) {
    const t = posAt(real);
    const clock = { t, duration, ...sectionsAt(sections, t), kicks: 0 };
    for (const a of dueActions(timed, clock, fired)) log.push({ id: a.id, real, t });
  }
  return log;
}

// ── 1. The lane is the song ───────────────────────────────────────────
const score = scoreOf(MAP, SHOW);
check('the lane has every section, end to end, in order',
  score.sections.length === SECTIONS.length && score.sections.every((s, i) => s.start === SECTIONS[i].start && s.end === SECTIONS[i].end)
    && Math.abs(score.sections[0].x0) < 1e-9 && Math.abs(score.sections[score.sections.length - 1].x1 - 1) < 1e-9,
  `${score.sections.length} sections, ${score.duration} s`);
check('each section is counted as the runtime counts it (the third chorus is Chorus 3)',
  score.sections[6].kind === 'chorus' && score.sections[6].nth === 3 && sectionName(score.sections[6], score.sections) === 'Chorus 3'
    && sectionName(score.sections[0], score.sections) === 'Intro',
  score.sections.map((s) => sectionName(s, score.sections)).join(', '));
check('the energy curve is drawn, scaled to its loudest',
  score.energy.length === 160 && Math.abs(Math.max(...score.energy) - 1) < 1e-9 && Math.min(...score.energy) > 0,
  `${score.energy.length} points`);

// ── 2. Every cue drawn where it fires, and only there ─────────────────
const real = play(SHOW, (r) => r);
const near = (a, b) => Math.abs(a - b) <= STEP + 1e-9;
const missing = real.filter((f) => !score.cues.some((c) => c.actionId === f.id && near(c.at, f.t)));
const extra = score.cues.filter((c) => !real.some((f) => f.id === c.actionId && near(c.at, f.t)));
check('the score draws every action where the scheduler fires it, and nothing it does not fire',
  real.length === 10 && missing.length === 0 && extra.length === 0 && score.cues.length === real.length,
  `${real.length} firings, ${score.cues.length} cues drawn${missing.length ? `, missing ${missing.map((m) => m.t).join(',')}` : ''}${extra.length ? `, extra ${extra.map((c) => c.at).join(',')}` : ''}`);
check('a cue on every chorus is drawn on each of the three, the second chorus only on the second',
  score.cues.filter((c) => c.actionId === SHOW.actions[2].id).map((c) => c.at).join() === '40,90,134'
    && score.cues.filter((c) => c.actionId === SHOW.actions[3].id).map((c) => c.at).join() === '90',
  `every: ${score.cues.filter((c) => c.actionId === SHOW.actions[2].id).map((c) => c.at)}; second: ${score.cues.filter((c) => c.actionId === SHOW.actions[3].id).map((c) => c.at)}`);
check('a kick cue is listed beside the lane, not placed on it',
  score.loose.length === 1 && score.loose[0].actionId === SHOW.actions[7].id && !score.cues.some((c) => c.actionId === SHOW.actions[7].id));
/*
  "Before the end" counts back from the length the runtime believes, which is
  the recognised track's when it has one and the map's only when nothing else
  says. A track the service says is 170 s long, with a map made from a listen
  that ran to 180: the countdown cue must be drawn where it fires, 162 s.
*/
const endCue = SHOW.actions[6];
const trackLong = songDuration(null, 170, undefined, MAP.durationSec);
const drawnEnd = scoreOf(MAP, SHOW, trackLong).cues.find((c) => c.actionId === endCue.id)?.at;
const firedEnd = play(SHOW, (r) => r, SECTIONS, DURATION, trackLong).find((f) => f.id === endCue.id)?.t;
check('a "before the end" cue is drawn where it fires, from the length the runtime counts by, the map\'s only as the last resort',
  trackLong === 170 && near(drawnEnd, 162) && near(firedEnd, 162)
    && songDuration(null, undefined, undefined, 180) === 180 && songDuration(0, NaN, null, null) === null,
  `drawn at ${drawnEnd} s, fired at ${firedEnd} s`);
check('a song with no show is still a score, with no cues', (() => { const s = scoreOf(MAP, null); return s.sections.length === 8 && s.cues.length === 0; })());

// ── 3. Pinning on the score ───────────────────────────────────────────
const chorus2 = score.sections[4];
const pinOne = act(pinWhen(chorus2, false));
const pinAll = act(pinWhen(chorus2, true));
const pinned = play({ ...SHOW, actions: [pinOne, pinAll] }, (r) => r);
check('pinned to this chorus fires on the second chorus only; to every chorus, on all three',
  pinned.filter((f) => f.id === pinOne.id).map((f) => f.t).join() === '90'
    && pinned.filter((f) => f.id === pinAll.id).map((f) => f.t).join() === '40,90,134',
  `this: ${pinned.filter((f) => f.id === pinOne.id).map((f) => f.t)}; every: ${pinned.filter((f) => f.id === pinAll.id).map((f) => f.t)}`);
const whole = [{ start: 0, end: 180, label: 'song', energy: 0.5 }];
const wholeScore = scoreOf({ durationSec: 180, sections: whole, energyCurve: [] }, null);
const wholePin = act(pinWhen(wholeScore.sections[0], true));
check('a section a show cannot name ("song") is pinned by its place, and fires there',
  wholeScore.sections[0].kind === null && pinWhen(wholeScore.sections[0], true).section === 'any' && pinWhen(wholeScore.sections[0], true).nth === 1
    && play({ ...SHOW, actions: [wholePin] }, (r) => r, whole).length === 1);

// ── 4. A live take, read through the follower's position ──────────
/*
  The band plays the first verse half again as long (28 s of map heard as
  42 s) and skips the bridge (straight from the second chorus into the
  third). PLAN 28g's follower reports where the take is in the map's own
  seconds, so map time runs slow through the verse and jumps over the bridge.
  Read through that, the cues pinned on the score must land on the sections
  as they are played: the first chorus at 54 s heard, the second at 104, the
  third at 126, where the bridge would have begun, and the bridge's own cue
  not at all, because the bridge was never played.
*/
const warp = (r) => (r < 12 ? r : r < 54 ? 12 + (r - 12) / 1.5 : r < 126 ? r - 14 : r + 8);
const onChorus = act(pinWhen(score.sections[2], true));
const onBridge = act(pinWhen(score.sections[5], false));
const take = play({ ...SHOW, actions: [onChorus, onBridge] }, warp, SECTIONS, DURATION);
const chorusAt = take.filter((f) => f.id === onChorus.id).map((f) => f.real);
check('a live take that stretches the verse and skips the bridge fires each chorus as it is played, and no bridge cue',
  chorusAt.length === 3 && near(chorusAt[0], 54) && near(chorusAt[1], 104) && near(chorusAt[2], 126) && !take.some((f) => f.id === onBridge.id),
  `choruses at ${chorusAt.join(', ')} s heard; bridge cue ${take.some((f) => f.id === onBridge.id) ? 'fired' : 'not fired'}`);

// ── 5. The nudge ──────────────────────────────────────────────────────
/*
  The map's first chorus starts at 40 s, but the song really turns at 37 s:
  the map's edge is three seconds late. Unnudged, the chorus cue fires at 40.
  Pressed when the chorus is heard (real 37 s), "Next section now" moves the
  position to 40 and the cue fires at 37.
*/
const lateCue = act(pinWhen(score.sections[2], false));
const unnudged = play({ ...SHOW, actions: [lateCue] }, (r) => r).find((f) => f.id === lateCue.id)?.real;
const pressAt = 37;
const toNext = nudgeFor(score, pressAt, 'next-section');
const nudged = play({ ...SHOW, actions: [lateCue] }, (r) => (r < pressAt ? r : r + toNext)).find((f) => f.id === lateCue.id)?.real;
check('"Next section now" fires the next section\'s cue when it is pressed, not when the map says',
  toNext !== null && Math.abs(toNext - 3) < 1e-9 && near(unnudged, 40) && near(nudged, pressAt),
  `unnudged ${unnudged} s, nudged ${nudged} s (moved ${toNext} s)`);
const head = playhead(score, pressAt + toNext);
check('after it, the playhead is at the start of that section', head.index === 2 && Math.abs(head.intoSection) < 1e-9, `section ${head.index}, ${head.intoSection} s in`);

/*
  The other way: the map's second chorus starts at 90, the song turns at 93.
  The show is in the chorus three seconds early; "Section starts now" pressed
  at 93 takes the position back to 90. The chorus's cue fired at 90 already
  and must not fire again: the runtime keys a section's firing by its index.
*/
const earlyCue = act(pinWhen(score.sections[4], false));
const backAt = 93;
const toStart = nudgeFor(score, backAt, 'section-start');
const early = play({ ...SHOW, actions: [earlyCue] }, (r) => (r < backAt ? r : r + toStart)).filter((f) => f.id === earlyCue.id);
check('"Section starts now" takes the position back to the section\'s start, without firing its cue twice',
  Math.abs(toStart + 3) < 1e-9 && early.length === 1 && playhead(score, backAt + toStart).intoSection === 0,
  `moved ${toStart} s, fired ${early.length}×`);
check('there is nowhere to go past the last section, and none before the first section begins',
  nudgeFor(score, 170, 'next-section') === null && nudgeFor({ sections: [{ start: 5, end: 10 }] }, 2, 'section-start') === null
    && nudgeFor({ sections: [{ start: 5, end: 10 }] }, 2, 'next-section') === 3);
check('the fine nudge is a beat at the tempo heard, half a second without one',
  Math.abs(nudgeStep(120) - 0.5) < 1e-9 && Math.abs(nudgeStep(90) - 2 / 3) < 1e-9 && nudgeStep(0) === 0.5 && nudgeStep(400) === 0.5);
check('the nudge reads as signed seconds, and as nothing at none',
  nudgeLabel(0) === '' && nudgeLabel(1.25) === '+1.3 s' && nudgeLabel(-3) === '−3.0 s');

// ── 6. The clock the nudge lives in (useMusicIntelligence reads through it) ──
/*
  The fingerprint re-anchors the song's clock every few seconds: a fresh
  offsetSec and identifiedAtMs for the same song. A nudge kept in offsetSec
  would be gone at the first; kept beside it, it must survive every one, and
  go when the song changes or is forgotten (the same song played again
  later starts unnudged).
*/
const pos = new SongPosition();
const songA = { isrc: 'A', offsetSec: 10, identifiedAtMs: 0 };
const before = pos.at(songA, 5000);
pos.add(1.5);
const nudgedNow = pos.at(songA, 5000);
const reanchored = pos.at({ isrc: 'A', offsetSec: 27, identifiedAtMs: 12000 }, 17000);
const otherSong = pos.at({ isrc: 'B', offsetSec: 0, identifiedAtMs: 17000 }, 18000);
pos.add(2); pos.forget();
const afterForget = pos.at({ isrc: 'B', offsetSec: 0, identifiedAtMs: 17000 }, 18000);
check('the nudge moves the clock, survives the fingerprint re-anchoring the same song, and goes with the song',
  before === 15 && nudgedNow === 16.5 && reanchored === 33.5 && otherSong === 1 && afterForget === 1 && pos.at(null, 0) === null,
  `15 → ${nudgedNow} nudged, ${reanchored} after a re-anchor (32 + 1.5), ${otherSong} on the next song`);
/*
  Pressed 0.2 s after the show crossed into the first chorus (40 s), with the
  score last drawn at 39.8: "Section starts now" worked out from the drawn
  position would go back to the verse's start (12 s, 27.8 s back); from the
  clock at the press, to the chorus's start, 0.2 s back.
*/
const live = new SongPosition();
const atPress = live.at({ isrc: 'A', offsetSec: 40.2, identifiedAtMs: 0 }, 0);
check('a section nudge is worked out from the clock at the press, not the position last drawn',
  Math.abs(nudgeFor(score, atPress, 'section-start') + 0.2) < 1e-9 && Math.abs(nudgeFor(score, 39.8, 'section-start') + 27.8) < 1e-9,
  `${nudgeFor(score, atPress, 'section-start').toFixed(1)} s from the clock, ${nudgeFor(score, 39.8, 'section-start').toFixed(1)} s from the drawn position`);

/*
  The drawn lanes beneath the score (PLAN 34e). A lane is a curve over the
  song's 0..1 for one MIDI-learnable setting; the playback loop in
  useSongScore samples every enabled lane each show tick and writes the
  values into the settings. So these are the answers that loop is trusted
  with, worked out by hand from the curve and the setting's own travel in
  LEARNABLE_SETTINGS: Dimmer runs 0..1 smoothly, Kaleidoscope 0..8 in steps
  of 2 (a stepped dial must land on a step, never between two folds).
*/
const same = (a, b, tol = 1e-9) => a !== null && b !== null && Math.abs(a - b) <= tol;

// A point is held to x in [0, 1] and the setting's travel, snapped to its step.
const cp1 = clampLanePoint('dimmer', { x: -0.3, v: 1.7 });
const cp2 = clampLanePoint('kaleidoscope', { x: 1.4, v: 4.9 });
check('a lane point is held inside the timeline and the setting\'s travel, a stepped one on a step',
  cp1.x === 0 && cp1.v === 1 && cp2.x === 1 && cp2.v === 4
    && clampLanePoint('dimmer', { x: NaN, v: 0.5 }) === null && clampLanePoint('notASetting', { x: 0.5, v: 0.5 }) === null,
  `dimmer (-0.3, 1.7) -> (${cp1.x}, ${cp1.v}); kaleidoscope (1.4, 4.9) -> (${cp2.x}, ${cp2.v})`);

// Sorted, near-duplicates merged with the later entry winning, capped.
const norm = normalizeLanePoints('dimmer', [{ x: 0.8, v: 0.2 }, { x: 0.1, v: 0.4 }, { x: 0.1 + AUTOMATION_MIN_GAP_X / 4, v: 0.9 }]);
const again = normalizeLanePoints('dimmer', normalizeLanePoints('dimmer', Array.from({ length: 300 }, (_, i) => ({ x: 0.3 + i * 0.0007, v: 0.5 }))));
const many = normalizeLanePoints('dimmer', Array.from({ length: 1000 }, (_, i) => ({ x: i / 999, v: (i % 7) / 7 })));
check('a lane\'s points are put in order, a point drawn over another wins (at the first one\'s place), close points stay a gap apart however often the lane is tidied, and a long stroke is capped',
  norm.length === 2 && norm[0].x === 0.1 && norm[0].v === 0.9 && norm[1].x === 0.8
    && again.length === normalizeLanePoints('dimmer', again).length && again.every((p, i) => i === 0 || p.x - again[i - 1].x >= AUTOMATION_MIN_GAP_X - 1e-9)
    && many.length === MAX_AUTOMATION_POINTS && many[0].x === 0 && many[many.length - 1].x === 1
    && many.every((p, i) => i === 0 || p.x > many[i - 1].x),
  `3 points -> ${norm.length} (first v ${norm[0]?.v}); 1000 points -> ${many.length}, ends ${many[0].x}..${many[many.length - 1].x}`);

// Piecewise linear between points, flat outside them, a stepped one snapped,
// nothing from a lane switched off or with no points.
const ramp = { id: 'r', key: 'dimmer', enabled: true, points: [{ x: 0.2, v: 0.2 }, { x: 0.6, v: 1 }] };
const folds = { id: 'k', key: 'kaleidoscope', enabled: true, points: [{ x: 0, v: 0 }, { x: 1, v: 8 }] };
check('a lane plays its curve: straight between points, flat before the first and after the last',
  same(sampleLane(ramp, 0), 0.2) && same(sampleLane(ramp, 0.4), 0.6) && same(sampleLane(ramp, 0.5), 0.8)
    && same(sampleLane(ramp, 0.95), 1),
  `0 -> ${sampleLane(ramp, 0)}, 0.4 -> ${sampleLane(ramp, 0.4)}, 0.5 -> ${sampleLane(ramp, 0.5)}, 0.95 -> ${sampleLane(ramp, 0.95)}`);
check('a stepped setting\'s lane lands on a step between its points, never on a half fold',
  sampleLane(folds, 0.3) === 2 && sampleLane(folds, 0.37) === 2 && sampleLane(folds, 0.38) === 4 && sampleLane(folds, 0.9) === 8,
  `0.3 -> ${sampleLane(folds, 0.3)}, 0.37 -> ${sampleLane(folds, 0.37)}, 0.38 -> ${sampleLane(folds, 0.38)}, 0.9 -> ${sampleLane(folds, 0.9)}`);
const patch = sampleLanesAt([ramp, { ...folds, enabled: false }, { id: 'e', key: 'audioImpact', enabled: true, points: [] }], 40, 100);
check('the lanes at a song second write only the lanes switched on that have points, at second / duration',
  Object.keys(patch).join(',') === 'dimmer' && same(patch.dimmer, 0.6)
    && Object.keys(sampleLanesAt([ramp], 40, 0)).length === 0
    && hasActiveAutomation([ramp]) && !hasActiveAutomation([{ ...ramp, enabled: false }]),
  `40 s of 100 -> ${JSON.stringify(patch)}`);

// A drag replaces what lay under it, whichever way it went.
const flat = addAutomationLane([], 'dimmer', 0.5)[0];
const dense = { ...flat, points: normalizeLanePoints('dimmer', Array.from({ length: 11 }, (_, i) => ({ x: i / 10, v: 0.5 }))) };
const rightward = drawLaneSegment(dense, { x: 0.3, v: 0.1 }, { x: 0.7, v: 0.9 });
const leftward = drawLaneSegment(dense, { x: 0.7, v: 0.9 }, { x: 0.3, v: 0.1 });
const inside = (l) => l.points.filter((p) => p.x > 0.3 && p.x < 0.7).length;
check('a drag across a lane redraws the stretch under it, left to right or right to left, and leaves the rest',
  inside(rightward) === 0 && inside(leftward) === 0
    && JSON.stringify(rightward.points) === JSON.stringify(leftward.points)
    && same(sampleLane(rightward, 0.5), 0.5) && same(sampleLane(rightward, 0.35), 0.2)
    && rightward.points.filter((p) => p.x < 0.3 || p.x > 0.7).length === 6,
  `${dense.points.length} points -> ${rightward.points.length}; inside the drag ${inside(rightward)} and ${inside(leftward)}; 0.35 -> ${sampleLane(rightward, 0.35)}`);

// A slow drag lays its points about a pixel apart, closer than the merge
// gap: the stroke keeps its shape and does not fold into its last point.
let slow = addAutomationLane([], 'dimmer', 0.5)[0];
let last = { x: 0.2, v: 0 };
for (let i = 1; i <= 140; i++) { const p = { x: 0.2 + i / 700, v: i / 140 }; slow = drawLaneSegment(slow, last, p); last = p; }
check('a slow drag, its moves closer than the merge gap, keeps the curve it drew',
  slow.points.length > 50 && same(sampleLane(slow, 0.3), 0.5, 0.02) && same(sampleLane(slow, 0.25), 0.25, 0.02),
  `${slow.points.length} points; 0.25 -> ${sampleLane(slow, 0.25)?.toFixed(3)}, 0.3 -> ${sampleLane(slow, 0.3)?.toFixed(3)} (drawn 0.25, 0.5)`);

// Lanes that came from someone else's file: unknown settings, a repeated id,
// points that are not a list, more lanes than the cap.
const parsed = parseAutomationLanes([
  { id: 'a', key: 'dimmer', points: [{ x: 0.9, v: 0.3 }, { x: 0.1, v: 2 }] },
  { id: 'b', key: 'notASetting', points: [] },
  { id: 'a', key: 'audioImpact', points: [] },
  { id: 'c', key: 'kaleidoscope', enabled: false, points: 'oops' },
  null,
  ...Array.from({ length: MAX_AUTOMATION_LANES + 4 }, (_, i) => ({ id: `n${i}`, key: 'dimmer', points: [] })),
]);
check('lanes read from a file keep only known settings and the first of a repeated id, are capped, and come out in order',
  parsed[0].id === 'a' && parsed[0].points[0].x === 0.1 && parsed[0].points[0].v === 1
    && !parsed.some((l) => l.key === 'notASetting') && parsed.filter((l) => l.id === 'a').length === 1
    && parsed[1].id === 'c' && parsed[1].enabled === false && parsed[1].points.length === 0
    && parsed.length === MAX_AUTOMATION_LANES && parseAutomationLanes('nope').length === 0,
  `${parsed.length} lanes kept of ${MAX_AUTOMATION_LANES + 9}; first ${JSON.stringify(parsed[0].points)}`);

/*
  The door a stored map comes back by. A show kit's song maps are written to
  IndexedDB as they are (importShowKit), so a lane whose points are a string
  reaches the playback loop unless getSongMap parses it. The control: that
  very lane, sampled raw, gives NaN, which the loop would write into the
  Dimmer. Through withParsedLanes it gives nothing, and a map without lanes
  comes back the same object.
*/
const badLane = { id: 'x', key: 'dimmer', enabled: true, points: 'ab' };
const rawPatch = sampleLanesAt([badLane], 50, 100);
const kitMap = { isrc: 'K', durationSec: 100, sections: [], energyCurve: [], pitchCurve: [], frameRate: 10, automationLanes: [badLane] };
const cleaned = withParsedLanes(kitMap);
const plainMap = { isrc: 'P', durationSec: 100, sections: [], energyCurve: [], pitchCurve: [], frameRate: 10 };
check('a stored map\'s lanes are parsed on the way out: the raw bad lane would write NaN, the parsed one writes nothing',
  Number.isNaN(rawPatch.dimmer) && Object.keys(sampleLanesAt(cleaned.automationLanes, 50, 100)).length === 0
    && withParsedLanes(plainMap) === plainMap && !('automationLanes' in withParsedLanes({ ...plainMap, automationLanes: [] })),
  `raw dimmer ${rawPatch.dimmer}; parsed ${JSON.stringify(sampleLanesAt(cleaned.automationLanes, 50, 100))}`);

// A first listen's map moved to the song's seconds keeps its lanes as they
// were, and a map with none gains no lanes key.
const shiftedPlain = shiftSongMap({ ...plainMap, sections: [{ start: 0, end: 100, label: 'verse', energy: 0.5 }], energyCurve: [0.5] }, 3);
const shiftedLanes = shiftSongMap({ ...plainMap, sections: [{ start: 0, end: 100, label: 'verse', energy: 0.5 }], energyCurve: [0.5], automationLanes: [ramp] }, 3);
check('moving a map to the song\'s seconds keeps its lanes and adds none to a map without them',
  !('automationLanes' in shiftedPlain) && shiftedLanes.automationLanes?.[0] === ramp,
  `plain keys ${Object.keys(shiftedPlain).includes('automationLanes') ? 'with' : 'without'} lanes; lanes ${shiftedLanes.automationLanes?.length}`);

/*
  What the phone is sent (34e). The display publishes its song map cut down by
  remoteScoreMapOf, and the socket carries it as JSON, so the lanes are read
  after a real stringify and parse and played: the same value at the same
  second as the display's own. That second is 40 of 100, between two points of
  the ramp: at 60 it sits on the last one, where a wire that kept only each
  lane's last point would have read the same. A dropped `automationLanes` field gives nothing
  to sample, which is what the phone would then draw. The control is a second
  curve through the same lane key: the two must read apart at that second, or
  "the same value" would hold for any curve at all.
*/
const wireMap = {
  ...plainMap, isrc: 'W', title: 'W', artist: 'A', generatedAt: 1,
  sections: [{ start: 0, end: 100, label: 'verse', energy: 0.5 }],
  energyCurve: Array.from({ length: 1600 }, (_, i) => (i >= 800 && i < 803 ? 1 : 0)),
  pitchCurve: new Array(1600).fill(1), chroma: new Array(1600).fill([1]),
  automationLanes: [ramp, { ...ramp, id: 'off', enabled: false }],
};
const flatLane = { ...ramp, points: ramp.points.map((q) => ({ ...q, v: ramp.points[0].v })) };
const wire = JSON.parse(JSON.stringify(remoteScoreMapOf(wireMap)));
const rideAt = (lanes) => sampleLanesAt(lanes ?? [], 40, 100)[ramp.key];
check('the map sent to the phone carries its lanes: over the wire they play what the display plays, switch and all',
  rideAt(wire.automationLanes) !== undefined && rideAt(wire.automationLanes) === rideAt(wireMap.automationLanes)
    && rideAt([flatLane]) !== rideAt(wire.automationLanes)
    && wire.automationLanes.length === 2 && wire.automationLanes[1].enabled === false
    && parseAutomationLanes(wire.automationLanes).length === 2,
  `${ramp.key} at 40 s: display ${rideAt(wireMap.automationLanes)}, phone ${rideAt(wire.automationLanes)}, a flat curve ${rideAt([flatLane])}`);
// The rest of the slice: the heavy curves stay home, a three-sample burst in
// 1600 still shows after the cut to 160 (averaged, 3 of its 10 samples), and
// no map or no lanes sends neither.
const burst = wire.energyCurve[80];
check('and leaves the heavy curves home, keeps a short loud burst, and sends no lanes key when there are none',
  !('chroma' in wire) && !('pitchCurve' in wire) && wire.energyCurve.length === REMOTE_ENERGY_SAMPLES
    && burst === 0.3 && wire.energyCurve[79] === 0 && wire.sections.length === 1 && wire.durationSec === 100
    && remoteScoreMapOf(null) === null && !('automationLanes' in remoteScoreMapOf({ ...wireMap, automationLanes: [] })),
  `${wire.energyCurve.length} samples, burst ${burst}, keys ${Object.keys(wire).join(' ')}`);

// ── Everything that acts at an edge asks the live clock (44f-3) ─────────
/*
  The page keeps the song's place twice: `positionSec`, set every 500 ms for
  the playhead and the lyrics, and `positionNow()`, the clock read at the
  moment of asking. A cue, a sequence or a nudge that acted on the first came
  up to half a second late, a whole beat at 120. Each reader was moved to the
  live clock on its own, in its own file, and one put back would look right
  everywhere but on the beat. They are React hooks, so none of them runs in
  node; what is held here is the one expression each takes its position from.

  An expression in a source file is weak evidence by itself (a pattern that
  matches anything passes for ever), so each row is held twice: the pattern
  finds its reader, and does not find it in the same file with every live
  read turned back into the old one. The count beside it is every place that
  file does the thing, so a second reader added on the old clock is caught
  too: it raises the count and not the matches.
*/
const LIVE_READERS = [
  ['the show asks at each tick', 'src/hooks/useSongShows.ts',
    /songShowTime\(run, showNow\(\), x\.positionSec, x\.positionNow\)/g, /\bsongShowTime\(run/g],
  ['a sequence is handed the live clock', 'src/app/useSongSequences.ts',
    /positionNow: \(\) => \(hasTrackClockRef\.current \? positionNow\(\) : null\)/g, /\bpositionNow: /g],
  ['a sequence starts where the song is', 'src/app/useSongSequences.ts',
    /\.startAt\([\w.]+, positionNow\(\), true\)/g, /\.startAt\(/g],
  ['a running sequence reads it every step', 'src/hooks/useShowSequencer.ts',
    /src\?\.positionNow\?\.\(\) \?\? (?:argsRef\.current|a)\.songPositionNow\?\.\(\)/g, /\bsongPositionNow\?\.\(\)/g],
  ['the nudge measures from the place now', 'src/hooks/useMusicIntelligence.ts',
    /\? held\.place\.at\(now \/ 1000\)\.positionSec : posClockRef\.current\.at\(track, now\);\s+if \(!map \|\| pos === null\) return;\s+const d = nudgeFor\(map, pos, kind\)/g, /\bnudgeFor\(/g],
  ['the show is handed the live clock', 'src/app/useSongScore.ts',
    /positionNow: musicIntel\.positionNow,/g, /\bpositionNow: /g],
  ['the lanes are sampled at the place now', 'src/app/useSongScore.ts',
    /sampleLanesAt\(lanes, positionNow\(\), duration\)/g, /\bsampleLanesAt\(/g],
];
/*
  Two ways the rows above could hold and the clock still be old. `positionNow`
  is trusted by its name, so a file that made its own out of the twice-a-second
  position would keep every row green: each file has to take it from the music
  intelligence, whose own has to read the clock as it is called. And a lane
  asked for the place now, but asked every half second, is half a second late.
  Each has the fault as its control, written into the same file.
*/
const LIVE_ROOTS = [
  ['the live clock itself is read as it is called', 'src/hooks/useMusicIntelligence.ts',
    /const positionNow = useCallback\(\(\): number => \{[^}]*const now = performance\.now\(\);[^}]*held\.place\.at\(now \/ 1000\)\.positionSec : posClockRef\.current\.at\(track, now\) \?\? 0;\s+\}, \[\]\)/g,
    (t) => t.replace(/return held && held\.isrc[^;]*\?\? 0;/, 'return positionSecRef.current;')],
  ...['src/app/useSongScore.ts', 'src/app/useSongSequences.ts'].map((file) => ['its positionNow is the music intelligence\'s own', file,
    /const \{[^}]*\bpositionNow\b[^}]*\} = musicIntel;/g,
    (t) => t.replace(/,? positionNow \} = musicIntel;/, ' } = musicIntel; const positionNow = () => musicIntel.state.positionSec;')]),
  ['the lanes are asked at the shows\' tick', 'src/app/useSongScore.ts',
    /\}, SONG_SHOW_TICK_MS, 'song-lanes'\)/g, (t) => t.replace("SONG_SHOW_TICK_MS, 'song-lanes'", "500, 'song-lanes'")],
];
const hits = (text, re) => (text.match(re) ?? []).length;
/** The file as it would be with the live reads taken back to the twice-a-second position. */
const onOldClock = (text) => text
  .replace(/held\.place\.at\(now \/ 1000\)\.positionSec : posClockRef\.current\.at\(track, now\)/g, 'positionSec : positionSec')
  .replace(/positionNow\?\.\(\)|positionNow\(\)|(?<=[:.] ?|\.)positionNow\b(?!:)/g, 'positionSec');
for (const [what, file, live, all] of LIVE_READERS) {
  const text = readFileSync(file, 'utf8');   // npm runs this from the root
  const n = hits(text, live), places = hits(text, all), old = hits(onOldClock(text), live);
  check(`live clock: ${what} (44f-3)`, n > 0 && n === places && old === 0,
    `${n} of ${places} in ${file.split('/').pop()}; on the old clock ${old}`);
}
for (const [what, file, live, broken] of LIVE_ROOTS) {
  const text = readFileSync(file, 'utf8'), fault = broken(text);
  const n = hits(text, live), old = hits(fault, live);
  check(`live clock: ${what} (44f-3)`, n === 1 && fault !== text && old === 0,
    `${n} in ${file.split('/').pop()}; with the fault written in ${fault === text ? 'the same file' : old}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} score checks pass`);
if (failed.length) process.exit(1);
