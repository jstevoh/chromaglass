// The Mac app's plate class, read as one text (PLAN.md 13-native-6b-22d).
//
// `DawnPlate` is one Swift class, and its source is several files: `DawnPlate.swift`,
// the extensions beside it (`DawnPlatePlumbing.swift`, `DawnPlateWatch.swift` and the
// rest) and the files of the types it is made with, every one of them named
// `DawnPlate….swift`. The app builds only on a Mac, so the checks that hold the class
// to its rules anywhere else read its source as text: that every refresh is put to
// the clock before anything is asked, that a `ready` passed by goes no further, that
// nothing else sets a window's level. Sixteen reads in ten scripts did that, and
// thirteen of them, in eight scripts, named `DawnPlate.swift` alone, which was the
// whole class when they were written. The other three listed the class's files, each
// with a pattern and a sort of its own.
//
// On 2026-12-24 that file stood 605 bytes under the 102,400 the sizes check allows,
// and on 2027-01-02 it stands 431 under, so the next line added to the plate has to
// move something out first. It could not: a function moved to a file beside it left
// every pin on it red, and the move would have had to change the checks in the same
// pull request, which is a move nobody can read as pure (the checks that would show
// it changed nothing are the ones it edits). So the checks' input changes first, by
// itself: every check that holds the plate's text reads the class whole, through
// this one function, and a later move touches no check at all. It is the shape of
// `appSource.mjs`, `settingsSource.mjs` and `plateSource.mjs`; that last one reads
// the plate's shader, and this one the Mac app's class that draws with it.
//
// The order is fixed and `DawnPlate.swift` is first, which is what keeps every pin
// reading today what it read before: the joined text begins with that file's whole
// text, so a search that found its line there finds the same line at the same
// place. What changes is what the counting pins see. "Nothing else sets a window's
// level" and "the hold is touched seven times" now count the extensions too, which
// is what those sentences always claimed of the class. The name decides the order
// after the first (code units, as `sort()` compares), never the folder's own order,
// which differs between file systems.
//
// A newline stands between two files, so a `//` comment on the last line of one
// cannot take the first line of the next with it when a check strips comments.
//
// Only functions are handed out. The folder's and the file's names stay in here: a
// script that was given them would put a path together and read one file again, and
// the check that looks for such a read (`npm run dawnplatesource`, its `one way`
// line) looks for the name written out, which a borrowed name never is.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The folder the native app's Swift is in, from the repository's root. It is written out
// whole so that `npm run quick`, which traces the paths a check's scripts name, sends a
// change to any file in it to every check that reads through here.
const DIR = 'mac/Sources/ChromaGlassNative';
// The file the class is declared in: always the first of the set.
const MAIN = 'DawnPlate.swift';

/** True for the name of a file of the plate's class: the class's own file and every extension named after it. */
export const isDawnPlateFile = (name) => /^DawnPlate.*\.swift$/.test(name);

/**
 * The plate's files among a folder's names: the class's own first, the rest by name.
 * Names without the class's own file are refused: a check that went on would hold
 * the extensions to pins written for the class, and read green on half of it.
 */
export function dawnPlateOrder(names) {
  const plate = names.filter(isDawnPlateFile);
  if (!plate.includes(MAIN)) throw new Error(`no ${MAIN} among ${plate.length ? plate.join(', ') : 'the names'}: the plate's checks have nothing to read`);
  return [MAIN, ...plate.filter((n) => n !== MAIN).sort()];
}

/**
 * The plate's files in a checkout (`root`, the repository's top), in `dawnPlateOrder`'s
 * order. A folder is not a file, whatever its name; a link to a file is one, as it is to
 * the compiler, and a link that leads nowhere is refused by the file system's own error.
 */
export const dawnPlateFiles = (root = '.') => {
  const dir = join(root, DIR);
  return dawnPlateOrder(readdirSync(dir).filter((n) => isDawnPlateFile(n) && statSync(join(dir, n)).isFile()));
};

/** The plate's whole source as one text, in `dawnPlateFiles`' order, a newline between two files. */
export const dawnPlateSource = (root = '.') => dawnPlateFiles(root).map((f) => readFileSync(join(root, DIR, f), 'utf8')).join('\n');
