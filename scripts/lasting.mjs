// How much of each lane's code is still in place thirty days on (PLAN.md 50m-2).
//
//   npm run lasting                          the PRs merged in the week that ended 30 days ago
//   npm run lasting -- --end 2026-11-16 --days 7
//   npm run lasting -- --lanes <file.json>   lanes beyond the branch's side (a private file)
//   npm run lasting -- --prs --json
//   node scripts/lasting.mjs --selftest
//
// What was asked (the owner, 2026-12-16, from a paper on scaling teams of
// agents). The paper's measure of an agent's code was not how much it merged
// but how much was still there a month later: about three quarters of its
// lines were. The daily scorecard (scripts/scorecard.mjs, and the owner's
// private copy) counts merges, review rounds and escapes, which reward a lane
// for merging often even when its work is rewritten the next week; and the
// lanes it compares (Claude's threads, the trial threads on a cheaper model,
// Antigravity) are judged by different people at different times. So this
// counts the same thing for all of them: of the lines a PR wrote, how many does
// main still have, attributed to that PR, thirty days after it merged.
//
// How a line is counted. A PR here is one squash commit on main. Its lines are
// the ones `git blame -w -M -C` gives to that commit in the tree it made: a
// line it moved from another file it also changed (a split, which CLAUDE.md
// asks to be a pure move) stays with the commit that first wrote it, and a
// line it only re-indented stays with the old one, so a split or a reformat
// earns nothing and loses nothing. Its lines still in place are the ones the
// same blame gives it on main today, over every file it wrote that main still
// has, and every file created since by a merge that also changed one of them
// (where a split would have taken its lines). Prose is not counted (`*.md`,
// `docs/`): this is about code, and PLAN.md is rewritten by every PR. Nor are
// the lock file and pictures.
//
// What a lane pays. A PR that fixes what another broke (the scorecard's
// escape reading: its title or body says it fixes a red or a regression and
// names the earlier PR) is charged to the lane of the PR it fixes, not its
// own, and earns no lasting credit for anyone: it is repair. A PR that
// re-carries a pull request closed unmerged (PLAN 50p: Antigravity's PRs
// that went stale and were landed again by a Claude thread) belongs, cost
// and credit, to the lane that wrote the closed one. A pull request closed
// unmerged is an attempt that left nothing, and costs its lane one. So a
// lane's cost per lasting change is (its merged code PRs + its closed
// attempts + the fixes charged to it) / its PRs that kept at least half their
// lines and were not reverted. Tokens would be the better cost, but no
// session can read another's; the owner's private scorecard joins them where
// it has them.
//
// The lanes. A PR's side is its branch (`claude/`, `antigravity/`, other).
// A finer split (which of Claude's threads ran on which model) is the
// owner's and is not written in this public repository: `--lanes` reads a
// JSON file `{ "lanes": { "<name>": [<PR numbers>] } }` kept with the owner's
// files, and those PRs take that lane.
//
// A tool, not a gate: it changes no bar and never fails CI. Its --selftest is
// a check (logic shard): a made-up history in a temporary repository, where a
// PR's lines are known to survive, to be rewritten, or to have been moved.

import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { ghCurl, redact } from './ghapi.mjs';
import { classifySide, detectPrEscape, isRevertCommit } from './scorecard.mjs';

const execFileAsync = promisify(execFile);
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const REPO = process.env.GITHUB_REPOSITORY || 'jstevoh/chromaglass';
export const KEEP = 0.5;

export const isCode = (f) => !/\.md$/i.test(f) && !/^docs\//.test(f) && !/(^|\/)package-lock\.json$/.test(f)
  && !/\.(png|jpe?g|gif|webp|mp4|webm|mov|wav|mp3|m4a|ico|icns|pdf|zip)$/i.test(f);
export const prOf = (subject) => Number(String(subject).match(/\(#(\d+)\)\s*$/)?.[1] ?? 0) || null;

// ─── Git ─────────────────────────────────────────────────────────────────────

const gitSync = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).toString();
const gitAsync = async (cwd, ...a) => (await execFileAsync('git', a, { cwd, maxBuffer: 1 << 28 })).stdout;

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
  return out;
}

// Lines per commit in `file` at `rev`, by blame. `since` keeps blame from
// walking all of history: anything older is a boundary, given to nobody here.
async function blameCounts(cwd, rev, file, since) {
  let out;
  try {
    out = await gitAsync(cwd, 'blame', '-w', '-M', '-C', '--porcelain', ...(since ? [`--since=${since}`] : []), rev, '--', file);
  } catch { return new Map(); }
  const counts = new Map();
  for (const m of out.matchAll(/^([0-9a-f]{40}) \d+ \d+/gm)) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  return counts;
}

// The squash merges on the first-parent line of `at` in [start, end), each
// with the code lines it wrote and the lines `at` still gives it.
export async function survival(cwd, { at, start, end, jobs = 6 }) {
  const since = new Date(Date.parse(`${start}T00:00:00Z`) - 864e5).toISOString();
  const log = gitSync(cwd, 'log', '--first-parent', '--format=%H%x09%cI%x09%s', `--since=${start}T00:00:00Z`, `--until=${end}T00:00:00Z`, at);
  const merges = log.split('\n').filter(Boolean).map((l) => { const [sha, when, ...s] = l.split('\t'); return { sha, when, subject: s.join('\t'), pr: prOf(s.join('\t')) }; });
  for (const m of merges) {
    m.files = gitSync(cwd, 'show', '--name-status', '--no-renames', '--format=', m.sha).split('\n').filter(Boolean)
      .map((l) => l.split('\t')).filter(([st, f]) => st !== 'D' && isCode(f)).map(([, f]) => f);
  }
  await pool(merges, jobs, async (m) => {
    m.wrote = 0;
    for (const f of m.files) m.wrote += (await blameCounts(cwd, m.sha, f, since)).get(m.sha) ?? 0;
  });
  // Files main has now that may hold those lines: the ones they wrote, and
  // the ones made since by a merge that also changed one of those.
  const theirs = new Set(merges.flatMap((m) => m.files));
  const later = gitSync(cwd, 'log', '--first-parent', '--name-status', '--no-renames', '--format=@%H', `--since=${start}T00:00:00Z`, at);
  for (const block of later.split('@').slice(1)) {
    const rows = block.split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'));
    if (rows.some(([st, f]) => st !== 'A' && theirs.has(f))) for (const [st, f] of rows) if (st === 'A' && isCode(f)) theirs.add(f);
  }
  const atNow = new Set(gitSync(cwd, 'ls-tree', '-r', '--name-only', at).split('\n'));
  const kept = new Map();
  await pool([...theirs].filter((f) => atNow.has(f)), jobs, async (f) => {
    for (const [sha, n] of await blameCounts(cwd, at, f, since)) kept.set(sha, (kept.get(sha) ?? 0) + n);
  });
  for (const m of merges) m.kept = kept.get(m.sha) ?? 0;
  return merges;
}

// ─── Lanes, repairs and re-carries ───────────────────────────────────────────

const RECARRY = /\b(?:re-?carr(?:y|ies|ied)(?:\s+of)?|carries|carried|lands\s+again|supersedes|replaces|takes\s+over)\s+(?:(?:AG|Antigravity)(?:'s)?\s+)?(?:PR\s+)?#(\d+)/ig;

// `merges` from survival(); `prs` Map number → { number, title, body, mergedAt,
// createdAt, closedAt, headRefName } for every PR merged or closed since the
// cohort began; `lanes` Map number → lane name (overrides the branch's side);
// `reverts` the revert commits on main since. Returns one row per lane.
export function score(merges, prs, { lanes = new Map(), reverts = [], start, end, keep = KEEP } = {}) {
  const laneOf = (n) => lanes.get(n) ?? (prs.get(n) ? classifySide(prs.get(n).headRefName) : 'unknown');
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  const mergedMap = new Map([...prs.values()].filter((p) => p.mergedAt).map((p) => [p.number, p]));
  const rows = new Map();
  const row = (lane) => { if (!rows.has(lane)) rows.set(lane, { lane, prs: 0, wrote: 0, kept: 0, lasting: 0, reverted: 0, closed: 0, fixes: 0, recarried: 0, proseOnly: 0, list: [] }); return rows.get(lane); };

  // Repairs: any merge since the cohort began that names a merged PR it fixes.
  const repairOf = new Map(); // fixer → [broken]
  for (const p of mergedMap.values()) {
    if (Date.parse(p.mergedAt) < startMs) continue;
    const e = detectPrEscape(p, mergedMap);
    if (e) repairOf.set(p.number, e.brokePrs);
  }
  // Re-carries: a merged PR that lands again one closed unmerged belongs to
  // the closed one's lane, and so does a later repair of it.
  const recarryOf = new Map();
  for (const p of mergedMap.values()) {
    for (const r of `${p.title ?? ''}\n${p.body ?? ''}`.matchAll(RECARRY)) {
      const q = prs.get(Number(r[1]));
      if (q && !q.mergedAt && q.closedAt) { recarryOf.set(p.number, q.number); break; }
    }
  }
  const owner = (n) => laneOf(recarryOf.get(n) ?? n);
  const reverted = new Set(reverts.flatMap((r) => [...`${r.subject}\n${r.body ?? ''}`.matchAll(/#(\d+)\b/g)].map((m) => Number(m[1])).filter((n) => n !== prOf(r.subject))));
  const cohort = new Set(merges.map((m) => m.pr).filter(Boolean));

  for (const m of merges) {
    if (!m.pr) continue;
    const broken = repairOf.get(m.pr);
    if (broken) {
      // Repair: no lasting credit for anyone. Charged to the lane of what it
      // fixes when that is in this week's cohort; a repair of an older PR was
      // charged in that PR's own week (by the loop below), not twice.
      for (const lane of new Set(broken.filter((n) => cohort.has(n)).map(owner))) row(lane).fixes++;
      continue;
    }
    const recarry = recarryOf.get(m.pr) ?? null;
    const lane = owner(m.pr);
    if (recarry) row(lane).recarried++;
    const R = row(lane);
    if (!m.wrote) { R.proseOnly++; continue; }
    const share = m.kept / m.wrote;
    const isReverted = reverted.has(m.pr);
    R.prs++;
    R.wrote += m.wrote;
    R.kept += Math.min(m.kept, m.wrote);
    if (isReverted) R.reverted++;
    if (share >= keep && !isReverted) R.lasting++;
    R.list.push({ pr: m.pr, wrote: m.wrote, kept: m.kept, share, reverted: isReverted, recarry });
  }
  // Repairs merged after the cohort's week that name one of its PRs.
  for (const [fixer, broken] of repairOf) {
    if (merges.some((m) => m.pr === fixer)) continue;
    const mine = broken.filter((n) => cohort.has(n));
    for (const lane of new Set(mine.map(owner))) row(lane).fixes++;
  }
  // Attempts closed unmerged, opened in the cohort's week.
  for (const p of prs.values()) {
    if (p.mergedAt || !p.closedAt) continue;
    const t = Date.parse(p.createdAt);
    if (t >= startMs && t < endMs) row(laneOf(p.number)).closed++;
  }
  for (const R of rows.values()) {
    R.share = R.wrote ? R.kept / R.wrote : null;
    R.cost = R.prs + R.closed + R.fixes;
    R.costPerLasting = R.lasting ? R.cost / R.lasting : null;
  }
  return [...rows.values()].sort((a, b) => a.lane.localeCompare(b.lane));
}

// ─── GitHub (REST) ───────────────────────────────────────────────────────────

async function api(path) {
  const endpoint = `repos/${REPO}/${path}`;
  try { return JSON.parse((await execFileAsync('gh', ['api', endpoint], { maxBuffer: 1 << 28 })).stdout); } catch (e) {
    try { return JSON.parse(await ghCurl(`https://api.github.com/${endpoint}`)); } catch (ce) { throw new Error(redact(`GitHub API failed for ${endpoint}: ${ce.message || e.message}`)); }
  }
}

// Every PR closed (merged or not) since `start`: newest updated first, until
// the page reaches PRs last touched before it (one closed since then was
// touched since then).
async function closedSince(start) {
  const out = new Map();
  const startMs = Date.parse(`${start}T00:00:00Z`);
  for (let page = 1; page <= 30; page++) {
    const list = await api(`pulls?state=closed&sort=updated&direction=desc&per_page=100&page=${page}`);
    for (const p of list) {
      if (p.closed_at && Date.parse(p.closed_at) >= startMs) {
        out.set(p.number, { number: p.number, title: p.title, body: p.body ?? '', mergedAt: p.merged_at, createdAt: p.created_at, closedAt: p.closed_at, headRefName: p.head?.ref ?? '' });
      }
    }
    if (list.length < 100 || Date.parse(list.at(-1).updated_at) < startMs) break;
  }
  return out;
}

// ─── Main ────────────────────────────────────────────────────────────────────

const day = (ms) => new Date(ms).toISOString().slice(0, 10);

async function main() {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  if (args.includes('--selftest')) return selftest();
  const days = Number(opt('--days') ?? 7);
  const end = opt('--end') ?? day(Date.now() - 30 * 864e5);
  const start = day(Date.parse(`${end}T00:00:00Z`) - days * 864e5);
  const at = opt('--at') ?? 'origin/main';
  const keep = Number(opt('--keep') ?? KEEP);
  // A cloud session clones 50 commits; blame needs the cohort's.
  const oldest = gitSync(ROOT, 'log', '--first-parent', '--format=%cI', '--reverse', at).split('\n')[0];
  if (gitSync(ROOT, 'rev-parse', '--is-shallow-repository').trim() === 'true' && Date.parse(oldest) > Date.parse(`${start}T00:00:00Z`) - 864e5) {
    console.log(`this clone is shallow (oldest commit ${oldest.slice(0, 10)}): run  git fetch --shallow-since=${day(Date.parse(`${start}T00:00:00Z`) - 2 * 864e5)} origin main  first`);
    process.exitCode = 1;
    return;
  }
  const lanes = new Map();
  if (opt('--lanes')) for (const [lane, nums] of Object.entries(JSON.parse(readFileSync(opt('--lanes'), 'utf8')).lanes ?? {})) for (const n of nums) lanes.set(Number(n), lane);
  const merges = await survival(ROOT, { at, start, end });
  const prs = await closedSince(start);
  // A repair may name a PR merged before the cohort began: read those too.
  const missing = new Set();
  for (const p of prs.values()) if (p.mergedAt) for (const m of `${p.title}\n${p.body}`.matchAll(/#(\d+)\b/g)) if (!prs.has(Number(m[1])) && Number(m[1]) < p.number) missing.add(Number(m[1]));
  await pool([...missing], 4, async (n) => {
    try { const p = await api(`pulls/${n}`); prs.set(n, { number: n, title: p.title, body: '', mergedAt: p.merged_at, createdAt: p.created_at, closedAt: p.closed_at, headRefName: p.head?.ref ?? '' }); } catch { /* an issue, not a PR */ }
  });
  const reverts = gitSync(ROOT, 'log', '--first-parent', '--format=%H%x1f%s%x1f%b%x1e', `--since=${start}T00:00:00Z`, at).split('\x1e')
    .map((r) => r.trim()).filter(Boolean).map((r) => { const [sha, subject, body] = r.split('\x1f'); return { sha, subject, body }; }).filter(isRevertCommit);
  const rows = score(merges, prs, { lanes, reverts, start, end, keep });
  if (args.includes('--json')) { console.log(JSON.stringify({ start, end, at: gitSync(ROOT, 'rev-parse', at).trim(), keep, rows }, null, 2)); return; }
  const pct = (x) => (x == null ? '—' : `${Math.round(100 * x)}%`);
  console.log(`PRs merged ${start} to ${end} (UTC), read on ${at} ${gitSync(ROOT, 'rev-parse', '--short', at).trim()}; a PR lasts when ≥${pct(keep)} of its code lines are in place and it was not reverted`);
  console.log('lane          code PRs  lines kept      lasting  closed  fixes  cost/lasting');
  for (const R of rows) {
    console.log(`${R.lane.padEnd(13)} ${String(R.prs).padStart(8)}  ${pct(R.share).padStart(4)} of ${String(R.wrote).padStart(6)}  ${String(R.lasting).padStart(7)}  ${String(R.closed).padStart(6)}  ${String(R.fixes).padStart(5)}  ${R.costPerLasting == null ? '—' : R.costPerLasting.toFixed(2)}${R.proseOnly ? `   (+${R.proseOnly} prose-only)` : ''}${R.recarried ? `   (${R.recarried} re-carried)` : ''}`);
  }
  if (args.includes('--prs')) {
    for (const R of rows) for (const x of R.list) console.log(`  #${x.pr} ${R.lane}: ${Math.min(x.kept, x.wrote)}/${x.wrote} (${pct(Math.min(1, x.share))})${x.reverted ? ' reverted' : ''}${x.recarry ? ` re-carries #${x.recarry}` : ''}`);
  }
}

// ─── Self-test ───────────────────────────────────────────────────────────────

async function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log(`${ok ? ' ok  ' : ' FAIL'} ${what}`); if (!ok) bad++; };
  const dir = mkdtempSync(join(tmpdir(), 'lasting-'));
  try {
    const g = (...a) => gitSync(dir, ...a);
    g('init', '-q', '-b', 'main');
    g('config', 'user.email', 'test@example.invalid');
    g('config', 'user.name', 'test');
    const put = (f, text) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), text); };
    let t = Date.parse('2026-11-01T12:00:00Z');
    const commit = (msg) => { g('add', '-A'); execFileSync('git', ['commit', '-q', '-m', msg], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: new Date(t).toISOString(), GIT_COMMITTER_DATE: new Date(t).toISOString() } }); t += 864e5; };
    const lines = (p, n) => Array.from({ length: n }, (_, i) => `const ${p}${i} = ${i} * 7 + 1; // line ${i} of ${p}`).join('\n') + '\n';
    put('src/base.ts', lines('base', 10)); commit('Base (#1)'); //                     11-01, before the cohort
    put('src/a.ts', lines('a', 20)); put('PLAN.md', 'plan\n'); commit('A writes twenty (#2)'); // 11-02
    put('src/b.ts', lines('b', 10)); commit('B writes ten (#3)'); //                    11-03
    put('src/c.ts', lines('c', 8)); commit('C writes eight (#4)'); //                   11-04
    put('PLAN.md', 'plan\nmore\n'); commit('Plan only (#5)'); //                          11-05
    // After the cohort: B's file rewritten but two lines; A's file split, its
    // second half moved whole to a new file (a pure move keeps A's credit).
    const b = lines('b', 10).split('\n'); put('src/b.ts', [b[0], b[1], ...lines('z', 8).split('\n')].join('\n')); commit('Rewrite B (#6)');
    const a = lines('a', 20).split('\n'); put('src/a.ts', a.slice(0, 10).join('\n') + '\n'); put('src/a2.ts', a.slice(10).join('\n')); commit('Split a.ts (#7)');
    const m = await survival(dir, { at: 'main', start: '2026-11-02', end: '2026-11-06', jobs: 2 });
    const by = new Map(m.map((x) => [x.pr, x]));
    say(m.length === 4 && !by.has(1) && !by.has(6), `the cohort is the merges in its days (#2..#5), got ${m.map((x) => x.pr).join(',')}`);
    say(by.get(2).wrote === 20 && by.get(2).kept === 20, `a moved half keeps its lines with the PR that wrote them (#2 kept ${by.get(2).kept} of ${by.get(2).wrote})`);
    say(by.get(3).wrote === 10 && by.get(3).kept === 2, `a rewritten file keeps only the lines left (#3 kept ${by.get(3).kept} of ${by.get(3).wrote})`);
    say(by.get(4).kept === 8, 'control: an untouched file keeps every line');
    say(by.get(5).wrote === 0, 'prose (PLAN.md) is not code');

    // Lanes and charges on the same history.
    const P = (number, side, extra = {}) => [number, { number, title: `PR ${number}`, body: '', mergedAt: `2026-11-0${Math.min(9, number)}T12:00:00Z`, createdAt: '2026-11-02T00:00:00Z', closedAt: `2026-11-0${Math.min(9, number)}T12:00:00Z`, headRefName: `${side}/x`, ...extra }];
    const prs = new Map([
      P(2, 'claude'), P(3, 'antigravity'), P(4, 'claude', { title: 'Lands again AG #9', body: 'This re-carries #9.' }), P(5, 'claude'),
      P(6, 'claude', { mergedAt: '2026-11-07T12:00:00Z', title: "Fix main's red after #3", body: 'Main went red after #3 merged: the bar broke.' }),
      P(7, 'claude', { mergedAt: '2026-11-08T12:00:00Z' }),
      [9, { number: 9, title: 'AG attempt', body: '', mergedAt: null, createdAt: '2026-11-03T00:00:00Z', closedAt: '2026-11-04T00:00:00Z', headRefName: 'antigravity/y' }],
    ]);
    const rows = new Map(score(m, prs, { start: '2026-11-02', end: '2026-11-06', lanes: new Map([[5, 'trial']]) }).map((r) => [r.lane, r]));
    const ag = rows.get('antigravity');
    const cl = rows.get('claude');
    say(ag && ag.fixes === 1 && cl.fixes === 0, `a later fix naming #3 is charged to #3's lane (AG fixes ${ag?.fixes}, Claude ${cl?.fixes})`);
    say(ag.prs === 2 && ag.recarried === 1 && cl.prs === 1, `a re-carry of a closed AG PR counts in AG's lane (AG ${ag.prs} code PRs, Claude ${cl.prs})`);
    say(ag.closed === 1, 'the closed attempt costs its lane one');
    say(ag.lasting === 1 && cl.lasting === 1, `#3 at 20% does not last, #2 and #4 do (AG ${ag.lasting}, Claude ${cl.lasting})`);
    say(ag.cost === 4 && ag.costPerLasting === 4 && cl.costPerLasting === 1, `cost per lasting change: AG (2 PRs + 1 closed + 1 fix) / 1 = ${ag.costPerLasting}, Claude 1/1 = ${cl.costPerLasting}`);
    say(rows.get('trial')?.proseOnly === 1 && rows.get('trial').prs === 0, 'a lanes file moves a PR to its lane; a prose-only PR is no code PR');
    // A repair merged inside the cohort's week: charged to what it fixes, and
    // no code PR of its own lane.
    const prs3 = new Map([...prs, P(10, 'claude', { mergedAt: '2026-11-05T13:00:00Z', title: "Fix main's red after #3", body: 'Main went red after #3: the bar broke.' })]);
    const rows3 = new Map(score([...m, { pr: 10, wrote: 5, kept: 5 }], prs3, { start: '2026-11-02', end: '2026-11-06' }).map((r) => [r.lane, r]));
    say(rows3.get('antigravity').fixes === 2 && rows3.get('claude').prs === cl.prs, `a repair inside the week is charged to the lane it fixes, not counted as its own lane's code (AG fixes ${rows3.get('antigravity').fixes}, Claude code PRs ${rows3.get('claude').prs})`);
    // A later repair of the re-carry (#4, Claude's branch, AG's closed #9) is AG's.
    const prs4 = new Map([...prs, P(11, 'claude', { mergedAt: '2026-11-09T13:00:00Z', title: "Fix main's red after #4", body: 'Main went red after #4: the bar broke.' })]);
    const rows4 = new Map(score(m, prs4, { start: '2026-11-02', end: '2026-11-06' }).map((r) => [r.lane, r]));
    say(rows4.get('antigravity').fixes === 2 && rows4.get('claude').fixes === 0, `a repair of a re-carry is charged to the closed PR's lane (AG ${rows4.get('antigravity').fixes}, Claude ${rows4.get('claude').fixes})`);
    // A repair inside the week of a PR older than the week was charged in that
    // PR's own week, not this one.
    const prs5 = new Map([...prs, P(1, 'antigravity', { mergedAt: '2026-11-01T12:00:00Z' }), P(12, 'claude', { mergedAt: '2026-11-05T13:00:00Z', title: "Fix main's red after #1", body: 'Main went red after #1: the bar broke.' })]);
    const rows5 = new Map(score([...m, { pr: 12, wrote: 3, kept: 3 }], prs5, { start: '2026-11-02', end: '2026-11-06' }).map((r) => [r.lane, r]));
    say(rows5.get('antigravity').fixes === 1, `a repair of a PR older than the week is not charged to this week (AG fixes ${rows5.get('antigravity').fixes}, only #6's of #3)`);
    const rows2 = new Map(score(m, prs, { start: '2026-11-02', end: '2026-11-06', reverts: [{ subject: 'Revert "A writes twenty (#2)" (#8)', body: '' }] }).map((r) => [r.lane, r]));
    say(rows2.get('claude').lasting === 0 && rows2.get('claude').reverted === 1, 'control: a reverted PR does not last however many lines blame still gives it');
  } finally { rmSync(dir, { recursive: true, force: true }); }
  say(isCode('src/a.ts') && !isCode('PLAN.md') && !isCode('docs/x.ts') && !isCode('package-lock.json') && isCode('scripts/checks.json'), 'what counts as code');
  console.log(bad ? `${bad} FAIL` : 'lasting: all ok');
  process.exitCode = bad ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
