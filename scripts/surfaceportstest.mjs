/*
 * The plate's surfaces by mach port: the parts a machine with no Mac can hold
 * (PLAN 13-native-6a-1). `npm run surfaceports`.
 *
 * What the item is. The Mac app makes the IOSurfaces the plate is drawn into and the helper
 * (Dawn in Node, scripts/dawnplate-host.mjs) imports them. Until now every surface was made
 * with `kIOSurfaceIsGlobal` so the helper could find it by its number; Apple calls that flag
 * deprecated, and a global surface can be opened by any process of the same user that guesses
 * a small integer. With `CG_SURFACE_PORTS=1` the app now makes them without the flag, checks a
 * name in, and hands each surface as a mach port to the one process it started
 * (mac/Sources/CGSurfacePorts, PlateSurfacePorts.swift, mac/dawn/DawnIOSurface.cpp's
 * `importIOSurfaceByPort`). Nothing here can make an IOSurface or send a mach message: that
 * half is the two-process run on the packed app in the PR's Mac job (scripts/macpack-ports.mjs)
 * and, for Dawn itself, the owner's Mac. What this holds is everything around it that a wrong
 * word would break without a compile error:
 *
 *   route     `surfaceRoute` (scripts/dawnplate-surfaces.mjs), fed stand-in dawn.nodes that
 *             record their calls. With no name in the environment it imports by number with
 *             the five arguments it always had and never touches the port function (the
 *             default path, unchanged). With a name it imports by port, the name second, and
 *             never by number: falling back would be asking for a surface that is no longer
 *             global and reporting "no IOSurface N", the fault that hid 13-native-6b-27. With a
 *             name and a dawn.node built before this item it throws, before any import, naming
 *             the build script and the variable. A blank name is no name. The npm dawn.node
 *             (no import at all) still gets the old sentence, word for word, because
 *             enginehelper and macshell read it.
 *   word      `surfaceWord`, the stderr line the owner's Mac reading looks for.
 *   wired     the host calls the route and nothing else: no `dawn.importIOSurface(` is left in
 *             scripts/dawnplate-host.mjs, the import inside `openSurfaces` is `route.open` with
 *             the same five arguments, and the classic `ready` says `by`. The control is the
 *             film module, which still imports by number (13-native-6a-1b) and which the same
 *             reading does find it in, so the pattern is one that can see a call.
 *   swift     the app's side, as text, over every `DawnPlate*.swift` joined (the file is being
 *             split, 13-native-6b-22c): the name's variable in PlateSurfacePorts.swift is the
 *             one the helper reads; the plate's surfaces are global exactly when there is no
 *             port service (`kIOSurfaceIsGlobal: ports == nil`), never a bare `true`; and each
 *             place the child's environment is set tells it the name on the next line, so no
 *             launch path (packed or from the repository) gets surfaces it cannot find.
 *   c         the three message ids in CGSurfacePorts.h are three different numbers; the
 *             child's status bits in CGSurfacePorts.c are the ones macpack-ports.mjs names;
 *             DawnIOSurface.cpp asks for the header's client alone (the server half needs
 *             libbsm and dispatch, which Dawn's target does not link) before including it, and
 *             defines both functions apply.mjs declares.
 *   apply     mac/dawn/apply.mjs, run for real on a made copy of the five files it edits. On a
 *             fresh tree both functions are declared before the anonymous namespace and set on
 *             the exports once each, and the header and the .cpp arrive byte for byte. Run a
 *             second time it changes nothing. On a tree as the script left it before this item
 *             (the owner's Mac has one in its build folder) it adds only what is new and lands
 *             on the same bytes as the fresh run. The control is a tree whose Module.cpp lost
 *             the line the edit hangs on: the script ends non-zero and names the file, rather
 *             than building a dawn.node without the function.
 *   bars      `surfacePortsBars`, the reader of the packed app's one line, fed made answers:
 *             the good line passes, and each of nine ways the hand-over can be wrong fails by
 *             its own number (so a door that printed nothing and ended 0 is red, not green).
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SURFACE_SERVICE, surfaceRoute, surfaceWord } from './dawnplate-surfaces.mjs';
import { CHILD_BITS, childWords, surfacePortsBars } from './macpack-ports.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const text = (...p) => readFileSync(join(root, ...p), 'utf8');
const count = (hay, needle) => hay.split(needle).length - 1;

let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };

// ---- route -----------------------------------------------------------------------------------
// A stand-in dawn.node: each function it has records its arguments and returns a marked thing.
const standIn = (...has) => {
  const calls = [];
  const dawn = {};
  for (const name of has) dawn[name] = (...args) => { calls.push([name, ...args]); return { from: name }; };
  return { dawn, calls };
};
const DEVICE = { device: true };
const NAME = 'art.chromaglass.plate.4242.9f3a.1';
{
  const { dawn, calls } = standIn('importIOSurface', 'importIOSurfaceByPort');
  const route = surfaceRoute(dawn, {});
  const got = route.open(DEVICE, 281, 1326, 684, 'rgba16float');
  line(route.by === 'id' && route.service === '' && calls.length === 1 && JSON.stringify(calls[0]) === JSON.stringify(['importIOSurface', DEVICE, 281, 1326, 684, 'rgba16float']) && calls[0][1] === DEVICE && got.from === 'importIOSurface',
    'no name in the environment: the surface is imported by number, the same five arguments, and the port function is never called', `by ${route.by}, calls ${JSON.stringify(calls.map((c) => c[0]))}`);
}
{
  const { dawn, calls } = standIn('importIOSurface', 'importIOSurfaceByPort');
  const route = surfaceRoute(dawn, { [SURFACE_SERVICE]: NAME });
  const got = route.open(DEVICE, 281, 1326, 684, 'rgba16float');
  line(route.by === 'port' && route.service === NAME && calls.length === 1 && JSON.stringify(calls[0]) === JSON.stringify(['importIOSurfaceByPort', DEVICE, NAME, 281, 1326, 684, 'rgba16float']) && calls[0][1] === DEVICE && got.from === 'importIOSurfaceByPort',
    'a name in the environment: the surface is asked of that name by port, the name second, and never looked up by number', `by ${route.by}, calls ${JSON.stringify(calls.map((c) => c[0]))}`);
}
{
  const { dawn, calls } = standIn('importIOSurface');
  const said = thrown(() => surfaceRoute(dawn, { [SURFACE_SERVICE]: NAME }));
  line(typeof said === 'string' && /importIOSurfaceByPort/.test(said) && said.includes('mac/dawn/build.sh') && said.includes(SURFACE_SERVICE) && calls.length === 0,
    'a name and a dawn.node built before this item: it throws before any import, naming the function, the build script and the variable', said?.slice(0, 90));
}
{
  const { dawn, calls } = standIn('importIOSurface', 'importIOSurfaceByPort');
  const blank = [surfaceRoute(dawn, { [SURFACE_SERVICE]: '' }), surfaceRoute(dawn, { [SURFACE_SERVICE]: '  \t' })];
  blank.forEach((r) => r.open(DEVICE, 7, 8, 8, 'bgra8unorm'));
  const padded = surfaceRoute(dawn, { [SURFACE_SERVICE]: ` ${NAME}\n` });
  line(blank.every((r) => r.by === 'id') && calls.every((c) => c[0] === 'importIOSurface') && calls.length === 2 && padded.by === 'port' && padded.service === NAME,
    'a blank name is no name (by number), and a name with space around it is the name without', `${blank.map((r) => r.by)}, padded "${padded.service}"`);
}
{
  const none = thrown(() => surfaceRoute({}, {}));
  const noneNamed = thrown(() => surfaceRoute({}, { [SURFACE_SERVICE]: NAME }));
  line(none === 'this dawn.node has no importIOSurface: build it with mac/dawn/build.sh' && /importIOSurface/.test(noneNamed ?? '') && thrown(() => surfaceRoute(undefined, {})) === none,
    'the npm dawn.node (no import at all) gets the sentence it always got, word for word; with a name, one that still says importIOSurface', none);
}
// ---- word ------------------------------------------------------------------------------------
{
  const byPort = surfaceWord({ by: 'port', service: NAME }, 2);
  const byId = surfaceWord({ by: 'id', service: '' }, 1);
  line(byPort === `dawnplate: 2 surfaces by mach port from ${NAME}` && byId === 'dawnplate: 1 surface by number (global)',
    'the helper\'s stderr line says which way the surfaces came, how many, and from which name', `${byPort} | ${byId}`);
}

// ---- wired -----------------------------------------------------------------------------------
{
  const host = text('scripts', 'dawnplate-host.mjs');
  const film = text('scripts', 'dawnplate-film.mjs');
  const CALL = /\bdawn\.importIOSurface(ByPort)?\s*\(/g;
  const inHost = (host.match(CALL) ?? []).length;
  const inFilm = (film.match(CALL) ?? []).length;
  line(inHost === 0 && inFilm >= 1, 'the host imports no surface itself (the film module, which still does, is the control the pattern finds)', `host ${inHost}, film ${inFilm}`);
  // The function's own text: from its name to the next line that begins a function at the left edge.
  const open = host.slice(host.indexOf('async function openSurfaces('));
  const body = open.slice(0, open.slice(1).search(/\n(async )?function /) + 1);
  line(host.includes("import { surfaceRoute, surfaceWord } from './dawnplate-surfaces.mjs';") && count(body, 'const route = surfaceRoute(dawn);') === 1 && count(body, 'route.open(device, id, width, height, format)') === 1 && count(body, 'console.error(surfaceWord(route, ids.length))') === 1,
    'openSurfaces takes the route once, opens each surface through it with the same five arguments, and says which way on stderr', `${body.length} bytes read`);
  line(/say\(\{ ready: \{[^\n]*\bby: surfaceRoute\(dawn\)\.by \} \}\)/.test(host), 'the classic lane\'s ready says how its surfaces came (`by`)');
}

// ---- swift -----------------------------------------------------------------------------------
{
  const dir = join(root, 'mac', 'Sources', 'ChromaGlassNative');
  const files = readdirSync(dir).filter((f) => /^DawnPlate.*\.swift$/.test(f)).sort();
  const plate = files.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
  const ports = text('mac', 'Sources', 'ChromaGlassNative', 'PlateSurfacePorts.swift');
  const key = /static let key = "([^"]+)"/.exec(ports)?.[1];
  line(key === SURFACE_SERVICE, 'the variable the app names its service in is the one the helper reads', `${key} / ${SURFACE_SERVICE}`);
  line(/environment\[PlateSurfacePorts\.word\] == "1"|environment\[Self\.word\] == "1"|environment\[word\] == "1"/.test(ports), 'the service exists only when the app is run with CG_SURFACE_PORTS=1 (the default path makes none)');
  const globals = plate.match(/kIOSurfaceIsGlobal[^\n]*/g) ?? [];
  line(globals.length >= 1 && globals.every((g) => /^kIOSurfaceIsGlobal: ports == nil,/.test(g)), 'the plate\'s surfaces are global exactly when there is no port service, in every DawnPlate file', `${files.length} files, ${globals.length} uses: ${globals.join(' | ').slice(0, 120)}`);
  const sets = plate.match(/child\.environment = [^\n]*\n[^\n]*/g) ?? [];
  const told = sets.filter((s) => /\n\s*child\.environment\?\[PlateSurfacePorts\.key\] = ports\?\.name\s*$/.test(s)).length;
  line(sets.length >= 1 && told === sets.length && count(plate, 'child.environment?[PlateSurfacePorts.key] = ports?.name') === sets.length, 'every place the helper\'s environment is set tells it the service\'s name on the next line', `${told} of ${sets.length}`);
  line(/pid == self\.child\.processIdentifier/.test(plate), 'the app hands a surface only to the process it started (the asker\'s pid against the child\'s)');
}

// ---- c ---------------------------------------------------------------------------------------
{
  const header = text('mac', 'Sources', 'CGSurfacePorts', 'include', 'CGSurfacePorts.h');
  const source = text('mac', 'Sources', 'CGSurfacePorts', 'CGSurfacePorts.c');
  const cpp = text('mac', 'dawn', 'DawnIOSurface.cpp');
  const ids = ['ASK', 'GIVE', 'NONE'].map((n) => new RegExp(`#define CG_SURFACE_PORTS_${n} (0x[0-9a-fA-F]+)`).exec(header)?.[1]);
  line(ids.every(Boolean) && new Set(ids.map((x) => Number(x))).size === 3, 'the ask, the answer and the refusal are three different message ids', ids.join(' '));
  const inC = Object.fromEntries([...source.matchAll(/^\s*(CHILD_[A-Z_]+) = (\d+),?$/gm)].map((m) => [m[1], Number(m[2])]));
  const here = Object.fromEntries(Object.entries(CHILD_BITS).map(([k, [bit]]) => [k, bit]));
  const bits = Object.values(here);
  line(Object.keys(inC).length === 8 && JSON.stringify(inC) === JSON.stringify(here) && bits.every((b) => b > 0 && (b & (b - 1)) === 0) && new Set(bits).size === bits.length,
    'the child\'s status bits in CGSurfacePorts.c are the ones the reader names, each its own bit', JSON.stringify(inC));
  const only = cpp.indexOf('#define CG_SURFACE_PORTS_CLIENT_ONLY');
  const include = cpp.indexOf('#include "CGSurfacePorts.h"');
  const guard = header.indexOf('#ifndef CG_SURFACE_PORTS_CLIENT_ONLY');
  const client = header.indexOf('CGSurfacePortsLookup(const char');
  const server = header.indexOf('CGSurfacePortsServe(');
  line(only >= 0 && include > only && guard >= 0 && client >= 0 && client < guard && server > guard,
    'Dawn\'s file asks for the header\'s client alone before including it; the lookup is outside that guard and the server inside', `define ${only} < include ${include}; lookup ${client} < guard ${guard} < serve ${server}`);
  line(/^Napi::Value ImportIOSurface\(const Napi::CallbackInfo& info\) \{$/m.test(cpp) && /^Napi::Value ImportIOSurfaceByPort\(const Napi::CallbackInfo& info\) \{$/m.test(cpp) && /CGSurfacePortsLookup\(/.test(cpp) && /IOSurfaceLookup\(id\)/.test(cpp),
    'DawnIOSurface.cpp defines both functions apply.mjs declares, one by the lookup by port and one by number');
}

// ---- apply -----------------------------------------------------------------------------------
// The five files of a node-webgpu checkout that mac/dawn/apply.mjs edits, cut down to the lines
// its edits hang on. The real ones are Dawn's and are not in this repository; what is held here
// is the script's own behaviour (what it adds, where, once), not that Dawn still has the lines,
// which the script itself refuses on at build time (the control below).
const CREATE = '    exports.Set(Napi::String::New(env, "create"), Napi::Function::New<CreateGPU>(env));';
const TREE = {
  'third_party/dawn/src/dawn/node/CMakeLists.txt': 'add_library(dawn_node SHARED\n    "Module.cpp"\n    "NapiSymbols.cpp"\n)\ncommon_compile_options(dawn_node)\n',
  'third_party/dawn/src/dawn/node/Module.cpp': `#include <napi.h>\n\nnamespace {\nNapi::Value CreateGPU(const Napi::CallbackInfo& info) { return {}; }\n}  // namespace\n\nNapi::Object Initialize(Napi::Env env, Napi::Object exports) {\n${CREATE}\n    return exports;\n}\n`,
  'third_party/dawn/src/dawn/node/binding/GPUDevice.h': 'class GPUDevice {\n  public:\n    void ForceLoss(wgpu::DeviceLostReason reason, const char* message);\n  private:\n    wgpu::Device device_;\n};\n',
  'third_party/dawn/src/dawn/node/binding/GPUAdapter.cpp': 'void GPUAdapter::requestDevice() {\n    desc.requiredFeatureCount = requiredFeatures.size();\n}\n',
  'build/build.js': 'const args = \'-DCMAKE_OSX_ARCHITECTURES="x86_64;arm64" -DCMAKE_OSX_SYSROOT=/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk\';\n',
};
const MODULE = 'third_party/dawn/src/dawn/node/Module.cpp';
const scratch = mkdtempSync(join(tmpdir(), 'surfaceports-'));
const plant = (name, change = (t) => t) => {
  const at = join(scratch, name);
  for (const [file, body] of Object.entries(TREE)) {
    mkdirSync(dirname(join(at, file)), { recursive: true });
    writeFileSync(join(at, file), change({ ...TREE })[file] ?? body);
  }
  return at;
};
const walk = (at, base = at) => readdirSync(at).sort().flatMap((f) => (statSync(join(at, f)).isDirectory() ? walk(join(at, f), base) : [[relative(base, join(at, f)).split('\\').join('/'), readFileSync(join(at, f), 'utf8')]]));
const snapshot = (at) => JSON.stringify(walk(at));
const apply = (at) => spawnSync(process.execPath, [join(root, 'mac', 'dawn', 'apply.mjs'), at, join(root, 'mac', 'dawn', 'DawnIOSurface.cpp')], { encoding: 'utf8', timeout: 60_000 });
const DECLARE = 'Napi::Value ImportIOSurface(const Napi::CallbackInfo& info);';
const DECLARE_PORT = 'Napi::Value ImportIOSurfaceByPort(const Napi::CallbackInfo& info);';
const SET = 'exports.Set(Napi::String::New(env, "importIOSurface"), Napi::Function::New<ImportIOSurface>(env));';
const SET_PORT = 'exports.Set(Napi::String::New(env, "importIOSurfaceByPort"), Napi::Function::New<ImportIOSurfaceByPort>(env));';
try {
  const fresh = plant('fresh');
  const first = apply(fresh);
  const mod = readFileSync(join(fresh, MODULE), 'utf8');
  const node = join(fresh, 'third_party', 'dawn', 'src', 'dawn', 'node');
  const ns = mod.indexOf('namespace {');
  const init = mod.indexOf('Napi::Object Initialize');
  const each = [DECLARE, DECLARE_PORT, SET, SET_PORT].map((t) => count(mod, t));
  line(first.status === 0 && each.every((n) => n === 1) && mod.indexOf(DECLARE) < ns && mod.indexOf(DECLARE_PORT) < ns && mod.indexOf(SET) > mod.indexOf(CREATE) && mod.indexOf(SET_PORT) > mod.indexOf(CREATE) && mod.indexOf(SET) < mod.indexOf('return exports;') && mod.indexOf(SET_PORT) < mod.indexOf('return exports;') && init > ns,
    'a fresh tree: both functions are declared once before the anonymous namespace and set once on the exports, after `create`', `status ${first.status}, counts ${each.join(' ')}${first.status ? ` ${first.stderr.trim().split('\n').pop()}` : ''}`);
  const sameHeader = first.status === 0 && readFileSync(join(node, 'CGSurfacePorts.h'), 'utf8') === text('mac', 'Sources', 'CGSurfacePorts', 'include', 'CGSurfacePorts.h');
  const sameCpp = first.status === 0 && readFileSync(join(node, 'DawnIOSurface.cpp'), 'utf8') === text('mac', 'dawn', 'DawnIOSurface.cpp');
  const cmake = first.status === 0 ? readFileSync(join(node, 'CMakeLists.txt'), 'utf8') : '';
  line(sameHeader && sameCpp && count(cmake, '"DawnIOSurface.cpp"') === 1 && count(cmake, '-framework IOSurface') === 1, 'the header and the .cpp arrive beside Module.cpp byte for byte, and the target lists the .cpp once', `header ${sameHeader}, cpp ${sameCpp}`);
  const after = snapshot(fresh);
  const second = apply(fresh);
  line(second.status === 0 && snapshot(fresh) === after && after !== snapshot(plant('untouched')), 'a second run changes no byte of the tree (and the first changed some)', `status ${second.status}`);

  // The tree as the script left it before this item: the first run's, less the header and the two
  // texts 13-native-6a-1 adds. The owner's Mac keeps such a tree between builds (mac/dawn/build.sh).
  const older = join(scratch, 'older');
  cpSync(fresh, older, { recursive: true });
  rmSync(join(older, 'third_party', 'dawn', 'src', 'dawn', 'node', 'CGSurfacePorts.h'));
  const cut = mod.split('\n').filter((l) => !l.includes('ImportIOSurfaceByPort') && !l.includes('13-native-6a-1')).join('\n');
  writeFileSync(join(older, MODULE), cut);
  const cutOk = count(cut, DECLARE) === 1 && count(cut, SET) === 1 && !cut.includes('ByPort') && cut !== mod;
  const third = apply(older);
  const olderMod = readFileSync(join(older, MODULE), 'utf8');
  const eachOlder = [DECLARE, DECLARE_PORT, SET, SET_PORT].map((t) => count(olderMod, t));
  line(cutOk && third.status === 0 && eachOlder.every((n) => n === 1) && olderMod.indexOf(DECLARE_PORT) < olderMod.indexOf('namespace {') && readdirSync(join(older, 'third_party', 'dawn', 'src', 'dawn', 'node')).includes('CGSurfacePorts.h'),
    'a tree patched before this item gains the port function once and keeps the old one once (no second copy of either)', `status ${third.status}, counts ${eachOlder.join(' ')}`);

  const broken = plant('broken', (t) => ({ ...t, [MODULE]: t[MODULE].replace(CREATE, '    exports.Set(Napi::String::New(env, "make"), Napi::Function::New<CreateGPU>(env));') }));
  const fourth = apply(broken);
  line(fourth.status !== 0 && fourth.status !== null && /Module\.cpp: .*not found/.test(fourth.stderr) && !readFileSync(join(broken, MODULE), 'utf8').includes(SET_PORT),
    'control: a Module.cpp without the line the edit hangs on ends the script non-zero, naming the file', `status ${fourth.status}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

// ---- bars ------------------------------------------------------------------------------------
{
  const good = { ok: true, spawned: true, child: 0, asks: 2, gives: 1, strangers: 0, drawn: true, local: true };
  const say = (o) => `${JSON.stringify({ surfacePorts: o })}\n`;
  const pass = surfacePortsBars(0, say(good));
  line(pass.ok === true && pass.detail === 'child 0, asks 2, gives 1, strangers 0', 'the reader passes the line a working hand-over prints', pass.detail);
  const noisy = surfacePortsBars(0, `2026-12-25 ChromaGlassNative[1] some framework's word\n${say(good)}`);
  line(noisy.ok === true, 'another line on stdout beside it does not hide it');
  const wrongs = [
    ['one ask (the refusal was never tried)', 0, say({ ...good, asks: 1 }), /1 asks/],
    ['no surface handed', 0, say({ ...good, gives: 0 }), /0 surfaces were handed/],
    ['both surfaces handed (the one the app held back too)', 0, say({ ...good, gives: 2 }), /2 surfaces were handed/],
    ['an ask from a process that was not the child', 0, say({ ...good, strangers: 1 }), /1 asks came from a process that was not the child/],
    ['the child found the surface by number', 0, say({ ...good, child: 1 }), /found by its number/],
    ['the picture did not come through', 0, say({ ...good, child: 8 }), /does not carry the picture/],
    ['the line says ok and the run ended 1', 1, say(good), /the run ended 1/],
    ['the run ended 0 and the line says not ok', 0, say({ ...good, ok: false }), /did not call itself ok/],
    ['the name could not be checked in', 1, say({ ok: false, why: 'the name could not be checked in', kernel: 1100 }), /could not be checked in \(kernel 1100\)/],
    ['nothing printed, ended 0 (a door with no body)', 0, '', /0 surfacePorts lines/],
    ['the line twice', 0, say(good) + say(good), /2 surfacePorts lines/],
    ['a line that is not JSON', 0, '{"surfacePorts":{"ok":true,\n', /not JSON/],
    ['the second process never started', 0, say({ ...good, spawned: false }), /was not started/],
  ];
  const held = wrongs.map(([what, status, stdout, why]) => { const r = surfacePortsBars(status, stdout); return [what, r.ok === false && why.test(r.detail), r.detail]; });
  const missed = held.filter(([, ok]) => !ok);
  line(missed.length === 0, `the reader fails each of ${wrongs.length} wrong answers by its own number`, missed.length ? missed.map(([w, , d]) => `${w}: ${d}`).join(' || ') : `${held.length} of ${wrongs.length}`);
  line(childWords(1 | 8 | 64) === 'the child ended 73: the surface that is not global was found by its number; the surface that came by port does not carry the picture drawn into it; the control, a global surface, was not found by its number' && /does not know/.test(childWords(256)) && childWords(0) === 'the child ended 0',
    'a child status is said bit by bit, and a bit the reader does not know is said too', childWords(73).slice(0, 60));
}

console.log(failed ? `${failed} FAILED` : 'surfaceports: all ok');
process.exit(failed ? 1 : 0);
