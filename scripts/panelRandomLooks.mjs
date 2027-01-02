import { readFileSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gelsOn } from '../src/lib/cutGels.ts';
import { openingPool, pickLook, forgetPicks, liquidOf, RECENT } from '../src/lib/lookPick.ts';
import { luckyLook, LUCKY_SHEETS_CHANCE } from '../src/lib/lucky.ts';
import { MOIRE_LOOKS } from '../src/presetsMoire.ts';
import { PIN_RANGE } from '../src/lib/deskPins.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS } from '../src/presets.ts';
import { HELD_PRESETS } from '../src/lib/lavaHold.ts';
import { stackBackOf } from '../src/presetsStacked.ts';

// ── Random looks: the moiré pack is one choice, owned, and never the same liquid twice (PLAN 45a-13) ──
// Part of `npm run panel`, in a module of its own because panel.mjs is at its size ceiling.
/*
  The owner, 2026-11-11: "the randomize button picks the moiré patterns way
  too frequently". Two causes, both measured here. The pickers (the phone's
  Surprise me, a new song in "New preset" mode, the opening look) drew evenly
  from every shipped look, and the pack's seven looks were seven entries in
  thirty-eight: moiré on one pick in 5.4, on copies without the pack too. And
  Randomise kept every setting it did not name, the sheets among them, so after
  one moiré look every roll was a new liquid under the same sheets. These
  assert the picker's weighting, its lock and its memory, and the roll taking
  the sheets off, over seeded runs long enough to measure a share.
*/
export function randomLooks({ check }) {
  let seed = 20261111;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const house = PRESETS.filter(p => !p.pack && !p.settings.macroMode);
  const packLooks = PRESETS.filter(p => p.pack === 'moire');
  const N = 20000;

  const run = (opts) => {
    forgetPicks();
    let current = 'classic', moire = 0, repeat = 0;
    const recentLiquids = [];
    for (let i = 0; i < N; i++) {
      const next = pickLook(PRESETS, rand, { currentId: current, ...opts });
      if (next.pack) moire++;
      const liquid = liquidOf(next.id);
      if (liquid === liquidOf(current) || recentLiquids.includes(liquid)) repeat++;
      // Six, written here rather than read from RECENT: a memory edited down to
      // nothing would otherwise pass by checking only the look on the plate.
      recentLiquids.push(liquid); if (recentLiquids.length > 6) recentLiquids.shift();
      current = next.id;
    }
    return { moire, repeat };
  };

  const open = run({});
  const share = open.moire / N;
  check('a random look counts the moiré pack as one choice, not seven: about one pick in sixteen, not one in five',
    // A fixed band, not one read from PACK_SHARE: a pack that never comes up
    // is as wrong as one that comes up every fifth pick.
    packLooks.length >= 7 && share > 0.04 && share < 0.09,
    `${(share * 100).toFixed(1)}% moiré over ${N} picks (${packLooks.length} pack looks, ${house.length} house; an even pick was ${(packLooks.length / (PRESETS.length - 3 - 1) * 100).toFixed(1)}%)`);
  check('a random look never lands on the liquid on the plate or one of the last six picked',
    RECENT >= 6 && open.repeat === 0, `${open.repeat} repeats over ${N} picks, memory ${RECENT}`);
  /*
    How much of the house list one show's worth of random picks reaches, averaged over
    many shows. This read a single stream of 200 picks until 2026-12-25, and what it
    printed was that stream's luck: looks that share a liquid (four on one liquid, three
    on each of a few more) split its one share of the draw, so any 200 picks leave a few
    of them unseen, and which few depends on the seed. Over 2,000 seeds the same 90% bar
    was missed on 19% of them with the 56 house looks there were, and on 26% once Gel
    Pool made a third look on Soap Film's liquid; the fixed seed went from 53 of 56 to
    51 of 57 while the mean only moved from 92.8% to 92.2%. The bar is the one it always
    had; only the luck is gone.

    The mean alone would not notice one look that hardly ever comes up (one in 57 is
    1.8%), so each look must also turn up in at least 60 of the 200 shows: the rarest
    turns up in about 133, and a look offered one time in a hundred in about 11. The
    shows have a stream of their own, so the runs below draw what they always drew.
  */
  const SHOWS = 200, SHOW_PICKS = 200, LEAST_SHOWS = 60;
  let s3 = 20261225, reached = 0;
  const rand3 = () => { s3 = (s3 * 16807) % 2147483647; return s3 / 2147483647; };
  const showsSeen = new Map(house.map(p => [p.id, 0]));
  for (let k = 0; k < SHOWS; k++) {
    forgetPicks();
    let current = 'classic';
    const seen = new Set();
    for (let i = 0; i < SHOW_PICKS; i++) {
      current = pickLook(PRESETS, rand3, { currentId: current }).id;
      seen.add(current);
    }
    for (const p of house) if (seen.has(p.id)) { reached++; showsSeen.set(p.id, showsSeen.get(p.id) + 1); }
  }
  const meanReached = reached / SHOWS;
  const [rarest, rarestShows] = [...showsSeen].sort((a, b) => a[1] - b[1])[0];
  check('two hundred random looks reach nearly every house look, and none is left out',
    meanReached >= house.length * 0.9 && rarestShows >= LEAST_SHOWS,
    `${meanReached.toFixed(1)} of ${house.length} house looks in 200 picks, averaged over ${SHOWS} shows (${(meanReached / house.length * 100).toFixed(1)}%); the rarest, ${rarest}, in ${rarestShows} of them`);

  /*
    Looks that share a liquid take turns (62-5): no look comes round again until every other look
    on its liquid has been. Read off the picks alone, not the picker's own list of who has played.
    Drawn afresh each visit, the look a liquid last showed came straight back about one visit in
    two or three, which is what left the line above a hair under nine in ten at 87 looks.
  */
  const onLiquid = new Map();
  for (const p of house) onLiquid.set(liquidOf(p.id), (onLiquid.get(liquidOf(p.id)) ?? 0) + 1);
  const sharedBy = [...onLiquid.values()].filter(n => n > 1);
  forgetPicks();
  const visits = new Map();
  let out = 0, turns = 0;
  for (let i = 0, current = 'classic'; i < 4000; i++) {
    const next = pickLook(PRESETS, rand3, { currentId: current });
    current = next.id;
    const n = next.pack ? 1 : onLiquid.get(liquidOf(next.id));
    if (n < 2) continue;
    const had = visits.get(liquidOf(next.id)) ?? [];
    if (had.slice(-(n - 1)).includes(next.id)) out++;
    had.push(next.id); visits.set(liquidOf(next.id), had); turns++;
  }
  check('looks that share a liquid take turns at random: none comes back before the others on it have been',
    // Night Rings is named: its gel is Chemical Clock's, and were it filed as a liquid of its own the two
    // would follow each other about the wall with every line here still reading ok.
    sharedBy.length >= 5 && turns >= 400 && out === 0 && liquidOf('night-rings') === liquidOf('chemical-clock'),
    `${out} out of turn in ${turns} visits to the ${sharedBy.length} liquids with more than one house look`);

  /*
    A pack kept out is owed what it missed. Read straight off the first pick it can be in again, over many
    shows: with its own liquid on the plate the pack has nothing to offer, `k` times running, and then it is
    offered beside two house looks not yet played: a sixteenth for that pick and one for each missed, a
    quarter at the most. Written here as numbers, not read from PACK_SHARE.
  */
  const [packLook] = packLooks, under = house.find(p => p.id === liquidOf(packLook.id));
  const others = house.filter(p => liquidOf(p.id) === p.id && p.id !== under.id && onLiquid.get(p.id) === 1).slice(0, 4);
  const owedShare = (k) => {
    let came = 0;
    for (let i = 0; i < 20000; i++) {
      forgetPicks();
      for (let j = 0; j < k; j++) pickLook([packLook, under, ...others.slice(2)], rand3, { currentId: under.id });
      if (pickLook([packLook, ...others.slice(0, 2)], rand3, { currentId: others[2].id })?.pack) came++;
    }
    return came / 20000;
  };
  const owedGot = [[0, 1 / 16], [1, 2 / 16], [2, 3 / 16], [9, 1 / 4]].map(([k, want]) => [k, want, owedShare(k)]);
  check('a pack kept out of a pick is owed it: a sixteenth more for each one missed, up to a quarter',
    others.length === 4 && owedGot.every(([, want, got]) => Math.abs(got - want) < 0.012),
    owedGot.map(([k, want, got]) => `${k} missed ${(got * 100).toFixed(1)}% (${(want * 100).toFixed(1)})`).join(', '));

  const locked = run({ locked: (pack) => pack === 'moire' });
  check('a caller that keeps the moiré pack out is never handed one of its looks at random',
    locked.moire === 0, `${locked.moire} pack looks over ${N} locked picks`);
  // And the app keeps no pack out but at the opening look: the moiré pack is on
  // every plan (the owner, 2027-01-02, PLAN 45a-2), so Surprise me, a new song and
  // Shuffle hand no lock in, and Randomise always asks for its sheets.
  const [surprise, shuffled, songs, rolled] = ['shared', 'useShuffle', 'useSongChangeFades', 'useLucky'].map(f => readFileSync(`src/app/${f}.ts`, 'utf8'));
  check('the app keeps the pack in every random pick but the opening look, on every plan',
    /pickLook\(PRESETS, rand, \{ currentId \}\)/.test(surprise) && (surprise.match(/locked/g) ?? []).length === 1 && !/locked/.test(shuffled) &&
    /luckyLook\([^\n]*stream\('show\.newSong'\)\.float, true\)/.test(songs) && /luckyLook\([^\n]*, true\)/.test(rolled));

  // The opening look: the same picker, the options shared.ts gives it, over fresh seeds.
  const openings = new Set();
  let openPack = 0, openDrawn = 0;
  /*
    One stream of draws across the sixty openings, each a fresh show (forgetPicks). Not a
    generator seeded afresh at k × 7919 for each: a multiplicative generator's first draw from
    a seed linear in k is k × c mod 1, a lattice, so the sixty first draws stepped evenly
    round the list and how many looks they hit was the list's length against that step
    (26 at main's length; one look more, Night Sea in PLAN 48c-5, and 17), not the picker's
    spread. One stream hits 25 at both lengths (measured 2026-11-27).
  */
  let s2 = 7919;
  const r2 = () => { s2 = (s2 * 16807) % 2147483647; return s2 / 2147483647; };
  for (let k = 1; k <= 60; k++) {
    forgetPicks();
    const o = pickLook(openingPool(PRESETS), r2, { locked: (pack) => !!pack });
    if (!o) continue;
    openings.add(o.id); if (o.pack) openPack++; if (gelsOn(o.settings)) openDrawn++;
  }
  check('the app opens on many different house looks and never on an art pack\'s or one drawn over the liquid',
    openings.size >= 20 && openPack === 0 && openDrawn === 0 && PRESETS.some(p => gelsOn(p.settings)), `${openings.size} different opening looks over 60 seeds, ${openPack} pack looks, ${openDrawn} drawn`);

  /*
    The rolls start from a look whose own (front) plate carries the sheets. A
    stacked look (presetsStacked.ts) is in the moiré pack because its back
    plate is a moiré look, so a locked pack stays locked behind it, but its
    front has no sheets to take off: a stacked look whose front lays no
    sheets is left out here (one whose front does stays in), every look left
    must still carry sheets, and the count must equal MOIRE_LOOKS, so a new
    look with sheets is never dropped unmeasured (2026-12-19). A pack look on
    hold (src/lib/lavaHold.ts, PLAN 54r-1n-n: Zoom Tunnel, made from Lava
    Lamp) is out of the list a show reaches but still one of MOIRE_LOOKS and
    still opens by name with the hold lifted, so its rolls are measured too:
    the count stays every moiré look, not the ones a show can reach today.
  */
  const sheetLooks = [...packLooks, ...HELD_PRESETS.filter(p => p.pack === 'moire')].filter(m => !(stackBackOf(m.id) && !((m.settings.moireAmount ?? 0) > 0)));
  let kept = 0;
  let named = 0;
  for (const m of sheetLooks) for (let i = 0; i < 50; i++) {
    const out = luckyLook({ ...DEFAULT_SETTINGS, ...m.settings }, ['#ff0000'], rand);
    // A number, not a missing key read as zero: the roll must say "off".
    if (typeof out.moireAmount === 'number') named++;
    if (!(out.moireAmount === 0)) kept++;
  }
  check('Randomise takes the moiré sheets off the look it replaces rather than keeping them under every roll',
    sheetLooks.length === MOIRE_LOOKS.length && sheetLooks.every(m => (m.settings.moireAmount ?? 0) > 0) && named === sheetLooks.length * 50 && kept === 0,
    `${kept} of ${sheetLooks.length * 50} rolls from a moiré look kept its sheets`);

  /*
    And now and then a pair of sheets of its own, on a copy with the pack
    (the owner, 2026-11-11: "for the sheets - now and then is fine"). The
    share is held to a fixed band, the pair to a whole stage of one of the
    pack's looks, the lamp to the one sheets are seen by (Lamp Ground 1, no
    LED ring), every sheet number to the desk's range, and the rest of a
    seeded roll to what it is without the pack: owning it moves nothing else.
  */
  {
    const ROLLS = 4000;
    const mul = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const SHEET = new Set(['moireAmount', 'moireSheetA', 'moireSheetB', 'moireAngle', 'moireSpin', 'moireSlide',
      'moireRatio', 'moireDensity', 'moireGap', 'moireCurl', 'moireFlip', 'lampGround', 'ledPlatform']);
    const stages = MOIRE_LOOKS.map(m => `${m.settings.moireSheetA}/${m.settings.moireSheetB}/${m.settings.moireDensity}/${m.settings.moireGap}`);
    let laid = 0, unowned = 0, badLamp = 0, badStage = 0, drift = 0;
    const out = new Set();
    for (let i = 0; i < ROLLS; i++) {
      const owned = luckyLook(DEFAULT_SETTINGS, ['#ff0000'], mul(i * 7919 + 17), true);
      const not = luckyLook(DEFAULT_SETTINGS, ['#ff0000'], mul(i * 7919 + 17), false);
      if ((not.moireAmount ?? 0) > 0) unowned++;
      for (const k of Object.keys(not)) if (!SHEET.has(k) && JSON.stringify(owned[k]) !== JSON.stringify(not[k])) drift++;
      if (!(owned.moireAmount > 0)) continue;
      laid++;
      if (owned.lampGround !== 1 || owned.ledPlatform !== false) badLamp++;
      if (!stages.includes(`${owned.moireSheetA}/${owned.moireSheetB}/${owned.moireDensity}/${owned.moireGap}`)) badStage++;
      for (const k of SHEET) {
        const spec = PIN_RANGE.get(k);
        if (spec && typeof owned[k] === 'number' && (owned[k] < spec.min || owned[k] > spec.max)) out.add(`${k} ${owned[k]}`);
      }
    }
    const share = laid / ROLLS;
    check('Randomise lays a pair of moiré sheets now and then when asked for them, and never when not',
      LUCKY_SHEETS_CHANCE > 0 && share > 0.04 && share < 0.09 && unowned === 0,
      `${laid} of ${ROLLS} rolls (${(share * 100).toFixed(1)}%) with the pack, ${unowned} without`);
    check('and each pair is one of the pack\'s looks\' whole stages, seen by a white lamp on Lamp Ground',
      laid > 0 && badStage === 0 && badLamp === 0 && out.size === 0,
      `${badStage} stages no look has, ${badLamp} on the wrong lamp, outside the desk: ${[...out].join(', ') || 'none'}`);
    check('and owning the pack moves nothing else a seeded roll lands on', drift === 0, `${drift} settings differ over ${ROLLS} paired rolls`);
  }

  const sharedSrc = readFileSync('src/app/shared.ts', 'utf8');
  const fadesSrc = readFileSync('src/app/useSongChangeFades.ts', 'utf8');
  const appSrc = readFileSync('src/App.tsx', 'utf8');
  check('every random look picker goes through pickLook: the opening look (no pack), Surprise me and a new song',
    /pickLook\(openingPool\(PRESETS\), stream\('show\.opening'\)\.float, \{ locked: \(pack\) => !!pack \}\)/.test(sharedSrc) &&
    /pickLook\(PRESETS, rand, \{ currentId \}\)/.test(sharedSrc) && /randomLook\(activePresetId, stream\('show\.newSong'\)\.float\)/.test(fadesSrc) &&
    /randomLook\(activePresetId, stream\('phone\.look'\)\.float\)/.test(appSrc) &&
    !/\.pick\(pool\)/.test(fadesSrc + appSrc + sharedSrc));

  /*
    The opening look is drawn from the show's seeded stream now (lib/rng.ts,
    `npm run seed`), not from Math.random, so a render opens on the look it
    opened on before. What this held — that a visitor does not arrive on the
    same look every time — is held the same way, with one more link: the pick
    is from the pool, and the seed it is keyed on is drawn fresh each load
    (crypto) unless ?seed= fixes it. Moved here from panel.mjs with PLAN 45a-13,
    when the pick became pickLook's.
  */
  const rngSource = readFileSync('src/lib/rng.ts', 'utf8');
  check('the opening look is not always the same one',
    /export const OPENING_LOOK/.test(sharedSrc) && /pickLook\(openingPool\(PRESETS\), stream\('show\.opening'\)\.float/.test(sharedSrc)
      && /current = asked \?\? drawStartupSeed\(\)/.test(rngSource) && /getRandomValues\(new Uint32Array\(1\)\)/.test(rngSource));
  check('and can be pinned so a harness is not random', /get\('look'\)/.test(sharedSrc));

  // And no other picker of a look has grown up beside it: no file that reads
  // PRESETS draws from a stream's pick() or Math.random.
  const strays = [];
  const walk = (dir) => { for (const f of readdirSync(dir)) {
    const path = join(dir, f);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.tsx?$/.test(f) && !path.endsWith('lookPick.ts')) {
      const src = readFileSync(path, 'utf8');
      if (/\bPRESETS\b/.test(src) && /\.pick\(|Math\.random\(\)/.test(src)) strays.push(path);
    }
  } };
  walk('src');
  check('no file that reads the shipped looks picks one at random but pickLook', strays.length === 0, strays.join(', ') || 'none');
}
