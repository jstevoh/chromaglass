/*
 * NDI®'s library inside the native Mac app (PLAN 13.3-7b). NDI® is a registered
 * trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * The native app's Show → NDI Out (13.3-7, NdiOut.swift) loads libndi with dlopen and
 * looks for it where desktop/libndi.js does: a path the environment names, the app's own
 * copy in Contents/Resources/ndi/, NDI's runtime folder, then the NDI Tools install. Until
 * this module the native app had no copy of its own, so on a Mac without NDI Tools its menu
 * could only say NDI was missing, where the Electron download (which carries one through
 * electron-builder's extraResources) just sent. A Pro buyer moving to the native app at
 * Gate A would have lost NDI Out on exactly the Macs that never installed NDI's tools.
 *
 * Where it comes from. desktop/fetch-ndi.mjs, which the Electron job already runs: NDI's
 * own installer, its signature checked, the two files an app may carry taken out of it and
 * left in desktop/vendor/ndi/ (git ignores the folder; the SDK is NDI's confidential
 * material and this repository is public, the SDK licence's section 3). desktop.yml's
 * native job runs the same script before the pack. Nothing here downloads.
 *
 * What is packed. libndi.dylib as NDI built it, universal: the app runs on Apple silicon
 * alone and dawn.node is thinned for that reason, but NDI's licence forbids modifying its
 * library, so this one is copied whole. libndi_licenses.txt goes beside it (the notices NDI
 * asks to travel with the binary), and Version.txt when the fetch left one.
 *
 * Why it is signed with the app. A Developer ID app runs with the hardened runtime, whose
 * library validation loads only code signed by the app's own team (app.entitlements grants
 * no exception, and `--check` holds it there). NDI's signature is NewTek's team, so the copy
 * as fetched would not load into the app that carries it. macpack re-signs it with the
 * app's identity, as electron-builder does the Electron app's copy (fetch-ndi.mjs's header).
 *
 * Every reason not to pack it is a warning and the app packs without it, as the plate drawn
 * by Metal does: NDI's download being down must not stop a release. But a missing library
 * is never silent at `--check`: unless desktop.yml's NDI step said its download failed
 * (CHROMAGLASS_NDI_FETCH=failed), an app without its own libndi fails there, as
 * scripts/desktop-ndi.mjs fails the Electron download in the same case.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

/** The C entry points NdiOut.swift resolves with dlsym; one absent is NDI Out failing at the first press. */
export const NDI_SYMBOLS = ['NDIlib_initialize', 'NDIlib_version', 'NDIlib_send_create', 'NDIlib_send_destroy', 'NDIlib_send_send_video_v2', 'NDIlib_send_get_no_connections', 'NDIlib_send_get_source_name'];
/** The files an app may carry, and the one that is only a label. */
const CARRIED = ['libndi.dylib', 'libndi_licenses.txt'];

/** Where the fetched library is: `--ndi-dir`, CHROMAGLASS_NDI_DIR, or fetch-ndi.mjs's own folder. */
export function ndiSource(opt, root) {
  return opt('--ndi-dir') ?? process.env.CHROMAGLASS_NDI_DIR ?? join(root, 'desktop', 'vendor', 'ndi');
}

/** A detail line with the home folder said as ~, as macpack's other lines say it. */
const scrub = (s) => String(s).split(homedir()).join('~');
const said = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });

/**
 * Copy NDI's library into Contents/Resources/ndi, or say why not and pack without it.
 * Returns `{ dir, version }`, or null. Signing is pack()'s, in its inside-out order.
 */
export function packNdi(res, from) {
  const skip = (why) => { console.log(`::warning::NDI Out is not packed: ${why}. The app packs without it, and its Show menu offers NDI Out only on a Mac with NDI Tools installed.`); return null; };
  const missing = CARRIED.filter((f) => !existsSync(join(from, f)));
  if (missing.length) return skip(`no ${missing.join(' or ')} in ${scrub(from)} (run node desktop/fetch-ndi.mjs, or give --ndi-dir)`);
  const archs = said('lipo', ['-archs', join(from, 'libndi.dylib')]).stdout.trim().split(/\s+/);
  if (!archs.includes('arm64')) return skip(`that libndi has no arm64 slice (${archs.join(', ') || 'lipo read none'})`);
  const dir = join(res, 'ndi');
  try {
    mkdirSync(dir, { recursive: true });
    for (const f of [...CARRIED, 'Version.txt']) if (existsSync(join(from, f))) cpSync(join(from, f), join(dir, f));
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    return skip(`copying it failed (${String(err?.message ?? err).split(from).join('desktop/vendor/ndi')})`);
  }
  const version = existsSync(join(dir, 'Version.txt')) ? readFileSync(join(dir, 'Version.txt'), 'utf8').trim().split('\n')[0].slice(0, 80) : null;
  return { dir, version, bytes: statSync(join(dir, 'libndi.dylib')).size };
}

/**
 * The packed app's NDI lines for `macpack --check`. `check(name, ok, detail)` is
 * checkPacked's; `signedByTeam` and `team` are what it read off the app's binary.
 */
export function checkNdi({ res, check, signedByTeam, team }) {
  const dir = join(res, 'ndi');
  const lib = join(dir, 'libndi.dylib');
  if (!existsSync(lib)) {
    // The same rule as desktop-ndi.mjs: only the NDI step's own word excuses a download
    // without NDI Out. A note otherwise would let a release ship it silently.
    if (process.env.CHROMAGLASS_NDI_FETCH === 'failed') console.log('      NDI Out is not packed: desktop.yml\'s NDI step says NDI\'s download failed, so this build offers NDI Out only where NDI Tools is installed');
    else check('NDI Out: the app carries its own libndi (Contents/Resources/ndi)', false, 'not packed, and nothing said NDI\'s download failed: run node desktop/fetch-ndi.mjs before the pack, or set CHROMAGLASS_NDI_FETCH=failed when it cannot run');
    return;
  }
  const absent = CARRIED.filter((f) => !existsSync(join(dir, f)));
  check('NDI Out: the app carries libndi and the notices NDI asks to go with it', absent.length === 0, absent.length ? `missing: ${absent.join(', ')}` : `libndi ${(statSync(lib).size / 1e6).toFixed(1)} MB${existsSync(join(dir, 'Version.txt')) ? `, ${readFileSync(join(dir, 'Version.txt'), 'utf8').trim().split('\n')[0].slice(0, 60)}` : ''}`);
  // Signed as the app is: by its team, or both ad hoc. NDI's own signature (NewTek's team)
  // would pass `codesign --verify` and still be refused by library validation at the press.
  const sig = said('codesign', ['-dv', lib]).stderr;
  const its = /TeamIdentifier=(\S+)/.exec(sig)?.[1];
  const verify = said('codesign', ['--verify', '--strict', lib]);
  check('NDI Out: libndi is signed as the app is (its team, or both ad hoc), and the signature holds', verify.status === 0 && (signedByTeam ? its === team : /Signature=adhoc/.test(sig)),
    `${signedByTeam ? `team ${its ?? 'none'}, the app's ${team}` : (/Signature=adhoc/.test(sig) ? 'ad hoc' : `not ad hoc (team ${its ?? 'none'})`)}${verify.status ? `; ${scrub(verify.stderr.trim().split('\n').pop())}` : ''}`);
  // Whole, as NDI built it (its licence forbids modifying it), so the arm64 slice is in it.
  const archs = said('lipo', ['-archs', lib]).stdout.trim();
  const exported = new Set([...said('nm', ['-gU', '-arch', 'arm64', lib]).stdout.matchAll(/ _(NDIlib_\w+)$/gm)].map((m) => m[1]));
  const lacking = NDI_SYMBOLS.filter((s) => !exported.has(s));
  check('NDI Out: libndi has an arm64 slice and every entry point NdiOut.swift resolves', archs.split(/\s+/).includes('arm64') && exported.size > 0 && lacking.length === 0, lacking.length ? `${archs || 'no slices read'}; lacking ${lacking.join(', ')}` : `${archs}; ${NDI_SYMBOLS.length} entry points`);
  // Loaded under library validation, by the packed Node: signed with the app's identity and
  // the hardened runtime and granted no disable-library-validation (checkPacked's Node line),
  // so it refuses a library of any other team exactly as the app would. A plain dylib is not
  // a Node addon, so a load that got through ends "did not self-register"; one refused ends
  // with dyld's words about its code signature. (An ad hoc pack has no runtime and no team,
  // and this line then proves only that the file loads.)
  const load = spawnSync(join(res, 'node'), ['-e', `try { process.dlopen({ exports: {} }, ${JSON.stringify(lib)}); console.log('addon'); } catch (e) { console.log(String(e.message).split('\\n')[0]); }`], { encoding: 'utf8', timeout: 30_000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(NODE_|DYLD_)/.test(k))) });
  const line = (load.stdout || load.stderr || `ended ${load.status ?? load.signal}`).trim().split('\n').pop().split(lib).join('ndi/libndi.dylib');
  check('NDI Out: the packed Node, under the same library validation as the app, loads the packed libndi', load.status === 0 && /self-register/i.test(line), scrub(line).slice(0, 160));
}
