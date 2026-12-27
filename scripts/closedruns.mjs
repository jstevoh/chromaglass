// A closed PR stops its runs (`.github/workflows/status.yml`), and the gallery
// waits to be asked for (`.github/workflows/gallery.yml`). Run with
// `npm run closedruns`.
//
// status.yml cancels a merged or closed pull request's queued and running
// `Checks` and `iPhone app` runs by joining their concurrency groups, which it
// has to spell out by hand: a group is a string, and nothing in GitHub tells a
// workflow what another workflow's group is. If checks.yml or ios.yml ever
// spells its group differently, status.yml joins a group nobody is in, its
// job waits three minutes and goes red after the merge, and until somebody
// reads that the queue fills with merged PRs again.
// So this reads the three files and evaluates each group the way GitHub does:
// `github.workflow` is the workflow's `name:`; in a PR's own run `github.ref`
// is refs/pull/<n>/merge, but in the closed event of a merged PR it is the
// base branch (seen on #234's merge, whose jobs joined
// checks-Checks-refs/heads/main and stopped nothing), so status.yml must spell
// the ref from `github.event.pull_request.number`. It fails when they differ.
//
// One job stops both since 2026-12-26 (a private repository's GitHub bills each
// job by the whole minute, and two did this). A run and a job may each be in
// one group, so status.yml's own `concurrency:` names ios.yml's group and the
// job `stop` names checks.yml's.
//
// It also holds the gallery to its trigger. The gallery photographed every
// preset for 29 Mac-minutes on nearly every push of nearly every PR (a PR's
// `paths:` are its whole diff), 31% of the Mac time measured over fifteen hours
// on 2026-10-03 (PLAN.md 19a). It now runs on `workflow_dispatch` or the
// `gallery` label only (heard by labels.yml); a `paths:` filter or a `synchronize` coming back would
// bring the per-push run back, which this catches before it reaches the queue.
//
// Mutants it was checked against, each red: status.yml's checks group renamed,
// its ios group changed, the two swapped, the ios group moved off the top of
// the file, `cancel-in-progress` false on either,
// checks.yml's group gaining a suffix, both groups gaining the same
// `${{ github.sha }}`, checks.yml renamed (its `github.workflow` changes), an
// `if:` on one of status.yml's jobs, status.yml triggered on `opened` as well
// or given a `paths:`, an `if:` loosened to any pull_request event, a group
// left unguarded, gallery.yml given back a `paths:` filter or a
// `synchronize`, and its job's `if:` moved into a comment.

import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../.github/workflows/${f}`, import.meta.url), 'utf8');
let failed = 0;
const check = (ok, what, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};

// The workflow's `name:` and every `concurrency:` block's group and
// cancel-in-progress, with the job each belongs to (null for workflow-level).
// The workflows are hand-written and two-space indented, so a line reader is
// enough and keeps this free of a YAML dependency.
function parse(text) {
  const lines = text.split('\n');
  const name = lines.find((l) => /^name:/.test(l))?.replace(/^name:\s*/, '').replace(/^['"]|['"]$/g, '').trim();
  const groups = [];
  let job = null;
  let inJobs = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^jobs:/.test(l)) inJobs = true;
    else if (/^\S/.test(l)) inJobs = false;
    const jm = inJobs && l.match(/^ {2}([A-Za-z0-9_-]+):\s*$/);
    if (jm) job = jm[1];
    const cm = l.match(/^(\s*)concurrency:\s*$/);
    if (!cm) continue;
    const indent = cm[1].length;
    const block = {};
    for (let k = i + 1; k < lines.length; k++) {
      const m = lines[k].match(/^(\s*)([a-z-]+):\s*(.*)$/);
      if (!m || m[1].length <= indent) break;
      block[m[2]] = m[3].trim();
    }
    groups.push({ job: indent === 0 ? null : job, group: block.group, cancel: block['cancel-in-progress'] });
  }
  return { name, groups, text };
}

// A group as GitHub evaluates it, for a PR's own run (`pr`) or for the closed
// event of that PR once merged (`closed`). Any expression but these would
// differ between the two (a sha, an event name), or is one this cannot
// evaluate, so it is refused outright.
const N = '123';
const evaluate = (group, workflowName, side) => {
  const out = group
    ?.replace(/\$\{\{\s*github\.workflow\s*\}\}/g, workflowName)
    .replace(/\$\{\{\s*github\.ref\s*\}\}/g, side === 'pr' ? `refs/pull/${N}/merge` : 'refs/heads/main')
    .replace(/\$\{\{\s*github\.event\.(pull_request\.)?number\s*\}\}/g, N);
  return out?.includes('${{') ? `unevaluable: ${out}` : out;
};

const checks = parse(read('checks.yml'));
const ios = parse(read('ios.yml'));
const closed = parse(read('status.yml'));
const labels = parse(read('labels.yml'));
const gallery = parse(read('gallery.yml'));

const top = (w) => w.groups.find((g) => g.job === null);
const job = (w, id) => w.groups.find((g) => g.job === id);

// The `on:` block, exactly: a `paths:` or a `branches:` would make some PRs'
// closing fire nothing.
const block = (w, key) => {
  const i = w.text.indexOf(`\n${key}:`);
  if (i < 0) return '';
  const rest = w.text.slice(i + 1);
  const end = rest.slice(1).search(/\n\S/);
  return (end < 0 ? rest : rest.slice(0, end + 1)).replace(/\s+#.*$/gm, '').trim();
};
const closedOn = block(closed, 'on');
check(closedOn.includes('\n  pull_request:\n    types: [synchronize, closed]\n') && !/paths|branches/.test(closedOn),
  'status.yml hears every pull request closing, with no filter on it', JSON.stringify(closedOn));
// An `if:` that asks more (say, merged == false) would quietly stop these jobs
// for some closings, and one that asks less would run them on a push.
const jobText = (w, id) => block(w, 'jobs').split(new RegExp(`^ {2}${id}:$`, 'm'))[1]?.split(/^ {2}\S/m)[0] ?? '';
const cond = jobText(closed, 'stop').match(/^ {4}if: (.*)$/m)?.[1] ?? 'none';
check(cond === "github.event_name == 'pull_request' && github.event.action == 'closed'",
  "status.yml's stop job runs on every closing and on nothing else", cond);

// The group is real only on `closed`; any other event names one of its own, so
// a push can never join (and cancel) the Checks run it has just started. The
// run's own idle group and the job's are spelled apart: a job that waited for
// the group its own run holds would wait for itself.
const guarded = /^\$\{\{ github\.event\.action == 'closed' && format\('([^'{]*)\{0\}([^'{]*)', github\.event\.pull_request\.number\) \|\| format\('(pr-status-idle-(?:job-)?)\{0\}', github\.run_id\) \}\}$/;

for (const [where, ours, idle, target, file] of [
  ["status.yml's stop job", job(closed, 'stop'), 'pr-status-idle-job-', checks, 'checks.yml'],
  ["status.yml's whole run", top(closed), 'pr-status-idle-', ios, 'ios.yml'],
]) {
  const theirs = top(target);
  check(!!theirs?.group, `${file} has a workflow-level concurrency group`, theirs?.group ?? 'none');
  check(!!ours?.group, `${where} has a concurrency group`, ours?.group ?? 'none');
  if (!theirs?.group || !ours?.group) continue;
  // The group status.yml writes is evaluated with status.yml's own name, since
  // that is what `github.workflow` is in its run; it must not use it.
  const want = evaluate(theirs.group, target.name, 'pr');
  const m = ours.group.match(guarded);
  check(m?.[3] === idle, `${where} joins a group only on closed`, ours.group);
  const have = m ? `${m[1]}${N}${m[2]}` : ours.group;
  check(have === want && !/unevaluable/.test(have), `${where} joins ${file}'s group`, `${have} vs ${want}`);
  check(ours.cancel === 'true', `${where} cancels what is running there`, `cancel-in-progress: ${ours.cancel}`);
}

// The deploy gate (scripts/deploygate.sh) reads green `Checks` runs only by
// checks.yml's file name; status.yml must never be that file or carry that
// name, or a run of it, every job a no-op, could be read as a green Checks run.
check(closed.name !== checks.name, 'status.yml is not named like checks.yml', closed.name);

const galleryOn = block(gallery, 'on');
check(/workflow_call:/.test(galleryOn) && !/pull_request|paths:|synchronize|opened|push:/.test(galleryOn),
  'gallery.yml runs when called or by hand, not on any push');
const labelsOn = block(labels, 'on');
check(labelsOn === 'on:\n  pull_request:\n    types: [labeled]', 'labels.yml runs on a label and on nothing else', JSON.stringify(labelsOn));
const call = jobText(labels, 'gallery');
check(call.includes("if: github.event.label.name == 'gallery' || github.event.label.name == 'lamp-gallery'\n") &&
  call.includes('uses: ./.github/workflows/gallery.yml'), 'labels.yml calls the gallery for its two labels only');
// The job's own `if:`, the line under `gallery:`'s name, not a comment.
const galleryIf = block(gallery, 'jobs').match(/^ {4}if: (.*)$/m)?.[1] ?? 'none';
// Two labels ask for pictures: `gallery` (every look as it ships) and
// `lamp-gallery` (every look on black and on the lamp, PLAN 18b-1). Any other
// label, `controls` above all, must not start a Mac run.
check(galleryIf === "github.event_name == 'workflow_dispatch' || github.event.label.name == 'gallery' || github.event.label.name == 'lamp-gallery'",
  "gallery.yml's job runs only for the `gallery` or `lamp-gallery` label or a dispatch", galleryIf);

console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
