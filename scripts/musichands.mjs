/*
  The music's hands that no cord shows yet (`npm run musichands`, PLAN 38x-1, 38x-2, 38x-3).

  The desk draws what the sound moves as cords, and pulling a cord is how a
  player stops it. Two things the music does to the plate have no cord to pull, and
  a third has two cords and answers to one:

    air    a kick blows bubbles into the liquid its drops land in. It reads
           the kick and Sound Drive for itself (stepDish.ts), so with every
           cord pulled a loud band still blows bubbles.
    spin   the look's `audioMappings.rotation` turns the plate's motor
           (house.ts). Nothing in the patch list shows it.
    press  two Press cords in two places: the glass is pushed down only where
           the deeper one is, because a plate has one palm.

  Each is measured on the engine's own step functions, run in node with the
  real state, inbox and plate: `makeStepMusic` then `makeStepDish` for the air,
  in the order the frame runs them and sharing one set of refs, `makeHouse`
  with a real PatchBay for the motor, and a real `FluidSimulation` for the
  glass. Nothing here reads source text, so how a build wires it is the
  builder's own choice; what is held is what reaches the plate.

  What a build is asked for by name, and nothing more:
    air    a cord with `role: 'air'`, laid by `musicCordsFor` on every look the
           bloom is laid on, and by `upgradeSaved` on a look saved before it.
           Moved to the snare it blows on the snare, drops falling or not:
           a slug's bubble rises where one of that slug's drops landed, and one
           with no drop to rise from, somewhere on the plate.
    spin   a cord with `role: 'spin'`, laid by `musicCordsFor` where
           `audioMappings.rotation` is not 'none'; `withMusicRoute(settings,
           'rotation', feature, areas)` rewires it. The cord's own `feature`
           is what turns the motor, not the setting behind it, and None may
           take the cord away or keep it reading 'none' (a pour's route keeps
           its cords that way).
    press  no name: two Press cords in two areas press in two areas, each as
           the solver's own bowl (`gpu.pressBowl`), never laid cell by cell:
           cells draw a palm's rim in facets (18a-14).

  Owed (PLAN 50r): the lines named in `--owed` are red on main for want of the
  build, and print ` owed ` while the thing they ask for is not there at all.
  Once it is there they are ordinary lines: a build that misses FAILs, and a
  line that passes while still listed FAILs until it is taken out of the list.
  Main's own behaviour is held by the plain lines either way: the bubble count,
  the motor's rate and the single press are today's and must stay today's.
*/

// The engine's modules read these at load, and node has none: only the names matter, no GPU is touched.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };

const { makeEngineState } = await import('../src/engine/state.ts');
const { makeInbox } = await import('../src/engine/inbox.ts');
const { makePlate } = await import('../src/engine/plate.ts');
const { makeStepMusic } = await import('../src/engine/frame/stepMusic.ts');
const { makeStepDish } = await import('../src/engine/frame/stepDish.ts');
const { makeHouse } = await import('../src/engine/frame/house.ts');
const { FluidSimulation } = await import('../src/sim/fluidSimulation.ts');
const { BubbleField } = await import('../src/lib/bubbles.ts');
const { PatchBay } = await import('../src/lib/sceneMap.ts');
const { blendLooks } = await import('../src/lib/lookFade.ts');
const { lookMotor, lookMotorRate, dishFollow } = await import('../src/lib/turntable.ts');
const { musicCordsFor, withMusicCordsOnce, withMusicRoute, drivenBy, setMasters } = await import('../src/lib/musicCords.ts');
const { PRESET_AREAS } = await import('../src/lib/plateAreas.ts');
const { upgradeSaved, parsePresetFile, serializePreset, PRESET_FORMAT, PRESET_VERSION } = await import('../src/lib/userPresets.ts');
const { luckyLook } = await import('../src/lib/lucky.ts');
const { PRESETS } = await import('../src/presets.ts');
const { DEFAULT_SETTINGS } = await import('../src/types.ts');
const { getAudioValue } = await import('../src/constants.ts');
const { GRID_SIZE } = await import('../src/sim/constants.ts');
const { setShowSeed } = await import('../src/lib/rng.ts');

const checks = [];
let failed = 0;
const check = (name, ok, detail = '') => {
  checks.push(name);
  if (!ok) failed += 1;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const IDS = ['air', 'spin', 'press'];
const absent = Object.fromEntries(IDS.map((id) => [id, false]));
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `${unknown.join(', ')} is not one of ${IDS.join(', ')}`);
/*
  One owed id covers several lines here (the cord pulled, halved, re-aimed), and
  some pass by luck on a build that has nothing. So an id is judged once, on all
  its lines together: absent prints owed whatever its lines say.
*/
const owedCheck = (id, lines) => {
  const good = lines.every((l) => l.ok);
  for (const { name, ok, detail } of lines) {
    if (!owed.has(id)) check(name, ok, detail);
    else if (absent[id]) console.log(` owed  ${name} — ${detail}`);
    else if (!ok) check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  }
  if (owed.has(id) && absent[id]) checks.push(`${id} (owed)`);
  if (owed.has(id) && !absent[id] && good) check(`${id} is still in --owed`, false, `all ${lines.length} of its lines pass, so it is no longer owed: take "${id}" out of --owed`);
};
/** A line that throws on a build without the thing it asks for is a miss, said in the error's own words. */
const line = (name, f) => {
  try { const [ok, detail] = f(); return { name, ok, detail }; } catch (e) { return { name, ok: false, detail: `threw: ${String(e?.message ?? e).split('\n')[0]}` }; }
};

const roleless = (list, role) => list.filter((m) => m.role !== role);
const c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const preset = (id) => {
  const p = PRESETS.find((q) => q.id === id);
  if (!p) throw new Error(`no look "${id}"`);
  return { ...DEFAULT_SETTINGS, ...p.settings };
};

/** The engine's real state, inbox and plate, with the mocks laid over: one refs object for every step, as mount.ts has. */
function engine(settings, over) {
  const state = makeEngineState();
  const inbox = makeInbox({
    settings, counts: { seeds: 0, clears: 0, drains: 0 },
    desk: { activeLayer: 0, selectedLiquid: 'water', activeTool: 'dropper', toolAmount: 1, isActive: true, isAutomated: false, output: null, soundBindings: [] },
  }, state);
  return { ...state, ...inbox, ...makePlate(state, inbox), c01, ...over };
}
/** A plate that takes whatever is done to it and keeps nothing: only what the step reads back is a number. */
const mockPlate = (own = {}) => {
  const nothing = () => 0;
  const liquid = new Proxy({ headroom: () => 1 }, { get: (t, k) => (k in t ? t[k] : nothing) });
  return new Proxy({ meanDensity: 0.25, seedMean: 0.3, seedBudget: 0.85, gpu: null, liquid, ...own }, {
    get: (t, k) => (k in t ? t[k] : typeof k === 'symbol' ? undefined : nothing),
    has: () => true,
  });
};
const sound = (over = {}) => ({ bass: 60, mid: 30, treble: 25, energy: 0.5, volume: 0.6, timbre: 0.5, complexity: 0.5, tempo: 120, features: {}, ...over });
const sum = (list, f) => list.reduce((a, b) => a + f(b), 0);

// ---- air ----------------------------------------------------------------------------------------

/*
  A loud band for `kicks` bars of one kick and one snare, on a screen of
  120 frames a second, two solver steps a frame. A bar is 32 frames, faster than
  any band and quicker to run; the dice are thrown once a kick, whatever its pace. The bubbles that come out of
  the plate are counted at `BubbleField.spawn`, the one door they come in by,
  with the kick each belongs to. The ring is kept empty, so no bubble is ever
  refused for want of room and the count is the dice's alone.
  The stand-in's glass is a real field's: its grid, gap and dish are read off a
  `BubbleField`. Since 33q-6 a kick asks whether the air fits between the
  glasses, and a field with no gap at all has room for none.
*/
const KICKS = 800, FEW = 250, BEAT = 32, SNARE_AT = 16;
function band(settings, { kicks = KICKS, areas = PRESET_AREAS[LOOK] } = {}) {
  setShowSeed(19690720);
  const plates = [mockPlate()];
  const blown = [];
  let tick = 0, drops = [];
  const { grid, gapMetres, gapCurve, dishMetres } = new BubbleField(GRID_SIZE);
  const bubbles = {
    grid, gapMetres, gapCurve, dishMetres,
    bubbles: [], anyBlown: false, anyKept: false, clearLooks: () => {}, step: () => {},
    spawn: (x, y, r, n = 1) => {
      const placed = drops.length ? drops.some((d) => Math.hypot(d.x - x, d.y - y) < 1.5) : Math.hypot(x / GRID_SIZE - 0.5, y / GRID_SIZE - 0.5) < 0.5;
      blown.push({ tick, r, n, placed });
    },
  };
  const refs = engine(settings, { fluidsRef: { current: plates }, bubblesRef: { current: new Proxy(bubbles, { get: (t, k) => (k in t ? t[k] : () => 0) }) }, areasOf: () => areas });
  refs.isActiveRef.current = true;
  const music = makeStepMusic(refs), dish = makeStepDish(refs);
  const feats = { kickHit: 0, snareHit: 0, noteClass: 0.25 };
  const audio = sound();
  const ctx = { room: null, film: null, shape: null, sound: audio, hits: { value: (f) => feats[f] ?? 0 }, roomImpact: 0, filmImpact: 0, soundImpact: settings.soundImpact ?? 1, shapeImpact: 0, masters: refs.cordMastersRef.current };
  const plateKick = { meant: () => 0, take: () => false };
  let slugs = 0;
  for (tick = 0; tick < kicks * BEAT; tick++) {
    const at = tick % BEAT;
    const kick = at === 0, snare = at === SNARE_AT;
    feats.kickHit = at < 4 ? 1 : 0;
    feats.snareHit = at >= SNARE_AT && at < SNARE_AT + 4 ? 1 : 0;
    const now = (tick * 1000) / 120;
    setMasters(refs.cordMastersRef.current, settings, audio);
    for (let s = 0; s < 2; s++) {
      music(s, 1 / 240, settings, audio, ctx, now, kick);
      drops = refs.musicDropsRef.current.map((d) => ({ x: d.x, y: d.y }));
      if (kick && s === 0 && drops.length) slugs += 1;
      dish(s, 1 / 240, now / 1000, settings, audio, kick, plateKick);
    }
  }
  const near = (b, from) => { const at = b.tick % BEAT; return at >= from && at < from + 8; };
  return { slugs, n: blown.length, air: sum(blown, (b) => b.n * b.r ** 3), onKick: blown.filter((b) => near(b, 0)).length, onSnare: blown.filter((b) => near(b, SNARE_AT)).length, astray: blown.filter((b) => !b.placed).length };
}
const LOOK = 'poster-1969';
const bubbly = { ...preset(LOOK), bubbles: 0.6, audioImpact: 0.45, beatSqueeze: 0, plateRock: 0 };
/** 0.45 of the kicks that let a slug go, at full bubbles and the drive's own middle: today's odds (musicAir.ts), worked out here. */
const expected = (slugs, s) => slugs * 0.45 * s.bubbles * Math.min(1, s.audioImpact / 0.45);
const sigmas = (r, s) => { const e = expected(r.slugs, s); return Math.abs(r.n - e) / Math.sqrt(Math.max(1, e * (1 - e / Math.max(1, r.slugs)))); };

const carries = (s, role) => !!s.sceneMappings?.some((m) => m.role === role);
/** A look saved at today's version, before the cord, as it opens. */
const reopened = (s, role) => upgradeSaved({ id: 'user-old', name: 'Old', version: 5, savedAt: 0, settings: { ...s, sceneMappings: roleless(s.sceneMappings, role) } }).settings;
/*
  Absent is no cord anywhere it could be laid, not only where the first is
  looked for: a build that puts it on the shipped looks and forgets
  `musicCordsFor`, or the other way round, has begun and is judged.
*/
absent.air = !musicCordsFor(bubbly, PRESET_AREAS[LOOK]).some((m) => m.role === 'air') && !PRESETS.some((p) => carries(p.settings, 'air')) && !carries(reopened(bubbly, 'air'), 'air');
const whole = band(bubbly);
check('a kick lets the music\'s drops go on every bar', whole.slugs >= KICKS * 0.98, `${whole.slugs} of ${KICKS} kicks`);
check('the kick blows as many bubbles as it did', sigmas(whole, bubbly) < 4, `${whole.n} over ${whole.slugs} slugs, ${expected(whole.slugs, bubbly).toFixed(0)} expected, ${sigmas(whole, bubbly).toFixed(1)} sigma`);
check('and on the kick, not between', whole.onKick === whole.n, `${whole.onKick} of ${whole.n} within 8 frames of a kick`);
check('each where one of the kick\'s drops landed', whole.astray === 0, `${whole.astray} of ${whole.n} anywhere else`);
const softer = { ...bubbly, audioImpact: 0.2 };
const soft = band(softer, { kicks: FEW });
check('Sound Drive at 0.2 blows its share', sigmas(soft, softer) < 4 && soft.n > 0, `${soft.n}, ${expected(soft.slugs, softer).toFixed(0)} expected`);
const silent = band({ ...bubbly, audioImpact: 0 }, { kicks: FEW });
check('Sound Drive at 0 blows none', silent.n === 0, `${silent.n}`);

const withAir = (f) => ({ ...bubbly, sceneMappings: bubbly.sceneMappings.map((m) => (m.role === 'air' ? f(m) : m)) });
owedCheck('air', [
  line('with its cord pulled, a loud band blows no bubbles', () => {
    const r = band({ ...bubbly, sceneMappings: roleless(bubbly.sceneMappings, 'air') }, { kicks: FEW });
    return [r.n === 0 && r.slugs >= FEW * 0.98, `${r.n} bubbles over ${r.slugs} slugs still falling`];
  }),
  line('the cord at half its depth blows less air, and some', () => {
    const r = band(withAir((m) => ({ ...m, depth: m.depth / 2 })), { kicks: FEW });
    const share = (r.air / r.slugs) / (whole.air / whole.slugs);
    return [share > 0.2 && share < 0.8, `${share.toFixed(2)} of the whole cord's air`];
  }),
  line('the cord moved to the snare blows on the snare', () => {
    const r = band(withAir((m) => ({ ...m, feature: 'snareHit' })), { kicks: FEW });
    return [r.onSnare > 0 && r.onKick === 0 && r.astray === 0, `${r.onSnare} on the snare, ${r.onKick} on the kick, ${r.astray} off the plate`];
  }),
  line('a look given its cords by its settings is given this one', () => {
    const n = musicCordsFor(bubbly, PRESET_AREAS[LOOK]).filter((m) => m.role === 'air').length;
    return [n > 0, `${n} air cords`];
  }),
  line('every shipped look the bloom is on carries it', () => {
    const bloom = PRESETS.filter((p) => p.settings.sceneMappings?.some((m) => m.role === 'bloom'));
    const has = bloom.filter((p) => p.settings.sceneMappings.some((m) => m.role === 'air'));
    return [bloom.length > 0 && has.length === bloom.length, `${has.length} of ${bloom.length} looks`];
  }),
  /*
    The trap: a look saved at today's version comes back untouched
    (`userPresets.ts`), so a cord added with no new version silences the
    bubbles of every look the owner has saved since the last one.
  */
  line('a look saved today still blows its bubbles when it is opened', () => {
    const old = reopened(bubbly, 'air');
    const n = old.sceneMappings.filter((m) => m.role === 'air').length;
    const r = band(old, { kicks: FEW });
    return [n > 0 && sigmas(r, bubbly) < 4, `${n} air cords, ${r.n} bubbles (version ${PRESET_VERSION})`];
  }),
]);

// ---- spin ---------------------------------------------------------------------------------------

/*
  The motor, two plates deep, fifteen seconds of one steady chord: long enough
  for the dish to come up to the motor's rate, and steady so that a cord's
  attack and release, which a build may pick, are not what is measured.
*/
const FPS = 60, SPIN_S = 15;
function turning(settings, audio, seconds = SPIN_S) {
  const grid = new Float32Array(GRID_SIZE * GRID_SIZE).fill(0.3);
  const plate = () => mockPlate({
    readDensity: () => 0.3, density: grid,
    spinDrag: (_l, out) => { const d = out ?? {}; d.nu = 1e-6; d.gap = 0.03; d.tau = 1; return d; },
  });
  const refs = engine(settings, { fluidsRef: { current: [plate(), plate()] }, canvas: { width: 1280, height: 720, clientWidth: 1280, clientHeight: 720 } });
  refs.isActiveRef.current = true;
  const house = makeHouse(refs);
  const patch = new PatchBay(settings);
  const masters = {};
  const ctx = { room: null, film: null, shape: null, sound: audio, hits: { value: () => 0 }, roomImpact: 0, filmImpact: 0, soundImpact: settings.soundImpact ?? 1, shapeImpact: 0, masters };
  for (let i = 0; i < seconds * FPS; i++) {
    setMasters(masters, settings, audio);
    Object.assign(refs.cordMastersRef.current, masters);
    patch.fold(settings, ctx, settings.layerCount ?? 1, (i * 1000) / FPS);
    house(null, settings, patch, audio, 1 / FPS, i / FPS);
  }
  return [refs.spinVelRef.current[0], refs.spinVelRef.current[1]];
}
/** Main's own sum for the motor on 2026-12-25, written out here so a build is held to it and not to itself. */
function motorOf(s, audio, l, { from = null, to = s.audioMappings.rotation, k = 1 } = {}) {
  let push = 0, dir = l % 2 === 0 ? 1 : -1, way = dir;
  const wFrom = from && from !== 'none' ? 1 - k : 0, wTo = to !== 'none' ? k : 0;
  if (audio && wFrom + wTo > 0) {
    const own = getAudioValue(audio, ['timbre', 'complexity', 'energy', 'treble'][l & 3]);
    push = ((wFrom ? wFrom * getAudioValue(audio, from) : 0) + (wTo ? wTo * getAudioValue(audio, to) : 0)) * 0.04 + (wFrom + wTo) * own * 0.03;
    dir = (l % 2 === 0 ? 1 : -1) * 0.4 + (own - 0.4) * 3;
  }
  const choice = s.spinDirection ?? 0;
  if (choice > 0.5) { dir = Math.abs(dir); way = 1; } else if (choice < -0.5) { dir = -Math.abs(dir); way = -1; }
  const motor = lookMotor(lookMotorRate(Math.max(0, s.rotationSpeed ?? 0)), way, Math.abs(push) * (0.3 + c01(s.spinAudioDepth ?? 0) * 26), dir);
  const bed = (s.viscosity === 'thin' ? 0.8 : 1.7) * (1 + (s.platePressure ?? 0) * 0.8);
  let v = 0;
  for (let i = 0; i < SPIN_S * FPS; i++) v = dishFollow(v, motor, (0.04 + (s.spinDrag ?? 0.25) * 1.2) * bed, 1 / FPS);
  return v;
}
const NONE = { rotation: 'none' };
/** A look that turns to the complexity, saved with no spin cord, and given the cords a look like it is laid with. */
const turner = (rotation) => {
  const base = { ...DEFAULT_SETTINGS, layerCount: 2, rotationSpeed: 0.2, spinWander: 0, spinAudioDepth: 0.9, spinDrag: 0.4, closestViewers: 0, sceneMappings: [], audioMappings: { ...DEFAULT_SETTINGS.audioMappings, rotation } };
  return withMusicCordsOnce(base);
};
const loud = sound({ energy: 0.8, complexity: 0.75, timbre: 0.7, treble: 40, mid: 45 });
const quiet = sound({ energy: 0.2, complexity: 0.3, timbre: 0.15, treble: 10, mid: 12, bass: 15 });
const off = (got, want) => Math.max(...got.map((v, l) => Math.abs(v - want[l]) / Math.max(1e-3, Math.abs(want[l]))));
const say = (v) => v.map((x) => x.toFixed(4)).join(' / ');
const TOL = 0.03;
const same = (s, audio, how) => {
  const got = turning(s, audio), want = [motorOf(s, audio, 0, how), motorOf(s, audio, 1, how)];
  return [off(got, want) < TOL, `${say(got)} rad/s, main's sum ${say(want)}`];
};
const spun = turner('complexity');
/** Forty looks off one fixed roll of Lucky's dice. */
const rolled = (() => {
  let r = 1;
  const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 40 }, () => luckyLook({ ...DEFAULT_SETTINGS }, ['#ff0000', '#00ff00', '#0000ff'], rand));
})();
absent.spin = !musicCordsFor(spun, null).some((m) => m.role === 'spin') && !carries(reopened(spun, 'spin'), 'spin') && !rolled.some((l) => carries(l, 'spin'));
/** A spin cord that turns something: one kept with no reading, as None keeps a pour's, is pulled. */
const plugged = (s) => !!s.sceneMappings?.some((m) => m.role === 'spin' && m.depth > 0 && m.feature !== 'none');
const still = { ...spun, audioMappings: { ...spun.audioMappings, ...NONE } };
const alone = [motorOf(still, loud, 0, { to: 'none' }), motorOf(still, loud, 1, { to: 'none' })];
{
  const a = same(spun, loud), b = same(spun, quiet);
  check('a loud band turns the plate as it did', a[0], a[1]);
  check('and a quiet one', b[0], b[1]);
  const d = off([motorOf(spun, loud, 0), motorOf(spun, loud, 1)], alone);
  check('the band\'s share is worth measuring', d > 0.3, `${(d * 100).toFixed(0)}% of the motor's own rate`);
  const c = same(turner('none'), loud);
  check('a look with nothing on the motor turns at the motor\'s own rate', c[0], c[1]);
  const mid = blendLooks(spun, turner('treble'), 0.5);
  const how = mid.audioMappings.rotationFade ?? { from: 'complexity', to: 'treble', k: 0.5 };
  const e = same(mid, loud, how);
  check('halfway through a Go it turns by both looks\' bands', e[0], e[1]);
}
/** What picking a band in the motor's Driven by does: the select's own patch (`drivenBy`). */
const rewired = (feature) => ({ ...spun, ...drivenBy(spun, feature) });
owedCheck('spin', [
  line('with its cord pulled, a loud band leaves the motor its own speed', () => {
    const got = turning({ ...spun, sceneMappings: roleless(spun.sceneMappings, 'spin') }, loud);
    return [off(got, alone) < TOL, `${say(got)} rad/s, the motor alone ${say(alone)}`];
  }),
  line('the cord at half its depth turns it less than the whole and more than none', () => {
    const got = turning({ ...spun, sceneMappings: spun.sceneMappings.map((m) => (m.role === 'spin' ? { ...m, depth: m.depth / 2 } : m)) }, loud);
    const full = [motorOf(spun, loud, 0), motorOf(spun, loud, 1)];
    const share = got.map((v, l) => (v - alone[l]) / (full[l] - alone[l]));
    return [share.every((x) => x > 0.2 && x < 0.8), `${share.map((x) => x.toFixed(2)).join(' / ')} of the band's share`];
  }),
  /*
    The setting left as it was and only the cord moved, as a hand on the patch
    list moves it: a motor still reading `audioMappings.rotation`, with the
    cord a switch beside it, turns by the old band here and nowhere else.
  */
  line('the cord moved to the treble turns it by the treble', () => {
    const got = { ...spun, sceneMappings: spun.sceneMappings.map((m) => (m.role === 'spin' ? { ...m, feature: 'treble' } : m)) };
    const apart = off([motorOf(spun, loud, 0, { to: 'treble' }), motorOf(spun, loud, 1, { to: 'treble' })], [motorOf(spun, loud, 0), motorOf(spun, loud, 1)]);
    const r = same(got, loud, { to: 'treble' });
    return [r[0] && apart > TOL * 2, `${r[1]}, ${(apart * 100).toFixed(0)}% from the complexity's`];
  }),
  line('Driven by rewires the cord', () => {
    const got = rewired('treble');
    const n = got.sceneMappings.filter((m) => m.role === 'spin').length;
    const r = same(got, loud, { to: 'treble' });
    return [n > 0 && r[0], `${n} spin cords, ${r[1]}`];
  }),
  line('Driven by None unplugs it', () => {
    const got = rewired('none');
    const v = turning(got, loud);
    return [off(v, alone) < TOL && !plugged(got), `${say(v)} rad/s, the motor alone ${say(alone)}`];
  }),
  /*
    No shipped look turns to the band (every one's rotation is 'none', the
    owner's looks included: `presetsOwner.ts` takes it off), so the looks that
    do are the ones people make and the ones Lucky rolls. Lucky wires its cords
    by hand, route by route, which is where a fourth route is forgotten.
  */
  line('every look Lucky rolls that turns to the band carries it', () => {
    const turners = rolled.filter((l) => l.audioMappings.rotation !== 'none');
    const has = turners.filter((l) => l.sceneMappings?.some((m) => m.role === 'spin' && m.feature === l.audioMappings.rotation));
    const still = rolled.filter((l) => l.audioMappings.rotation === 'none' && plugged(l));
    return [turners.length > 20 && has.length === turners.length && still.length === 0, `${has.length} of ${turners.length} looks`];
  }),
  line('a look saved today still turns to its band when it is opened', () => {
    const old = reopened(spun, 'spin');
    const n = old.sceneMappings.filter((m) => m.role === 'spin').length;
    const r = same(old, loud, { to: 'complexity' });
    return [n > 0 && r[0], `${n} spin cords, ${r[1]} (version ${PRESET_VERSION})`];
  }),
  /*
    The other half of the version step. A look saved today with its cord
    pulled has to open that way: the step that lays the cord on an older
    look, run on this one, would plug it back in on every reload. Through
    the file itself, both ways round, so a step that always or never lays
    it fails one of the two.
  */
  line('a pulled cord stays pulled when the look is saved and opened again', () => {
    const saved = (s) => parsePresetFile(serializePreset({ format: PRESET_FORMAT, version: PRESET_VERSION, id: 'user-kept', name: 'Kept', createdAt: '2026-12-26T00:00:00.000Z', settings: s })).settings;
    const count = (s) => s.sceneMappings.filter((m) => m.role === 'spin').length;
    const kept = saved(spun), pulled = saved({ ...spun, sceneMappings: roleless(spun.sceneMappings, 'spin') });
    const v = turning(pulled, loud);
    return [count(kept) === 1 && count(pulled) === 0 && off(v, alone) < TOL, `${count(kept)} cord kept, ${count(pulled)} after pulling, ${say(v)} rad/s, the motor alone ${say(alone)}`];
  }),
]);

// ---- press --------------------------------------------------------------------------------------

/*
  Two palms on the glass. The plate is the solver's own CPU side with its thin
  gap on, and the solver behind it is stood in for by the one thing a palm asks
  of it: `gpu.pressBowl(x, y, radius, amount)`, which closes the gap by three
  times the amount over a bowl of (1 - d²/r²)² (gpu/fluid/inputs.ts, the plate
  falloff in wgsl/splat.ts). The bowls laid are added up here at the grid's own
  cells and that sum is the glass's dent, inside each area and over the plate.
  `sim.gap` is read beside it and must stay as it was: a palm written there
  cell by cell is the faceted rim 18a-14 took away. The liquid leaves by the
  flow the closing drives, which is the solver's to conserve, not this list's.
*/
const TWO = [{ x: 0.28, y: 0.5, r: 0.13, liquid: 'water', dye: 0 }, { x: 0.72, y: 0.5, r: 0.13, liquid: 'water', dye: 1 }];
const pressCord = (area, depth = 0.5) => ({ source: 'sound', feature: 'bass', setting: 'areaPress', depth, mode: 'follow', gain: 1, size: 1, area, attack: 0.02, release: 0.1 });
function pressed(cords, { after = 0 } = {}) {
  const sim = new FluidSimulation(GRID_SIZE, 0, 0, 0.1);
  const gap = new Float64Array(GRID_SIZE * GRID_SIZE);
  let bowls = 0;
  const pressBowl = (x, y, r, amount) => {
    if (![x, y, r, amount].every(Number.isFinite)) throw new Error(`a bowl of ${x}, ${y}, ${r}, ${amount}`);
    bowls += 1;
    for (let v = Math.max(0, Math.floor(y - r)); v <= Math.min(GRID_SIZE - 1, y + r); v++) for (let u = Math.max(0, Math.floor(x - r)); u <= Math.min(GRID_SIZE - 1, x + r); u++) {
      const q = 1 - ((u - x) ** 2 + (v - y) ** 2) / (r * r);
      if (q > 0) gap[v * GRID_SIZE + u] -= 3 * amount * q * q;
    }
  };
  sim.gpu = { thinGapLive: true, pressBowl };
  const rest = Float64Array.from(sim.gap);
  const plate = new Proxy(sim, {
    get: (t, k) => {
      if (k === 'meanDensity') return 0.25;
      if (k === 'seedMean') return 0.3;
      if (k === 'seedBudget') return 0.85;
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
  const settings = { ...DEFAULT_SETTINGS, closestViewers: 0, bubbles: 0, audioImpact: 0.45, sceneMappings: cords };
  const refs = engine(settings, { fluidsRef: { current: [plate] }, areasOf: () => TWO });
  refs.isActiveRef.current = true;
  const music = makeStepMusic(refs);
  const run = (seconds, audio) => {
    const ctx = { room: null, film: null, shape: null, sound: audio, hits: { value: () => 0 }, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 0, masters: refs.cordMastersRef.current };
    for (let i = 0; i < seconds * 120; i++) { setMasters(refs.cordMastersRef.current, settings, audio); music(i & 1, 1 / 120, settings, audio, ctx, (i * 1000) / 120, false); }
  };
  run(1.5, sound({ bass: 100 }));
  if (after) run(after, sound({ bass: 0 }));
  let cells = 0;
  for (let i = 0; i < rest.length; i++) if (sim.gap[i] !== rest[i]) cells += 1;
  const middle = (a) => { let s = 0, n = 0; for (let y = 0; y < GRID_SIZE; y++) for (let x = 0; x < GRID_SIZE; x++) if (Math.hypot((x + 0.5) / GRID_SIZE - a.x, (y + 0.5) / GRID_SIZE - a.y) < a.r * 0.4) { s += gap[y * GRID_SIZE + x]; n++; } return s / n; };
  return { gap, bowls, cells, left: middle(TWO[0]), right: middle(TWO[1]), moved: sum([...gap], Math.abs) };
}
const um = (v) => (v * 1e4).toFixed(2);
const one = pressed([pressCord(0)]), other = pressed([pressCord(1)]), both = pressed([pressCord(0), pressCord(1)]);
check('one Press cord pushes the glass down in its own place', one.left < -1e-4 && Math.abs(one.right) < Math.abs(one.left) * 0.05, `${um(one.left)} there, ${um(one.right)} in the other (1e-4 of the gap)`);
check('as the solver\'s bowl, no cell of it laid by hand', one.bowls > 0 && one.cells === 0, `${one.bowls} bowls, ${one.cells} cells`);
{
  const back = pressed([pressCord(0)], { after: 3 });
  check('letting go gives the gap back', back.moved < one.moved * 0.02, `${um(back.moved)} left of ${um(one.moved)}`);
}
/*
  Main's own behaviour and only that: the deeper of two whole, the shallower
  nowhere, whichever is listed first. Two palms run through one press so that
  the last wins, or a second laid as cells, is a build that has begun.
*/
const deepLeft = pressed([pressCord(0, 0.5), pressCord(1, 0.2)]), deepRight = pressed([pressCord(0, 0.2), pressCord(1, 0.5)]);
const small = pressed([pressCord(1, 0.2)]);
absent.press = [[deepLeft.left / one.left, deepLeft.right / other.right], [deepRight.right / other.right, deepRight.left / one.left]].every(([deep, shallow]) => Math.abs(deep - 1) < 0.02 && Math.abs(shallow) < 0.02)
  && deepLeft.cells + deepRight.cells + both.cells === 0;
owedCheck('press', [
  line('two Press cords in two places push the glass down in both', () => {
    const a = both.left / one.left, b = both.right / other.right;
    return [a > 0.9 && a < 1.1 && b > 0.9 && b < 1.1 && both.cells === 0, `${a.toFixed(2)} and ${b.toFixed(2)} of each alone, ${both.cells} cells laid by hand`];
  }),
  line('the plate under two is the two alone, added', () => {
    let worst = 0, peak = 0;
    for (let i = 0; i < both.gap.length; i++) { worst = Math.max(worst, Math.abs(both.gap[i] - one.gap[i] - other.gap[i])); peak = Math.max(peak, Math.abs(one.gap[i])); }
    return [worst < peak * 0.05, `worst cell ${um(worst)} off, one press is ${um(peak)}`];
  }),
  line('letting both go gives the gap back in both', () => {
    const back = pressed([pressCord(0), pressCord(1)], { after: 3 });
    return [back.moved < one.moved * 0.02 && both.moved > one.moved * 1.8, `${um(back.moved)} left of ${um(both.moved)}`];
  }),
  line('a shallow one beside a deep one keeps its own depth', () => {
    const a = deepLeft.left / one.left, b = deepLeft.right / small.right;
    return [a > 0.9 && a < 1.1 && b > 0.9 && b < 1.1, `${a.toFixed(2)} and ${b.toFixed(2)} of each alone`];
  }),
]);

console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
