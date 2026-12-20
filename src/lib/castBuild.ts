/**
 * Which build a projector window is, and whether it is the desk's (PLAN 14k,
 * item 1.8).
 *
 * A projector window outlives the page that opened it. A popup the desk sent to
 * the wall, or a page presented to a second display, keeps running the files it
 * loaded, so a desk that reloads onto a new deploy (or a Mac app that updates
 * and relaunches) can be talking to a wall window from the build before. The
 * two draw the same message vocabulary until the day one of them does not, and
 * then the wall goes wrong in a way no one at the desk can see: a setting that
 * did nothing there, a look that is the old one. The receiver's hello is the one
 * message it sends on its own, at load, so it carries its build and the desk
 * can say so the moment the windows disagree.
 *
 * The tag is the release's name plus the solver's digest. The release's name
 * alone is not enough: every pull request's app and every deploy of the website
 * share `package.json`'s version, so two builds a day apart read the same. The
 * solver digest (`SOLVER_BUILD`, a hash of `src/gpu/**`) moves with whatever the
 * wall actually draws with, which is the part a mismatch would hurt. The two
 * together are "1.3.2360+a1b2c3d4" in a Mac release, "1.3.0+a1b2c3d4" on the
 * website and "0.0.0-dev+dev" outside a Vite build (the node harnesses, where
 * both sides are always the same).
 */
import { APP_VERSION, SOLVER_BUILD } from './appVersion.ts';

/** This page's build, as a receiver's hello states it. */
export function castBuildTag(): string {
  return `${APP_VERSION}+${SOLVER_BUILD}`;
}

/**
 * What the desk should say about a receiver's build, or `null` when there is
 * nothing to say.
 *
 * - The same tag: nothing. This is nearly every hello.
 * - No tag at all: the receiver is older than this field, which is itself a
 *   different build, so it says so rather than staying quiet. (A window from
 *   before this shipped is exactly the one this is for.)
 * - A different tag: the receiver's, so the one who reads it can tell which
 *   side is behind.
 *
 * `mine` is a parameter, not read from the module, so the check can ask it
 * with two made-up builds.
 */
export function castBuildNote(mine: string, theirs: string | undefined): string | null {
  if (theirs === mine) return null;
  if (typeof theirs !== 'string' || theirs === '') return 'an older build (it does not say which)';
  // The note goes on screen: keep a hostile or garbled tag from filling it.
  return theirs.length > 40 ? `${theirs.slice(0, 40)}…` : theirs;
}
