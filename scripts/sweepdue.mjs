#!/usr/bin/env node
// Nothing starts the full sweep but a person or the release train (CI, PLAN.md
// 19ak-95b, after 19ak-70b).
//
// `sweep.yml` runs every lab and browser check on main's head, about thirteen
// job-hours each time. From 2026-12-21 to 12-26 it ran every night. Its cron
// came six hours and forty minutes late on its first two nights, so the first
// merge after 07:00 UTC started it instead, through this file (`--dispatch`,
// in deploy.yml's first job), and `sweep.yml` asked it again on starting
// (`--fresh`) so that a cron and a merge did not sweep a night twice. All of
// that is gone with the nightly run: a release's cut is the moment its answer
// is acted on, every night that measured was red on checks already known to be
// red, and once the repository is private those hours are counted.
//
// What is left is the part that can go wrong by itself. An automatic start is
// one line in a workflow, and nothing on a pull request would show it: the
// first sign would be a night's hours spent. So this reads the repository's
// workflows and scripts and fails when `sweep.yml` answers to anything but a
// run by hand, or when anything here starts it: a workflow that calls it, a
// `gh workflow run`, or a script that posts to its dispatches.
//
// The other half is that a run by hand still sweeps. The train promotes on
// that answer, so a condition left behind by the nightly run (the `fresh` job
// that `checks` waited for, or its two concurrency groups) must not skip it or
// cancel it halfway.
//
// What it cannot see: a start from outside this repository, such as a session
// or a scheduled task that dispatches the run through GitHub's API. Those are
// told in the briefs that start them, not here.
//
//   node scripts/sweepdue.mjs --selftest   (npm run sweepdue)

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SELF = 'scripts/sweepdue.mjs';

// The lines that do something. A comment may name the sweep as often as it
// likes, and a step that is commented out starts nothing.
const code = (text) => text.split('\n').filter((l) => !/^\s*(#|\/\/|\*|\/\*)/.test(l)).join('\n');

/** The events a workflow answers to, in any of the three ways YAML can write them. */
export function events(yml) {
  const text = code(yml);
  const inline = /^['"]?on['"]?:[ \t]*(\S.*)$/m.exec(text);
  if (inline) return inline[1].replace(/\s#.*$/, '').match(/[a-z_]+(?=\s*(?:[:,\]}]|$))/g) ?? [];
  const block = /^['"]?on['"]?:[ \t]*\n((?:[ \t]+.*\n|[ \t]*\n)*)/m.exec(`${text}\n`)?.[1] ?? '';
  const depth = /^([ \t]+)\S/m.exec(block)?.[1] ?? '';
  return block.split('\n')
    .filter((l) => l.startsWith(depth) && /\S/.test(l[depth.length] ?? ''))
    .map((l) => l.slice(depth.length).replace(/^-\s*/, '').replace(/:.*$/, '').trim());
}

/**
 * The files that start the sweep, of `{ path: text }`. A script seldom writes
 * the address in one piece, so a file that both names `sweep.yml` and posts to
 * a workflow's dispatches counts, wherever the two stand in it.
 */
export function starters(files) {
  return Object.entries(files).filter(([path, text]) => {
    if (path === SELF) return false;
    const c = code(text);
    return /uses:\s*\S*workflows\/sweep\.yml/.test(c)
      || /workflow['",\s]+run['",\s]+(sweep\b|full sweep)/i.test(c)
      || (/\bsweep\.yml\b/.test(c) && /\/dispatches\b/.test(c));
  }).map(([path]) => path);
}

/** Why a run by hand would not sweep, or would be cut short: empty when it does. */
export function handRunFaults(yml) {
  const text = code(yml);
  const faults = [];
  const checks = /\n  checks:\n((?:    .*\n|\s*\n)*)/.exec(`${text}\n`)?.[1] ?? '';
  if (!/^    uses: \.\/\.github\/workflows\/checks\.yml$/m.test(checks)) faults.push('its `checks` job does not call checks.yml');
  // `mac` and `home` are skipped on most runs, and a job whose need was skipped
  // is skipped too unless its condition says otherwise.
  if (!/^    if: \$\{\{ !cancelled\(\) \}\}$/m.test(checks)) faults.push('its `checks` job can be skipped: the condition is not `!cancelled()` alone');
  const group = /\nconcurrency:\n((?:  .*\n)*)/.exec(text)?.[1] ?? '';
  if (!/^  cancel-in-progress: false$/m.test(group)) faults.push('a second run can cancel one that is measuring');
  return faults;
}

function repoFiles() {
  const files = { 'package.json': readFileSync(join(ROOT, 'package.json'), 'utf8') };
  for (const [dir, kind] of [['.github/workflows', /\.ya?ml$/], ['scripts', /\.(mjs|js|sh)$/]]) {
    for (const f of readdirSync(join(ROOT, dir))) if (kind.test(f)) files[`${dir}/${f}`] = readFileSync(join(ROOT, dir, f), 'utf8');
  }
  return files;
}

function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log(`${ok ? '  ✓' : '  FAIL'} ${what}`); if (!ok) bad++; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const files = repoFiles();
  const sweep = files['.github/workflows/sweep.yml'] ?? '';
  const only = (yml) => same(events(yml), ['workflow_dispatch']);

  say(only(sweep), `sweep.yml runs by hand and on nothing else (it answers to: ${events(sweep).join(', ') || 'nothing'})`);
  const found = starters(files);
  say(found.length === 0, `none of ${Object.keys(files).length} workflows and scripts starts it${found.length ? `: ${found.join(', ')}` : ''}`);
  const faults = handRunFaults(sweep);
  say(faults.length === 0, `a run by hand sweeps, to its end${faults.length ? `: ${faults.join('; ')}` : ''}`);

  // Controls: each is this repository's own file with one thing put back.
  const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`control: "${from}" is not there to change`); return text.replace(from, () => to); };
  const plus = (more) => swap(sweep, '\non:\n', `\non:\n${more}`);
  say(!only(plus("  schedule:\n    - cron: '17 11 * * *'\n")), 'control: the cron put back is seen');
  say(!only(plus('  push:\n    branches: [main]\n')), 'control: so is a push to main');
  say(!only(plus("  workflow_run:\n    workflows: ['Deploy']\n")), 'control: and the end of another workflow');
  say(only(plus("  # schedule:\n  #   - cron: '17 11 * * *'\n")), 'control: a cron in a comment is not one');
  say(same(events('on: [push, workflow_dispatch]\n'), ['push', 'workflow_dispatch']) && same(events('on: push\n'), ['push']) && same(events('on:\n  - push\n'), ['push']),
    'control: events written on one line or as a list are read too');

  const asks = (path, text) => same(starters({ [path]: text }), [path]);
  const deploy = files['.github/workflows/deploy.yml'];
  say(!asks('d.yml', deploy) && asks('d.yml', `${deploy}\n      - run: gh workflow run sweep.yml --ref main\n`), 'control: deploy.yml with a step that starts it is seen');
  say(asks('w.yml', 'jobs:\n  s:\n    uses: ./.github/workflows/sweep.yml\n'), 'control: so is a workflow that calls it');
  // The very lines this file started it with until 2026-12-26.
  say(asks('s.mjs', "gh(['-X', 'POST', `repos/${repo}/actions/workflows/sweep.yml/dispatches`, '-f', 'ref=main']);\n"), 'control: and a script that posts to it, as this one did');
  say(asks('s.mjs', "const WF = 'sweep.yml';\ngh(['-X', 'POST', `${at}/${WF}/dispatches`]);\n"), 'control: and one that keeps the name in a constant');
  say(!asks('s.mjs', "// sweep.yml measures the rest\ngh(['-X', 'POST', `${at}/dispatches`]);\n"), 'control: a script that starts another workflow and names the sweep in a comment is not');

  const faulty = (from, to) => handRunFaults(swap(sweep, from, to)).length === 1;
  say(faulty('    if: ${{ !cancelled() }}\n    uses:', "    if: ${{ !cancelled() && needs.fresh.outputs.sweep == 'true' }}\n    uses:"), 'control: a sweep that waits for the old question is caught');
  say(faulty('  cancel-in-progress: false', '  cancel-in-progress: true'), 'control: so is one a second run would cancel');
  say(faulty('    uses: ./.github/workflows/checks.yml', '    uses: ./.github/workflows/controls.yml'), 'control: and one that runs something else');

  console.log(bad ? `FAIL ${bad} of the full sweep's lines` : "the full sweep's lines hold");
  return bad ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--selftest') process.exit(selftest());
  console.error('usage: sweepdue.mjs --selftest (starting the sweep is by hand: Actions, "Full sweep", Run workflow)');
  process.exit(2);
}
