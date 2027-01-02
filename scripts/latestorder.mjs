// Latest never goes back a commit by itself, and does when it is asked to.
// Run with `npm run latestorder`.
//
// 2026-12-27, about 3:01 AM Pacific: two merges reached main 16 seconds apart.
// Each one's deploy published its own commit, and the group they share only
// keeps two publishes from overlapping: it takes them in the order they reach
// it. The newer merge's gate answered 5 seconds sooner, so its deploy went
// first and the older merge's went over it. chromaglass.art/latest was a commit
// behind main with every run green, and would have stayed there until the next
// merge. deploy.yml's publishing jobs now take main's newest commit once they
// hold the group ("Latest is always", at its top).
//
// Nothing here rehearses the workflow in words. The steps are read out of
// deploy.yml and run, the real scripts/channelbuild.sh among them, in a
// checkout made the way the workflow asks for it, from a small repository whose
// main has the commits of that night. What stands in: `npm` and `npx` (a
// "build" is one file naming the commit it was built from), and the site, a web
// server here that shows whatever was last published to it. The jobs run one at
// a time in the order written, because that is what the group does; that both
// of them are in it is read from the file too.
//
// The control replays that night with the workflow as it was, and has to end on
// the older commit, or this would be measuring nothing.
//
// The second half is the gate (scripts/deploygate.sh, rule 6), which says
// "nothing to publish" of a merge whose site files are the live commit's. It
// took a run's own commit for the one it published, and that is no longer
// always so. Its functions are taken out of the file and asked about runs made
// up here.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy.yml'), 'utf8');
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cg-latestorder-')));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));

let failed = 0;
const say = (ok, what, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};

// One job of the workflow: its concurrency and its steps, each with what this
// needs of it. The file is hand-written and two-space indented, so a line
// reader is enough, as in closedruns.mjs.
function readJob(text, name) {
  const lines = text.split('\n');
  const from = lines.findIndex((l) => l === `  ${name}:`);
  if (from < 0) throw new Error(`deploy.yml has no job ${name}`);
  let to = lines.findIndex((l, i) => i > from && /^ {0,2}\S/.test(l) && !/^ *#/.test(l));
  if (to < 0) to = lines.length;
  const body = lines.slice(from + 1, to).filter((l) => !/^\s*#/.test(l));
  const group = body.find((l) => /^ {6}group:/.test(l))?.split(':')[1].trim();
  const cancel = body.find((l) => /^ {6}cancel-in-progress:/.test(l))?.split(':')[1].trim();
  const steps = [];
  let step = null;
  let map = null;
  for (let i = body.indexOf('    steps:') + 1; i < body.length; i++) {
    let l = body[i];
    if (/^ {6}- /.test(l)) {
      step = { env: {}, with: {} };
      steps.push(step);
      l = l.replace('- ', '  ');
    }
    const top = l.match(/^ {8}([a-z-]+):\s*(.*)$/);
    const sub = l.match(/^ {10}([A-Za-z0-9_-]+):\s*(.*)$/);
    if (top && top[2] === '|') {
      const block = [];
      while (i + 1 < body.length && (/^ {10}/.test(body[i + 1]) || body[i + 1].trim() === '')) block.push(body[++i].slice(10));
      step[top[1]] = block.join('\n');
      map = null;
    } else if (top) {
      map = top[2] === '' ? step[top[1]] : null;
      if (top[2] !== '') step[top[1]] = top[2];
    } else if (sub && map) map[sub[1]] = sub[2].replace(/^'(.*)'$/, '$1');
  }
  return { group, cancel, steps };
}

const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=check', '-c', 'user.email=check@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', env: ENV });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};

// The stand-ins, ahead of the real ones. `sleep` answers at once so that a
// publish that never shows does not cost the verify step its minute.
const bin = path.join(TMP, 'bin');
fs.mkdirSync(bin);
const tool = (name, text) => fs.writeFileSync(path.join(bin, name), `#!/usr/bin/env bash\n${text}\n`, { mode: 0o755 });
tool('sleep', 'exit 0');
tool('npm', 'mkdir -p node_modules');
tool('npx', `out=
while [ $# -gt 0 ]; do [ "$1" = --outDir ] && out=$2; shift; done
mkdir -p "$out" && echo "$VITE_BUILD_SHA $(cat app.txt)" > "$out/index.html"`);
// Git's own variables, set when this runs from a hook, would point the made-up
// repository's commands at the real one.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|GITHUB_|CHANNEL_|RUNNER_|VITE_)/.test(k)));
Object.assign(ENV, { PATH: `${bin}:${process.env.PATH}`, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' });

// main as it was, then as it grew: S is on Stable, A and B are the two merges.
const origin = path.join(TMP, 'origin');
fs.mkdirSync(path.join(origin, 'scripts'), { recursive: true });
git(origin, 'init', '-q', '-b', 'main');
fs.copyFileSync(path.join(ROOT, 'scripts/channelbuild.sh'), path.join(origin, 'scripts/channelbuild.sh'));
const nameOf = {};
const merge = (name) => {
  fs.writeFileSync(path.join(origin, 'app.txt'), name);
  git(origin, 'add', '-A');
  git(origin, 'commit', '-q', '-m', name);
  const sha = git(origin, 'rev-parse', 'HEAD');
  nameOf[sha] = name;
  return sha;
};
const S = merge('S');
const A = merge('A');
const B = merge('B');
// A commit that main never held, in a branch a clone of everything brings along.
git(origin, 'checkout', '-q', '-b', 'side');
const X = merge('X');
git(origin, 'checkout', '-q', 'main');

// The site: whatever was last published. A path it does not have answers with
// the app, as Firebase's rewrite does.
let site = path.join(TMP, 'site-0');
let releases = 0;
const publish = (dist) => {
  const next = path.join(TMP, `site-${++releases}`);
  fs.cpSync(dist, next, { recursive: true });
  site = next;
};
const reset = (stable, latest) => {
  const dist = path.join(TMP, 'first');
  fs.mkdirSync(path.join(dist, 'latest'), { recursive: true });
  for (const [dir, sha, channel] of [['', stable, 'stable'], ['latest', latest, 'latest']]) {
    fs.writeFileSync(path.join(dist, dir, 'version.json'), JSON.stringify({ sha, channel }));
    fs.writeFileSync(path.join(dist, dir, 'index.html'), `${sha} ${nameOf[sha]}`);
  }
  publish(dist);
};
const server = http.createServer((req, res) => {
  const f = path.join(site, new URL(req.url, 'http://x').pathname);
  const found = fs.existsSync(f) && fs.statSync(f).isFile();
  res.writeHead(200, { 'content-type': found && f.endsWith('.json') ? 'application/json' : 'text/html' });
  res.end(found ? fs.readFileSync(f) : '<html>');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
ENV.CHANNEL_SITE = `http://127.0.0.1:${server.address().port}`;

// What a channel shows: the commit version.json names, and that the files
// beside it were built from that commit's own tree.
const shows = (dir) => {
  const { sha } = JSON.parse(fs.readFileSync(path.join(site, dir, 'version.json'), 'utf8'));
  const page = fs.readFileSync(path.join(site, dir, 'index.html'), 'utf8').trim();
  return page === `${sha} ${nameOf[sha]}` ? nameOf[sha] : `${nameOf[sha]} by name, but built from ${page}`;
};
const latest = () => shows('latest');
const stable = () => shows('');

// One job, start to finish, as the group runs it. `sha` is the commit whose
// push (or hand run) started it. Resolves to whether it went green, and its log.
let jobs = 0;
async function run(text, name, sha, inputs = {}) {
  const dir = path.join(TMP, `job-${++jobs}`);
  const temp = path.join(TMP, `temp-${jobs}`);
  fs.mkdirSync(temp);
  const outputs = {};
  let log = '';
  const fill = (s) => s.replace(/\$\{\{\s*(.*?)\s*\}\}/g, (_, e) => {
    const input = e.match(/^inputs\.(\w+)$/);
    const out = e.match(/^steps\.(\w+)\.outputs\.(\w+)$/);
    if (input) return inputs[input[1]] ?? '';
    if (out) return outputs[out[1]]?.[out[2]] ?? '';
    if (/^(secrets|runner)\./.test(e)) return 'given';
    throw new Error(`deploy.yml's ${name} job asks for \${{ ${e} }}, which this cannot answer`);
  });
  for (const step of readJob(text, name).steps) {
    if (step.uses?.startsWith('actions/checkout@')) {
      git(TMP, 'clone', '-q', '--no-hardlinks', origin, dir);
      git(dir, 'checkout', '-q', '--detach', step.with.ref ? `refs/remotes/origin/${step.with.ref}` : sha);
    } else if (step.uses?.startsWith('FirebaseExtended/')) {
      publish(path.join(dir, 'dist'));
    } else if (step.run) {
      const file = path.join(temp, 'output');
      fs.writeFileSync(file, '');
      const env = { ...ENV, GITHUB_SHA: sha, GITHUB_OUTPUT: file, RUNNER_TEMP: temp };
      for (const [k, v] of Object.entries(step.env)) env[k] = fill(v);
      const code = await new Promise((done) => {
        const p = spawn('bash', ['-eo', 'pipefail', '-c', fill(step.run)], { cwd: dir, env });
        p.stdout.on('data', (d) => (log += d));
        p.stderr.on('data', (d) => (log += d));
        p.on('close', done);
      });
      if (step.id) outputs[step.id] = Object.fromEntries(fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
      if (code !== 0) return { green: false, log };
    } else if (!step.uses?.startsWith('actions/setup-node@')) throw new Error(`a step of ${name} this does not know: ${JSON.stringify(step)}`);
  }
  return { green: true, log };
}
const told = (r) => (r.green ? 'green' : `red (${r.log.match(/::error[^\n]*/)?.[0] ?? r.log.slice(-300)})`);

for (const name of ['deploy', 'promote']) {
  const { group, cancel } = readJob(WORKFLOW, name);
  say(group === 'firebase-hosting-live' && cancel === 'false', `${name} publishes one at a time, in the group the other one holds`, `${group}, cancel-in-progress ${cancel}`);
}

// That night: both are on main, B's run reaches the group first, A's second.
const night = async (text) => {
  reset(S, S);
  const b = await run(text, 'deploy', B);
  const between = latest();
  const a = await run(text, 'deploy', A);
  return { a, b, between };
};
{
  const { a, b, between } = await night(WORKFLOW);
  say(a.green && b.green && between === 'B' && latest() === 'B', 'the newer merge publishes first and the older one after it: Latest keeps the newer', `${between}, then ${latest()} (${told(a)})`);
  say(stable() === 'S', 'and Stable did not move', stable());
}

// The control, as it was until that night.
const change = (text, a, b) => {
  if (!text.includes(a)) throw new Error(`deploy.yml no longer has ${JSON.stringify(a)}, which the control puts back`);
  return text.replaceAll(a, b);
};
const NOREF = change(WORKFLOW, '          ref: main\n', '');
const OLD = change(change(NOREF, '"${BACK:-newest}"', '"$GITHUB_SHA"'), 'build "$SHA" newest', 'build "$SHA" "$GITHUB_SHA"');
{
  const { a, b } = await night(OLD);
  say(a.green && b.green && latest() === 'A', 'control: with each run publishing its own commit, the same night ends on the older one, both runs green', latest());
}
{
  const { a } = await night(NOREF);
  say(!a.green && latest() === 'B', 'a run that forgets to check out main is refused, not published', told(a));
}

// The run waiting in the group is replaced by the next one to reach it, so the
// newer merge's run can be the one that is cancelled.
reset(S, S);
await run(WORKFLOW, 'deploy', A);
say(latest() === 'B', "a newer merge whose waiting run was cancelled is published by the older merge's", latest());

// A promote asked for at A, which waited while B went out.
for (const [text, want, what] of [
  [WORKFLOW, 'B', 'a promote asked for before the newest merge moves Stable and leaves Latest alone'],
  [OLD, 'A', 'control: it used to put Latest back to main as it was when asked'],
]) {
  reset(S, S);
  await run(text, 'deploy', B);
  const p = await run(text, 'promote', A, { promote: A });
  say(p.green && stable() === 'A' && latest() === want, what, `Stable ${stable()}, Latest ${latest()} (${told(p)})`);
}
{
  const p = await run(WORKFLOW, 'promote', B, { promote: S.slice(0, 7) });
  say(p.green && stable() === 'S' && latest() === 'B', 'and Stable still goes back to an older commit when promoted to it', `Stable ${stable()}, Latest ${latest()} (${told(p)})`);
}

// Back on purpose, by hand.
{
  reset(S, B);
  const r = await run(WORKFLOW, 'deploy', B, { latest: A.slice(0, 7) });
  say(r.green && latest() === 'A' && stable() === 'S', 'a hand run with `latest` puts Latest back to that commit', `Latest ${latest()}, Stable ${stable()} (${told(r)})`);
  for (const [bad, why] of [[X, 'a commit main never held'], ['main~1', 'something that is not a sha'], ['0123456', 'a sha nobody has']]) {
    const no = await run(WORKFLOW, 'deploy', B, { latest: bad });
    say(!no.green && latest() === 'A', `but not to ${why}`, told(no));
  }
  const C = merge('C');
  const next = await run(WORKFLOW, 'deploy', C);
  say(next.green && latest() === 'C', 'and the next merge publishes main again', `${latest()} (${told(next)})`);
}
server.close();

// The gate's rule 6. Trees are named after what is in them, and two trees with
// the same site differ only in docs.
const GATE = fs.readFileSync(path.join(ROOT, 'scripts/deploygate.sh'), 'utf8');
const fns = ['unchanged', 'samesite'].map((n) => new RegExp(`^${n}\\(\\) \\{[\\s\\S]*?^\\}`, 'm').exec(GATE)?.[0]);
const gate = (runs, trees, [sha, before], text = fns.join('\n')) => {
  const listing = JSON.stringify({ workflow_runs: runs.map(([head, conclusion], i) => ({ id: i + 1, run_number: i + 1, event: 'push', head_sha: head, conclusion, run_started_at: `2026-12-27T10:${String(10 + i)}:00Z` })) });
  const stubs = `set -euo pipefail
api() { printf '%s' '${listing}'; }
treeof() { case "$1" in ${Object.entries(trees).map(([k, v]) => `${k}) echo '${v}';;`).join(' ')} *) return 22;; esac; }
treediff() { [ "$1" = "$2" ] || { [ "\${1%% *}" = "\${2%% *}" ] || echo src/App.tsx; [ "\${1#* }" = "\${2#* }" ] || echo docs/guide.md; }; }
scriptsonly() { return 1; }`;
  // $0 is where the functions look for reach.mjs.
  const r = spawnSync('bash', ['-c', `${stubs}\n${text}\nunchanged "$1" "$2" "$3"`, path.join(ROOT, 'scripts/deploygate.sh'), sha, trees[sha], before], { encoding: 'utf8', env: ENV });
  return r.stdout.trim().split(' ')[0] || 'publish';
};
if (fns.some((f) => !f)) say(false, 'deploygate.sh has the rule this asks');
else {
  const trees = { aaa: 'one d1', bbb: 'two d1', ccc: 'one d1', ddd: 'one d2' };
  const ask = (want, what, ...q) => { const got = gate(...q); say(got === want, what, got); };
  ask('nothing', 'gate: a docs merge on the live commit has nothing to publish', [['aaa', 'success'], ['ddd', null]], trees, ['ddd', 'aaa']);
  ask('publish', 'gate: a change to the site publishes', [['aaa', 'success'], ['bbb', null]], trees, ['bbb', 'aaa']);
  // bbb went out with aaa's run and its own was replaced; ccc takes it back.
  const revert = [['aaa', 'success'], ['bbb', 'cancelled'], ['ccc', null]];
  ask('publish', "gate: a revert of a merge that another merge's run published goes out", revert, trees, ['ccc', 'bbb']);
  ask('publish', 'gate: a docs merge behind a deploy still going publishes', [['aaa', 'success'], ['aaa', null], ['ddd', null]], trees, ['ddd', 'aaa']);
  // The same revert with bbb's run missing from the list: main before the push
  // says it alone.
  ask('publish', 'gate: main just before the push is compared too', [['aaa', 'success'], ['ccc', null]], trees, ['ccc', 'bbb']);
  ask('publish', 'gate: main just before the push that cannot be read is no answer', [['aaa', 'success'], ['ddd', null]], trees, ['ddd', 'zzz']);
  const old = fns.join('\n').replace('[ "$between" = 2 ] || return 0', '').replace(/^.*samesite "\$before".*$/m, '');
  say(gate(revert, trees, ['ccc', 'bbb'], old) === 'nothing', 'control: without the two new conditions that revert reads as nothing to publish');
}

console.log(failed ? `\n${failed} failed` : '\nLatest only goes back when it is asked to');
process.exit(failed ? 1 : 0);
