import { BASE } from './basePath';

/**
 * Which release channel this page was served from (PLAN.md 13-train-5).
 *
 * The owner asked on 2026-12-18 to treat releases the way model makers do:
 * offer the newest build beside a stable one, and chose to keep both on one
 * address. chromaglass.art serves Stable at its root, moved only when the
 * release train promotes a commit that has had its review (the same evening
 * the Mac build goes out), and Latest under chromaglass.art/latest/, which
 * every merge to main publishes within minutes, as every merge used to
 * publish to the root. `.github/workflows/deploy.yml` builds both into one
 * deploy and writes `version.json` with its channel in each folder, so the
 * deploy can read back what went live and the next deploy knows which commit
 * Stable is.
 *
 * The answer comes from the build's base path, which is the one thing that
 * differs between the two builds: Latest is built with `--base /latest/`.
 * Stable is the root build on a chromaglass.art host. Everywhere else
 * (localhost, the Mac app, the phone apps, the harnesses) gets `null`: those
 * places have their own updates and no second channel to offer, so the Guide
 * shows no link there. index.html already forwards the project's old
 * web.app and firebaseapp.com names to chromaglass.art.
 */
export type ReleaseChannel = 'stable' | 'latest';

export const STABLE_URL = 'https://chromaglass.art/';
export const LATEST_URL = 'https://chromaglass.art/latest/';

const SITE_HOSTS = new Set(['chromaglass.art', 'www.chromaglass.art']);

/** The channel a build with this base serves on this host, or null where there is no channel to switch. */
export function channelOf(base: string, hostname: string): ReleaseChannel | null {
  if (base === '/latest/') return 'latest';
  if (base === '/' && SITE_HOSTS.has(hostname.toLowerCase())) return 'stable';
  return null;
}

/** This page's channel; null outside a browser. */
export function currentChannel(): ReleaseChannel | null {
  return typeof location === 'undefined' ? null : channelOf(BASE, location.hostname);
}
