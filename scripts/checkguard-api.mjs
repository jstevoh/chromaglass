// The pull request as GitHub has it while checkguard runs in CI: its body (which gains
// sections after the run starts), its branch and its commits. Split out of checkguard.mjs
// to keep that file inside its size ceiling (scripts/sizes.json).

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function api(path) {
  const repo = process.env.GITHUB_REPOSITORY || 'jstevoh/chromaglass';
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'chromaglass-checkguard' };
  if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, { headers, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// The pull request's own commits (GitHub's list: in the head, not in the
// base), with how many there are counting merges, for the fetch's depth.
//
// GitHub lets all of a repository's jobs ask its API only so many times an
// hour between them. On 2027-01-02, with many pull requests open, it refused
// this one question (HTTP 403) on two of them, twice on one, and the job went
// red with nothing wrong in either. Git is not counted against that, and holds
// the same list, so a refusal is answered from git. What is judged is the same.
export async function prCommits(pr, ask = api) {
  try {
    return await listed(pr, ask);
  } catch (e) {
    const got = commitsInGit();
    console.log(`(GitHub's API would not list the pull request's commits, ${e.message}; read from git: ${got.total})`);
    return got;
  }
}

// The same list from git: what the merge's second parent (the head) holds and
// its first (the base) does not. CI checks out two commits deep, too shallow to
// know where the two part, so the history is fetched: commits alone (`tree:0`).
//
// It is fetched into an empty repository of its own, never into the checkout.
// Git 2.56 on GitHub's machines goes through what a repository already holds
// when it is given a fetch with parts left out, and dies there ("BUG:
// should_include_obj should only be called on existing objects") when a fetched
// commit's parent is one the two-deep checkout holds without its own parents:
// any branch that has just brought main in. #2800 was red that way on
// 2027-01-02; git 2.43 is not. An empty repository has nothing to go through,
// and the checkout stays as CI made it.
// The sign-in is the checkout's own, handed over in the environment so that a
// failed command, which is printed whole, can never print it.
export function commitsInGit(cwd = process.cwd()) {
  const run = (dir, env, ...a) => execFileSync('git', a, { cwd: dir, env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const git = (...a) => run(cwd, {}, ...a);
  const [base, head] = [git('rev-parse', 'HEAD^1'), git('rev-parse', 'HEAD^2')];
  const read = (dir, env) => {
    const list = (...a) => run(dir, env, 'rev-list', ...a, `${base}..${head}`).split('\n').filter(Boolean);
    return { total: list().length, shas: list('--no-merges', '--reverse') };
  };
  if (git('rev-parse', '--is-shallow-repository') !== 'true') return read(cwd, {});
  let signIn = [];
  try { signIn = git('config', '--get-regexp', '^http\\..*extraheader$').split('\n').map((l) => [l.slice(0, l.indexOf(' ')), l.slice(l.indexOf(' ') + 1)]); } catch { /* none is set: a public repository, or a made one */ }
  const env = { GIT_CONFIG_COUNT: String(signIn.length) };
  signIn.forEach(([key, value], i) => { env[`GIT_CONFIG_KEY_${i}`] = key; env[`GIT_CONFIG_VALUE_${i}`] = value; });
  const own = mkdtempSync(join(tmpdir(), 'checkguard-history-'));
  try {
    run(own, env, 'init', '-q', '--bare');
    run(own, env, 'remote', 'add', 'origin', git('remote', 'get-url', 'origin'));
    run(own, env, 'fetch', '--no-tags', '--quiet', '--filter=tree:0', 'origin', base, head);
    return read(own, env);
  } finally { rmSync(own, { recursive: true, force: true }); }
}

async function listed(pr, api) {
  const all = [];
  for (let page = 1; page <= 3; page++) {
    const got = await api(`pulls/${pr}/commits?per_page=100&page=${page}`);
    all.push(...got);
    if (got.length < 100) break;
  }
  return { total: all.length, shas: all.filter((c) => (c.parents ?? []).length === 1).map((c) => c.sha) };
}

export async function livePr() {
  const pr = process.env.PR_NUMBER;
  if (!pr) return null;
  try {
    return await api(`pulls/${pr}`);
  } catch (e) {
    console.log(`(the pull request's body could not be read live, ${e.message}; using the one the run started with)`);
    return null;
  }
}

// A made repository: a branch of two commits with main merged into it between
// them, then GitHub's merge of it, cloned two deep as CI does. Main has not moved
// since the branch brought it in, which is the shape git 2.56 dies on when the
// history is fetched into the checkout itself (see commitsInGit).
export async function commitsSelftest(t) {
  const dir = mkdtempSync(join(tmpdir(), 'checkguard-')), made = join(dir, 'made'), ci = join(dir, 'ci');
  const run = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=check', '-c', 'user.email=check@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'protocol.file.allow=always', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = (name) => { writeFileSync(join(made, name), name); run(made, 'add', '-A'); run(made, 'commit', '-qm', name); return run(made, 'rev-parse', 'HEAD'); };
  const log = console.log;
  try {
    run(dir, 'init', '-q', '-b', 'main', made);
    for (const k of ['uploadpack.allowFilter', 'uploadpack.allowAnySHA1InWant']) run(made, 'config', k, 'true');
    commit('one');
    run(made, 'checkout', '-qb', 'work');
    const first = commit('first');
    run(made, 'checkout', '-q', 'main');
    commit('two');
    run(made, 'checkout', '-q', 'work');
    run(made, 'merge', '-q', '--no-edit', 'main');
    const second = commit('second');
    run(made, 'checkout', '-q', 'main');
    run(made, 'merge', '-q', '--no-ff', '--no-edit', 'work');
    run(dir, 'clone', '-q', '--depth=2', `file://${made}`, ci);
    const got = commitsInGit(ci);
    t(got.total === 3 && got.shas.join() === [first, second].join(), 'the pull request\'s commits read from git alone, two deep as CI checks out: its own two, and its merge of main only counted', `${got.total} in all, ${got.shas.length} its own`);
    run(ci, 'fetch', '-q', '--no-tags', `--depth=${got.total + 2}`, 'origin', '+work:refs/remotes/pr/head');
    t(/second/.test(run(ci, 'diff', '--name-only', `${second}^`, second)), 'and, fetched that many deep as checkguard does, each can be read against its parent');
    const here = process.cwd();
    let after;
    console.log = () => {};
    try { process.chdir(ci); after = await prCommits('1', async () => { throw new Error('HTTP 403'); }); } finally { process.chdir(here); console.log = log; }
    t(after.shas.join() === got.shas.join(), 'an API that refuses (HTTP 403) is answered from git, not by a red job');
    const asked = await prCommits('1', async () => [{ sha: 'a', parents: [1] }, { sha: 'b', parents: [1, 2] }]);
    t(asked.total === 2 && asked.shas.join() === 'a', 'an API that answers is taken at its word');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
