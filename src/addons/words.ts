/**
 * What the app itself needs to know of add-ons before one is on: how many there may be, why one
 * ended, and in what words (PLAN 61c-1).
 *
 * Apart from limits.ts, which only the wall and the sandbox read, because this is in the app's own
 * file and they are not: a module both shared would tie the add-ons' file to the app's, and the
 * page could no longer tell which chunk is the app to ask for it early (`preloadApp`, vite.config.ts).
 */

/** How many run at once: each is a thread and up to 32 MB. */
export const ADDONS_MAX = 4;

/** Where an add-on's `Math.random` starts: from its own name, so that it plays a song the same way on every laptop and in `kit try`. FNV-1a. */
export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Why one ended. `off` is the performer's own switch and the only one that is not a fault. */
export type AddonEnd =
  | 'off' | 'start' | 'slow' | 'stuck' | 'memory' | 'flood' | 'failing' | 'broke' | 'size' | 'many'
  | 'refused' | 'link' | 'engine' | 'unsealed';

const WORDS: Record<AddonEnd, string> = {
  off: 'It was turned off.',
  start: 'It could not start',
  slow: 'It kept taking too long, so it was stopped.',
  stuck: 'It stopped answering, so it was stopped.',
  memory: 'It asked for more memory than an add-on may have, so it was stopped.',
  flood: 'It sent far too many messages, so it was stopped.',
  failing: 'It kept failing, so it was stopped',
  broke: 'It broke down, so it was stopped.',
  size: 'It is too big to be an add-on.',
  many: `${ADDONS_MAX} add-ons are running already.`,
  refused: 'The show would not have it',
  link: 'The show server went away, and its add-ons with it.',
  engine: 'This browser could not start the add-on engine.',
  unsealed: 'Add-ons only run on the show’s own laptop app.',
};

/** The end in words. `detail` is what the script or the server said, a stranger's text: one short line of it, and never markup. */
export function endWords(reason: AddonEnd, detail = ''): string {
  // Control characters and line ends out, so that an error cannot draw a second message under the first.
  // Cut before it is tidied as well as after: tidying a hundred million characters held the page for seconds.
  const said = detail.slice(0, 1000).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, ' ').trim().slice(0, 160);
  const words = WORDS[reason];
  if (words.endsWith('.')) return words;
  return said ? `${words}: ${said}` : `${words}.`;
}
