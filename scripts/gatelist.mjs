// Gate A's parity list, held to the Electron app's own check (PLAN.md 54n-11, 54n-A row 36).
//
//   npm run gatelist       read every proof `npm run desktop` makes and every proof 54n-A names,
//                        and say ok/FAIL
//
// Why this exists. Gate A is the day the native Mac app takes the download from the Electron
// app. What makes that safe is one list, 54n-A in docs/plan/: each thing a buyer has today, the
// line of `npm run desktop` that proves it in Electron, and the line that proves it in the
// native app. The list was written by reading `scripts/desktop*.mjs` on 2026-11-29, and it was
// true that day. Since then `desktop` has gained lines the list never heard of: read on
// 2026-12-19, "a window gone", "ambient TV" and "workers" proved three things in Electron that
// no row named, so the native app could have taken the download without anyone asking whether
// it does them. A list that is checked by eye once is the wrong tool for a gate three weeks
// out with the Electron app still taking fixes. So the two sides are read by a program on every
// pull request, and a proof on one side with no name on the other is red, by name.
//
// What counts as a proof. Every line `desktop` prints comes from a call of `check(name, …)` or
// `skip(name, …)` in `scripts/desktop.mjs` and the four modules it hands those two functions
// to. A line's name starts with what it proves, then a colon and the sentence: "quits: closing
// the show with a projector open …". That first part is the proof's name, and it is what
// 54n-A quotes ("quits"). The calls are found with TypeScript's own parser, not a pattern over
// the text, because the text has every shape a pattern trips on: names in backticks with a
// `${…}` in the sentence, a name on the line after `check(`, a name held in a constant, a
// mention of `check(name, ok, detail)` inside a comment. The parser sees calls and nothing
// else. A name that cannot be read to a fixed first part (a function's result, a constant
// that two declarations disagree on) is red on its own line: a proof this cannot name is a
// proof the list cannot be held to, and saying nothing about it would be the hole.
//
// Three more ways the count could come up short, each red:
//   - `check` or `skip` handed to a module that is not `scripts/desktop*.mjs`: its lines would
//     print in `desktop` and never be read here.
//   - a `scripts/desktop*.mjs` file that `desktop.mjs` does not load, or one with no call in
//     it: either its proofs no longer run or they are made under another name.
//   - `npm run desktop` no longer running `scripts/desktop.mjs`.
//
// What counts as named. Inside the 54n-A block (from its heading to the next heading), a
// double-quoted name in a table row's "Electron's proof" cell that says `desktop`, and a
// double-quoted name that follows "`desktop`'s" in the paragraph "Not on the list, and why",
// where a proof that is deliberately no buyer's to lose (Electron's own Metal wall, Syphon
// while it is owed in Electron too) is named with its reason. So adding a line to `desktop`
// has two honest outcomes, a row or a sentence, and no silent one. The other direction is
// held too: a name the list quotes that `desktop` no longer makes is red, because a row whose
// Electron proof is gone reads as covered when nothing covers it.
//
// One name is neither a proof nor on the list, and is written here with its reason
// (NOT_PROOFS) instead of being quoted in the plan: "the run finished" is the script's own
// catch, printed only when the script threw. If `desktop` stops making it, that entry is red as
// stale, the same as a quote would be; and it is set aside only as the one call it is, in
// `desktop.mjs`, so a proof written under that name somewhere else does not hide behind it.
//
// A name covers every line under it, so the lines are counted (LINES). A row says "`desktop`:
// "show server"" and the native app's proof was read against the two lines `desktop` printed
// under that name on the day the row was written. A third `show server: …` line would be a
// third thing the buyer has, and by its name alone it would pass as covered (the review of this
// check added one to a made file and nothing went red). So the number of calls under each name
// is written here, and a number that moves is red with the lines it now stands on: read the new
// line against the row's native proof, then change the number in the same pull request (a bar
// under scripts/, so it is named under "Check changes:" there).
//
// This check retires with what it reads. When the Electron app is deleted (the owner's typed
// words, late January 2027), `scripts/desktop*.mjs` go with it and so does this file and its
// entry in `checks.json`, in that same pull request; until then a missing `desktop.mjs` is red.
import ts from 'typescript';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = /^desktop[\w-]*\.mjs$/;
const ENTRY = 'scripts/desktop.mjs';
const HEADING = '### 54n-A.';
const NOT_PROOFS = {
  'the run finished': "the script's own catch, printed only when the script itself threw: it proves nothing a buyer has",
};
// How many calls `desktop` makes under each name, as counted on 2026-12-19, the day this check
// was written (54n-11a). See "A name covers every line under it" above. About half are a check
// and the skip that stands in for it where it cannot run; the names with several different
// lines under them (projector, OSC closed, licence, entitlements, show server, network off) are
// quoted in the list as "the lines", and reading each of those against its row's native proof
// one by one is its own item (54n-11b). What this number holds is that nothing joins them unread.
const LINES = {
  'system audio': 1, 'Metal wall': 2, 'NDI out': 5, 'Syphon out': 4,
  opens: 1, 'network off': 2, version: 2, icon: 2, 'show server': 2, OSC: 1, 'a window gone': 1,
  'lit plate': 2, live: 1, 'not throttled': 2, projector: 8, 'ambient TV': 1, updates: 2, workers: 2,
  quits: 1, 'the run finished': 1, licence: 4, 'OSC closed': 5, 'no debugger': 2, entitlements: 4,
};

/**
 * The fixed first part of each string a node can be: `[{ head, whole }]`, or null when any
 * road through the node ends somewhere this cannot read. `whole` says nothing follows the
 * head (no `${…}`, no `+`), which is what lets a name with no colon stand as its own name.
 */
function heads(node, valueOf, seen = new Set()) {
  if (ts.isParenthesizedExpression(node)) return heads(node.expression, valueOf, seen);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [{ head: node.text, whole: true }];
  if (ts.isTemplateExpression(node)) return [{ head: node.head.text, whole: false }];
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = heads(node.left, valueOf, seen);
    return left && left.map((h) => ({ head: h.head, whole: false }));
  }
  if (ts.isConditionalExpression(node)) {
    const a = heads(node.whenTrue, valueOf, seen); const b = heads(node.whenFalse, valueOf, seen);
    return a && b ? [...a, ...b] : null;
  }
  if (ts.isIdentifier(node)) {
    const init = valueOf(node);
    if (!init || seen.has(init)) return null;
    return heads(init, valueOf, new Set(seen).add(init));
  }
  return null;
}

/**
 * What a name stands for where it is used: `valueOf(identifier)` gives the one expression it
 * was made from, or null when that cannot be said from the text. The first cut of this check
 * kept every `const x = …` of a file by name, whatever function it stood in, and its review
 * (2026-12-19) showed two silent passes on made files: a parameter called `name` was read as
 * another function's `const name = 'known: …'`, and a `let` given a second value later was
 * read as its first, so a new proof counted as one the list already had. So a name is now
 * followed to its own declaration, the innermost one whose scope holds the use, and it reads
 * only when that is a `const` with a value, or a `let`/`var` with a value that nothing in the
 * file ever assigns to again. A parameter, a loop's variable, a destructured name, an import
 * and a name declared nowhere all read as null, which the caller prints as a problem.
 */
function valuesIn(src) {
  const decls = new Map(); const assigned = new Set();
  const holds = (n) => ts.isBlock(n) || ts.isSourceFile(n) || ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n)
    || ts.isCaseBlock(n) || ts.isModuleBlock(n) || ts.isFunctionLike(n) || ts.isCatchClause(n);
  const blockOver = (n) => { let p = n.parent; while (p && !holds(p)) p = p.parent; return p ?? src; };
  const functionOver = (n) => { let p = n.parent; while (p && !(ts.isSourceFile(p) || ts.isFunctionLike(p))) p = p.parent; return p ?? src; };
  const bound = (name, out = []) => { if (ts.isIdentifier(name)) out.push(name); else for (const el of name.elements) if (ts.isBindingElement(el)) bound(el.name, out); return out; };
  const add = (id, scope, init, fixed) => { if (!decls.has(id.text)) decls.set(id.text, []); decls.get(id.text).push({ scope, init, fixed }); };
  const gather = (node) => {
    if (ts.isVariableDeclaration(node)) {
      const list = node.parent;
      if (ts.isVariableDeclarationList(list)) {
        const fixed = !!(list.flags & ts.NodeFlags.Const); const blocky = fixed || !!(list.flags & ts.NodeFlags.Let);
        const loop = ts.isForStatement(list.parent) || ts.isForOfStatement(list.parent) || ts.isForInStatement(list.parent);
        const scope = !blocky ? functionOver(node) : loop ? list.parent : blockOver(list);
        const plain = ts.isIdentifier(node.name);
        for (const id of bound(node.name)) add(id, scope, plain && !loop ? node.initializer ?? null : null, fixed);
      } else for (const id of bound(node.name)) add(id, list, null, true); // catch (err)
    } else if (ts.isParameter(node)) {
      for (const id of bound(node.name)) add(id, node.parent, null, true);
    } else if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) && node.name) {
      add(node.name, blockOver(node), null, true);
    } else if (ts.isImportSpecifier(node) || ts.isNamespaceImport(node) || (ts.isImportClause(node) && node.name)) {
      add(node.name, src, null, true);
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const into = (n) => { if (ts.isIdentifier(n)) assigned.add(n.text); else ts.forEachChild(n, into); };
      into(node.left);
    } else if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && ts.isIdentifier(node.operand)
      && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
      assigned.add(node.operand.text);
    }
    ts.forEachChild(node, gather);
  };
  gather(src);
  return (id) => {
    const here = (decls.get(id.text) ?? []).filter((d) => d.scope.pos <= id.pos && id.end <= d.scope.end)
      .sort((a, b) => (a.scope.end - a.scope.pos) - (b.scope.end - b.scope.pos))[0];
    if (!here || !here.init) return null;
    return here.fixed || !assigned.has(id.text) ? here.init : null;
  };
}

/** A name's first part: before its colon; with none, before its comma; with neither, itself if nothing follows. */
function firstPart({ head, whole }) {
  const colon = head.indexOf(':');
  if (colon > 0) return head.slice(0, colon).trim();
  const comma = head.indexOf(',');
  if (comma > 0) return head.slice(0, comma).trim();
  return whole && head.trim() ? head.trim() : null;
}

/**
 * Every proof the given sources make. `files` is `{ 'scripts/desktop.mjs': text, … }`.
 * Returns `{ proofs: Map(name → ['file:line', …]), problems: [text, …], entry }`.
 */
export function proofsMade(files, entry = ENTRY) {
  const proofs = new Map(); const problems = [];
  const loads = new Map();
  for (const [file, text] of Object.entries(files)) {
    const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const at = (node) => `${file}:${src.getLineAndCharacterOfPosition(node.getStart(src)).line + 1}`;
    // What each imported name comes from, and what each name stands for where it is used.
    const from = new Map(); const mine = new Set(); const valueOf = valuesIn(src);
    const gather = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const spec = node.moduleSpecifier.text;
        if (/^\.\/desktop[\w-]*\.mjs$/.test(spec)) mine.add(`scripts/${spec.slice(2)}`);
        const names = node.importClause?.namedBindings;
        if (names && ts.isNamedImports(names)) for (const el of names.elements) from.set(el.name.text, spec);
        if (node.importClause?.name) from.set(node.importClause.name.text, spec);
      }
      ts.forEachChild(node, gather);
    };
    gather(src);
    loads.set(file, mine);
    let calls = 0;
    const walk = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && (node.expression.text === 'check' || node.expression.text === 'skip')) {
        calls++;
        const first = node.arguments[0];
        const read = first ? heads(first, valueOf) : null;
        const parts = read ? read.map(firstPart) : null;
        if (!parts || parts.some((p) => !p)) {
          problems.push(`${at(node)}: a ${node.expression.text}( whose name cannot be read to a fixed first part (${first ? first.getText(src).slice(0, 60) : 'no name'}): write the name as a string that starts with what it proves and a colon, or teach scripts/gatelist.mjs this shape`);
        } else {
          for (const p of new Set(parts)) { if (!proofs.has(p)) proofs.set(p, []); proofs.get(p).push(at(node)); }
        }
      }
      // Every other place the words `check` and `skip` stand. A proof is counted above only
      // as a plain call, `check('…')`, so each other use must be one of three things this can
      // follow: the name being made (a declaration, a parameter, `{ check }` taken apart under
      // its own name), the name handed on by that same name (`{ check }`, `{ check: check }`)
      // to a function that comes from a file read here, or the plain call itself. Anything
      // else is a road a proof can take past this check, and is a problem by its line: the
      // review's made files added `h.check('new: …')` and `check.call(null, 'new: …')` to a
      // module with one plain call in it and nothing went red; `{ check: say }` in a
      // parameter list did the same wherever the module also made one plain call.
      if (ts.isIdentifier(node) && (node.text === 'check' || node.text === 'skip')) {
        const p = node.parent;
        const called = ts.isCallExpression(p) && p.expression === node;
        const declared = ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p)) && p.name === node)
          || (ts.isBindingElement(p) && p.name === node && (!p.propertyName || (ts.isIdentifier(p.propertyName) && p.propertyName.text === node.text)))
          || (ts.isBindingElement(p) && p.propertyName === node && ts.isIdentifier(p.name) && p.name.text === node.text)
          || (ts.isImportSpecifier(p) && !p.propertyName)
          || (ts.isPropertyAssignment(p) && p.name === node && ts.isIdentifier(p.initializer) && p.initializer.text === node.text);
        const handed = (ts.isShorthandPropertyAssignment(p) && p.name === node)
          || (ts.isPropertyAssignment(p) && p.initializer === node && ts.isIdentifier(p.name) && p.name.text === node.text);
        if (handed) {
          let call = p; while (call && !ts.isCallExpression(call)) call = call.parent;
          const callee = call && ts.isIdentifier(call.expression) ? call.expression.text : null;
          const spec = callee ? from.get(callee) : null;
          if (!spec || !/^\.\/desktop[\w-]*\.mjs$/.test(spec)) {
            problems.push(`${at(node)}: \`${node.text}\` is handed to ${callee ? `${callee}()${spec ? ` from ${spec}` : ', which is not imported from a scripts/desktop*.mjs file'}` : 'something that is not a plain call'}: the lines it prints there are not read by this check. Name that module desktop-<what>.mjs, or teach scripts/gatelist.mjs to read it`);
          }
        } else if (!called && !declared) {
          problems.push(`${at(node)}: \`${node.text}\` is used in a way this check cannot follow (${p.getText(src).replace(/\s+/g, ' ').slice(0, 60)}): a proof is read only from a plain ${node.text}('…') call, and the function only as { ${node.text} } handed by that name to a scripts/desktop*.mjs module. Write it so, or teach scripts/gatelist.mjs this shape`);
        }
      }
      ts.forEachChild(node, walk);
    };
    walk(src);
    if (!calls) problems.push(`${file}: no check( or skip( call in it: its proofs are made under another name, or it makes none and should not be named desktop*.mjs`);
  }
  if (!(entry in files)) problems.push(`${entry} is not there: if the Electron app has been deleted, delete scripts/gatelist.mjs and its entry in scripts/checks.json in that same pull request`);
  else {
    // Every file read here must be one `desktop` really loads, by its imports from the entry.
    const reached = new Set([entry]); const queue = [entry];
    while (queue.length) for (const next of loads.get(queue.pop()) ?? []) if (!reached.has(next)) { reached.add(next); queue.push(next); }
    for (const file of Object.keys(files)) if (!reached.has(file)) problems.push(`${file} is not loaded by ${entry}: the proofs in it do not run`);
    for (const file of reached) if (!(file in files)) problems.push(`${entry} loads ${file}, which was not read`);
  }
  return { proofs, problems, entry };
}

/** The 54n-A block of one plan file's text, or null. */
function blockOf(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.startsWith(HEADING));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^#{1,3} /.test(l));
  if (end < 0) end = lines.length;
  return { lines: lines.slice(start, end), start };
}

/**
 * Every proof the list names. `plan` is `{ 'docs/plan/54-….md': text, … }`.
 * Returns `{ named: Map(name → ['file:line', …]), problems }`.
 */
export function proofsNamed(plan) {
  const named = new Map(); const problems = [];
  const holders = Object.entries(plan).filter(([, text]) => text.split('\n').some((l) => l.startsWith(HEADING)));
  if (holders.length !== 1) {
    problems.push(`${holders.length} files under docs/plan/ have a line starting "${HEADING}" (${holders.map(([f]) => f).join(', ') || 'none'}): the parity list must stand in exactly one place`);
    return { named, problems };
  }
  const [file, text] = holders[0];
  if (text.split('\n').filter((l) => l.startsWith(HEADING)).length !== 1) { problems.push(`${file} has more than one "${HEADING}" heading`); return { named, problems }; }
  const { lines, start } = blockOf(text);
  const add = (name, i) => { if (!named.has(name)) named.set(name, []); named.get(name).push(`${file}:${start + i + 1}`); };
  let rows = 0; let aside = 0;
  lines.forEach((line, i) => {
    if (/^\|\s*\d+\s*\|/.test(line)) {
      // | # | What the buyer has | Electron's proof | … : the third cell.
      const cell = line.split('|')[3] ?? '';
      if (!cell.includes('`desktop`')) return;
      rows++;
      for (const m of cell.matchAll(/"([^"]+)"/g)) add(m[1], i);
    } else if (line.startsWith('**Not on the list, and why.**')) {
      // The paragraph, to its blank line, read as one string: it is wrapped prose, so a
      // name can sit on any of its lines, and a wrap can fall between "`desktop`'s" and
      // the name. (The first run on the real list read only the paragraph's first line and
      // called "Metal wall" unnamed, which stood four lines down.)
      aside++;
      let end = i;
      while (end + 1 < lines.length && lines[end + 1].trim() !== '') end++;
      const para = lines.slice(i, end + 1).join(' ');
      for (const m of para.matchAll(/`desktop`'s\s+"([^"]+)"/g)) add(m[1], i);
    }
  });
  if (!rows) problems.push(`${file}: no row of 54n-A names \`desktop\` in its "Electron's proof" cell: the table's shape changed and nothing was read`);
  if (aside !== 1) problems.push(`${file}: ${aside} paragraphs start "**Not on the list, and why.**" inside 54n-A; one is where a proof that is no buyer's to lose is named`);
  return { named, problems };
}

/** The lines of the verdict: `[{ name, ok, detail }]`. */
export function verdict({ proofs, problems: a, entry = ENTRY }, { named, problems: b }, notProofs = NOT_PROOFS, lines = LINES) {
  const out = [];
  const unread = [...a, ...b];
  out.push({ name: 'both sides were read whole', ok: unread.length === 0 && proofs.size > 0 && named.size > 0,
    detail: unread.length ? unread.join('; ') : `${proofs.size} proofs in ${[...new Set([...proofs.values()].flat().map((w) => w.split(':')[0]))].length} files, ${named.size} names in the list` });
  const unnamed = [...proofs.keys()].filter((p) => !named.has(p) && !(p in notProofs));
  out.push({ name: "every proof `desktop` makes is named in 54n-A, in a row's Electron's proof or in \"Not on the list, and why\"", ok: unnamed.length === 0,
    detail: unnamed.length ? unnamed.map((p) => `"${p}" (${proofs.get(p)[0]})`).join(', ') + ': give each a row with the native app\'s proof, or name it in "Not on the list, and why" with the reason' : `${[...proofs.keys()].filter((p) => named.has(p)).length} named` });
  const gone = [...named.keys()].filter((n) => !proofs.has(n));
  out.push({ name: 'every proof 54n-A names is one `desktop` still makes', ok: gone.length === 0,
    detail: gone.length ? gone.map((n) => `"${n}" (${named.get(n)[0]})`).join(', ') + ': the row reads as covered by a line that no longer exists' : `${named.size} found` });
  const stale = Object.keys(notProofs).filter((n) => !proofs.has(n));
  const both = Object.keys(notProofs).filter((n) => named.has(n));
  // Set aside as the one call it is: a second call under the name, or the call in another
  // file, is a line nobody decided to set aside.
  const more = Object.keys(notProofs).filter((n) => proofs.has(n) && (proofs.get(n).length !== 1 || !proofs.get(n)[0].startsWith(`${entry}:`)));
  out.push({ name: `the names this check sets aside are still made, once each in ${entry}, and are not also on the list`, ok: stale.length === 0 && both.length === 0 && more.length === 0,
    detail: stale.length || both.length || more.length ? [stale.length ? `no longer made: ${stale.join(', ')}` : '', both.length ? `also named in 54n-A: ${both.join(', ')}` : '', more.length ? `made more than once or outside ${entry}: ${more.map((n) => `"${n}" (${proofs.get(n).join(', ')})`).join(', ')}` : ''].filter(Boolean).join('; ') : Object.keys(notProofs).map((n) => `"${n}"`).join(', ') || 'none' });
  const moved = [...proofs.keys()].filter((p) => lines[p] !== proofs.get(p).length);
  const lost = Object.keys(lines).filter((n) => !proofs.has(n));
  out.push({ name: 'each name stands on as many lines as when the list was read against them', ok: moved.length === 0 && lost.length === 0,
    detail: moved.length || lost.length
      ? [...moved.map((p) => `"${p}" is ${proofs.get(p).length} line${proofs.get(p).length === 1 ? '' : 's'} (${proofs.get(p).join(', ')}), counted as ${lines[p] ?? 'none'}`), ...lost.map((n) => `"${n}" is counted as ${lines[n]} and is no longer made`)].join('; ')
        + ': read each line that is new against its row\'s native proof, then change the number in LINES in scripts/gatelist.mjs'
      : `${Object.values(lines).reduce((a, n) => a + n, 0)} lines under ${Object.keys(lines).length} names` });
  return out;
}

/** The repository's own two sides. */
function readRepo(root = ROOT) {
  const files = {};
  for (const f of readdirSync(join(root, 'scripts')).filter((f) => SOURCES.test(f)).sort()) files[`scripts/${f}`] = readFileSync(join(root, 'scripts', f), 'utf8');
  const plan = {};
  const into = (dir) => {
    for (const f of readdirSync(dir).sort()) {
      const p = join(dir, f);
      // The log and the needs queue quote the list; they are not the list.
      if (statSync(p).isDirectory()) { if (f !== 'log' && f !== 'needs') into(p); } else if (f.endsWith('.md')) plan[relative(root, p)] = readFileSync(p, 'utf8');
    }
  };
  if (existsSync(join(root, 'docs/plan'))) into(join(root, 'docs/plan'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  return { files, plan, script: pkg.scripts?.desktop ?? '' };
}

/**
 * The check on itself, on made sources and a made list: each way the two sides can part is put
 * in on purpose and must come out red by name, and the agreeing pair must come out all ok. A
 * check of two texts that has never been seen red on a known difference proves only that it runs.
 */
function selfTest() {
  const out = [];
  const say = (name, ok, detail = '') => out.push({ name: `self: ${name}`, ok: !!ok, detail });
  const entry = [
    "import { otherLine } from './desktop-other.mjs';",
    "import { helper } from './frame.mjs';",
    'const check = (name, ok) => {}; const skip = (name, why) => {};',
    '/* a comment that says check(\'ghost: never a call\', true) and `skip(name, why)` */',
    "// check('ghost two: nor this', true);",
    "check('opens: the show opens', true);",
    'check("it\'s here: a double-quoted name", true);',
    'for (const how of [1]) { if (how) check(`not slowed: the show ${how} keeps going`, true); else skip(`not slowed, ${how}`, "why"); }',
    'check(',
    "  'next line: the name is on the line after', true);",
    'const NAME = "held: a name in a constant"; check(NAME, true);',
    "skip('bare name', 'no colon and nothing after');",
    "check('the run finished', false);",
    'await otherLine({ check, skip });',
  ].join('\n');
  const other = "export async function otherLine({ check, skip }) { const name = `far: a line in a module of its own, ${1} times`; if (!1) { skip(name, 'x'); return; } return check(name, true); }";
  const files = { 'scripts/desktop.mjs': entry, 'scripts/desktop-other.mjs': other };
  const list = (rows, aside = "**Not on the list, and why.** The first is Electron's alone, in prose that wraps\nas the real paragraph does: `desktop`'s\n\"held\" line. A quote that is not a proof: \"nobody\".") => ({
    'docs/plan/54-made.md': ['## 54n. Made', '', HEADING + ' The made list', '', "| # | What the buyer has | Electron's proof | Native today | Native's proof | Item | Size | Gate |", '|---|---|---|---|---|---|---|---|',
      ...rows, '', aside, '', '## 54p. After', '', '| 9 | Outside the block | `desktop`: "outside" | - | - | - | S | yes |'].join('\n'),
  });
  const rows = [
    '| 1 | It opens | `desktop`: "opens", "it\'s here" | done | `macshell` | 13 | S | yes |',
    '| 2 | It keeps going | `desktop`: "not slowed"; `other` | done | "not a desktop quote" | 13 | S | yes |',
    '| 3 | The rest | `desktop`: "next line", "bare name", "far" | owed | - | 13 | S | yes |',
    '| 4 | No check holds it | none (`powerSaveBlocker` in "main.js") | done | - | 13 | S | yes |',
  ];
  // The made sources' own count, so each case below is red on the one line it is about; the
  // count's own cases hand in a count that differs.
  const countsOf = (m) => Object.fromEntries([...m.proofs].map(([k, w]) => [k, w.length]));
  const verdictOn = (m, n, lines = countsOf(m)) => verdict(m, n, NOT_PROOFS, lines);
  const made = proofsMade(files);
  const want = ['opens', "it's here", 'not slowed', 'next line', 'held', 'bare name', 'the run finished', 'far'];
  say('every shape of name is read to its first part, and a mention in a comment is not a call',
    made.problems.length === 0 && want.every((w) => made.proofs.has(w)) && made.proofs.size === want.length,
    `${[...made.proofs.keys()].join(' | ')}${made.problems.length ? `; ${made.problems.join('; ')}` : ''}`);
  const good = verdictOn(made, proofsNamed(list(rows)));
  say('the agreeing pair is all ok, and a quote outside the block or in another cell is not a name', good.every((l) => l.ok), good.filter((l) => !l.ok).map((l) => `${l.name}: ${l.detail}`).join('; '));
  const red = (lines, i, word) => !lines[i].ok && lines[i].detail.includes(word) && lines.every((l, j) => j === i || l.ok);
  const added = verdictOn(proofsMade({ ...files, 'scripts/desktop.mjs': entry + "\ncheck('new thing: a proof added to desktop', true);" }), proofsNamed(list(rows)));
  say('a proof added to `desktop` and not to the list is red, by name, and nothing else is', red(added, 1, '"new thing"'), added.map((l) => `${l.ok ? 'ok' : 'FAIL'} ${l.detail}`).join(' / '));
  const dropped = verdictOn(made, proofsNamed(list(rows.map((r) => r.replace(', "far"', '')))));
  say('a name taken off the list is red, by name', red(dropped, 1, '"far"'), dropped[1].detail);
  const asideGone = verdictOn(made, proofsNamed(list(rows, '**Not on the list, and why.** Nothing.')));
  say('a proof named only in "Not on the list" is red once that sentence goes', red(asideGone, 1, '"held"'), asideGone[1].detail);
  const stale = verdictOn(made, proofsNamed(list([...rows, '| 5 | Gone | `desktop`: "long gone" | - | - | - | S | yes |'])));
  say('a name the list quotes that `desktop` no longer makes is red, by name', red(stale, 2, '"long gone"'), stale[2].detail);
  const noCatch = verdictOn(proofsMade({ ...files, 'scripts/desktop.mjs': entry.replace("check('the run finished', false);", '') }), proofsNamed(list(rows)));
  say('a name set aside here that is no longer made is red', red(noCatch, 3, 'the run finished'), noCatch[3].detail);
  const opaque = proofsMade({ ...files, 'scripts/desktop.mjs': entry + '\ncheck(nameOf(1), true); check(`${1}: starts with a hole`, true);' });
  say('a name that cannot be read is red on its own line, twice here', opaque.problems.length === 2 && opaque.problems.every((p) => p.includes('cannot be read')) && !verdictOn(opaque, proofsNamed(list(rows)))[0].ok, opaque.problems.join('; ').slice(0, 200));
  const away = proofsMade({ ...files, 'scripts/desktop.mjs': entry + '\nawait helper({ check }); const mine = check;' });
  say('`check` handed to a module this does not read, or kept under another name, is red', away.problems.length === 2 && away.problems[0].includes('is handed to helper()') && away.problems[1].includes('cannot follow'), away.problems.join('; ').slice(0, 240));
  // The three roads the review took past the first version: each added a line `desktop` would
  // print, beside a plain call so the file still had one, and nothing was red.
  const roads = ["h.check('new: through a member', true);", "check.call(null, 'new: through call', true);", "const late = ({ check: say }) => say('new: under another name', true);"]
    .map((add) => proofsMade({ ...files, 'scripts/desktop.mjs': `${entry}\n${add}` }));
  say('a proof made through `h.check(…)`, `check.call(…)` or `{ check: say }` is red on its line, not silently uncounted',
    roads.every((r) => r.problems.length === 1 && r.problems[0].includes('cannot follow') && !r.proofs.has('new') && !verdictOn(r, proofsNamed(list(rows)))[0].ok),
    roads.map((r) => r.problems.join('; ').slice(0, 70)).join(' / '));
  // A name is read where it stands: a parameter called `name` is not another function's
  // constant `name`, and a `let` given a second value is not its first.
  const shadow = proofsMade({ ...files, 'scripts/desktop.mjs': `${entry}\nfunction later(name) { check(name, true); } const name = 'known: a constant beside it';` });
  const again = proofsMade({ ...files, 'scripts/desktop.mjs': `${entry}\nlet label = 'first: a value'; label = 'second: another'; check(label, true);` });
  say('a parameter is not read as a constant of the same name elsewhere, nor a reassigned `let` as its first value',
    [shadow, again].every((r) => r.problems.length === 1 && r.problems[0].includes('cannot be read')) && !shadow.proofs.has('known') && !again.proofs.has('first'),
    [shadow, again].map((r) => r.problems.join('; ').slice(0, 70)).join(' / '));
  const longer = verdictOn(proofsMade({ ...files, 'scripts/desktop.mjs': `${entry}\ncheck('opens late: a name that only starts like one on the list', true);` }), proofsNamed(list(rows)));
  say('a name is matched whole: "opens late" is not covered by "opens" on the list', red(longer, 1, '"opens late"'), longer[1].detail.slice(0, 120));
  const third = proofsMade({ ...files, 'scripts/desktop.mjs': `${entry}\ncheck('opens: and a second thing the buyer has', true);` });
  const thirdLines = verdictOn(third, proofsNamed(list(rows)), countsOf(made));
  const ghost = verdictOn(made, proofsNamed(list(rows)), { ...countsOf(made), ghost: 1 });
  say('a second line under a name the list already quotes is red by its count, and so is a count for a name no longer made',
    red(thirdLines, 4, '"opens" is 2 lines') && red(ghost, 4, '"ghost" is counted as 1'), `${thirdLines[4].detail.slice(0, 90)} / ${ghost[4].detail.slice(0, 60)}`);
  const elsewhere = verdictOn(proofsMade({ ...files, 'scripts/desktop-other.mjs': other.replace('return check(name, true);', "check('the run finished', true); return check(name, true);") }), proofsNamed(list(rows)));
  say('a name set aside here is set aside as its one call in the entry: a second call under it, in another file, is red', red(elsewhere, 3, 'desktop-other.mjs'), elsewhere[3].detail.slice(0, 140));
  const unloaded = proofsMade({ ...files, 'scripts/desktop-stray.mjs': "export const stray = ({ check }) => check('stray: never loaded', true);" });
  const empty = proofsMade({ ...files, 'scripts/desktop-other.mjs': 'export async function otherLine({ say }) { say("far: under another name"); }' });
  const noEntry = proofsMade({ 'scripts/desktop-other.mjs': other });
  say('a desktop file the entry does not load, one with no call in it, and a missing entry are each red',
    unloaded.problems.some((p) => p.includes('desktop-stray.mjs is not loaded')) && empty.problems.some((p) => p.includes('no check( or skip( call')) && noEntry.problems.some((p) => p.includes('is not there')),
    [unloaded.problems, empty.problems, noEntry.problems].map((p) => p.length).join(', ') + ' problems');
  const twice = proofsNamed({ ...list(rows), 'docs/plan/archive/54-made.md': list(rows)['docs/plan/54-made.md'] });
  const none = proofsNamed({ 'docs/plan/54-made.md': '## 54n. Made\n\nno list here' });
  const shape = proofsNamed(list(rows.map((r) => r.replace('`desktop`', 'desktop'))));
  say('a list that stands twice, nowhere, or in a table whose rows no longer name `desktop` is red, not empty',
    twice.problems.length === 1 && none.problems.length === 1 && shape.problems.some((p) => p.includes('no row')) && !verdictOn(made, shape)[0].ok,
    [twice.problems[0], none.problems[0], shape.problems[0]].map((p) => String(p).slice(0, 60)).join(' / '));
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { files, plan, script } = readRepo();
  const lines = [...selfTest()];
  lines.push({ name: '`npm run desktop` runs scripts/desktop.mjs', ok: /\bnode scripts\/desktop\.mjs\b/.test(script), detail: script || 'no such script: if the Electron app has been deleted, this check goes in that same pull request' });
  lines.push(...verdict(proofsMade(files), proofsNamed(plan)));
  for (const l of lines) console.log(`${l.ok ? ' ok ' : 'FAIL'}  ${l.name}${l.detail ? ` — ${l.detail}` : ''}`);
  const fails = lines.filter((l) => !l.ok).length;
  console.log(fails ? `\n${fails} FAIL` : '\ngatelist: all ok');
  process.exit(fails ? 1 : 0);
}
