#!/usr/bin/env node
/**
 * The one reader every plate check uses (`scripts/dawnPlateSource.mjs`, PLAN
 * 13-native-6b-22d), against known answers, in node:
 *
 *   npm run dawnplatesource
 *
 * The Mac app's plate is one Swift class in several files, and the checks that
 * hold it to its rules read its source as text. They read the class whole,
 * through one function, so that a function moved from one of its files to
 * another changes no check. What has to be true of that function, and of the
 * repository around it, for the checks above it to mean what they say:
 *
 *   order     the class's own file is first and the rest follow by name, for
 *             every order a folder could list them in: all 120 orders of five
 *             names give one answer. A plain sort puts `DawnPlate+Frames.swift`
 *             ahead of the class's file, and a sort by a language's alphabet
 *             puts a lower-case name ahead of an upper-case one; both names
 *             are among the five, so either sort fails here;
 *   others    a file that is not the class's is left out: a backup beside it,
 *             its notes, another class whose name only ends the same way;
 *   refused   names with no class file among them are refused, by name: the
 *             checks would otherwise hold the extensions alone to the pins
 *             written for the class, and some would read green on half of it;
 *   moved     in a made folder, a function that lives only in a second file
 *             is in what the checks read, once, and so is one in a file the
 *             folder only links to (the compiler reads a link as the file it
 *             leads to, and four of the wall's files are such links). Neither
 *             another file's function of the same name nor a folder named
 *             like a file of the class is read. The control: the class's own
 *             file alone holds neither function, and that file alone is what
 *             the checks read before;
 *   prefix    the text begins with the class's own file, whole, so a search
 *             that found its line there finds the same line at the same place;
 *   seam      a comment on the last line of one file does not take the first
 *             line of the next with it when a check strips comments. The
 *             control: the same files glued end to end lose that line;
 *   apart     a part of the class that the reader does not read is named,
 *             wherever under `mac/` it is: an extension in a file not named
 *             after the class, in a folder inside the folder, in another
 *             target with the module's name in front, behind a link. What
 *             only says the words is not named: a comment, a string, a
 *             page's script in a block of text that opens a comment and
 *             never closes it, another type whose name begins the same way,
 *             a build's own folder. The counting pins ("the wait is ended in
 *             one place") count what the reader reads, so a part of the
 *             class outside it is a place they cannot see;
 *   here      on this repository: the set is every plate file of the folder,
 *             listed here by its own rule, the file that declares the class
 *             is first and no other declares it, the text is each file's
 *             whole text in that order, and no part of the class is apart;
 *   one way   no other script names the class's own file outside a comment
 *             or lists the class's files by a pattern of its own, and the
 *             reader hands out functions only, no name of a file or a folder
 *             to put a path together from. The reader of that rule is proven
 *             on made lines first: it names the lines of code that read or
 *             list, and passes the comments, starred or not, the other
 *             files' names and the pins on the class's text. It reads names:
 *             a path put together from pieces passes it, and so does a
 *             script that takes one name out of the reader's own list.
 *
 * And each of those lines is shown red, at every run. The reader is copied eleven times
 * with one fault written into each copy: the class's own file read alone, as thirteen
 * reads did; a plain sort, as three did; the folder's own order; an alphabet's order; the
 * files glued end to end; a folder taken for a file; any name that holds the class's; no
 * refusal; the class's own file last; a link left out; a name handed out. This file is
 * run on each copy, and the lines that fault belongs to have to be red there. A fault
 * whose place is no longer in the reader is red itself, so the list cannot go stale
 * unseen, and a line that no fault turns red is named: every line has been seen red by
 * the end of a green run. The three lines that ask about the repository (`apart`, `here`,
 * `one way`) are red there for a fault of the reader's. A fault of the repository's, a
 * part of the class in some other file or a script with a read of its own, is one it
 * does not have today, so those three are shown it on made files and made lines.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as reader from './dawnPlateSource.mjs';

const { isDawnPlateFile, dawnPlateFiles, dawnPlateOrder, dawnPlateSource } = reader;
// The folder and the file are named here and not taken from the reader: what the reader is
// held to is written where it is checked, and the reader hands out no name (`one way`).
const DIR = 'mac/Sources/ChromaGlassNative';
const MAIN = 'DawnPlate.swift';

let failed = 0;
// Each line's name is the word before its colon: the faults at the end are held to those names.
const lines = [];
const line = (ok, what, got) => { if (!ok) failed++; lines.push(what.split(':')[0]); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const count = (text, part) => text.split(part).length - 1;
const read = (path) => readFileSync(path, 'utf8');
/** What a call gave, or the words it threw: a reader that throws is a red line, not a stack. */
const tried = (f) => { try { return f(); } catch (e) { return `threw: ${e.message}`; } };

/**
 * Swift with its comments and the insides of its strings taken out: what is left is code,
 * so a sentence about an extension cannot stand for one. `//` runs to its line's end and
 * `/* *\/` nests, as Swift's do. A string runs from quote to quote with `\` taking the next
 * character and ends at its line's end at the latest; a block of text (`"""`) runs to its
 * close, and either may wear `#` marks, which its close then wears too. Not a Swift lexer:
 * a quote inside an interpolation ends the string early, which leaves a few words of an
 * expression read as code and nothing hidden. `bare` of `scripts/macshell-plate.mjs` reads
 * the same way, keeps the strings and drops the spaces.
 */
const swiftCode = (text) => {
  let out = '';
  for (let i = 0; i < text.length;) {
    const two = text.slice(i, i + 2);
    if (two === '//') { while (i < text.length && text[i] !== '\n') i++; continue; }
    if (two === '/*') {
      let depth = 1;
      for (i += 2; i < text.length && depth > 0;) {
        const next = text.slice(i, i + 2);
        if (next === '/*') { depth++; i += 2; } else if (next === '*/') { depth--; i += 2; } else i++;
      }
      out += ' ';
      continue;
    }
    const open = /(#*)("""|")/y;
    open.lastIndex = i;
    const quote = open.exec(text);
    if (!quote) { out += text[i++]; continue; }
    const close = quote[2] + quote[1];
    for (i += quote[0].length; i < text.length; i++) {
      if (text.startsWith(close, i)) { i += close.length; break; }
      if (quote[2] === '"' && text[i] === '\n') break;
      if (!quote[1] && text[i] === '\\') i++;
    }
    out += '""';
  }
  return out;
};

/**
 * The Swift files under a checkout's `mac/` that declare the plate's class or extend it
 * and are not among the files the reader reads (`found`), how many Swift files were read
 * to say so (`swift`), and how many of the reader's own files were met on the way (`met`:
 * all of them, or the walk was not where the class is). Every folder is gone into but a
 * hidden one (a build's `.build`), and a link is what it leads to, as it is to the
 * compiler; one that leads nowhere is passed by. An extension of a type inside the class
 * (`extension DawnPlate.Rung`) is that type's code, as any other type's is. What this
 * cannot see: an extension under another name (`typealias Plate = DawnPlate`).
 */
const PART = /\b(?:extension|class)\s+(?:[A-Za-z_]\w*\s*\.\s*)*DawnPlate(?![\w]|\s*\.)/;
const apart = (root = '.') => {
  const own = new Set(dawnPlateFiles(root).map((f) => join(DIR, f)));
  const been = new Set();
  const out = { swift: 0, met: 0, found: [] };
  const walk = (rel) => {
    const real = realpathSync(join(root, rel));
    if (been.has(real)) return;
    been.add(real);
    for (const name of readdirSync(join(root, rel)).sort()) {
      const path = join(rel, name);
      const is = name.startsWith('.') ? undefined : statSync(join(root, path), { throwIfNoEntry: false });
      if (is?.isDirectory()) walk(path);
      if (!is?.isFile() || !name.endsWith('.swift')) continue;
      out.swift++;
      if (own.has(path)) out.met++; else if (PART.test(swiftCode(read(join(root, path))))) out.found.push(path);
    }
  };
  walk('mac');
  return out;
};

// ── the rule, on names ──────────────────────────────────────────────────────

const FIVE = [MAIN, 'DawnPlate+Frames.swift', 'DawnPlatePlumbing.swift', 'DawnPlateWatch.swift', 'DawnPlatea.swift'];
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));
{
  const answers = new Set(orders(FIVE).map((names) => JSON.stringify(tried(() => dawnPlateOrder(names)))));
  const plain = [...FIVE].sort()[0];
  line(answers.size === 1 && answers.has(JSON.stringify(FIVE)) && plain !== MAIN,
    'order: the class\'s own file is first and the rest follow by name, whatever order the folder lists them in',
    `${orders(FIVE).length} orders of ${FIVE.length} names gave ${answers.size} answer${answers.size === 1 ? '' : 's'}: ${[...answers][0]}; a plain sort would begin with ${plain}`);
}
{
  const strays = [`${MAIN}.orig`, `${MAIN}~`, 'DawnPlateNotes.md', 'Plate.swift', `My${MAIN}`, 'dawnplate.swift', 'AppDelegate.swift'];
  const got = tried(() => dawnPlateOrder([...strays, 'DawnPlateWatch.swift', MAIN]));
  line(same(got, [MAIN, 'DawnPlateWatch.swift']) && strays.every((n) => tried(() => isDawnPlateFile(n)) === false),
    'others: a file that is not the class\'s is left out', `${strays.length} strays and two of the class's in, ${JSON.stringify(got)} out`);
}
{
  const got = tried(() => dawnPlateOrder(['DawnPlatePlumbing.swift', 'DawnPlateWatch.swift']));
  line(typeof got === 'string' && got.startsWith('threw: ') && got.includes(MAIN),
    'refused: names with no class file among them are refused, and the refusal names the file', JSON.stringify(got));
}

// ── the reader, on a made folder ────────────────────────────────────────────

const root = mkdtempSync(join(tmpdir(), 'dawnplatesource-'));
try {
  const write = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
  // The class's own file ends in a comment with no newline after it, which is the seam's case.
  const main = 'final class DawnPlate {\n    func stays() {}\n}\n// the last words of the class\'s own file';
  const linked = 'extension DawnPlate {\n    func linked() {}\n}\n';
  const beside = 'extension DawnPlate {\n    func moved() {}\n}\n';
  write(`${DIR}/${MAIN}`, main);
  write(`${DIR}/DawnPlateMoved.swift`, beside);
  write('elsewhere/Linked.swift', linked);
  symlinkSync(join(root, 'elsewhere', 'Linked.swift'), join(root, DIR, 'DawnPlateLinked.swift'));
  // Not the class's, though every line but the first and the last two says its name.
  write(`${DIR}/AppDelegate.swift`, [
    'final class AppDelegate {',
    '    // extension DawnPlate { a sentence about one is not one }',
    '    /* a block /* that nests */ extension DawnPlate { */',
    '    let words = "extension DawnPlate { in a string // with two slashes"',
    '    let script = #"""',
    '        /* a page\'s script "with a quote" and a comment it never closes: extension DawnPlate {',
    '        """#',
    '    let plate = DawnPlate()',
    '    func moved() {}',
    '}',
    '',
  ].join('\n'));
  write('mac/Sources/ChromaGlassShellCore/Others.swift', [
    'final class DawnPlateView {}',
    'struct DawnPlateReadings {}',
    'extension DawnPlateReadings { func read() {} }',
    'extension DawnPlate.Rung { func step() {} }',
    'final class Wall: Sendable { var plate: DawnPlate? }',
    '',
  ].join('\n'));
  write('mac/.build/checkouts/Copy.swift', 'extension DawnPlate { func built() {} }\n');
  // Parts of the class that the reader does not read, each in its own way.
  write(`${DIR}/DawnPlateOld.swift/DawnPlateInner.swift`, 'extension DawnPlate { func inner() {} }\n');
  write(`${DIR}/PlateExtra.swift`, [
    'let script = """',
    '    /* a page\'s script, with a comment it never closes',
    '    """',
    'extension DawnPlate {',
    '    func extra() {}',
    '}',
    '',
  ].join('\n'));
  write('elsewhere/Apart.swift', 'extension DawnPlate { func behindALink() {} }\n');
  symlinkSync(join(root, 'elsewhere', 'Apart.swift'), join(root, DIR, 'PlateLinked.swift'));
  write('mac/Sources/ChromaGlassShellCore/Qualified.swift', 'extension ChromaGlassNative . DawnPlate: Sendable {\n    func far() {}\n}\n');

  const files = tried(() => dawnPlateFiles(root));
  const text = String(tried(() => dawnPlateSource(root)));
  const times = [count(text, 'func moved()'), count(text, 'func linked()'), count(main, 'func moved()') + count(main, 'func linked()')];
  line(same(files, [MAIN, 'DawnPlateLinked.swift', 'DawnPlateMoved.swift']) && same(times, [1, 1, 0]) && !text.includes('func inner()'),
    'moved: a function that lives only in a second file is in what the checks read, once, and so is one behind a link',
    `files ${JSON.stringify(files)}; the moved one found ${times[0]} time${times[0] === 1 ? '' : 's'} in the set and the linked one ${times[1]}, ${times[2]} in the class's own file alone; the folder named like a file ${text.includes('func inner()') ? 'was read' : 'is left out'}`);

  line(text === `${main}\n${linked}\n${beside}` && text.indexOf('func stays()') === main.indexOf('func stays()'),
    'prefix: the text begins with the class\'s own file, whole, and each next file follows on a new line',
    `${text.length} characters for ${main.length} + 1 + ${linked.length} + 1 + ${beside.length}; its line at ${text.indexOf('func stays()')}, as in the file (${main.indexOf('func stays()')})`);

  // The strip the checks use (macstep, macshell-platewall): `//` to the end of its line.
  const strip = (t) => t.replace(/\/\/[^\n]*/g, '');
  const kept = count(strip(text), 'extension DawnPlate {');
  const glued = count(strip(main + linked + beside), 'extension DawnPlate {');
  line(kept === 2 && glued === 1, 'seam: a comment on one file\'s last line does not take the next file\'s first line with it',
    `comments out, ${kept} of the 2 files after the class's own keep their first line; glued end to end ${glued} does`);

  const out = tried(() => apart(root));
  const want = [join(DIR, 'DawnPlateOld.swift', 'DawnPlateInner.swift'), join(DIR, 'PlateExtra.swift'), join(DIR, 'PlateLinked.swift'), join('mac', 'Sources', 'ChromaGlassShellCore', 'Qualified.swift')];
  line(typeof out === 'object' && same(out.found, want) && out.swift === 9 && out.met === 3,
    'apart: a part of the class that the reader does not read is named, and what only says the words is not',
    typeof out === 'object' ? `${out.swift} Swift files read (9: a link is read, a build's folder is not), ${out.met} of them the reader's own (3); named ${JSON.stringify(out.found)}` : out);
} finally {
  rmSync(root, { recursive: true, force: true });
}

// ── on this repository ──────────────────────────────────────────────────────

{
  const files = tried(() => dawnPlateFiles());
  const list = Array.isArray(files) ? files : [];
  // The folder's plate files by the rule in words: a name that begins with the class's and
  // ends `.swift`, and is a file or leads to one.
  const inFolder = readdirSync(DIR).filter((n) => n.startsWith('DawnPlate') && n.endsWith('.swift') && statSync(join(DIR, n)).isFile());
  const texts = list.map((f) => read(join(DIR, f)));
  const declares = texts.map((t) => /^(?:final\s+)?class\s+DawnPlate\s*[:{]/m.test(t));
  const whole = tried(() => dawnPlateSource());
  // What reading the first file alone left out: the functions declared in the files beside it.
  const beside = texts.slice(1).flatMap((t) => [...t.matchAll(/\bfunc\s+(\w+)\s*\(/g)].map((m) => m[1]));
  const unseen = beside.filter((name) => !new RegExp(`\\bfunc\\s+${name}\\s*\\(`).test(texts[0] ?? ''));
  const out = tried(() => apart());
  const none = typeof out === 'object' && out.found.length === 0 && out.met === list.length && list.length > 0;
  line(list.length === inFolder.length && inFolder.every((n) => list.includes(n)) && same(list.slice(1), [...list.slice(1)].sort())
    && declares[0] === true && declares.slice(1).every((d) => !d) && whole === texts.join('\n') && none,
  'here: every plate file of the folder is read, the class\'s own first, each whole and in order, and no part of the class is outside them',
  `${list.length} of the folder's ${inFolder.length}: ${list.join(', ')}; ${typeof whole === 'string' && !whole.startsWith('threw: ') ? `${Buffer.byteLength(whole)} bytes` : whole}; ${unseen.length} of the ${beside.length} functions beside the class's own file are not in it; `
    + (typeof out === 'object' ? `${out.swift} Swift files under mac/ read and ${out.met} of them the reader's own, ${out.found.length ? `the class is also in ${out.found.join(', ')}: a part of it belongs in a DawnPlate….swift of ${DIR}` : 'none holds a part of the class outside the set'}` : out));
}

/**
 * What names the class's own file or lists the class's files: `DawnPlate`, then at most
 * twelve characters of a pattern, then `swift`. That is the file's name, a glob
 * (`DawnPlate*.swift`) and a regular expression (`DawnPlate.*\.swift`, `DawnPlate\w*\.swift`).
 * A letter, a digit or an underscore straight after the name makes it another file's
 * (`DawnPlatePlumbing.swift`) or another type's, and a pin on the class's text
 * (`DawnPlate.options(`, `class\s+DawnPlate\s*[:{]`) has no `swift` after it. And the
 * rule in words: a name that starts with the class's.
 */
const OWN = /DawnPlate(?![A-Za-z0-9_])[^'"`\s/]{0,12}?swift\b|startsWith\(\s*['"`]DawnPlate['"`]\s*\)/;

/**
 * The lines of a script that name the class's own file, or list its files, outside a
 * comment, counted from 1. A comment is a line that begins `//`, or a block from a line
 * that begins with its opening to the line that closes it (the house style; a block need
 * not star its lines). Code after a block's close on the same line is code. A comment at
 * the end of a line of code is read as code, which errs toward a red line somebody can see.
 */
const named = (text) => {
  const hits = [];
  let block = false;
  text.split('\n').forEach((l, i) => {
    let t = l.trim();
    if (block) { const end = t.indexOf('*/'); if (end < 0) return; block = false; t = t.slice(end + 2).trim(); }
    if (t.startsWith('/*')) { const end = t.indexOf('*/', 2); if (end < 0) { block = true; return; } t = t.slice(end + 2).trim(); }
    if (!t.startsWith('//') && OWN.test(t)) hits.push(i + 1);
  });
  return hits;
};
{
  const made = [
    `// The app's half is read as text (${MAIN}).`,
    '/**',
    ` * \`${MAIN}\` and the files beside it, every \`DawnPlate*.swift\`.`,
    ' */',
    '  /*',
    `    A block that stars no line (${MAIN}, as one in scripts/enginestate.mjs is written).`,
    '  */',
    `const swift = readFileSync('mac/Sources/ChromaGlassNative/${MAIN}', 'utf8');`,
    'const pipe = read(\'mac/Sources/ChromaGlassNative/DawnPlatePlumbing.swift\');',
    `/* the class's own */ const again = read(\`\${dir}/${MAIN}\`);`,
    'const files = readdirSync(dir).filter((f) => /^DawnPlate.*\\.swift$/.test(f)).sort();',
    'const glob = \'mac/Sources/ChromaGlassNative/DawnPlate*.swift\';',
    'const own = names.filter((n) => n.startsWith(\'DawnPlate\') && n.endsWith(\'.swift\'));',
    'const one = /DawnPlate\\.swift$/.test(path);',
    'const any = /^DawnPlate\\w*\\.swift$/;',
    'const asks = delegate.indexOf(\'DawnPlate.options(\');',
    'const built = /plate = DawnPlate\\(options: DawnPlate\\)/.test(app) && /class\\s+DawnPlate\\s*[:{]/.test(app);',
    'const held = plate.includes(\'extension DawnPlate {\') && plate.includes(\'final class DawnPlateView: NSView {\');',
  ].join('\n');
  const WANT = [8, 10, 11, 12, 13, 14, 15];
  const scripts = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) { if (f.name !== 'node_modules') walk(join(dir, f.name)); } else if (/\.(?:mjs|cjs|js|ts)$/.test(f.name)) scripts.push(join(dir, f.name));
    }
  };
  walk('scripts');
  // The reader and this file are the two that may: the one reads the folder, the other holds it to that.
  const READER = join('scripts', 'dawnPlateSource.mjs');
  const SELF = join('scripts', 'dawnplatesourcetest.mjs');
  const hits = scripts.filter((f) => f !== READER && f !== SELF).flatMap((f) => named(read(f)).map((n) => `${f}:${n}`));
  const gives = Object.keys(reader);
  const handed = gives.filter((k) => typeof reader[k] !== 'function');
  line(same(named(made), WANT) && scripts.includes(READER) && scripts.includes(SELF) && named(read(READER)).length > 0 && hits.length === 0
    && gives.length > 0 && handed.length === 0,
  'one way: no script but the reader names the class\'s own file or lists its files outside a comment, and the reader hands out no name',
  `on made lines the rule names ${JSON.stringify(named(made))} (${JSON.stringify(WANT)}); ${scripts.length} scripts read, ${hits.length ? `${hits.join(', ')}: read the class through dawnPlateSource() of ${READER}` : 'none names or lists it'}; `
    + `the reader hands out ${gives.length - handed.length} functions and ${handed.length ? `${handed.join(', ')}: a name is what a script puts a path of its own together from` : 'nothing else'}`);
}

// ── the reader with a fault in it ───────────────────────────────────────────

/**
 * One fault each: `find` is a piece of the reader that stands in it once, `put` is what
 * the fault writes there, and `red` names the lines that have to be red on that copy.
 */
const FAULTS = [
  { what: 'the class\'s own file is read alone, as thirteen reads did', red: ['moved', 'here'],
    find: String.raw`dawnPlateFiles(root).map((f) => readFileSync(join(root, DIR, f), 'utf8')).join('\n')`, put: 'readFileSync(join(root, DIR, MAIN), \'utf8\')' },
  { what: 'the files are taken in the folder\'s own order', red: ['order'], find: '.filter((n) => n !== MAIN).sort()]', put: '.filter((n) => n !== MAIN)]' },
  { what: 'the names are put through a plain sort, as three reads did', red: ['order'], find: '[MAIN, ...plate.filter((n) => n !== MAIN).sort()]', put: '[...plate].sort()' },
  { what: 'the names are sorted by a language\'s alphabet', red: ['order'], find: '.sort()]', put: '.sort((a, b) => a.localeCompare(b))]' },
  { what: 'the files are glued end to end', red: ['seam', 'prefix'], find: String.raw`.join('\n')`, put: '.join(\'\')' },
  { what: 'a folder named like a file of the class is taken for one', red: ['moved'], find: ' && statSync(join(dir, n)).isFile()', put: '' },
  { what: 'any name that holds the class\'s is taken', red: ['others'], find: String.raw`/^DawnPlate.*\.swift$/`, put: String.raw`/DawnPlate.*\.swift/` },
  { what: 'names without the class\'s own file are not refused', red: ['refused'], find: 'if (!plate.includes(MAIN)) throw', put: 'if (false) throw' },
  { what: 'the class\'s own file is read last', red: ['order', 'prefix'], find: '[MAIN, ...plate.filter((n) => n !== MAIN).sort()]', put: '[...plate.filter((n) => n !== MAIN).sort(), MAIN]' },
  { what: 'a link to a file is left out', red: ['moved', 'apart'],
    find: 'readdirSync(dir).filter((n) => isDawnPlateFile(n) && statSync(join(dir, n)).isFile())', put: 'readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name)' },
  { what: 'the reader hands out the name of the class\'s own file', red: ['one way'], find: 'const MAIN = ', put: 'export const MAIN = ' },
];

// A copy that is being shown a fault plants none itself (`DAWN_PLATE_FAULT`). The copies
// run side by side, each in its own folder, from this folder, so `here` and `one way`
// read the repository there as they do here.
if (!process.env.DAWN_PLATE_FAULT) {
  const self = fileURLToPath(import.meta.url);
  const source = read(join(dirname(self), 'dawnPlateSource.mjs'));
  const bench = mkdtempSync(join(tmpdir(), 'dawnplatesource-faults-'));
  const ran = (script) => new Promise((done) => {
    execFile(process.execPath, [script], { env: { ...process.env, DAWN_PLATE_FAULT: '1' }, maxBuffer: 1 << 24 }, (_, stdout) => done(String(stdout)));
  });
  try {
    const went = await Promise.all(FAULTS.map(async ({ find, put }, i) => {
      if (count(source, find) !== 1) return null;
      const at = join(bench, String(i));
      mkdirSync(at);
      writeFileSync(join(at, 'dawnPlateSource.mjs'), source.replace(find, () => put));
      writeFileSync(join(at, 'dawnplatesourcetest.mjs'), read(self));
      return [...(await ran(join(at, 'dawnplatesourcetest.mjs'))).matchAll(/^FAIL (.+?):/gm)].map((m) => m[1]);
    }));
    const above = [...lines];
    FAULTS.forEach(({ what, red }, i) => line(went[i] !== null && red.every((name) => went[i].includes(name)), `fault: ${what}`,
      went[i] === null ? 'its place is not in the reader once, so the fault is stale' : `red there: ${went[i].join(', ') || 'no line'}; it has to turn ${red.join(' and ')} red`));
    const never = above.filter((name) => !went.some((reds) => reds?.includes(name)));
    line(above.length === 9 && never.length === 0, 'shown: every line above has been red under a fault by the end of this run',
      `${above.length} lines (9), ${FAULTS.length} faults; ${never.length ? `never red: ${never.join(', ')}` : 'none was never red'}`);
  } finally {
    rmSync(bench, { recursive: true, force: true });
  }
}

process.exit(failed ? 1 : 0);
