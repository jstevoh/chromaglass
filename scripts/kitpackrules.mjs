/**
 * What `kitpackcheck.mjs` knows by heart, beside it so neither file grows past
 * what can be read at a sitting: the words that are never to leave, how closed
 * code is told from open, how a workflow file is read, and the hook that sees
 * a program reach for the network. None of it runs anything of its own.
 *
 * Every rule here was widened once after a reviewer walked through it (PLAN
 * 61d-1). What got past the first draft is said beside the rule, because each
 * of those is what a narrower rule would let past again.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

/** Every file under a folder, sorted, `.git` and node_modules left out. */
export const walk = (dir, base = dir) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === '.git' || e.name === 'node_modules') return [];
  const p = join(dir, e.name);
  return e.isDirectory() ? walk(p, base) : [relative(base, p)];
}).sort();
export const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
/** Text by what is in it and not by its name: a list of endings let a home folder through in `x.sh`, `.env.local` and `x.js.map`. */
const text = (f) => { const t = read(f); return t.includes('\0') ? '' : t; };

/**
 * Never in a file a stranger gets.
 *
 * An address: a `user:password@host` in a link is not one, nor a version
 * (`name@1.2.3`), nor git's own `git@`. Only a `://` before it excuses it: the
 * first draft excused any colon, and so `mailto:` and `Email:` as well.
 * A model: ids are written with a hyphen and a number after the name, which is
 * the one form the first draft did not see.
 */
const PRIVATE = [
  [/\/Users\/[a-z]|\/home\/[a-z]|\/root\/|\/mnt\/[a-z]|\b[a-z]:\\{1,2}Users\\{1,2}[a-z]/i, 'a home or machine folder'],
  [/(?<!:\/\/[^\s@]*|[\w.%+-])(?!git@)[A-Za-z0-9._%+-]+@(?!example\.(?:com|org)|anthropic\.com)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[a-z]{2,}/, 'an address'],
  [/\b(?:(?:claude-)?(?:opus|sonnet|haiku|fable)(?![a-z])|gpt-?\d|gemini)/i, "a model's name"],
  [/AIza[\w-]{10}|npm_[A-Za-z0-9]{20}|gh[pousr]_\w{20}|github_pat_|sk-ant-|sk_live_|AKIA[A-Z0-9]{16}|-----BEGIN/, 'a key'],
  [/owner-mac|\.workers\.dev|OWNER_UID/, "one of the owner's own machines"],
  // By its own names: a "tunnel" alone is also a look, the slit camera's.
  [/tunnel-worker|tunnel\.js|tunnelMain|tunnel mode|'tunnel'|`tunnel|CHROMAGLASS_(?:RELAY|TUNNEL)/, "the owner's own relay"],
];
export const privates = (root) => walk(root).flatMap((f) => text(join(root, f)).split('\n').flatMap((l, i) => PRIVATE.filter(([re]) => re.test(l)).map(([re, what]) => `${f}:${i + 1} ${what} (“${l.match(re)[0].slice(0, 40)}”)`)));

/** A plan item, our plan by name, or "the owner", in a page. The letters left out of the short form are units: `10s`, `12v`, `16px`. */
const INSIDE = /\bPLAN\b|\b[Tt]he owner\b|\b\d\d[a-z]{1,2}-\d+\b|\b\d\d(?:[a-fijlnpqrtuyz]|[a-f][j-l])\b/;
export const inside = (root, pages) => pages.flatMap((f) => read(join(root, f)).split('\n').flatMap((l, i) => (INSIDE.test(l) ? [`${f}:${i + 1} ${l.match(INSIDE)[0]}`] : [])));

/**
 * Closed code is known by its lines and not by its name: six lines in a row,
 * blank and very short ones left out, that are also six in a row somewhere in
 * `src/` or `server/`, or in the three programs of `mcp/` that stay. Every text
 * file is asked, since the first draft asked only those named like code and the
 * guard went out as `assistant.txt`. Squeezed onto one line it has no six
 * lines, so a line longer than any person writes is refused too: the longest
 * in what goes out today is about 1,550 letters.
 *
 * `kit/` is not asked, since its files are open already and must be ours byte
 * for byte (its table of refusals is the same as the server's, in the
 * contract's own words); the assistant's server has none today.
 */
const RUN = 6, WIDE = 4_000;
const CODE = /\.(m?[jt]sx?|cjs|wgsl)$/;
const runsOf = (t) => { const l = t.split('\n').map((x) => x.trim()).filter((x) => x.length > 12); return l.slice(0, Math.max(0, l.length - RUN + 1)).map((_, i) => l.slice(i, i + RUN).join('\n')); };
export function closedIn(root, stays) {
  const ours = new Map(['src', 'server'].flatMap((d) => walk(d).map((f) => join(d, f))).filter((f) => CODE.test(f)).concat(stays).flatMap((f) => runsOf(read(f)).map((r) => [r, f])));
  const found = walk(root).filter((f) => !f.startsWith('kit/')).flatMap((f) => {
    const t = text(join(root, f)), hit = runsOf(t).find((r) => ours.has(r));
    if (hit) return [`${f} has “${hit.split('\n')[0].slice(0, 60)}” and what follows it in ${ours.get(hit)}`];
    const wide = Math.max(0, ...t.split('\n').map((l) => l.length));
    return wide > WIDE && !f.endsWith('.svg') ? [`${f} has a line of ${wide.toLocaleString('en-US')} letters, which nobody can read`] : [];
  });
  return { found, against: ours.size, run: RUN };
}

/** A workflow as it runs: comments gone, and a line carried on with `\` joined up. */
export const flow = (t) => t.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n').replace(/\\\n\s*/g, ' ');
/** What starts it, in any of the three ways that can be written: `on: x`, `on: [x, y]`, or a line each. */
export function triggers(t) {
  const [, line, block] = t.match(/^["']?on["']?:[ \t]*([^\n]*)\n((?:[ \t]+[^\n]*\n|\n)*)/m) ?? [];
  return line?.trim() ? line.match(/\w+/g) ?? [] : [...(block ?? '').matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
}
/** `npm test` as a step's `run:`, or on a line of its own in a longer one. */
export const TEST = /^\s*(?:- )?(?:run:\s*)?npm test\s*$/m;
/**
 * Whether a release tests before each thing it sends. Two jobs run side by side
 * unless one `needs` the other, so the order of the lines says nothing between
 * jobs: a test in a job of its own, with no `needs`, is a test nobody waits for.
 */
export function testedFirst(t, sends) {
  const jobs = Object.fromEntries((t.split(/^jobs:\s*$/m)[1] ?? '').split(/^ {2}(?=[\w-]+:\s*$)/m).slice(1).map((j) => [j.match(/^[\w-]+/)[0], j]));
  const needs = (j) => (j.match(/^ {4}needs:\s*((?:.|\n {6,}-)*)/m)?.[1].match(/[\w-]+/g) ?? []).filter((n) => jobs[n]);
  const tested = (n, seen = []) => TEST.test(jobs[n]) || needs(jobs[n]).some((m) => !seen.includes(m) && tested(m, [...seen, n]));
  return sends.map((re) => { const n = Object.keys(jobs).find((k) => re.test(jobs[k])); return !!n && (TEST.test(jobs[n]) ? jobs[n].search(TEST) < jobs[n].search(re) : needs(jobs[n]).some((m) => tested(m))); });
}

/**
 * What is wrong with the packages a tree asks for, a line each. `imports` is the
 * bundler's own list, `{ file: [{ path, external }] }`; `packages(dir)` is that
 * folder's package.json, or null.
 *
 * A file's packages are listed in the nearest package.json at or above it, which
 * is where Node looks and where `npm install` puts them. The root's may list only
 * `ws`, and need not where Node 22 is asked for, so `npx chromaglass-mcp` brings
 * nothing else with it. `kit/` has a package.json of its own, for one thing in it:
 * the add-on tester in `kit/try/`, whose sandbox is a WebAssembly build that has to
 * be the app's own, to the version. The first draft of this rule allowed nothing but
 * `ws` anywhere and turned the tester away. Allowing whatever `kit/package.json`
 * lists would have been too loose: the checker and the pretend show could then
 * come to need an install without a line going red.
 */
const SANDBOX = 'kit/try/', TESTER = 'kit/try.mjs';
export function unlisted(imports, packages, builtin) {
  const wrong = [], root = packages('.') ?? {}, from = Number(String(root.engines?.node ?? '').match(/\d+/)?.[0]);
  const lists = (p) => ({ ...p?.dependencies, ...p?.optionalDependencies });
  const near = (f) => { for (let d = dirname(f); d !== '.'; d = dirname(d)) if (packages(d)) return d; return '.'; };
  for (const name of Object.keys(lists(root))) if (name !== 'ws') wrong.push(`package.json lists ${name}`);
  if (!(from >= 22) && !lists(root).ws) wrong.push('Node 20 is promised and ws is not listed');
  for (const [name, version] of Object.entries(lists(packages('kit')))) if (!/^\d+\.\d+\.\d+$/.test(version)) wrong.push(`kit/package.json lists ${name} at ${version}, not one exact version`);
  for (const [f, list] of Object.entries(imports)) for (const { path, external } of list) {
    if (!external) { if (path.startsWith(SANDBOX) && !f.startsWith(SANDBOX) && f !== TESTER) wrong.push(`${f} imports ${path}, and so needs its packages`); continue; }
    if (builtin(path)) continue;
    const name = path.split('/').slice(0, path.startsWith('@') ? 2 : 1).join('/'), dir = near(f);
    if (dir === '.' && name === 'ws' && from >= 22) continue;
    if (!lists(packages(dir))[name]) wrong.push(`${f} asks for ${name}, which ${dir === '.' ? '' : `${dir}/`}package.json does not list`);
    else if (dir !== '.' && !f.startsWith(SANDBOX)) wrong.push(`${f} asks for ${name}, and only ${SANDBOX} may need an install`);
  }
  return [...new Set(wrong)];
}

/**
 * Loaded into every Node program a check starts with it (`NODE_OPTIONS`): a
 * connection to anywhere but this computer is written down in `log` and ends
 * the program, and `KITPACK_DAYS` moves its clock on. The note is what counts,
 * since a program may take a failed fetch for "not today" and end well.
 */
export function writeHook(file, log) {
  writeFileSync(file, `import net from 'node:net';
import { appendFileSync } from 'node:fs';
const was = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...a) {
  const o = Array.isArray(a[0]) ? a[0][0] : typeof a[0] === 'object' ? a[0] : { port: a[0], host: typeof a[1] === 'string' ? a[1] : undefined };
  if (o.path || !o.host || /^(localhost|127\\.|::1$|\\[::1\\])/.test(o.host)) return was.apply(this, a);
  appendFileSync(${JSON.stringify(log)}, o.host + '\\n'); process.stderr.write('reached for ' + o.host + '\\n'); process.exit(97);
};
const days = Number(process.env.KITPACK_DAYS ?? 0) * 864e5;
if (days) { const D = Date; globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + days); } static now() { return D.now() + days; } }; }
`);
}
