#!/usr/bin/env node
/**
 * Put NDI®'s library inside the Mac app's build (PLAN.md 13.3).
 *
 *   node desktop/fetch-ndi.mjs            # on a Mac; desktop.yml runs it before the build
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * Why it is fetched and never kept here. The app may carry libndi (the NDI SDK
 * manual, "Software Distribution": "You may distribute these files within your
 * application if your EULA terms cover the specific requirements of the NDI
 * SDK EULA"), but the SDK itself is NDI's confidential material under its
 * licence (section 3), and this repository is public. So the build downloads
 * NDI's own signed installer, checks that NDI signed it, takes the two files
 * an app may carry out of it without installing anything (no password, no
 * system folder), and leaves them in desktop/vendor/ndi/, which git ignores
 * and electron-builder.config.cjs copies into Contents/Resources/ndi/:
 *
 *   libndi.dylib          the library, as NDI built it (universal; not thinned,
 *                         since the licence forbids modifying it); the build
 *                         signs it with the app, which is what lets the
 *                         hardened runtime load it without turning library
 *                         validation off
 *   libndi_licenses.txt   the third-party notices NDI asks to go with the binary
 *   Version.txt           which SDK it came from, so a release can say
 *
 * The licence asks that a product use the latest SDK when it is distributed
 * (section 2b), so this takes NDI's current installer, not a pinned copy.
 * The owner accepted NDI's SDK licence for ChromaGlass on 2026-11-29.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'vendor', 'ndi');
const URL_PKG = process.env.NDI_SDK_PKG_URL || 'https://downloads.ndi.tv/SDK/NDI_SDK_Mac/Install_NDI_SDK_v6_Apple.pkg';
/** NewTek's team id, the one NDI signs its installer and library with. */
const NDI_TEAM = 'W8U66ET244';

if (process.platform !== 'darwin') { console.log('fetch-ndi: the Mac app is built on a Mac; nothing to do here'); process.exit(0); }

const work = join(process.env.RUNNER_TEMP || tmpdir(), 'ndi-sdk');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const pkg = process.env.NDI_SDK_PKG && existsSync(process.env.NDI_SDK_PKG) ? process.env.NDI_SDK_PKG : join(work, 'sdk.pkg');
if (pkg === join(work, 'sdk.pkg')) {
  console.log(`fetch-ndi: downloading ${URL_PKG}`);
  execFileSync('curl', ['-fsSL', '--retry', '3', '-o', pkg, URL_PKG], { stdio: 'inherit' });
}
const sig = execFileSync('pkgutil', ['--check-signature', pkg], { encoding: 'utf8' });
if (!sig.includes(`(${NDI_TEAM})`) || !/Status: signed by a developer certificate issued by Apple/.test(sig)) {
  console.error(`fetch-ndi: the installer is not signed by NDI (${NDI_TEAM}):\n${sig}`);
  process.exit(1);
}
execFileSync('pkgutil', ['--expand-full', pkg, join(work, 'x')], { stdio: 'inherit' });
const root = join(work, 'x', 'NDI_SDK_Component.pkg', 'Payload', 'NDI SDK for Apple');
const lib = join(root, 'lib', 'macOS', 'libndi.dylib');
const notices = [join(root, 'lib', 'macOS', 'libndi_licenses.txt'), join(root, 'licenses', 'libndi_licenses.txt')].find(existsSync);
if (!existsSync(lib) || !notices) { console.error(`fetch-ndi: the SDK's layout changed: no ${lib} or libndi_licenses.txt`); process.exit(1); }
// codesign writes what it found to stderr; the library must be NDI's own, as the installer was.
const said = execFileSync('sh', ['-c', 'codesign -dv "$1" 2>&1 || true', 'sh', lib], { encoding: 'utf8' });
if (!said.includes(`TeamIdentifier=${NDI_TEAM}`)) { console.error(`fetch-ndi: libndi.dylib is not signed by NDI (${NDI_TEAM}):\n${said}`); process.exit(1); }
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
copyFileSync(lib, join(OUT, 'libndi.dylib'));
copyFileSync(notices, join(OUT, 'libndi_licenses.txt'));
if (existsSync(join(root, 'Version.txt'))) copyFileSync(join(root, 'Version.txt'), join(OUT, 'Version.txt'));
const version = existsSync(join(OUT, 'Version.txt')) ? readFileSync(join(OUT, 'Version.txt'), 'utf8').trim() : 'unknown';
console.log(`fetch-ndi: libndi from ${version} in ${OUT}`);
rmSync(work, { recursive: true, force: true });
