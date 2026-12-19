#!/usr/bin/env node
/**
 * The feed file for the hand-over release (PLAN.md 54n-1): the latest-mac.yml
 * that takes every installed Electron copy to the native Mac app, and holds
 * back every Mac that cannot run it.
 *
 *   node scripts/handoverfeed.mjs <version> <zip> [releaseDate]   (prints the file)
 *
 * The native app needs macOS 26. A Mac on 15 that took the zip would be left
 * with an app that does not open and no Electron to go back to, so the file
 * names the floor twice, once for each kind of copy that reads it:
 *
 * - `minimumSystemVersion`, which electron-updater's own rule
 *   (AppUpdater.checkIfUpdateSupported, 6.8.10) compares with os.release(),
 *   the Darwin kernel's version, not the macOS one. Every Electron copy already
 *   installed honours this and nothing else, so it is the gate that matters on
 *   the day. Darwin 25 is macOS 26 (24 was 15, 23 was 14): darwinFor() below.
 * - `minimumMacOS`, which desktop/updates.js (macOSHold) reads against the
 *   macOS version itself, so the copies built from here on say plainly which
 *   macOS is needed, and fail closed when they cannot read it.
 *
 * And `handover: true`, which tells the page to start writing its show kit
 * (src/lib/handoverKit.ts) for the native app to carry over.
 *
 * Written by hand, not by electron-builder: the hand-over release is the
 * native app's zip under the Electron app's bundle id (Gate A), which
 * electron-builder never sees. `npm run handover` reads this file back the
 * way both gates do.
 */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';

/** The macOS the native app needs (mac/Package.swift is to say the same once Gate A moves it; 54n-1). */
export const HANDOVER_MACOS = '26.0';

/**
 * The Darwin kernel version a macOS major runs on, as semver: from macOS 11
 * on, Darwin's major is macOS's plus nine (macOS 15 = Darwin 24, macOS 26,
 * after Apple's renumbering, = Darwin 25). Null for anything before 11 or not
 * a version.
 */
export function darwinFor(macos) {
  const m = /^(\d+)/.exec(String(macos ?? ''));
  if (!m) return null;
  const major = Number(m[1]);
  if (major < 11) return null;
  // 26 was the year-numbered release that followed 15: its kernel is 25.
  const darwin = major >= 26 ? major - 1 : major + 9;
  return `${darwin}.0.0`;
}

/** The latest-mac.yml text for the hand-over release. */
export function handoverFeed({ version, zip, sha512, size, releaseDate, macos = HANDOVER_MACOS }) {
  for (const [k, v] of Object.entries({ version, zip, sha512 })) {
    if (typeof v !== 'string' || !v || /[\n'"]/.test(v)) throw new Error(`handoverFeed: ${k} must be one plain line`);
  }
  if (!Number.isInteger(size) || size <= 0) throw new Error('handoverFeed: size must be the zip\'s bytes');
  const darwin = darwinFor(macos);
  if (!darwin) throw new Error(`handoverFeed: no Darwin version for macOS ${macos}`);
  return [
    `version: ${version}`,
    'files:',
    `  - url: ${zip}`,
    `    sha512: ${sha512}`,
    `    size: ${size}`,
    `path: ${zip}`,
    `sha512: ${sha512}`,
    `releaseDate: '${releaseDate ?? new Date().toISOString()}'`,
    `minimumSystemVersion: ${darwin}`,
    `minimumMacOS: '${macos}'`,
    'handover: true',
    '',
  ].join('\n');
}

// Run as its own script only, matched by name and not by `import.meta.url`:
// `npm run handover` bundles this file into its own, where the two are the
// same file, and the first run of that check stopped here on the usage line
// (the trap scripts/compilestop.mjs met first).
if (/(^|[\\/])handoverfeed\.mjs$/.test(process.argv[1] ?? '')) {
  const [version, zip, releaseDate] = process.argv.slice(2);
  if (!version || !zip) {
    console.error('usage: node scripts/handoverfeed.mjs <version> <zip> [releaseDate]');
    process.exit(2);
  }
  const bytes = readFileSync(zip);
  const sha512 = createHash('sha512').update(bytes).digest('base64');
  process.stdout.write(handoverFeed({ version, zip: basename(zip), sha512, size: statSync(zip).size, releaseDate }));
}
