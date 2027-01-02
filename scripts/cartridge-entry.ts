// Bundled into a page by scripts/cartridge.mjs (`npm run cartridge`, PLAN 34a-10b): the cartridge's file, the
// bridge the page asks the engine through, the shelf, and the tunnel drawn by the app's own cartridge pass on
// whatever WebGPU the browser has. Each group returns lines; the runner prints them and counts.
import { FRACTAL_TUNNEL_CARTRIDGE } from '../src/gpu/wgsl/fractalTunnelCartridge';
import { WebGPUCartridgePass, type CartridgeFrameInput, type PlateFluidFields } from '../src/gpu/cartridgePass';
import { CARTRIDGE_FORMAT, CARTRIDGE_FORMAT_VERSION, CARTRIDGE_CODE_MOST, readCartridgeFile } from '../src/lib/cartridgeFile';
import { LOCKED_FILE } from '../src/lib/strangerFile';
import { TUNNEL_CARTRIDGE, BUILT_IN_CARTRIDGES } from '../src/lib/cartridgeTunnel';
import {
  CARTRIDGE_ERROR_MOST, CARTRIDGE_MAX_PARAMS, askCartridge, carryCartridge, hearCartridgeReport, onCartridgeReport,
  readLiveCartridgeState, registerBuiltInCartridges, type CartridgeAsk, type CartridgeReport,
} from '../src/lib/cartridgeBridge';
import {
  CARTRIDGE_FILES_MOST, CARTRIDGE_SHELF_KEY, addCartridgeFile, playCartridge, readCartridgeShelf, removeCartridge,
  setCartridgeDial, setCartridgeLook, setCartridgeMix, stopCartridge,
} from '../src/app/cartridgeShelf';

const lines: string[] = [];
const check = (name: string, pass: boolean, detail = ''): void => { lines.push(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); };
/** A red control: the fault is put in on purpose, and the line is only good when the measure caught it. */
const control = (name: string, caught: boolean, detail = ''): void => { lines.push(`${caught ? 'control ok:' : 'FAIL control:'} ${name}${detail ? ` (${detail})` : ''}`); };

// ── The packed file ──────────────────────────────────────────────────

/**
 * The tunnel as a file, in the Cartridge Studio's own format (public/cartridges/schema.mjs), made from the two
 * places the app keeps it: the shader (gpu/wgsl/fractalTunnelCartridge.ts) and the manifest (lib/cartridgeTunnel.ts).
 * The runner holds public/cartridges/fractal-tunnel.cartridge.json equal to this text, and `-- --pack` writes it.
 */
function packTunnel(): string {
  const m = TUNNEL_CARTRIDGE;
  return `${JSON.stringify({
    schema: CARTRIDGE_FORMAT,
    version: CARTRIDGE_FORMAT_VERSION,
    id: m.id,
    name: m.name,
    description: m.description,
    renderer: 'wgsl',
    code: FRACTAL_TUNNEL_CARTRIDGE.wgsl,
    panels: [{ id: 'tunnel', title: 'Tunnel', controls: m.dials.map((d) => ({ key: d.key, type: 'slider', label: d.name, min: d.min, max: d.max, value: d.value, step: d.step })) }],
    looks: m.looks.map((l) => ({ name: l.name, values: Object.fromEntries(m.dials.map((d, i) => [d.key, l.values[i]])) })),
    palette: m.palette,
    capabilities: { feedback: m.usesFeedback, fluid: true },
    made: m.made,
  }, null, 2)}\n`;
}

// ── The file, and what is refused ────────────────────────────────────

const SMALL_WGSL = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv.x * param(0u), uv.y * param(1u), 0.5, 1.0); }';
const small = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  schema: CARTRIDGE_FORMAT, version: 2, id: 'two-bars', name: 'Two Bars', renderer: 'wgsl', code: SMALL_WGSL,
  panels: [{ id: 'a', title: 'A', controls: [
    { key: 'across', type: 'slider', label: 'Across', min: 0, max: 2, value: 1, step: 0.1 },
    { key: 'tint', type: 'color', label: 'Tint', value: '#ff0000' },
    { key: 'down', type: 'knob', label: 'Down', min: 0, max: 4, value: 9 },
  ] }],
  looks: [{ name: 'Far', values: { across: 5, down: 3 } }],
  ...over,
});
const refused = (input: unknown): string | null => {
  try { readCartridgeFile(typeof input === 'string' ? input : JSON.stringify(input)); return null; } catch (e) { return e instanceof Error ? e.message : String(e); }
};
/** A refusal is a sentence a performer can read: it starts with a capital, ends with a full stop and is not a stack trace. */
const sentence = (m: string | null): boolean => !!m && /^[A-Z“"]/.test(m) && /[.!?]$/.test(m) && m.length < 400 && !/\bat \w+ \(|undefined|TypeError/.test(m);

function fileRows(packed: string): void {
  const got = readCartridgeFile(packed);
  const c = got.cartridge, m = TUNNEL_CARTRIDGE;
  check('the packed tunnel opens with no warning', got.warnings.length === 0, got.warnings.join(' | ').slice(0, 200));
  check('it comes out as the manifest: id, name, words, palette, feedback, maker',
    c.id === m.id && c.name === m.name && c.description === m.description && JSON.stringify(c.palette) === JSON.stringify(m.palette) && c.usesFeedback === m.usesFeedback && JSON.stringify(c.made) === JSON.stringify(m.made));
  check('its shader is the built-in’s, byte for byte', c.wgsl === FRACTAL_TUNNEL_CARTRIDGE.wgsl, `${c.wgsl.length} bytes`);
  check('its dials are the manifest’s, in the order listed', JSON.stringify(c.dials) === JSON.stringify(m.dials), `${c.dials.length} dials`);
  check('its looks are the manifest’s', JSON.stringify(c.looks) === JSON.stringify(m.looks), `${c.looks.length} looks`);

  const two = readCartridgeFile(JSON.stringify(small()));
  check('knobs and sliders take the slots in the order listed; another kind of control takes none and is said',
    two.cartridge.dials.map((d) => d.key).join() === 'across,down' && two.warnings.some((w) => /tint|color/i.test(w)), two.warnings.join(' | ').slice(0, 200));
  check('a start outside the dial’s ends is held to them and said', two.cartridge.dials[1].value === 4 && two.warnings.some((w) => /down|Down/.test(w)));
  check('a look’s value outside the ends is held to them and said', two.cartridge.looks[0].values.join() === '2,3' && two.warnings.some((w) => /Far/.test(w)), two.cartridge.looks[0].values.join());
  check('a file with no id takes one from its name', readCartridgeFile(JSON.stringify(small({ id: undefined }))).cartridge.id === 'two-bars');

  const many = (n: number) => small({ panels: [{ id: 'a', title: 'A', controls: Array.from({ length: n }, (_, i) => ({ key: `k${i}`, type: 'slider', label: `K ${i}`, min: 0, max: 1, value: 0 })) }] });
  check(`a file with ${CARTRIDGE_MAX_PARAMS} dials opens`, refused(many(CARTRIDGE_MAX_PARAMS)) === null);
  let deep: unknown = 1;
  for (let i = 0; i < 200; i++) deep = { a: deep };
  const attacks: Array<[string, unknown]> = [
    ['not JSON', '{ nope'],
    ['another kind of file', small({ schema: 'chromaglass-addon' })],
    ['a file nested 200 deep', small({ extra: deep })],
    ['a shader past the size limit', small({ code: `${SMALL_WGSL}\n${'// pad\n'.repeat(Math.ceil(CARTRIDGE_CODE_MOST / 7) + 1)}` })],
    ['a Canvas cartridge', small({ renderer: '2d', code: 'ctx.fillRect(0,0,1,1)' })],
    ['a GLSL cartridge', small({ renderer: 'shader', code: 'void main(){}' })],
    ['a MilkDrop preset', small({ renderer: 'milk', code: 'zoom=1.01' })],
    ['a shader with its own @fragment stage', small({ code: `${SMALL_WGSL}\n@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }` })],
    ['a shader with a @compute stage', small({ code: `${SMALL_WGSL}\n@compute @workgroup_size(1) fn c() {}` })],
    ['a shader with no cartridge function', small({ code: 'fn other() -> f32 { return 1.0; }' })],
    ['no name', small({ name: '   ' })],
    ['an id that is not a plain slug', small({ id: '../../etc' })],
    ['two dials with one key', small({ panels: [{ id: 'a', title: 'A', controls: [{ key: 'x', type: 'slider', label: 'X', min: 0, max: 1, value: 0 }, { key: 'x', type: 'slider', label: 'X2', min: 0, max: 1, value: 0 }] }] })],
    ['a dial whose ends are the wrong way round', small({ panels: [{ id: 'a', title: 'A', controls: [{ key: 'x', type: 'slider', label: 'X', min: 2, max: 1, value: 0 }] }] })],
    ['a dial with no finite ends', small({ panels: [{ id: 'a', title: 'A', controls: [{ key: 'x', type: 'slider', label: 'X', min: 0, max: 1e999, value: 0 }] }] })],
    [`${CARTRIDGE_MAX_PARAMS + 1} dials`, many(CARTRIDGE_MAX_PARAMS + 1)],
  ];
  // A lock is refused whole by the door every shared file goes through, in the door's own words (docs/link.md), before anything else about the file is read.
  for (const [name, input] of [['a lock', small({ lock: { to: 'a buyer' } })], ['a lock deep inside', small({ made: { by: 'x', lock: true } })], ['a lock on a file that is wrong in other ways too', { lock: null, schema: 'nope' }]] as Array<[string, unknown]>) {
    const said = refused(input);
    check(`refused whole, and said to be locked: ${name}`, said === LOCKED_FILE, said ?? 'it opened');
  }
  for (const [name, input] of attacks) {
    const said = refused(input);
    check(`refused, in a sentence: ${name}`, sentence(said), said === null ? 'it opened' : said.slice(0, 110));
  }
}

// ── The manifest against the shader ──────────────────────────────────

function manifestRows(): void {
  const m = TUNNEL_CARTRIDGE, rest = m.dials.map((d) => d.value);
  const lens = FRACTAL_TUNNEL_CARTRIDGE.defaultParams ?? [];
  check('every dial rests where the lens has always sent it, so a saved look is untouched', JSON.stringify(rest) === JSON.stringify([...lens]), `${rest.join(' ')} against ${[...lens].join(' ')}`);
  check('the lens path scales only the detail slot', FRACTAL_TUNNEL_CARTRIDGE.detailOnly === true);
  const slots = new Set([...FRACTAL_TUNNEL_CARTRIDGE.wgsl.matchAll(/\bparam\((\d+)u\)/g)].map((x) => +x[1]));
  check('the shader reads exactly the slots the dials fill', slots.size === m.dials.length && m.dials.every((_, i) => slots.has(i)), `${[...slots].sort((a, b) => a - b).join(' ')} for ${m.dials.length} dials`);
  check('every dial has room to move and rests inside its ends', m.dials.every((d) => d.min < d.max && d.value >= d.min && d.value <= d.max));
  check('every look names every dial, inside its ends, and no two looks are the same',
    m.looks.every((l) => l.values.length === m.dials.length && l.values.every((v, i) => v >= m.dials[i].min && v <= m.dials[i].max)) && new Set(m.looks.map((l) => l.values.join())).size === m.looks.length, `${m.looks.length} looks`);
  check('the first look is the cartridge at rest', JSON.stringify(m.looks[0]?.values) === JSON.stringify(rest));
  check('the built-in list carries it', BUILT_IN_CARTRIDGES.includes(m));
  check('nothing in the cartridge’s words says how it was made', !/\b(AI|LLM|Claude|GPT|Gemini|generated|model)\b/i.test(`${m.name} ${m.description} ${JSON.stringify(m.made)} ${m.dials.map((d) => d.name).join(' ')} ${m.looks.map((l) => l.name).join(' ')}`));
}

// ── The bridge and the shelf ─────────────────────────────────────────

function shelfRows(): void {
  const id = TUNNEL_CARTRIDGE.id, rest = TUNNEL_CARTRIDGE.dials.map((d) => d.value);
  const row = () => readCartridgeShelf().rows.find((r) => r.id === id);
  check('the shelf opens with the tunnel on it, off, at rest', !!row() && row()!.builtIn && row()!.state === 'off' && row()!.dials.map((d) => d.value).join() === rest.join() && row()!.looks.length === TUNNEL_CARTRIDGE.looks.length);

  // An engine in another thread: the page only carries asks to it, and hears its reports.
  const sent: CartridgeAsk[] = [];
  const un = carryCartridge((ask) => sent.push(JSON.parse(JSON.stringify(ask)) as CartridgeAsk));
  const last = () => sent.at(-1);
  playCartridge(id);
  check('switching it on asks the engine for the built-in by name, with the dials and the mix', JSON.stringify(last()) === JSON.stringify({ builtIn: { id, params: rest, mix: 1 } }) && row()!.state === 'starting', JSON.stringify(last()).slice(0, 120));
  check('the page does not answer for an engine that is elsewhere', readLiveCartridgeState().compileStatus?.id !== id || readLiveCartridgeState().compileStatus?.ok !== false);
  hearCartridgeReport({ id, ok: true, error: '' });
  check('it shows as playing once the engine says the shader compiled', row()!.state === 'playing');
  setCartridgeDial(id, 1, 6);
  check('a dial moved is sent as the whole list', 'set' in last()! && JSON.stringify((last() as { set: { params?: number[] } }).set.params) === JSON.stringify(rest.map((v, i) => (i === 1 ? 6 : v))));
  setCartridgeDial(id, 1, 99);
  setCartridgeDial(id, 2, -5);
  check('a dial is held to its ends', row()!.dials[1].value === 8 && row()!.dials[2].value === 0, `${row()!.dials[1].value} and ${row()!.dials[2].value}`);
  setCartridgeLook(id, 2);
  check('a look puts every dial where it says', row()!.dials.map((d) => d.value).join() === TUNNEL_CARTRIDGE.looks[2].values.join() && JSON.stringify((last() as { set: { params?: number[] } }).set.params) === JSON.stringify(TUNNEL_CARTRIDGE.looks[2].values));
  setCartridgeMix(id, 0.5);
  check('the mix is sent by itself', JSON.stringify(last()) === JSON.stringify({ set: { mix: 0.5 } }));
  // A second engine thread opened mid-show (the projector's window, a worker restarted) is told what is playing and where the dials stand.
  const late: CartridgeAsk[] = [];
  const unLate = carryCartridge((ask) => late.push(JSON.parse(JSON.stringify(ask)) as CartridgeAsk));
  const lateSet = late[1] && 'set' in late[1] ? late[1].set : null;
  check('an engine thread opened later is told what is playing, then the dials and the mix as they stand',
    late.length === 2 && 'builtIn' in late[0] && JSON.stringify(lateSet?.params) === JSON.stringify(TUNNEL_CARTRIDGE.looks[2].values) && lateSet?.mix === 0.5, JSON.stringify(late).slice(0, 160));
  unLate();
  window.dispatchEvent(new Event('pagehide'));
  const kept = JSON.parse(localStorage.getItem(CARTRIDGE_SHELF_KEY) ?? 'null') as { kept?: unknown[] } | null;
  check('where the built-in’s dials stand is kept, and which one was playing is not', !!kept && JSON.stringify(kept.kept?.[0]) === JSON.stringify([id, TUNNEL_CARTRIDGE.dials.map((d, i) => [d.key, TUNNEL_CARTRIDGE.looks[2].values[i]]), 0.5]) && !/playing/.test(JSON.stringify(kept)), JSON.stringify(kept).slice(0, 140));
  stopCartridge();
  check('switching it off asks the engine to stop', JSON.stringify(last()) === JSON.stringify({ stop: true }) && row()!.state === 'off');

  // A stranger's file.
  addCartridgeFile(JSON.stringify(small()));
  const file = () => readCartridgeShelf().rows.find((r) => r.id === 'two-bars');
  check('an opened file joins the shelf, off, and says what it repaired', !!file() && !file()!.builtIn && file()!.state === 'off' && readCartridgeShelf().warnings.length > 0 && readCartridgeShelf().error === null);
  const before = sent.length;
  addCartridgeFile(JSON.stringify(small({ id, name: 'Impostor' })));
  check('a file may not take a built-in’s id', /already carries/.test(readCartridgeShelf().error ?? '') && row()!.name === TUNNEL_CARTRIDGE.name && sent.length === before, readCartridgeShelf().error ?? 'no error');
  addCartridgeFile('{ nope');
  check('a file that is refused leaves the shelf as it was and says why', sentence(readCartridgeShelf().error) && readCartridgeShelf().rows.length === 2, readCartridgeShelf().error ?? '');
  playCartridge('two-bars');
  const play = last() && 'play' in last()! ? (last() as { play: { id: string; wgsl: string; params: number[]; mix: number } }).play : null;
  check('a file is sent to the engine whole: its shader and its dials', play?.id === 'two-bars' && play.wgsl === SMALL_WGSL && play.params.join() === '1,4' && play.mix === 1);
  hearCartridgeReport({ id: 'two-bars', ok: false, error: 'Line 3:9 unresolved value' });
  check('a shader the GPU refuses is taken off, and the row says the GPU’s words', file()!.state === 'failed' && file()!.words === 'Line 3:9 unresolved value' && JSON.stringify(last()) === JSON.stringify({ stop: true }));
  removeCartridge('two-bars');
  removeCartridge(id);
  check('a file can be removed; a built-in cannot', !file() && !!row());
  for (let i = 0; i < CARTRIDGE_FILES_MOST + 1; i++) addCartridgeFile(JSON.stringify(small({ id: `file-${i}` })));
  check(`the shelf holds ${CARTRIDGE_FILES_MOST} opened files and says so at the next`, readCartridgeShelf().rows.length === CARTRIDGE_FILES_MOST + 1 && /at most/.test(readCartridgeShelf().error ?? ''), `${readCartridgeShelf().rows.length} rows`);
  for (let i = 0; i < CARTRIDGE_FILES_MOST; i++) removeCartridge(`file-${i}`);
  window.dispatchEvent(new Event('pagehide'));
  check('a stranger’s file is not kept between sittings', !/two-bars|file-0/.test(localStorage.getItem(CARTRIDGE_SHELF_KEY) ?? ''));
  un();

  // With no other thread, the page's realm is the engine's: the ask lands in the slot the frame reads.
  askCartridge({ builtIn: { id: 'not-on-this-build', params: [], mix: 1 } });
  check('an engine that lacks a built-in says so instead of throwing', readLiveCartridgeState().compileStatus?.ok === false && /does not have/.test(readLiveCartridgeState().compileStatus?.error ?? ''));
  registerBuiltInCartridges([FRACTAL_TUNNEL_CARTRIDGE]);
  askCartridge({ builtIn: { id, params: rest.map((v, i) => (i === 1 ? 6 : v)), mix: 0.75 } });
  const live = readLiveCartridgeState();
  check('an ask in the engine’s own realm fills the slot the frame reads: shader, dials, mix, the look’s colours',
    live.active && live.id === id && live.wgsl === FRACTAL_TUNNEL_CARTRIDGE.wgsl && live.params[1] === 6 && live.params[8] === rest[8] && live.mix === 0.75 && live.lookColours === true);
  askCartridge({ stop: true });
  check('and stop empties it', !readLiveCartridgeState().active);
}

// ── The tunnel, drawn ────────────────────────────────────────────────

/** The picture's side. 192 is the smallest that keeps the portal's frames (a line about 1/75 of the half height wide) two pixels wide. */
const SIZE = 192;
/** A moment in the flight, fixed so two pictures differ only by what the row changed. */
const AT = 7.3;

interface Rig { device: GPUDevice; pair: GPUTexture[]; fields: PlateFluidFields; plate: Uint8Array }
interface Shot { px: Uint8Array }

async function makeRig(): Promise<Rig | string> {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) return 'no WebGPU adapter';
  const device = await adapter.requestDevice();
  const tex = (label: string) => device.createTexture({ label, size: [SIZE, SIZE], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
  const pair = [tex('plate in'), tex('picture out')];
  // The plate under the cartridge: a soft two-colour field, so "mix 0 gives the plate back" has something to give back.
  const plate = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = (y * SIZE + x) * 4;
    plate[o] = Math.round(255 * x / (SIZE - 1)); plate[o + 1] = Math.round(255 * y / (SIZE - 1)); plate[o + 2] = 96; plate[o + 3] = 255;
  }
  device.queue.writeTexture({ texture: pair[0] }, plate, { bytesPerRow: SIZE * 4 }, [SIZE, SIZE]);
  // The liquid the walls wear: one strong green everywhere, far from the cartridge's own orange, pink and cyan, so the Liquid dial has a colour to move toward.
  const flat = (label: string, rgba: number[]) => {
    const t = device.createTexture({ label, size: [SIZE, SIZE], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    const data = new Uint8Array(SIZE * SIZE * 4);
    for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
    device.queue.writeTexture({ texture: t }, data, { bytesPerRow: SIZE * 4 }, [SIZE, SIZE]);
    return t;
  };
  const fields: PlateFluidFields = { size: SIZE, dye: flat('dye', [20, 235, 60, 255]), vel: flat('vel', [0, 0, 0, 0]), derived: flat('derived', [0, 0, 0, 0]) };
  return { device, pair, fields, plate };
}

const PALETTE = new Float32Array([1.0, 0.616, 0.11, 0.878, 0.067, 0.616, 0.0, 0.898, 0.831]);
let revision = 100;

/** One shader in the app's own pass. `draw` gives the picture for a set of dials and a sound; feedback is off, so each picture stands alone (the 11% of the last frame the app blends in is not what these rows measure). */
async function player(rig: Rig, wgsl: string, id: string): Promise<{ ok: boolean; error: string; draw: (params: number[], over?: Partial<CartridgeFrameInput>) => Promise<Shot> }> {
  const pass = new WebGPUCartridgePass(rig.device, 'rgba8unorm');
  const rev = ++revision;
  const frame: CartridgeFrameInput = {
    revision: rev, id, wgsl, usesFeedback: false, time: AT, frame: 1, bpm: 120, beatPhase: 0, barPhase: 0, onset: 0, energy: 0, bass: 0, mid: 0, treble: 0,
    level: 0, hit: 0, gain: 1, speed: 1, lamp: 1, night: 0, mix: 1, physical: true, paletteRgb: PALETTE, params: new Float32Array(CARTRIDGE_MAX_PARAMS),
    audioPixels: new Uint8Array(256 * 2 * 4), audioRevision: 1,
  };
  // The app's own way in: the first draw of a new revision starts the compile, and the pass reports what came of it.
  const heard = new Promise<CartridgeReport>((done) => { const off = onCartridgeReport((r) => { if (r.id === id) { off(); done(r); } }); });
  const enc = rig.device.createCommandEncoder();
  pass.draw(enc, rig.pair, 0, rig.fields, frame);
  rig.device.queue.submit([enc.finish()]);
  const report = await heard;
  const buf = rig.device.createBuffer({ size: SIZE * SIZE * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const draw = async (params: number[], over: Partial<CartridgeFrameInput> = {}): Promise<Shot> => {
    const f = { ...frame, ...over, params: new Float32Array(CARTRIDGE_MAX_PARAMS) };
    f.params.set(params);
    const e = rig.device.createCommandEncoder();
    const out = pass.draw(e, rig.pair, 0, rig.fields, f);
    e.copyTextureToBuffer({ texture: rig.pair[out] }, { buffer: buf, bytesPerRow: SIZE * 4 }, [SIZE, SIZE]);
    rig.device.queue.submit([e.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const px = new Uint8Array(buf.getMappedRange()).slice();
    buf.unmap();
    return { px };
  };
  return { ok: report.ok, error: report.error, draw };
}

/** How far a pixel is from the middle, in half-heights: the portal sits inside about 0.55. */
const radius = (i: number): number => Math.hypot(((i % SIZE) + 0.5) / SIZE - 0.5, (Math.floor(i / SIZE) + 0.5) / SIZE - 0.5) * 2;
const read = (s: Shot) => {
  let luma = 0, dark = 0, blown = 0;
  const n = SIZE * SIZE;
  for (let i = 0; i < n; i++) {
    const r = s.px[i * 4], g = s.px[i * 4 + 1], b = s.px[i * 4 + 2];
    luma += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    if (Math.max(r, g, b) < 8) dark++;
    if (Math.min(r, g, b) > 247) blown++;
  }
  return { luma: luma / n, dark: dark / n, blown: blown / n };
};
/** The largest and the mean channel step between two pictures, over the pixels whose radius `where` accepts, in 8-bit steps. */
const differ = (a: Shot, b: Shot, where: (r: number) => boolean = () => true) => {
  let most = 0, sum = 0, n = 0;
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (!where(radius(i))) continue;
    for (let c = 0; c < 3; c++) { const d = Math.abs(a.px[i * 4 + c] - b.px[i * 4 + c]); most = Math.max(most, d); sum += d; n++; }
  }
  return { most, mean: n ? sum / n : 0 };
};
const greenLead = (s: Shot): number => {
  let sum = 0;
  for (let i = 0; i < SIZE * SIZE; i++) sum += s.px[i * 4 + 1] - (s.px[i * 4] + s.px[i * 4 + 2]) / 2;
  return sum / (SIZE * SIZE);
};

/** Every sound measure the pass sends, at its loudest. */
const LOUD: Partial<CartridgeFrameInput> = { bass: 1, energy: 1, mid: 1, treble: 1, level: 1, hit: 1, onset: 1, beatPhase: 0.5, barPhase: 0.5 };
/** Outside this radius nothing may answer sound; inside the other, the portal must. Between them its glow falls away. */
const STILL_FROM = 0.9, PORTAL_TO = 0.45;

async function sheetOf(shots: Array<[string, Shot]>): Promise<string> {
  const cols = 4, rows = Math.ceil(shots.length / cols), label = 14;
  const canvas = document.createElement('canvas');
  canvas.width = cols * SIZE; canvas.height = rows * (SIZE + label);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = '11px sans-serif';
  shots.forEach(([name, s], i) => {
    const x = (i % cols) * SIZE, y = Math.floor(i / cols) * (SIZE + label);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(s.px), SIZE, SIZE), x, y);
    ctx.fillStyle = '#fff'; ctx.fillText(name, x + 3, y + SIZE + 11);
  });
  return canvas.toDataURL('image/png');
}

async function drawnRows(packed: string, opts: { sheet: boolean; before: { wgsl: string; params: number[] } | null }): Promise<string | null> {
  const rig = await makeRig();
  if (typeof rig === 'string') { check('a WebGPU adapter to draw on', false, rig); return null; }
  const m = TUNNEL_CARTRIDGE, rest = m.dials.map((d) => d.value);
  const sheet: Array<[string, Shot]> = [];

  const tunnel = await player(rig, FRACTAL_TUNNEL_CARTRIDGE.wgsl, m.id);
  check('the tunnel compiles in the app’s cartridge pass, and the pass says so', tunnel.ok, tunnel.error.slice(0, 200));
  if (!tunnel.ok) return null;
  const atRest = await tunnel.draw(rest);

  // Every look is a picture: not black, not burnt out, and not the same as the one before it.
  for (const look of m.looks) {
    const shot = look === m.looks[0] ? atRest : await tunnel.draw(look.values);
    sheet.push([look.name, shot]);
    const r = read(shot);
    check(`look "${look.name}" is a picture`, r.luma > 0.04 && r.luma < 0.7 && r.dark < 0.6 && r.blown < 0.02, `light ${r.luma.toFixed(3)}, dark ${(r.dark * 100).toFixed(1)}%, burnt ${(r.blown * 100).toFixed(2)}%`);
    if (look !== m.looks[0]) { const d = differ(atRest, shot); check(`look "${look.name}" is not the tunnel at rest`, d.mean > 2, `mean step ${d.mean.toFixed(2)} of 255`); }
  }

  // Every dial moves the picture from its own slot: each is sent alone to the end farther from where it rests.
  for (const [i, d] of m.dials.entries()) {
    const far = d.max - d.value >= d.value - d.min ? d.max : d.min;
    const shot = await tunnel.draw(rest.map((v, j) => (j === i ? far : v)));
    const step = differ(atRest, shot);
    check(`dial "${d.name}" at ${far} changes the picture`, step.mean > 0.5, `mean step ${step.mean.toFixed(2)} of 255`);
    if (d.key === 'liquid') check('Liquid at 1 pulls the walls toward the liquid’s colour', greenLead(shot) > greenLead(atRest) + 1, `green over red and blue ${greenLead(atRest).toFixed(1)} at rest, ${greenLead(shot).toFixed(1)} at 1`);
  }

  // Sound: the portal answers, and nothing outside it moves at all.
  const loud = await tunnel.draw(rest, LOUD);
  sheet.push(['silent (at rest)', atRest], ['every sound measure at 1', loud]);
  const out = differ(atRest, loud, (r) => r > STILL_FROM), mid = differ(atRest, loud, (r) => r < PORTAL_TO);
  check(`no pixel outside the portal (radius over ${STILL_FROM}) moves with sound`, out.most <= 1, `largest step ${out.most} of 255, mean ${out.mean.toFixed(4)}`);
  check(`the portal (radius under ${PORTAL_TO}) answers sound`, mid.mean > 0.5, `mean step ${mid.mean.toFixed(2)} of 255, largest ${mid.most}`);
  // The fault this replaced, put back: the lens widening with the bass moves every wall.
  const zoomWgsl = FRACTAL_TUNNEL_CARTRIDGE.wgsl.replace('let fov = 1.04;', 'let fov = 1.04 - 0.05 * bass;');
  const zoom = zoomWgsl === FRACTAL_TUNNEL_CARTRIDGE.wgsl ? null : await player(rig, zoomWgsl, 'control-zoom');
  if (!zoom?.ok) control('the old bass zoom put back is caught', false, zoom ? zoom.error.slice(0, 120) : 'the line to change was not found');
  else { const z = differ(await zoom.draw(rest), await zoom.draw(rest, LOUD), (r) => r > STILL_FROM); control('the old bass zoom put back is caught outside the portal', z.most > 1, `largest step ${z.most} of 255, mean ${z.mean.toFixed(2)}`); }

  // Mix 0 is the plate, untouched.
  const off = await tunnel.draw(rest, { mix: 0 });
  let plateStep = 0;
  for (let i = 0; i < off.px.length; i++) if (i % 4 !== 3) plateStep = Math.max(plateStep, Math.abs(off.px[i] - rig.plate[i]));
  check('Mix at 0 gives the plate back untouched', plateStep <= 1, `largest step ${plateStep} of 255`);

  // The packed file through the reader is the same picture as the built-in.
  const file = readCartridgeFile(packed).cartridge;
  const fromFile = await player(rig, file.wgsl, `${file.id}-file`);
  const same = fromFile.ok ? differ(atRest, await fromFile.draw(file.dials.map((d) => d.value))) : null;
  check('the packed file, opened and played, draws the built-in’s picture', !!same && same.most === 0, same ? `largest step ${same.most}` : fromFile.error.slice(0, 160));

  // A shader the GPU will not take is refused with words, not a dead plate.
  const bad = await player(rig, 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(nothing, 1.0); }', 'control-bad');
  check('a shader that does not compile is refused, with the compiler’s words cut to a readable length', !bad.ok && bad.error.length > 0 && bad.error.length <= CARTRIDGE_ERROR_MOST + 1, bad.error.slice(0, 90));

  /*
    A build the driver refused, which is not the shader's fault, is tried again (19ak-a9d). The rig's device is made
    to refuse: `createRenderPipelineAsync` rejects with the error a driver gives (reason 'internal') the first `refusals`
    times and then builds as usual. The pass is drawn up to twelve times, as twelve frames would, and what it built and
    said is counted. Before the fix the first row read "built 1 time, said it failed".

    The source is the tunnel's with a line of its own at the end, as a person's edited copy is. Since 19ak-30h a built-in's
    own text is taken from the shared cache, where the rows above have left it, so the tunnel as shipped asks the driver
    for nothing and both counts read 0. A built-in the driver refuses is held by `npm run fxprep` (l).

    Each row's copy is a different text. A text that has compiled once is kept and never asked for again (34a-rev-3), so
    with one text between them the row refused every time was handed the shader the row before it had built, and read
    "built 0 times" on a pass with nothing wrong in it. What is asked is what a pass does with a text it has not got.
  */
  const copy = (whose: string) => `${FRACTAL_TUNNEL_CARTRIDGE.wgsl}\n// a person's own copy, ${whose}\n`;
  const refused = async (id: string, wgsl: string, refusals: number) => {
    const real = rig.device.createRenderPipelineAsync.bind(rig.device);
    const realModule = rig.device.createShaderModule.bind(rig.device);
    let builds = 0, modules = 0;
    rig.device.createRenderPipelineAsync = (d: GPURenderPipelineDescriptor) => (++builds <= refusals
      ? Promise.reject(new GPUPipelineError('the driver fell over', { reason: 'internal' })) : real(d));
    rig.device.createShaderModule = (d: GPUShaderModuleDescriptor) => { modules++; return realModule(d); };
    const said: CartridgeReport[] = [];
    const off = onCartridgeReport((r) => { if (r.id === id) said.push(r); });
    const pass = new WebGPUCartridgePass(rig.device, 'rgba8unorm');
    const frame: CartridgeFrameInput = {
      revision: ++revision, id, wgsl, usesFeedback: false, time: AT, frame: 1, bpm: 120, beatPhase: 0, barPhase: 0, onset: 0, energy: 0, bass: 0, mid: 0, treble: 0,
      level: 0, hit: 0, gain: 1, speed: 1, lamp: 1, night: 0, mix: 1, physical: true, paletteRgb: PALETTE, params: new Float32Array(CARTRIDGE_MAX_PARAMS),
      audioPixels: new Uint8Array(256 * 2 * 4), audioRevision: 1,
    };
    for (let i = 0; i < 12; i++) {
      const enc = rig.device.createCommandEncoder();
      pass.draw(enc, rig.pair, 0, rig.fields, frame);
      rig.device.queue.submit([enc.finish()]);
      await rig.device.queue.onSubmittedWorkDone();
      await new Promise((r) => setTimeout(r, 30));
    }
    off();
    rig.device.createRenderPipelineAsync = real;
    rig.device.createShaderModule = realModule;
    return { builds, modules, said };
  };
  const once = await refused('refused-once', copy('refused once'), 1);
  check('a build the driver refused once is tried again and plays', once.builds === 2 && once.said.length === 1 && once.said[0].ok,
    `built ${once.builds} times, said ${once.said.map((r) => (r.ok ? 'it plays' : 'it failed')).join(', ') || 'nothing'}`);
  const always = await refused('refused-always', copy('refused always'), 99);
  check('refused every time, it is built three times, says so once and stops', always.builds === 3 && always.said.length === 1 && !always.said[0].ok && always.said[0].error.length > 0,
    `built ${always.builds} times over twelve frames, said ${always.said.length} time(s): ${always.said[0]?.error.slice(0, 60) ?? ''}`);
  const own = await refused('own-fault', 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(nothing, 1.0); }', 0);
  check('a shader’s own error is never built twice', own.modules === 1 && own.builds === 0 && own.said.length === 1 && !own.said[0].ok,
    `${own.modules} module(s) and ${own.builds} pipeline(s) over twelve frames, said ${own.said.length} time(s)`);

  // `-- --before`: the shader as it is on main, silent, against this one at rest. Printed, judged by the runner only when asked.
  if (opts.before) {
    const old = await player(rig, opts.before.wgsl, 'before');
    if (!old.ok) lines.push(`before: main's shader did not compile here: ${old.error.slice(0, 160)}`);
    else {
      const was = await old.draw(opts.before.params), wasLoud = await old.draw(opts.before.params, LOUD);
      const d = differ(was, atRest), o = differ(was, wasLoud, (r) => r > STILL_FROM);
      sheet.push(['main, silent', was], ['main, every sound at 1', wasLoud]);
      lines.push(`before: main's tunnel, silent, against this one at rest: largest step ${d.most} of 255, mean ${d.mean.toFixed(4)}`);
      lines.push(`before: main's tunnel outside the portal, silent against loud: largest step ${o.most} of 255, mean ${o.mean.toFixed(2)} (this one: ${out.most}, ${out.mean.toFixed(4)})`);
    }
  }
  return opts.sheet ? sheetOf(sheet) : null;
}

(window as unknown as { runCartridge: unknown }).runCartridge = async (opts: { sheet: boolean; only: string[]; before: { wgsl: string; params: number[] } | null }) => {
  const packed = packTunnel();
  const want = (g: string) => opts.only.length === 0 || opts.only.includes(g);
  let sheet: string | null = null;
  try {
    if (want('file')) fileRows(packed);
    if (want('manifest')) manifestRows();
    if (want('shelf')) shelfRows();
    if (want('drawn')) sheet = await drawnRows(packed, opts);
  } catch (e) {
    check('the check ran to its end', false, e instanceof Error ? `${e.message} ${(e.stack ?? '').split('\n')[1] ?? ''}` : String(e));
  }
  return { lines, packed, sheet };
};
