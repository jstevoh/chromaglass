#!/usr/bin/env node
/**
 * Trim website-only media folders out of each Capacitor app's copied web assets
 * (PLAN.md 12-ctl-weight).
 *
 * Capacitor copies all of `dist/` into `android/app/src/main/assets/public` and
 * `ios/App/App/public`. `dist/` must stay intact because Firebase Hosting, the
 * desktop app and the browser harnesses serve from it, so this runs as the
 * `capacitor:copy:after` hook in `package.json` whenever `cap copy` or
 * `cap sync` runs for Android or iOS — including in `android.yml` and `ios.yml`
 * without changing either workflow.
 *
 * Folders removed from the phone apps:
 *  - `video`: already removed from `public/` in #850 (was 81 MB); kept here so
 *    it cannot slip back into either phone bundle unseen.
 *  - `press` (27.4 MB): only linked by `public/press.html`, the website's press
 *    kit; nothing in `src/` reads it.
 *  - `landing` (15.3 MB): only used by `Landing.tsx`, `LandingFilms.tsx`,
 *    `landingMedia.ts`, `press.html` and `pro.html`; `src/main.tsx` skips the
 *    landing page inside `isPhoneApp()`.
 *  - `live` (4.0 MB): `standby.mp4`, played by the live-stream encoder
 *    (`src/lib/liveStandby.ts`) and projector walls (`StandbyLayer.tsx`); the
 *    phone remote only sends `standby-on`/`standby-off` to the laptop.
 *
 * `music` (37.7 MB) stays for now: `src/lib/musicLibrary.ts` serves the four
 * ambient shelf tracks from same-origin `/music/...` so the pocket plate works
 * offline and Web Audio can analyse them. `firebase.json` sends no
 * `Access-Control-Allow-Origin` header on `/music/**` and `useSoundSource.ts`
 * sets no `crossOrigin = 'anonymous'`, so removing `music` without both CORS
 * changes (or an owner decision to drop the offline shelf on phones) would
 * break playback or feed the analyser silence (PLAN 12-ctl-weight-music).
 *
 * `looks` (423 kB) stays for `LookChip`/`LooksGrid`, and `privacy.html` and
 * `terms.html` stay because `AccountSheet.tsx` and `SignInScreen.tsx` link them.
 */
import { existsSync, lstatSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const WEB_DIRS = {
  android: 'android/app/src/main/assets/public',
  ios: 'ios/App/App/public',
};

const TRIM_DIRS = ['video', 'press', 'landing', 'live'];

function bytesOf(target) {
  const st = lstatSync(target);
  if (!st.isDirectory()) return st.size;
  return readdirSync(target).reduce((sum, name) => sum + bytesOf(path.join(target, name)), 0);
}

const platform = (process.argv[2] ?? process.env.CAPACITOR_PLATFORM_NAME ?? '').trim();
if (!platform) {
  console.error('cap-trim: missing platform (set CAPACITOR_PLATFORM_NAME or pass android|ios)');
  process.exit(1);
}
if (platform === 'web') {
  console.log('cap-trim (web): nothing to trim');
  process.exit(0);
}
const relDir = WEB_DIRS[platform];
if (!relDir) {
  console.error(`cap-trim: unknown platform "${platform}" (expected android, ios or web)`);
  process.exit(1);
}

const rootDir = process.env.CAPACITOR_ROOT_DIR || process.cwd();
const targetDir = path.join(rootDir, relDir);
if (!existsSync(targetDir)) {
  console.error(`cap-trim (${platform}): missing copied web directory ${relDir}`);
  process.exit(1);
}

const before = bytesOf(targetDir);
const removed = [];
let removedTotal = 0;

for (const name of TRIM_DIRS) {
  const dir = path.join(targetDir, name);
  if (!existsSync(dir)) continue;
  const size = bytesOf(dir);
  rmSync(dir, { recursive: true, force: true });
  removed.push(`${name} ${size}`);
  removedTotal += size;
}

const after = bytesOf(targetDir);
const detail = removed.length ? ` (${removed.join(', ')})` : '';
console.log(`cap-trim (${platform}): removed ${removedTotal} bytes${detail}; ${before} -> ${after} bytes in ${relDir}`);
