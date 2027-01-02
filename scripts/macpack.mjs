#!/usr/bin/env node
// Packs the native Mac app (mac/, PLAN.md 13-native-4 and 13-native-4a) as it ships:
// "ChromaGlass Native.app", a .dmg to download, a .zip that Sparkle updates from, and
// the appcast that tells installed copies it is out. Then `--check` proves the packed
// app is what it should be. A Mac only (Swift, codesign, hdiutil).
//
//   node scripts/macpack.mjs [--version 1.3.2400] [--out mac/release]
//                            [--identity "Developer ID Application: …"] [--notarize]
//                            [--dawn-node <path to mac/dawn/build.sh's dawn.node>]
//                            [--ndi-dir <desktop/vendor/ndi, desktop/fetch-ndi.mjs's folder>]
//   node scripts/macpack.mjs --check "mac/release/ChromaGlass Native.app" [--version …]
//
// Why a script and not an Xcode project: the app is a Swift package (mac/Package.swift),
// built and checked from the command line on the owner's Macs and in CI, and an Xcode
// project would be a second description of the same targets that drifts. What Xcode
// would add (the bundle's layout, the Info.plist, signing inside-out) is a page of
// steps, written down here where `--check` can hold each one.
//
// What goes inside, and why each:
//
//   Contents/MacOS/ChromaGlassNative   the release build (`swift build -c release`). A
//       release build is packed wherever it runs (Launch.swift: the licence door's
//       rule) and has no `--check-eval` door: that flag is read only under `#if DEBUG`,
//       so its words are not in the binary at all, which `--check` reads.
//       Signed with mac/packaging/app.entitlements: the microphone and a camera, the two the
//       show asks the person for, and no JIT (the web engine compiles JavaScript in its own
//       WebContent process, not in the app; the system's sound needs only its sentence).
//   Contents/Info.plist                the source's Info.plist (its usage sentences,
//       which macOS reads before it asks for the microphone, a camera, the system's
//       sound or the local network) with the shipping bundle id `art.chromaglass.native`
//       in place of the debug `.dev` one, the version, and Sparkle's keys. Its own bundle
//       id, not the Electron app's `app.chromaglass.desktop`, so both apps sit on one Mac
//       until Gate A's hand-over (PLAN 13-native-handover) gives this one that identity.
//   Contents/Frameworks/Sparkle.framework   Sparkle (a pinned release, its checksum
//       checked), without its XPC services: those are for sandboxed apps, and this app
//       is not sandboxed (the vendor's own guide says a non-sandboxed app may remove
//       them, and Gate A row 4 asks for it). Everything left is signed inside-out.
//   Contents/Resources/node            Node, for the show server and the stream's helper
//       (13-native-node): the official build (a pinned version, its checksum checked
//       against nodejs.org's list), signed with the hardened runtime and only the two
//       entitlements V8 needs to compile JavaScript, never the ones that let a loader
//       variable or an unsigned library in (mac/packaging/node.entitlements; PLAN
//       13-native-4a, from the review of the licence door).
//       The entitlement files carry no comments: macOS's own reader of them (AMFI) is
//       stricter than XML, and refused a comment holding a double hyphen; what each file
//       grants and why is written here and in mac/README.md instead.
//   Contents/Resources/server, dist, desktop, node_modules/ws, package.json
//       the show server (the same file list the Electron app packs, read from
//       desktop/electron-builder.config.cjs so there is one list), the site as built
//       (the release job builds it as the Electron app's: VITE_MAC_APP and the rest),
//       the stream's RTMP client beside the server where LiveHost.swift looks, the one
//       package the server imports, and a package.json saying these are ES modules.
//       Frozen inside the app: a deploy of the website cannot change a show.
//   Contents/Resources/dawnplate/      the plate drawn by Metal (View → Plate Drawn by Metal,
//       PLAN 13-native-6b-14d): the Dawn helper (scripts/dawnplate-host.mjs and its film
//       module), the engine bundled for Node (plate.mjs, every import inlined), staged by
//       scripts/dawnplate-pack.mjs exactly as `npm run dawnplate` stages and draws it in the
//       cloud, and dawn.node with the IOSurface import (mac/dawn/build.sh), from
//       `--dawn-node`, CG_DAWN_NODE, or build.sh's own output folder. Packed only when that
//       dawn.node is there, exports importIOSurface, carries the arm64 slice and asks for
//       no newer macOS than the app's own 26.0 (a dawn.node built for the SDK's macOS would
//       not load on an older 26 and the switch would fail on the performer's Mac); otherwise
//       the app packs without it, says so, and the menu item is not offered. Signed by the
//       app's own identity before Node: Node runs with library validation (the hardened
//       runtime, node.entitlements grants no exception), so it loads only a dawn.node of its
//       own team. `--check` loads it on the packed Node and draws with it.
//   Contents/Resources/ndi/            NDI's own library for NDI Out (PLAN 13.3-7b), from
//       `--ndi-dir`, CHROMAGLASS_NDI_DIR or desktop/fetch-ndi.mjs's folder, never from the
//       repository (the SDK's licence lets it ship inside an app, not sit in a public
//       repository). Signed by the app's identity beside dawn.node, for the same library
//       validation; `--check` loads it on the packed Node. Without it the app packs, says
//       so, and NDI Out stays off (scripts/macpack-ndi.mjs).
//   Contents/Resources/*.bundle        SwiftPM's resource bundles (bridge.js, serve.mjs,
//       the ray tracer's shaders), where Bridge.resources and RayRenderer look first.
//
// Signing: with `--identity` (the Developer ID, from the keychain desktop.yml makes for
// the run) every piece is signed with the hardened runtime and a timestamp; without it,
// ad hoc and without the runtime (sign() says why), which is what a pull request's run and a
// hand run on a Mac make. `--notarize`
// sends the app and then the .dmg to Apple's notary service and staples both
// (APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID, the Electron build's names).
//
// The appcast: written when SPARKLE_ED_PRIVATE_KEY is set (only main's release run has
// it, from the `mac-signing` environment). The key reaches Sparkle's `sign_update` on
// its standard input, never its command line, where any process on the runner could
// read it (Gate A row 4). Without the key the build still packs; its feed key is still
// in the app (the public half, mac/packaging/sparkle-public-key.txt), and the release
// job refuses to publish a build with no appcast.
//
// The licence door (PLAN 13-native-4d-2): `--check` opens the packed app with a forged
// Pro key, the key it was signed against and a loader hook in its environment, asks the
// server it started, then runs its binary copied out of the bundle with the network off,
// and holds that neither unlocks anything (scripts/macpack-door.mjs says how and why).

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLATE_HELPER_FILES, stagePlateHelper } from './dawnplate-pack.mjs';
import { forgery, opened, tryDoor, tryLoose } from './macpack-door.mjs';
import { checkNdi, ndiSource, packNdi } from './macpack-ndi.mjs';
import { PORTS_LINE, surfacePortsBars } from './macpack-ports.mjs';
import { askWorkers, WORKERS_LINE } from './macpack-workers.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name) => { const at = argv.indexOf(name); return at >= 0 ? argv[at + 1] : undefined; };
const has = (name) => argv.includes(name);

/** Pinned: what is fetched is what was read. A new version is a pull request that changes both lines. */
export const SPARKLE = { version: '2.10.1', sha256: '1a856d2a9edb8e628de88121d7be04cf0e2167f8641650b78fca00b14244cf27' };
export const NODE = { version: '22.24.0', sha256: 'f9ae3f7a1f6b2824904a30a5c9bb0b9cd9ef0d8fbc1f1c9545adaa5bc8f071b8' };
/** The shipping bundle id: not the Electron app's, so both can be installed (PLAN 13-native-4). */
export const BUNDLE_ID = 'art.chromaglass.native';
export const APP_NAME = 'ChromaGlass Native';
/**
 * Where installed copies read the newest version: a release whose tag never moves, in
 * `chromaglass-releases`, the public repository that holds the finished downloads and
 * nothing else. It is not this repository's own feed because an installed copy asks signed
 * out: the day this repository is private, GitHub answers 404 to it, and an app that can no
 * longer see its feed can never be told where the new one is (19ak-96). Versions up to
 * 1.3.3896 still read `native-feed` here, so the release job keeps writing that one too, and
 * the downloads repository's job copies it over with the .zip's address changed. Not `releases/latest`: that
 * is the Electron app's, which reads its own latest-mac.yml from GitHub's "latest" release
 * (electron-updater asks /releases/latest), and the site links to its .dmg there; a Native
 * release is published with make_latest false so it never takes that place.
 */
export const FEED_TAG = 'native-feed';
export const FEED_URL = `https://github.com/jstevoh/chromaglass-releases/releases/download/${FEED_TAG}/appcast.xml`;
export const DMG = 'ChromaGlass-Native-mac-arm64.dmg';
export const zipName = (v) => `ChromaGlass-Native-${v}.zip`;
export const releaseTag = (v) => `native-v${v}`;

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'], ...opts });
const out = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', ...opts });
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
const du = (path) => Number(out('du', ['-sk', path]).split(/\s/)[0]) * 1024;

/** The public half of the feed's EdDSA key, as committed; empty until the first key is made. */
export function publicKey() {
  if (process.env.SPARKLE_PUBLIC_ED_KEY) return process.env.SPARKLE_PUBLIC_ED_KEY.trim();
  const file = join(root, 'mac', 'packaging', 'sparkle-public-key.txt');
  const line = existsSync(file) ? readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#')) : '';
  return line ?? '';
}

/** The server's files, from the Electron app's own list (one list, never two that drift). */
function serverFiles() {
  const config = createRequire(import.meta.url)(join(root, 'desktop', 'electron-builder.config.cjs'));
  const entry = (config.files ?? []).find((f) => typeof f === 'object' && f.from === '../server');
  if (!entry?.filter?.length) throw new Error('desktop/electron-builder.config.cjs lists no server files');
  return entry.filter;
}

async function fetchChecked(url, file, want) {
  if (existsSync(file) && sha256(file) === want) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  const got = sha256(file);
  if (got !== want) { rmSync(file); throw new Error(`${url} is not the file pinned in scripts/macpack.mjs (sha256 ${got}, wanted ${want})`); }
}

/** Sparkle's framework and tools, and Node's binary, under mac/.build/vendor. */
async function vendor() {
  const dir = join(root, 'mac', '.build', 'vendor');
  mkdirSync(dir, { recursive: true });
  const sparkleTar = join(dir, `Sparkle-${SPARKLE.version}.tar.xz`);
  await fetchChecked(`https://github.com/sparkle-project/Sparkle/releases/download/${SPARKLE.version}/Sparkle-${SPARKLE.version}.tar.xz`, sparkleTar, SPARKLE.sha256);
  const sparkle = join(dir, `sparkle-${SPARKLE.version}`);
  if (!existsSync(join(sparkle, 'Sparkle.framework'))) {
    mkdirSync(sparkle, { recursive: true });
    run('tar', ['-xJf', sparkleTar, '-C', sparkle, './Sparkle.framework', './bin']);
  }
  const nodeTar = join(dir, `node-v${NODE.version}-darwin-arm64.tar.xz`);
  await fetchChecked(`https://nodejs.org/dist/v${NODE.version}/node-v${NODE.version}-darwin-arm64.tar.xz`, nodeTar, NODE.sha256);
  const nodeDir = join(dir, `node-${NODE.version}`);
  if (!existsSync(join(nodeDir, 'node'))) {
    mkdirSync(nodeDir, { recursive: true });
    run('tar', ['-xJf', nodeTar, '-C', nodeDir, '--strip-components', '2', `node-v${NODE.version}-darwin-arm64/bin/node`]);
  }
  return { frameworks: sparkle, sparkleBin: join(sparkle, 'bin'), node: join(nodeDir, 'node') };
}

function setPlist(plist, key, type, value) {
  // -replace adds the key when it is missing and replaces it when it is there.
  run('plutil', ['-replace', key, `-${type}`, String(value), plist]);
}

/**
 * The keychain the run's identity is in (desktop.yml makes one per run): named to codesign
 * rather than added to the user's search list, so a release built on the owner's Mac never
 * touches the keychains the owner's own login uses.
 */
const keychainArgs = () => (process.env.MAC_SIGN_KEYCHAIN ? ['--keychain', process.env.MAC_SIGN_KEYCHAIN] : []);

// Ad hoc packs go without the hardened runtime. Measured on the owner's Mac (2026-12-11):
// an ad hoc app signed with it died in its first second, dyld refusing Sparkle.framework
// for "different Team IDs". The runtime's library validation loads only frameworks from the
// app's own team, and an ad hoc signature has no team. (GitHub's Mac VM let it through, which
// is why the PR run's open line was green.) The runtime is what notarization asks for, so a
// Developer ID pack always has it and the check holds it there.
function sign(path, identity, entitlements) {
  const args = ['--force', '--sign', identity ?? '-'];
  if (identity) args.push('--options', 'runtime', '--timestamp', ...keychainArgs());
  if (entitlements) args.push('--entitlements', entitlements);
  run('codesign', [...args, path]);
}

function notarize(file) {
  const { APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID } = process.env;
  if (!APPLE_ID || !APPLE_APP_SPECIFIC_PASSWORD || !APPLE_TEAM_ID) throw new Error('--notarize needs APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD and APPLE_TEAM_ID');
  // The password goes to notarytool as its value. This first passed `@env:APPLE_APP_SPECIFIC_PASSWORD`
  // to keep it off the command line, but that prefix is altool's, not notarytool's: the first release
  // run on the owner's Mac (run 48938538760, 2026-12-11) was refused "401 Invalid credentials", the
  // literal text having been sent as the password. It is on the command line only for the submit,
  // on the release run's own Mac, as @electron/notarize passes it for the Electron build.
  // A failed run's error names its whole command, so it is replaced by one that does not.
  try {
    run('xcrun', ['notarytool', 'submit', file, '--apple-id', APPLE_ID, '--team-id', APPLE_TEAM_ID, '--password', APPLE_APP_SPECIFIC_PASSWORD, '--wait', '--timeout', '50m']);
  } catch (e) {
    throw new Error(`notarytool submit ${file} failed (exit ${e.status ?? '?'}); its own lines above say why`);
  }
}

// ── The plate drawn by Metal (PLAN 13-native-6b-14d) ──

/** The oldest macOS the app runs on (Info.plist's LSMinimumSystemVersion, the appcast's minimumSystemVersion). */
export const MIN_MACOS = '26.0';
const newerThan = (a, b) => {
  const [x, y] = [a, b].map((v) => String(v).split('.').map(Number));
  for (let i = 0; i < 3; i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d > 0; }
  return false;
};
/** The arm64 slice's minimum macOS, from its LC_BUILD_VERSION (every one, should a file carry more). */
export function minosOf(file) {
  return [...out('otool', ['-arch', 'arm64', '-l', file]).matchAll(/^\s*minos\s+(\S+)/gm)].map((m) => m[1]);
}
/** A line that names no folder on the Mac that packs: this repository's logs are public. */
const quiet = (text, file) => String(text ?? '').split(file).join('dawn.node').split(homedir()).join('~');

/**
 * Which dawn.node to pack: `--dawn-node`, CG_DAWN_NODE, or what mac/dawn/build.sh
 * leaves in its own folder ($CG_DAWN_DIR, ~/cg-scratch/dawn by default; its version is
 * the one scripts/dawnplate.mjs pins). None is no helper, not a failed pack.
 */
function dawnNodeToPack() {
  const given = opt('--dawn-node') ?? process.env.CG_DAWN_NODE;
  if (given) return resolve(given);
  const built = join(process.env.CG_DAWN_DIR ?? join(homedir(), 'cg-scratch', 'dawn'), 'node-webgpu-0.6.2', 'dist', 'darwin-universal', 'dawn.node');
  return existsSync(built) ? built : null;
}

/**
 * Stage the helper into Contents/Resources/dawnplate and put dawn.node beside it, or
 * say why not and pack without it. Every reason not to is a warning, never a failed
 * release: the helper is behind a switch that is off by default, and a build without
 * it is today's app. What is packed, `--check` holds strictly.
 */
async function packPlateHelper(res) {
  const skip = (why) => { console.log(`::warning::The plate drawn by Metal is not packed: ${why}. The app packs without it and does not offer View → Plate Drawn by Metal.`); return null; };
  const file = dawnNodeToPack();
  if (!file) return skip('no dawn.node with the IOSurface import (give --dawn-node, or run mac/dawn/build.sh)');
  if (!existsSync(file)) return skip('the dawn.node named does not exist');
  // The import the app's helper calls on every surface (dawnplate-host.mjs refuses a
  // dawn.node without it): the npm package's own dawn.node draws offscreen but not to the app.
  const load = spawnSync(process.execPath, ['-e', `process.exit(typeof require(${JSON.stringify(file)}).importIOSurface === 'function' ? 0 : 3)`], { encoding: 'utf8', timeout: 60_000 });
  if (load.status !== 0) return skip(load.status === 3 ? 'that dawn.node has no importIOSurface (build it with mac/dawn/build.sh)' : `that dawn.node does not load (${quiet(load.stderr, file).trim().split('\n').pop()})`);
  const archs = out('lipo', ['-archs', file]).trim().split(/\s+/);
  if (!archs.includes('arm64')) return skip(`that dawn.node has no arm64 slice (${archs.join(', ')})`);
  const minos = minosOf(file);
  if (!minos.length || minos.some((m) => newerThan(m, MIN_MACOS))) return skip(`that dawn.node asks for macOS ${minos.join(', ') || '(none read)'}, newer than the app's ${MIN_MACOS}: rebuild it with mac/dawn/build.sh, which sets MACOSX_DEPLOYMENT_TARGET`);
  const dir = join(res, 'dawnplate');
  try {
    await stagePlateHelper(dir);
    // The app runs on Apple silicon only: one slice, as the app's own binary has.
    if (archs.length > 1) run('lipo', [file, '-thin', 'arm64', '-output', join(dir, 'dawn.node')]);
    else cpSync(file, join(dir, 'dawn.node'));
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    return skip(`staging it failed (${quiet(err?.message, file)})`);
  }
  return { dir, minos: minos[0] };
}

async function pack() {
  if (process.platform !== 'darwin') throw new Error('the native app is packed on a Mac');
  const pkgVersion = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const version = opt('--version') ?? pkgVersion;
  const outDir = resolve(opt('--out') ?? join(root, 'mac', 'release'));
  const identity = opt('--identity') ?? null;
  const v = await vendor();
  if (!existsSync(join(root, 'dist', 'index.html'))) throw new Error('no dist/index.html: build the site first (npm run build, with VITE_MAC_APP=1 as the release does)');

  // The release build, with Sparkle on its search path so Updater.swift's `canImport(Sparkle)`
  // is true here and nowhere else, and the framework found inside the app at run time.
  const mac = join(root, 'mac');
  run('swift', ['build', '-c', 'release', '--product', 'ChromaGlassNative',
    '-Xswiftc', '-F', '-Xswiftc', v.frameworks,
    '-Xlinker', '-F', '-Xlinker', v.frameworks, '-Xlinker', '-framework', '-Xlinker', 'Sparkle',
    '-Xlinker', '-rpath', '-Xlinker', '@executable_path/../Frameworks'], { cwd: mac });
  const bin = out('swift', ['build', '-c', 'release', '--show-bin-path'], { cwd: mac }).trim();

  rmSync(outDir, { recursive: true, force: true });
  const app = join(outDir, `${APP_NAME}.app`);
  const contents = join(app, 'Contents');
  const res = join(contents, 'Resources');
  mkdirSync(join(contents, 'MacOS'), { recursive: true });
  mkdirSync(join(contents, 'Frameworks'), { recursive: true });
  mkdirSync(res, { recursive: true });
  cpSync(join(bin, 'ChromaGlassNative'), join(contents, 'MacOS', 'ChromaGlassNative'));
  for (const b of readdirSync(bin).filter((n) => n.endsWith('.bundle'))) cpSync(join(bin, b), join(res, b), { recursive: true });

  const plist = join(contents, 'Info.plist');
  cpSync(join(mac, 'Sources', 'ChromaGlassNative', 'Info.plist'), plist);
  setPlist(plist, 'CFBundleIdentifier', 'string', BUNDLE_ID);
  setPlist(plist, 'CFBundleExecutable', 'string', 'ChromaGlassNative');
  setPlist(plist, 'CFBundleDisplayName', 'string', APP_NAME);
  setPlist(plist, 'CFBundleShortVersionString', 'string', version);
  setPlist(plist, 'CFBundleVersion', 'string', version);
  setPlist(plist, 'CFBundleIconFile', 'string', 'AppIcon');
  setPlist(plist, 'LSApplicationCategoryType', 'string', 'public.app-category.entertainment');
  // Sparkle's keys (Updater.swift and the core's UpdateRules say why each).
  setPlist(plist, 'SUFeedURL', 'string', FEED_URL);
  setPlist(plist, 'SUPublicEDKey', 'string', publicKey());
  setPlist(plist, 'SUEnableAutomaticChecks', 'bool', 'NO');
  setPlist(plist, 'SUVerifyUpdateBeforeExtraction', 'bool', 'YES');
  // The check's key for this build alone (desktop.yml makes the pair and throws the private
  // half away with the runner), as the Electron build's `checkKey`: the packed app opens only
  // on a key, so the check of the built app must open it on one. Nobody holds it after.
  if (process.env.CHROMAGLASS_BUILD_CHECK_KEY) setPlist(plist, 'ChromaGlassCheckKey', 'string', process.env.CHROMAGLASS_BUILD_CHECK_KEY);
  cpSync(join(root, 'mac', 'packaging', 'AppIcon.icns'), join(res, 'AppIcon.icns'));

  // Sparkle, without the XPC services a non-sandboxed app does not use.
  const fw = join(contents, 'Frameworks', 'Sparkle.framework');
  run('ditto', [join(v.frameworks, 'Sparkle.framework'), fw]);
  rmSync(join(fw, 'XPCServices'), { force: true, recursive: true });
  rmSync(join(fw, 'Versions', 'B', 'XPCServices'), { force: true, recursive: true });

  // The show: Node, the server, the site, the stream's client, the server's one package.
  cpSync(v.node, join(res, 'node'));
  mkdirSync(join(res, 'server'));
  for (const f of serverFiles()) cpSync(join(root, 'server', f), join(res, 'server', f));
  cpSync(join(root, 'dist'), join(res, 'dist'), { recursive: true });
  mkdirSync(join(res, 'desktop'));
  for (const f of ['liveSession.js', 'live.js', 'rtmp.js']) cpSync(join(root, 'desktop', f), join(res, 'desktop', f));
  cpSync(join(root, 'node_modules', 'ws'), join(res, 'node_modules', 'ws'), { recursive: true });
  writeFileSync(join(res, 'package.json'), `${JSON.stringify({ name: 'chromaglass-native-resources', private: true, type: 'module' }, null, 2)}\n`);
  const helper = await packPlateHelper(res);
  const ndi = packNdi(res, ndiSource(opt, root));

  // Inside-out: Sparkle's helpers, then the framework, then dawn.node and libndi (before
  // the Node and the app that load them, which is no matter to codesign but is the order
  // of trust), then Node, then the app.
  sign(join(fw, 'Versions', 'B', 'Autoupdate'), identity);
  sign(join(fw, 'Versions', 'B', 'Updater.app'), identity);
  sign(fw, identity);
  if (helper) sign(join(helper.dir, 'dawn.node'), identity);
  if (ndi) sign(join(ndi.dir, 'libndi.dylib'), identity);
  sign(join(res, 'node'), identity, join(mac, 'packaging', 'node.entitlements'));
  sign(app, identity, join(mac, 'packaging', 'app.entitlements'));
  run('codesign', ['--verify', '--deep', '--strict', '--verbose=1', app]);

  const work = mkdtempSync(join(tmpdir(), 'macpack-'));
  if (has('--notarize')) {
    const z = join(work, 'notarize.zip');
    run('ditto', ['-c', '-k', '--keepParent', app, z]);
    notarize(z);
    run('xcrun', ['stapler', 'staple', app]);
  }

  // The download: the app and a link to Applications, as the Electron .dmg has.
  const stage = join(work, 'dmg');
  mkdirSync(stage);
  run('ditto', [app, join(stage, `${APP_NAME}.app`)]);
  symlinkSync('/Applications', join(stage, 'Applications'));
  const dmg = join(outDir, DMG);
  run('hdiutil', ['create', '-volname', APP_NAME, '-srcfolder', stage, '-ov', '-format', 'UDZO', dmg]);
  if (identity) run('codesign', ['--force', '--sign', identity, '--timestamp', ...keychainArgs(), dmg]);
  if (has('--notarize')) { notarize(dmg); run('xcrun', ['stapler', 'staple', dmg]); }

  // The update: Sparkle's preferred archive, made with ditto so the signature survives.
  const zip = join(outDir, zipName(version));
  run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', app, zip]);

  let appcast = null;
  if (process.env.SPARKLE_ED_PRIVATE_KEY) {
    const said = spawnSync(join(v.sparkleBin, 'sign_update'), ['--ed-key-file', '-', zip], { input: process.env.SPARKLE_ED_PRIVATE_KEY, encoding: 'utf8' });
    if (said.status !== 0) throw new Error(`sign_update failed: ${said.stderr}`);
    const signature = /sparkle:edSignature="([^"]+)"/.exec(said.stdout)?.[1];
    if (!signature) throw new Error(`sign_update said nothing usable: ${said.stdout}`);
    appcast = join(outDir, 'appcast.xml');
    writeFileSync(appcast, appcastXml({ version, signature, length: statSync(zip).size, sha: process.env.GITHUB_SHA }));
  }
  rmSync(work, { recursive: true, force: true });

  const summary = {
    version, identity: identity ? 'Developer ID' : 'ad hoc', notarized: has('--notarize'), appcast: !!appcast,
    plateHelper: helper ? { minos: helper.minos } : false,
    ndi: ndi ? { version: ndi.version } : false,
    sizes: { app: du(app), node: statSync(join(res, 'node')).size, site: du(join(res, 'dist')), sparkle: du(fw), ...(helper ? { plateHelper: du(helper.dir) } : {}), ...(ndi ? { ndi: du(ndi.dir) } : {}), dmg: statSync(dmg).size, zip: statSync(zip).size },
  };
  writeFileSync(join(outDir, 'pack.json'), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(`Packed ${APP_NAME} ${version} (${summary.identity}${summary.notarized ? ', notarized' : ''}${appcast ? ', appcast signed' : ', no appcast'}): app ${mb(summary.sizes.app)} (Node ${mb(summary.sizes.node)}, site ${mb(summary.sizes.site)}, Sparkle ${mb(summary.sizes.sparkle)}, ${helper ? `plate by Metal ${mb(summary.sizes.plateHelper)}` : 'no plate by Metal'}, ${ndi ? `NDI Out ${mb(summary.sizes.ndi)}` : 'no NDI Out'}), .dmg ${mb(summary.sizes.dmg)}, .zip ${mb(summary.sizes.zip)}`);
}

/**
 * The feed: one item, the newest version. Sparkle compares sparkle:version, and both versions
 * are the release's. The .zip's address is this repository's: that is where the release job
 * puts it, and where copies that read the feed here fetch it. The downloads repository's copy
 * of this file names its own copy of the .zip (the signature covers the .zip, not this file).
 */
export function appcastXml({ version, signature, length, sha }) {
  const url = `https://github.com/jstevoh/chromaglass/releases/download/${releaseTag(version)}/${zipName(version)}`;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
  <channel>
    <title>ChromaGlass Native</title>
    <item>
      <title>ChromaGlass ${esc(version)}</title>
      <description>${esc(`ChromaGlass ${version} for the Mac (Apple silicon, macOS 26 or newer)${sha ? `, built from ${sha.slice(0, 7)}` : ''}.`)}</description>
      <pubDate>${new Date().toUTCString()}</pubDate>
      <sparkle:version>${esc(version)}</sparkle:version>
      <sparkle:shortVersionString>${esc(version)}</sparkle:shortVersionString>
      <sparkle:minimumSystemVersion>26.0</sparkle:minimumSystemVersion>
      <enclosure url="${esc(url)}" length="${length}" type="application/octet-stream" sparkle:edSignature="${esc(signature)}"/>
    </item>
  </channel>
</rss>
`;
}

// ── --check: the packed app is what it should be ──

async function checkPacked(app) {
  const results = [];
  const check = (name, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
  // A line this run cannot ask (the workers line without an address) is printed, not counted.
  const skip = (name, why) => console.log(`skip  ${name} — ${why}`);
  const contents = join(app, 'Contents');
  const res = join(contents, 'Resources');
  const plist = (key) => { try { return out('plutil', ['-extract', key, 'raw', '-o', '-', join(contents, 'Info.plist')]).trim(); } catch { return null; } };
  const want = opt('--version');

  check('the bundle id is the Native download\'s own, not the Electron app\'s nor the debug build\'s', plist('CFBundleIdentifier') === BUNDLE_ID, plist('CFBundleIdentifier'));
  check('the version is the build\'s, in both of the bundle\'s version keys', plist('CFBundleShortVersionString') && plist('CFBundleShortVersionString') === plist('CFBundleVersion') && (!want || plist('CFBundleVersion') === want), `${plist('CFBundleShortVersionString')} / ${plist('CFBundleVersion')}`);
  check('the feed is the public downloads repository\'s fixed Native feed, over https', plist('SUFeedURL') === FEED_URL, plist('SUFeedURL'));
  const key = plist('SUPublicEDKey') ?? '';
  check('the feed\'s public EdDSA key is in the app (32 bytes)', key.length > 0 && Buffer.from(key, 'base64').length === 32, key ? `${key.slice(0, 6)}…` : 'none: mac/packaging/sparkle-public-key.txt is empty');
  check('Sparkle never looks by itself and never asks to (the app\'s own clock does)', plist('SUEnableAutomaticChecks') === 'false', plist('SUEnableAutomaticChecks'));
  check('every usage sentence the source declares is in the packed Info.plist', ['NSMicrophoneUsageDescription', 'NSCameraUsageDescription', 'NSAudioCaptureUsageDescription', 'NSLocalNetworkUsageDescription'].every((k) => /ChromaGlass/.test(plist(k) ?? '')));
  const fw = join(contents, 'Frameworks', 'Sparkle.framework');
  check('Sparkle is inside, without the XPC services a non-sandboxed app does not use', existsSync(join(fw, 'Versions', 'B', 'Sparkle')) && !existsSync(join(fw, 'Versions', 'B', 'XPCServices')) && !existsSync(join(fw, 'XPCServices')));
  const parts = ['node', 'server/remote-server.js', 'dist/index.html', 'desktop/liveSession.js', 'desktop/live.js', 'desktop/rtmp.js', 'node_modules/ws/package.json', 'package.json', 'ChromaGlassMac_ChromaGlassShellCore.bundle', 'AppIcon.icns'];
  const missing = parts.filter((p) => !existsSync(join(res, p)));
  check('Node, the server, the site, the stream\'s client and the core\'s resources are inside', missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : '');
  const binary = readFileSync(join(contents, 'MacOS', 'ChromaGlassNative'));
  check('the release build has no --check-eval door (its words are not in the binary)', !binary.includes(Buffer.from('--check-eval')) && !binary.includes(Buffer.from('CHROMAGLASS_CHECK_STORAGE')));
  const verify = spawnSync('codesign', ['--verify', '--deep', '--strict', app], { encoding: 'utf8' });
  check('the signature holds, deep and strict', verify.status === 0, verify.stderr.trim());
  const flags = spawnSync('codesign', ['-dv', join(contents, 'MacOS', 'ChromaGlassNative')], { encoding: 'utf8' }).stderr;
  // A team's signature (Developer ID) must carry the hardened runtime; an ad hoc one has no
  // team and is packed without it (sign() says why), and the line says which it read.
  const team = /TeamIdentifier=(\S+)/.exec(flags)?.[1];
  const runtime = /runtime/.test(/flags=[^\n]*/.exec(flags)?.[0] ?? '');
  const signedByTeam = !!team && team !== 'not';
  check('a Developer ID app runs with the hardened runtime (an ad hoc one has no team and goes without)', signedByTeam ? runtime : !runtime, `${signedByTeam ? `team ${team}` : 'ad hoc'}; ${/flags=[^\n]*/.exec(flags)?.[0]}`);
  // The plate's surfaces by mach port (PLAN 13-native-6a-1): the binary plays both ends, and
  // macpack-ports.mjs holds each number of its one line (why it is a door here: that file).
  const ports = spawnSync(join(contents, 'MacOS', 'ChromaGlassNative'), ['--surface-ports-check'], { encoding: 'utf8', timeout: 60_000 });
  const handed = surfacePortsBars(ports.status, ports.stdout);
  check(PORTS_LINE, handed.ok, `${handed.detail}${handed.ok ? '' : ` ${(ports.stderr ?? '').trim().slice(-400)}`}`);
  // The packed-app lines `npm run desktop` holds the Electron app to (PLAN 13-native-4d,
  // Gate A row 6), here on the native app, read off the bundle rather than through a
  // driven window: version, icon, no debugger, entitlements. Network off is the open below.
  //
  // version: the page inside is built calling itself the app's version (13-version, the
  // Electron release whose About box said 1.3.<run> while its page said 1.3.0). Read from
  // the meta tag vite.config.ts writes into the packed dist/index.html, against the
  // bundle's own CFBundleShortVersionString.
  const pageVersion = /<meta name="chromaglass-version" content="([^"]*)"/.exec(readFileSync(join(res, 'dist', 'index.html'), 'utf8'))?.[1] ?? null;
  check('version: the page inside the app is built as the app\'s version', !!pageVersion && pageVersion === plist('CFBundleShortVersionString'), `the app is ${plist('CFBundleShortVersionString')}, its page ${pageVersion ?? 'says no version'}`);
  // icon: the bundle names AppIcon and carries, byte for byte, the Native .icns `npm run brand`
  // drew (mac/packaging/AppIcon.icns, in the magenta palette so it reads apart from the Electron
  // app's blue/teal desktop/resources/icon.icns in the Dock).
  const drawn = readFileSync(join(root, 'mac', 'packaging', 'AppIcon.icns'));
  const electronIcon = readFileSync(join(root, 'desktop', 'resources', 'icon.icns'));
  const shipped = existsSync(join(res, 'AppIcon.icns')) ? readFileSync(join(res, 'AppIcon.icns')) : null;
  check('icon: the app names AppIcon and carries the Native Mac icon npm run brand drew (distinct from Electron)', plist('CFBundleIconFile') === 'AppIcon' && !!shipped && shipped.equals(drawn) && !shipped.equals(electronIcon), `${plist('CFBundleIconFile')}; ${shipped ? `${shipped.length} bytes in the app, ${drawn.length} drawn` : 'no AppIcon.icns'}`);
  // no debugger: a debug build makes its web view inspectable (ShowWindow.swift, under
  // #if DEBUG), which lets Safari's Develop menu attach to the show's page and run anything
  // in it, licence state included. The release build must not even hold the call: its
  // selector is absent from the binary. And the signature grants no get-task-allow, the
  // entitlement that lets a debugger attach to the app itself.
  // codesign must have answered with a plist: an empty answer (codesign missing, the app
  // unsigned) holds no get-task-allow either, and would pass this line on nothing read.
  const appEnt = spawnSync('codesign', ['-d', '--entitlements', '-', '--xml', app], { encoding: 'utf8' }).stdout ?? '';
  check('no debugger: the release build never makes its page inspectable, and grants no debugger the app', appEnt.includes('<plist') && !binary.includes(Buffer.from('setInspectable:')) && !/get-task-allow/.test(appEnt), binary.includes(Buffer.from('setInspectable:')) ? 'setInspectable: is in the binary' : (appEnt.match(/com\.apple\.security\.[a-z.-]+/g)?.join(', ') ?? 'no entitlements'));
  // entitlements: the app's are exactly the two its usage sentences ask for (the microphone
  // and a camera, mac/packaging/app.entitlements), none that lets a loader variable, an
  // unsigned library or unsigned executable memory in, which would undo the hardened runtime.
  const granted = [...new Set(appEnt.match(/com\.apple\.security\.[a-z.-]+/g) ?? [])].sort();
  const declared = [...new Set(readFileSync(join(root, 'mac', 'packaging', 'app.entitlements'), 'utf8').match(/com\.apple\.security\.[a-z.-]+/g) ?? [])].sort();
  check('entitlements: the app is signed with the microphone and a camera alone, nothing that opens the hardened runtime', granted.length > 0 && granted.join() === declared.join() && !granted.some((g) => /get-task-allow|disable-library-validation|allow-dyld-environment-variables|allow-unsigned-executable-memory/.test(g)), granted.join(', ') || 'none read');
  const nodeEnt = spawnSync('codesign', ['-d', '--entitlements', '-', '--xml', join(res, 'node')], { encoding: 'utf8' }).stdout;
  check('Node inside has the hardened runtime\'s JIT and nothing that lets a loader variable or an unsigned library in', /allow-jit/.test(nodeEnt) && !/disable-library-validation|allow-dyld-environment-variables/.test(nodeEnt), nodeEnt.match(/com\.apple\.security\.[a-z.-]+/g)?.join(', '));
  const nodeRun = spawnSync(join(res, 'node'), ['-e', 'let s=0;for(let i=0;i<5e6;i++)s+=i;console.log(process.versions.node, s)'], { encoding: 'utf8', timeout: 30_000 });
  check(`Node inside runs JavaScript under its signature (${NODE.version})`, nodeRun.status === 0 && nodeRun.stdout.startsWith(NODE.version), (nodeRun.stdout || nodeRun.stderr).trim());

  // The plate drawn by Metal (PLAN 13-native-6b-14d), when this build packed it.
  const helper = join(res, 'dawnplate');
  // A pack with no dawn.node to hand ships without the item and says so in a note.
  // One that was given a dawn.node (`--dawn-node`, or CG_DAWN_NODE, which the release
  // run's build step sets only when mac/dawn/build.sh succeeded) and still carries no
  // helper skipped it for a reason the pack only warned about (no IOSurface import,
  // built for a newer macOS, a staging error): that is red here, or a release would go
  // out green without the feature that was built for it.
  const asked = opt('--dawn-node') ?? process.env.CG_DAWN_NODE;
  if (!existsSync(helper)) {
    if (asked) check('the plate drawn by Metal is packed: this build was given a dawn.node', false, 'the pack skipped it; its warning says why');
    else console.log('      the plate drawn by Metal is not packed (no dawn.node with the IOSurface import was given): the app does not offer it');
  } else {
    const dawnNode = join(helper, 'dawn.node');
    const absent = [...PLATE_HELPER_FILES, 'dawn.node'].filter((f) => !existsSync(join(helper, f)));
    check('the plate drawn by Metal is packed whole: the helper, the modules it imports, the engine and dawn.node', absent.length === 0, absent.length ? `missing: ${absent.join(', ')}` : '');
    if (absent.length === 0) {
      // Node runs with library validation when the app is a team's (node.entitlements grants
      // no exception), so a dawn.node of any other signer would not load in the release.
      const said = spawnSync('codesign', ['-dv', dawnNode], { encoding: 'utf8' }).stderr;
      const its = /TeamIdentifier=(\S+)/.exec(said)?.[1];
      check('dawn.node is signed as the app is: by its team, or both ad hoc', signedByTeam ? its === team : /Signature=adhoc/.test(said), signedByTeam ? (its === team ? `team ${team}` : `team ${its ?? 'none'}`) : (/Signature=adhoc/.test(said) ? 'ad hoc' : said.trim().split('\n').pop()));
      const archs = out('lipo', ['-archs', dawnNode]).trim();
      const minos = minosOf(dawnNode);
      check(`dawn.node is arm64 alone and loads on the app's oldest macOS (${MIN_MACOS})`, archs === 'arm64' && minos.length > 0 && !minos.some((m) => newerThan(m, MIN_MACOS)), `${archs}; minos ${minos.join(', ') || 'none read'}`);
      // Run from the app's own Node, in the helper's folder, with nothing from this shell
      // that could point it elsewhere (no NODE_ or DYLD_ variable, none of the CG_ ones
      // DawnPlate.swift and dawnplate.mjs read): what the app's child would meet.
      const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(NODE_|DYLD_|CG_)/.test(k)));
      const load = spawnSync(join(res, 'node'), ['-e', `process.exit(typeof require(${JSON.stringify(dawnNode)}).importIOSurface === 'function' ? 0 : 3)`], { cwd: helper, env, encoding: 'utf8', timeout: 60_000 });
      check('the packed Node loads the packed dawn.node under its signature, and it has the IOSurface import', load.status === 0, load.status === 3 ? 'loaded, but no importIOSurface' : quiet(load.stderr, dawnNode).trim().split('\n').pop());
      // The cloud's line (`npm run dawnplate`, its staged run) on this Mac's GPU with the
      // packed files: Classic laid, stepped and drawn with no surface, read back, and the
      // same bars (half the frame lit, eight colours, no GPU error).
      const draw = spawnSync(join(res, 'node'), [join(helper, 'dawnplate-host.mjs'), join(helper, 'plate.mjs'), '--offscreen', '--N', '256', '--size', '256', '--frames', '8'], { cwd: helper, env: { ...env, CG_DAWN_NODE: dawnNode }, encoding: 'utf8', timeout: 180_000 });
      let got = {};
      try { got = JSON.parse(draw.stdout.trim().split('\n').pop() ?? ''); } catch { got = { error: quiet(`${draw.stdout}${draw.stderr}`.slice(-300), dawnNode) }; }
      check('the packed helper draws a look on this Mac\'s GPU from the packed files alone', draw.status === 0 && !got.error && Array.isArray(got.errors) && got.errors.length === 0 && got.lit > 0.5 && got.colours >= 8,
        got.error ?? `${got.adapter ?? '?'}; ${(100 * (got.lit ?? 0)).toFixed(0)}% lit, ${got.colours} colours (bar: half, 8)${got.errors?.length ? `; ${got.errors[0]}` : ''}`);
    }
  }

  checkNdi({ res, check, signedByTeam, team });

  // The app itself, opened as a performer opens it: the show server comes up inside it,
  // from the Node, server and site inside it, and the page it serves is the built site.
  if (has('--no-open')) {
    console.log('      not opened (--no-open)');
  } else {
    const data = mkdtempSync(join(tmpdir(), 'macpack-open-'));
    const logs = mkdtempSync(join(tmpdir(), 'macpack-log-'));
    // network off (13-native-4d): the app is opened under a sandbox profile that refuses
    // every connection leaving the machine and allows only this Mac's own addresses, which
    // its child, the show server's Node, inherits. A gig has no network, so the app must
    // come up and serve its frozen site without one. The profile is first proved to bite:
    // the packed Node under it cannot reach the website, so a pass below is not a profile
    // that let everything through. (WebKit's own processes are launched by the system, not
    // as the app's children, so the page's requests are not under the profile; what the
    // page asks of the outside is `desktop`'s "network off" line, and on the native app the
    // owner's Mac reading in docs/plan/needs/.)
    const offline = '(version 1)(allow default)(deny network-outbound (remote ip "*:*"))(allow network-outbound (remote ip "localhost:*"))';
    // The same fetch is first made without the profile and must reach the website: a
    // runner with no network, a dead site or a broken packed Node would otherwise read as
    // "refused" below, and the line would pass with the profile doing nothing.
    const probe = "fetch('https://chromaglass.art/', { signal: AbortSignal.timeout(8000) }).then((r) => { console.log('reached ' + r.status); process.exit(0); }, (e) => { console.log('refused ' + (e.cause?.code ?? e.name)); process.exit(3); })";
    const said = (r) => (r.stdout || r.stderr || `ended ${r.status ?? r.signal}`).trim();
    const unboxed = spawnSync(join(res, 'node'), ['-e', probe], { encoding: 'utf8', timeout: 20_000 });
    const outside = spawnSync('sandbox-exec', ['-p', offline, join(res, 'node'), '-e', probe], { encoding: 'utf8', timeout: 20_000 });
    check('network off: the packed Node reaches the website, and under the profile the app opens in it cannot', unboxed.status === 0 && /^reached/.test(unboxed.stdout) && outside.status === 3 && /^refused/.test(outside.stdout), `without: ${said(unboxed)}; under it: ${said(outside)}`);
    // Opened with a forger's environment (13-native-4d-2, macpack-door.mjs says what and why).
    // Whatever throws on the way, the app is not left running and no folder of the check's
    // (its user data, its log, the forgery's keys and mark) is left behind in the temp folder.
    const doorDir = mkdtempSync(join(tmpdir(), 'macpack-door-'));
    let child = null;
    let gone = false;
    try {
      const forged = await forgery({ res, dir: doorDir, check });
      child = spawn('sandbox-exec', ['-p', offline, join(contents, 'MacOS', 'ChromaGlassNative')], { env: { ...opened(), ...forged.env, CHROMAGLASS_USER_DATA: data, CHROMAGLASS_WALL: '0', CHROMAGLASS_NO_UPDATES: '1', CHROMAGLASS_LOG_DIR: logs }, stdio: 'ignore' });
      // Listened for from the spawn on, so an app that dies during the 60 s wait below is
      // seen as ended (with its code), not missed and then reported as never quitting.
      const ended = new Promise((done) => child.once('exit', (code, sig) => { gone = true; done(sig ?? code); }));
      const wantHtml = readFileSync(join(res, 'dist', 'index.html'), 'utf8');
      // Which port this app's own server took, read from the server itself (its Node is
      // the app's child: `pgrep -P`, then `lsof` on that pid), not by trying 3000 and up.
      // The app starts at its product port and walks up when one is taken, so a scan would
      // also find a second runner's packed app on the same Mac serving the same build
      // (scripts/ports.mjs says why two runs on one Mac must never meet on a port).
      const listening = (pid) => {
        const kids = spawnSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
        for (const kid of kids) {
          const out = spawnSync('lsof', ['-a', '-p', kid, '-iTCP', '-sTCP:LISTEN', '-nP', '-Fn'], { encoding: 'utf8' }).stdout;
          const ports = [...out.matchAll(/^n.*:(\d+)$/gm)].map((x) => Number(x[1]));
          if (ports.length) return { pid: kid, ports };
        }
        return null;
      };
      let served = null;
      let seen = 'its server never listened';
      for (let i = 0; i < 60 && !served; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const own = listening(child.pid);
        if (!own) continue;
        seen = `its server (pid ${own.pid}) listens on ${own.ports.join(', ')}, none served dist/index.html`;
        for (const at of own.ports) {
          try {
            const r = await fetch(`http://127.0.0.1:${at}/`, { signal: AbortSignal.timeout(500) });
            const body = await r.text();
            if (r.ok && body === wantHtml) { served = at; break; }
          } catch { /* not this one, or not yet */ }
        }
      }
      check('opened with the network off, the packed app serves its own frozen site from the Node and server inside it', served !== null, served ? `port ${served}, its own server's` : `${seen} in 60 s`);
      if (served) await tryDoor({ port: served, logs, forged, plist, check });
      else check('licence door: asked of the opened app', false, 'its server never served, so the door was not tried');
      // The crash report's road out (54n-13, scripts/macpack-workers.mjs): asked from the origin
      // the page has on this open, so it needs the port the server just picked.
      if (served) await askWorkers({ dist: join(res, 'dist'), port: served, url: process.env.VITE_CRASH_REPORT_URL, check, skip });
      else check(WORKERS_LINE, false, 'its server never served, so there was no origin to ask from');
      // Its own log (Gate A row 32, 39e and 13-exit restated): sent SIGTERM, as launchd or a
      // shutdown sends it, the app writes why and quits as Quit does, exit 0, rather than
      // dying on the signal with nothing said. sandbox-exec execs the app, so the pid is its.
      child.kill('SIGTERM');
      const how = await Promise.race([ended, new Promise((r) => setTimeout(() => r('still running'), 10_000))]);
      if (how === 'still running') child.kill('SIGKILL');
      const hostLog = existsSync(join(logs, 'host.log')) ? readFileSync(join(logs, 'host.log'), 'utf8').trim().split('\n') : [];
      // The last start, quit or crash line must be the SIGTERM quit: a helper's stderr can
      // land after it while the show server stops, so the file's last line is not the test.
      const lifeLines = hostLog.filter((l) => /^\S+ (start|quit|crash) /.test(l));
      const told = lifeLines.map((l) => l.replace(/^\S+ /, '').slice(0, 70));
      check('its own log: the app writes its start, with its version, and why it quit when sent SIGTERM, then quits as Quit does', how === 0
        && hostLog.some((l) => new RegExp(` start ChromaGlass Native ${(plist('CFBundleShortVersionString') ?? '').replace(/\./g, '\\.')} \\(`).test(l))
        && /^\S+ quit the app was sent SIGTERM/.test(lifeLines.at(-1) ?? ''), `ended ${how}; ${told.join(' | ') || `no host.log (${hostLog.length} lines)`}`);
      await tryLoose({ contents, forged, offline, listening, check });
    } finally {
      if (child && !gone) child.kill('SIGKILL');
      for (const dir of [data, logs, doorDir]) rmSync(dir, { recursive: true, force: true });
    }
  }

  const passed = results.filter(Boolean).length;
  console.log(`\n${passed} of ${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = opt('--check');
  (target ? checkPacked(resolve(target)) : pack()).catch((err) => { console.error(String(err?.stack ?? err)); process.exit(1); });
}
