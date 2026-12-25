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
 * word would break without a compile error. Every file read as text is read as code alone,
 * its comments taken out (`code`, with a made answer of its own): a sentence left in a comment
 * beside the line it once described satisfied the first draft of half these lines.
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
 *   wired     the host calls the route and nothing else: neither import's name is left in the
 *             code of scripts/dawnplate-host.mjs, called or reached by a quoted name, the
 *             import inside `openSurfaces` is `route.open` with
 *             the same five arguments, and the classic `ready` says `by`. The film module
 *             reaches the import's name once, to ask whether this dawn.node has one at all,
 *             and calls neither. The control is the route's own file, in which the same
 *             reading does find both calls, so the pattern is one that can see a call.
 *   film      `makeFilmSurfaces` run for real over the same stand-in dawn.node (13-native-6a-1b;
 *             until it, a film's frames went by number whatever the app said, so they had to
 *             stay global). A frame named with no service is imported by number, with a service
 *             by port on that name and never by number, once however often it is drawn, and in
 *             the format its blit reads. A service and a dawn.node with no port import leaves
 *             the frame undrawn with the reason in `lastError`: neither the number nor the
 *             cloud's made-up surface stands in for it.
 *   swift     the app's side, as text, over every `DawnPlate*.swift` joined (the file is being
 *             split, 13-native-6b-22c): the name's variable in PlateSurfacePorts.swift is the
 *             one the helper reads, and its init returns nil before serving a name unless the
 *             word is `1`; the plate's surfaces are global exactly when there is no port
 *             service (`kIOSurfaceIsGlobal: ports == nil`), never a bare `true`, and every
 *             film buffer's surface is `PlateSurfacePorts.filmSurface`, the one other place in
 *             the app the flag is written, global unless the word was given and no name failed;
 *             the plate's surfaces are made before its film, whose kind they settle; the plate's one
 *             answer to an ask is the pid guard and then the lookup, nothing between; and each
 *             place the child's environment is set tells it the name on the next line, so no
 *             launch path (packed or from the repository) gets surfaces it cannot find. This
 *             is the app's own answer held as text and no more: nothing automated runs it
 *             (the Mac job's two-process run answers with the check's own block), and the
 *             first run of it is the owner's Mac's (docs/plan/needs/13-native-6a-1-ports-mbp.md).
 *   c         the three message ids in CGSurfacePorts.h are three different numbers; the
 *             child's status bits in CGSurfacePorts.c are the ones macpack-ports.mjs names;
 *             DawnIOSurface.cpp asks for the header's client alone (the server half needs
 *             libbsm and dispatch, which Dawn's target does not link) before including it, and
 *             defines both functions apply.mjs declares, the port one asking the service and
 *             the other the number, not the two swapped. The second process of the Mac job's
 *             check looks both surfaces up by number with the sense each must have and raises
 *             each bit the reader names once: a bit nothing raises is a line that cannot go red.
 *   apply     mac/dawn/apply.mjs, run for real on a made copy of the five files it edits. On a
 *             fresh tree both functions are declared before the anonymous namespace and set on
 *             the exports once each, and the header and the .cpp arrive byte for byte. Run a
 *             second time it changes nothing. On a tree as the script left it before this item
 *             (the owner's Mac has one in its build folder) it adds only what is new and lands
 *             on the same bytes as the fresh run. The control is a tree whose Module.cpp lost
 *             the line the edit hangs on: the script ends non-zero and names the file, rather
 *             than building a dawn.node without the function.
 *   bars      `surfacePortsBars`, the reader of the packed app's one line, fed made answers:
 *             the good line passes, and each made wrong answer fails by its own number (so a
 *             door that printed nothing and ended 0 is red, not green, and so is a good line
 *             from a run its clock ended). The reader's one use, in scripts/macpack.mjs, is
 *             held as code: that file runs on the Mac job alone.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SURFACE_SERVICE, surfaceRoute, surfaceWord } from './dawnplate-surfaces.mjs';
import { makeFilmSurfaces } from './dawnplate-film.mjs';
import { CHILD_BITS, childWords, surfacePortsBars } from './macpack-ports.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const text = (...p) => readFileSync(join(root, ...p), 'utf8');
const count = (hay, needle) => hay.split(needle).length - 1;

// A source's code alone: `//` to the end of its line and `/* */` taken out (nested, as Swift
// allows; none of the C read here opens one inside another), quoted text kept whole, so the
// `//` of an address in a string is not a comment. Every bar below that reads a file as text
// reads it through this. The first draft did not, and one skeptic read of it planted thirteen
// faults that all stayed green: the pid guard deleted with its sentence left in a comment,
// `|| true` after it, the global flag back to `true` beside a commented `ports == nil`. A
// quote left open ends at its line (a regular expression's lone `"` costs that line, no more).
const code = (source) => {
  let out = '';
  let depth = 0;
  let quote = '';
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    const two = source.slice(i, i + 2);
    if (depth > 0) {
      if (two === '/*') { depth++; i++; } else if (two === '*/') { depth--; i++; } else if (c === '\n') out += c;
    } else if (quote) {
      out += c;
      if (c === '\\') out += source[++i] ?? '';
      else if (c === quote || (c === '\n' && quote !== '`')) quote = '';
    } else if (two === '//') {
      while (i + 1 < source.length && source[i + 1] !== '\n') i++;
    } else if (two === '/*') {
      depth = 1;
      i++;
    } else {
      if (c === '"' || c === "'" || c === '`') quote = c;
      out += c;
    }
  }
  return out;
};

let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };

// ---- code ------------------------------------------------------------------------------------
{
  const made = 'a = 1; // b = 2;\nc = "http://d // e"; /* f = 3;\n /* g */ h = 4; */ i = 5;\nj = \'k\\\' // l\'; // m\n';
  const want = 'a = 1; \nc = "http://d // e"; \n i = 5;\nj = \'k\\\' // l\'; \n';
  line(code(made) === want, 'the reader of code alone drops both kinds of comment, a nested one too, and keeps a `//` inside quotes', JSON.stringify(code(made)));
}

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
  // Code alone: the host's comments name `importIOSurface` as history, and may.
  const host = code(text('scripts', 'dawnplate-host.mjs'));
  const film = code(text('scripts', 'dawnplate-film.mjs'));
  const way = code(text('scripts', 'dawnplate-surfaces.mjs'));
  // Any spelling of either import, called or reached by a quoted name (`dawn['importIOSurface']`).
  const CALL = /importIOSurface(ByPort)?/g;
  const inHost = (host.match(CALL) ?? []).length;
  const inFilm = (film.match(CALL) ?? []).length;
  const CALLED = /dawn\.importIOSurface(ByPort)?\(/g;
  const inRoute = (way.match(CALLED) ?? []).length;
  line(inHost === 0 && inFilm === 1 && count(film, "typeof dawn.importIOSurface === 'function'") === 1 && (film.match(CALLED) ?? []).length === 0 && inRoute === 2 && count(film, "surfaceRoute(dawn, env).open(device, id, width, height, 'bgra8unorm')") === 1,
    'neither the host nor the film module imports a surface itself (the route\'s own file is the control the pattern finds)', `host ${inHost}, film ${inFilm} (the question whether there is an import), route ${inRoute} calls`);
  // The runs below hand the film module an environment of their own, so what the host hands it
  // is read here: any argument after `dawn` could send a private film's frames by number.
  line(count(host, 'makeFilmSurfaces(') === 1 && count(host, 'const film = makeFilmSurfaces(dawn);') === 1, 'the host opens a film on the environment the app gave it, with nothing put in its place');
  // The function's own text: from its name to the next line that begins a function at the left edge.
  const open = host.slice(host.indexOf('async function openSurfaces('));
  const body = open.slice(0, open.slice(1).search(/\n(async )?function /) + 1);
  line(host.includes("import { surfaceRoute, surfaceWord } from './dawnplate-surfaces.mjs';") && count(body, 'const route = surfaceRoute(dawn);') === 1 && count(body, 'route.open(device, id, width, height, format)') === 1 && count(body, 'console.error(surfaceWord(route, ids.length))') === 1,
    'openSurfaces takes the route once, opens each surface through it with the same five arguments, and says which way on stderr', `${body.length} bytes read`);
  line(/say\(\{ ready: \{[^\n]*\bby: surfaceRoute\(dawn\)\.by \} \}\)/.test(host), 'the classic lane\'s ready says how its surfaces came (`by`)');
}

// ---- film ------------------------------------------------------------------------------------
{
  const FRAME = { kind: 'surface', id: 91, width: 1280, height: 720 };
  const run = (has, env) => {
    const calls = [];
    // Dawn's access to a shared surface, begun and ended round every draw: `true` is that the
    // surface already holds a picture (a film's always does), or Dawn clears it first.
    const access = [];
    const dawn = {};
    for (const name of has) dawn[name] = (...args) => { calls.push([name, ...args]); return { texture: { destroy() {} }, begin: (held) => { access.push(`begin ${held}`); return true; }, end: () => { access.push('end'); } }; };
    const film = makeFilmSurfaces(dawn, () => 0, env);
    // Named and opened three times over, as a pool's buffer that comes round again is.
    const opens = [0, 1, 2].map(() => {
      const shot = film.opener(FRAME)?.open(DEVICE) ?? null;
      shot?.begin();
      shot?.drew?.(true);
      shot?.end();
      return !!shot;
    });
    return { calls, opens, access: access.join(), counts: film.report() };
  };
  const both = ['importIOSurface', 'importIOSurfaceByPort'];
  const id = run(both, {});
  line(JSON.stringify(id.calls) === JSON.stringify([['importIOSurface', DEVICE, 91, 1280, 720, 'bgra8unorm']]) && id.opens.every(Boolean), 'no service named: a film\'s frame is imported by number, once for three showings', JSON.stringify(id.calls));
  const port = run(both, { [SURFACE_SERVICE]: NAME });
  line(JSON.stringify(port.calls) === JSON.stringify([['importIOSurfaceByPort', DEVICE, NAME, 91, 1280, 720, 'bgra8unorm']]) && port.opens.every(Boolean), 'a service named: a film\'s frame is asked for by port on that name, and never by number', JSON.stringify(port.calls));
  const THRICE = Array(3).fill('begin true,end').join();
  line(id.access === THRICE && port.access === THRICE, 'on either road each showing begins Dawn\'s access to the surface as one already drawn, and ends it', port.access);
  const old = ['importIOSurface', null].map((name) => run(name ? [name] : [], { [SURFACE_SERVICE]: NAME }));
  line(old.every((r) => r.calls.length === 0 && r.opens.every((o) => !o) && /importIOSurfaceByPort/.test(r.counts.lastError ?? '')), 'a service named and a dawn.node with no port import: the frame is not drawn, the reason is kept, and nothing is looked up by number', old[0].counts.lastError?.slice(0, 80));
}

// ---- swift -----------------------------------------------------------------------------------
{
  const dir = join(root, 'mac', 'Sources', 'ChromaGlassNative');
  const files = readdirSync(dir).filter((f) => /^DawnPlate.*\.swift$/.test(f)).sort();
  const plate = code(files.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n'));
  const ports = code(text('mac', 'Sources', 'ChromaGlassNative', 'PlateSurfacePorts.swift'));
  const key = /static let key = "([^"]+)"/.exec(ports)?.[1];
  line(key === SURFACE_SERVICE, 'the variable the app names its service in is the one the helper reads', `${key} / ${SURFACE_SERVICE}`);
  // The whole guard, as code, and the word it reads: a failable init that returns nil before
  // any name is made is what "the default path makes none" means.
  const word = /static let word = "([^"]+)"/.exec(ports)?.[1];
  const guarded = ports.indexOf('guard environment[Self.word] == "1" else { return nil }');
  const named = ports.search(/CGSurfacePortsServe\(/);
  line(word === 'CG_SURFACE_PORTS' && count(ports, 'guard environment[Self.word] == "1" else { return nil }') === 1 && /\binit\?\(/.test(ports) && guarded > ports.search(/\binit\?\(/) && named > guarded,
    'the service exists only when the app is run with CG_SURFACE_PORTS=1: the init returns nil on any other word, before it serves a name', `word ${word}, guard at ${guarded}, serve at ${named}`);
  const globals = plate.match(/kIOSurfaceIsGlobal[^\n]*/g) ?? [];
  line(globals.length >= 1 && globals.every((g) => /^kIOSurfaceIsGlobal: ports == nil,/.test(g)), 'the plate\'s surfaces are global exactly when there is no port service, in every DawnPlate file', `${files.length} files, ${globals.length} uses: ${globals.join(' | ').slice(0, 120)}`);
  // Every other file of the app: the flag is written once, in PlateSurfacePorts, and each film
  // buffer's surface properties are that value.
  const others = readdirSync(dir).filter((f) => f.endsWith('.swift') && !/^DawnPlate/.test(f)).sort();
  const flagged = others.flatMap((f) => (code(readFileSync(join(dir, f), 'utf8')).match(/kIOSurfaceIsGlobal/g) ?? []).map(() => f));
  // Per entry and by any spelling of the key, not per file: one right entry does not pass a
  // second dictionary beside it.
  const RULED = 'kCVPixelBufferIOSurfacePropertiesKey as String: PlateSurfacePorts.filmSurface,';
  const asked = others.concat(files).filter((f) => /^(Film|Dawn)/.test(f)).flatMap((f) => (code(readFileSync(join(dir, f), 'utf8')).match(/kCVPixelBufferIOSurfacePropertiesKey[^\n]*/g) ?? []).map((m) => [f, m]));
  line(flagged.join() === 'PlateSurfacePorts.swift' && ['FilmCapture.swift', 'FilmFrames.swift', 'FilmStep.swift'].every((f) => asked.some(([g]) => g === f)) && asked.every(([, m]) => m === RULED),
    'every film buffer the helper opens takes its surface\'s kind from the one place that knows the road', `flag in ${flagged.join()}; ${asked.filter(([, m]) => m === RULED).length} of ${asked.length} entries, in ${asked.map(([f]) => f).join()}`);
  line(count(ports, 'private static let asked = ProcessInfo.processInfo.environment[word] == "1"') === 1 && count(ports, 'return !asked || failed') === 1 && count(ports, 'Self.failed = true') === 1 && /\}, &kernel\) else \{\s*Self\.lock\.lock\(\)\s*Self\.failed = true\s*Self\.lock\.unlock\(\)/.test(ports) && count(ports, 'failed = false') === 1
    && count(ports, 'static var filmSurface: [String: Any] { filmByNumber ? [kIOSurfaceIsGlobal as String: true] : [:] }') === 1,
    'a film\'s surface is private only when the word was given and no plate\'s name failed to check in');
  // The plate asks for its surfaces from the main thread's own work, and a busy main thread must
  // not hold the answer to the helper: the name is served from a queue of its own.
  line(count(ports, 'CGSurfacePortsServe(') === 1 && count(ports, 'CGSurfacePortsServe(name, DispatchQueue(label: ') === 1, 'the name is answered from its own queue, not the main thread\'s');
  // A capture card's pool outlives the plate that settled the road, so it is made again when the
  // road changes, and only then: made on every frame it would drop frames already named.
  const capture = code(text('mac', 'Sources', 'ChromaGlassNative', 'FilmCapture.swift'));
  line(count(capture, 'if pool == nil || poolSize != (w, h) || poolByNumber != byNumber {') === 1 && count(capture, 'poolByNumber = byNumber\n') === 1, 'a capture\'s pool is made again when the road its frames take changes, and remembers the road it was made for');
  const surfacesFirst = plate.search(/guard makeSurfaces\(width: options\.size/);
  const filmThen = plate.search(/film = FilmFrames\(url: url\)/);
  line(surfacesFirst >= 0 && filmThen > surfacesFirst, 'the plate\'s surfaces are made, and its service with them, before the film whose kind that settles', `${surfacesFirst} < ${filmThen}`);
  const sets = plate.match(/child\.environment = [^\n]*\n[^\n]*/g) ?? [];
  const told = sets.filter((s) => /\n\s*child\.environment\?\[PlateSurfacePorts\.key\] = ports\?\.name\s*$/.test(s)).length;
  line(sets.length >= 1 && told === sets.length && count(plate, 'child.environment?[PlateSurfacePorts.key] = ports?.name') === sets.length, 'every place the helper\'s environment is set tells it the service\'s name on the next line', `${told} of ${sets.length}`);
  // The closure whole, as code: nothing between the guard and the lookup, nothing after `else`
  // but the refusal, so neither `|| true` nor an early `return IOSurfaceLookup(id)` fits.
  const answer = /PlateSurfacePorts \{ \[child\] id, pid in\s*guard pid == child\.processIdentifier else \{ return nil \}\s*return IOSurfaceLookup\(id\)\s*\}/g;
  const answers = (plate.match(answer) ?? []).length;
  line(answers === 1 && count(plate, 'PlateSurfacePorts {') === 1 && count(plate, 'PlateSurfacePorts(') === 0, 'the app hands a surface only to the process it started: the one answer the plate gives is the pid guard, then the lookup', `${answers} such answer, ${count(plate, 'PlateSurfacePorts {') + count(plate, 'PlateSurfacePorts(')} made`);
}

// ---- c ---------------------------------------------------------------------------------------
{
  const header = text('mac', 'Sources', 'CGSurfacePorts', 'include', 'CGSurfacePorts.h');
  const source = code(text('mac', 'Sources', 'CGSurfacePorts', 'CGSurfacePorts.c'));
  const cpp = code(text('mac', 'dawn', 'DawnIOSurface.cpp'));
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
  // Each export's whole body, and which lookup sits on which side of `byPort`: the two names
  // swapped (the port function importing by number) is a build that passes every other line.
  const byNumber = /^Napi::Value ImportIOSurface\(const Napi::CallbackInfo& info\) \{\n\s*return Import\(info, false\);\n\}$/m.test(cpp);
  const byPort = /^Napi::Value ImportIOSurfaceByPort\(const Napi::CallbackInfo& info\) \{\n\s*return Import\(info, true\);\n\}$/m.test(cpp);
  const fork = cpp.indexOf('    if (byPort) {\n');
  const other = cpp.indexOf('    } else {\n', fork);
  const asked = cpp.indexOf('surface = CGSurfacePortsLookup(service.c_str(), id, ');
  const looked = cpp.indexOf('surface = IOSurfaceLookup(id);');
  line(byNumber && byPort && count(cpp, 'CGSurfacePortsLookup(') === 1 && count(cpp, 'IOSurfaceLookup(') === 1 && fork >= 0 && fork < asked && asked < other && other < looked,
    'DawnIOSurface.cpp defines both functions apply.mjs declares: the port one asks the service and never the number, the other the number', `by number ${byNumber}, by port ${byPort}; fork ${fork} < ask ${asked} < else ${other} < lookup ${looked}`);
  // The asker's side of the two-process check, as code: the two lookups by number with the
  // sense each must have (found is the fault for the surface that is not global, not found
  // for the control), and a place that raises each bit the reader names. A bit nothing raises
  // is a line of the Mac job that cannot go red.
  const from = source.indexOf('int CGSurfacePortsCheckChild(const char *service');
  const child = from < 0 ? '' : source.slice(from, source.indexOf('\n}\n', from));
  const hidden = /IOSurfaceRef byID = IOSurfaceLookup\(surfaceID\);\s*if \(byID != NULL\) \{\s*faults \|= CHILD_FOUND_BY_ID;/.test(child);
  const control = /IOSurfaceRef control = IOSurfaceLookup\(globalID\);\s*if \(control == NULL\) \{\s*faults \|= CHILD_CONTROL_NOT_FOUND;/.test(child);
  const raised = Object.keys(CHILD_BITS).filter((k) => k !== 'CHILD_USAGE').map((k) => [k, count(child, `faults |= ${k};`)]);
  const made = /CFDictionarySetValue\(props, kIOSurfaceIsGlobal, global \? kCFBooleanTrue : kCFBooleanFalse\);/.test(source) && /IOSurfaceRef surface = CheckSurface\(0\);\s*IOSurfaceRef control = CheckSurface\(1\);/.test(source);
  line(hidden && control && raised.length === 7 && raised.every(([, n]) => n === 1) && /^\s*alarm\(30\);$/m.test(child) && made,
    'the check\'s second process looks both surfaces up by number with the right sense, raises each of its seven bits once, and cannot wait for ever; the first makes one surface with the flag false and the control with it true',
    `hidden ${hidden}, control ${control}, made ${made}, raised ${raised.filter(([, n]) => n !== 1).map(([k, n]) => `${k} x${n}`).join(' ') || 'each once'}`);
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
  // The declaration went in with an empty line after it, so that line goes with it: without that
  // the tree here is not one the old script ever left, and the bytes below differ by that line.
  const lines = mod.split('\n');
  const cut = lines.filter((l, i) => !l.includes('ImportIOSurfaceByPort') && !l.includes('13-native-6a-1') && !(l === '' && (lines[i - 1] ?? '').startsWith(DECLARE_PORT))).join('\n');
  writeFileSync(join(older, MODULE), cut);
  const cutOk = count(cut, DECLARE) === 1 && count(cut, SET) === 1 && !cut.includes('ByPort') && cut !== mod;
  const third = apply(older);
  const sameBytes = snapshot(older) === after;
  const olderMod = readFileSync(join(older, MODULE), 'utf8');
  const eachOlder = [DECLARE, DECLARE_PORT, SET, SET_PORT].map((t) => count(olderMod, t));
  line(cutOk && third.status === 0 && eachOlder.every((n) => n === 1) && olderMod.indexOf(DECLARE_PORT) < olderMod.indexOf('namespace {') && readdirSync(join(older, 'third_party', 'dawn', 'src', 'dawn', 'node')).includes('CGSurfacePorts.h') && sameBytes,
    'a tree patched before this item gains the port function once, keeps the old one once, and ends byte for byte where a fresh tree does', `status ${third.status}, counts ${eachOlder.join(' ')}, same bytes ${sameBytes}`);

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
    ['two surfaces handed (the number the app never made was answered too)', 0, say({ ...good, gives: 2 }), /2 surfaces were handed/],
    ['the second process\'s picture is not in the first\'s surface', 0, say({ ...good, drawn: false }), /the picture the second process drew is not in the surface/],
    ['the first process cannot find its own surface by number', 0, say({ ...good, local: false }), /could not find it by number/],
    ['the run was ended by its clock (no status) though the line says ok', null, say(good), /the run ended null/],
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
  // The reader is only as good as its use. macpack.mjs runs on the Mac job alone, so its one
  // use is held here as code: the door's word, the verdict taken from the status and stdout of
  // that run, and the line's pass being the verdict's and nothing else's.
  const pack = code(text('scripts', 'macpack.mjs'));
  line(count(pack, "import { PORTS_LINE, surfacePortsBars } from './macpack-ports.mjs';") === 1 && count(pack, "'MacOS', 'ChromaGlassNative'), ['--surface-ports-check'], { encoding: 'utf8', timeout: 60_000 });") === 1
    && count(pack, 'const handed = surfacePortsBars(ports.status, ports.stdout);') === 1 && count(pack, 'check(PORTS_LINE, handed.ok, ') === 1 && count(pack, 'PORTS_LINE') === 2 && count(pack, 'surfacePortsBars') === 2,
    'macpack.mjs runs the door once and its line passes on the reader\'s verdict of that run, nothing else');
  line(childWords(1 | 8 | 64) === 'the child ended 73: the surface that is not global was found by its number; the surface that came by port does not carry the picture drawn into it; the control, a global surface, was not found by its number' && /does not know/.test(childWords(256)) && childWords(0) === 'the child ended 0',
    'a child status is said bit by bit, and a bit the reader does not know is said too', childWords(73).slice(0, 60));
}

console.log(failed ? `${failed} FAILED` : 'surfaceports: all ok');
process.exit(failed ? 1 : 0);
