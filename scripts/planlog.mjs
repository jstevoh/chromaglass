// The plan's log and its needs queue: how a PR says what it shipped without editing a line
// another PR edits too (PLAN.md 50s, 50t).
//
//   npm run planlog      read every log entry and every need, fold a made plan twice, and say ok/FAIL
//
// Why the log exists. Until 2026-12-17 every PR marked its item shipped in two places that every
// other PR also wrote: the item's own lines in its section file under docs/plan/, and its
// section's row in PLAN.md's tables, one line of up to 3 KB that each PR in that section
// rewrote. Two PRs in one section always conflicted on that row, and two PRs that added new
// items at the end of the same section file conflicted there. Measured on main's last 30
// merges (2026-12-16): 21 touched PLAN.md, every one of them a single rewritten table row, and
// the plan runs kept the open Claude threads at eight because each open PR re-conflicted the
// others on PLAN.md. A conflict costs a whole session's re-read to resolve, and the paper the
// owner read that week ("scaling agents", 2026-12) found the same: agents scale only on work
// that does not overlap. So a PR no longer edits the plan's shared lines at all. It adds one
// new file, `docs/plan/log/<yyyy-mm>/<dd>-<slug>.md`, that nobody else writes, and a fold run
// once a day (`npm run planfold`, the plan run's job) carries every entry into the section files
// in one PR, where nothing else is editing them.
//
// A log entry, in full:
//
//   # 54r-4: the liquid kept through a lost GPU
//
//   Ships: 54r-4
//
//   What changed and what it measured, at any length: the story that used to be written into
//   the item and its table row.
//
//   ## Found
//   - **54r-4c** (S, open): a new item, written exactly as it would stand in its section.
//
//   ## Notes
//   - **54r-4b**: something learned about an item that stays open.
//
// `Ships:` names the ids the PR finished, by commas (`Ships: none` for a PR that only finds
// or notes). An item shipped only in part is not in Ships: its finished half is a note, or a new
// id under Found that Ships also names. Found items go after their family in the section (the
// longest id already in the plan that the new id extends: 54r-4c goes after 54r-4 and its
// lettered siblings), or at the end of the section's last file when no family stands live. Notes
// go under the item as a dated sub-bullet. The fold marks each shipped item `— **Shipped**` with
// the date, the PR and the entry's path, and `planarchive` then moves it as it moves any closed
// item. Running the fold again changes nothing.
//
// A need, `docs/plan/needs/<id>-<slug>.md`: something one lane is waiting on another for, kept
// where every lane reads it first instead of in a PR body or a thread that only its writer
// reads. Three kinds: a reading only a Mac can take (`Need: mac`, with `Mac: air`, `mbp` or
// `any` and one `Run:` line a command), a check Claude owes before Antigravity can build
// (`Need: check`), and a call only the owner can make (`Need: owner`). Every need names its
// `Item:` and who `Waits:` on it. The PR that answers it deletes the file and puts the answer in
// its log entry. The Mac readings are taken together, once a day a Mac, in one held session
// (`npm run needs -- batch --mac mbp`), rather than one session for each reading.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// An id as the plan writes them: 54r-4, 12-tv-loops-5n-g, 13-native-6a, H2c-1, QA-33b-1, 13.3-7.
export const ID = /^(?:QA-|[A-Z])?\d[\w.-]*$/;
// A bare number or date (`**3**`, `**2026**`) is bold text, not an item: an id has a letter or a dash.
const isId = (s) => ID.test(s) && /[A-Za-z-]/.test(s);
const ITEM = /^\s*(?:- )?(?:~~)?\*\*(?:~~)?(?:QA-|[A-Z])?\d/;
const HEAD = /^#{1,6} /;
const FIRST_ID = /\*\*~*((?:QA-|[A-Z])?\d[\w.-]*)/;
const cleanId = (s) => s.replace(/[.:]+$/, '');
const KINDS = ['mac', 'check', 'owner'];
const MACS = ['air', 'mbp', 'any'];

const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [])
  .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') && e.name !== 'README.md' ? [path.join(dir, e.name)] : []));

// Bullets under a `## <name>` heading: each a line opening `- **<id>**` and the indented or
// wrapped lines under it, up to the next bullet at the margin or the next heading.
function bulletsUnder(lines, name) {
  const at = lines.findIndex((l) => new RegExp(`^## ${name}\\s*$`, 'i').test(l));
  if (at < 0) return [];
  const out = [];
  for (let i = at + 1; i < lines.length && !HEAD.test(lines[i]); i++) {
    const m = lines[i].match(/^- \*\*~*((?:QA-|[A-Z])?\d[\w.-]*)/);
    if (m) out.push({ id: cleanId(m[1]), lines: [lines[i]] });
    else if (out.length && lines[i].trim()) out.at(-1).lines.push(lines[i]);
  }
  return out;
}

export function readLog(root = ROOT) {
  const dir = path.join(root, 'docs/plan/log');
  return walk(dir).sort().map((file) => {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const text = fs.readFileSync(file, 'utf8'); const lines = text.split('\n');
    const shipsLine = lines.find((l) => /^Ships:/.test(l));
    const ships = shipsLine ? shipsLine.slice(6).split(/[,\s]+/).map((s) => cleanId(s.trim())).filter((s) => s && s.toLowerCase() !== 'none') : null;
    const m = rel.match(/log\/(\d{4}-\d{2})\/(\d{2})-/);
    const odd = lines.filter((l) => /^#{2,6} /.test(l) && !/^## (?:Found|Notes)\s*$/.test(l)).map((l) => `a heading the fold does not read: "${l}" (only "## Found" and "## Notes")`);
    const at = lines.findIndex((l) => /^## /.test(l));
    if (at >= 0) for (const l of lines.slice(at)) if (/^\s*[-*+] /.test(l) && !/^- \*\*~*(?:QA-|[A-Z])?\d/.test(l) && !/^\s{2,}/.test(l)) odd.push(`a bullet the fold does not read: "${l.slice(0, 60)}" (write "- **<id>** ...")`);
    return { file: rel, date: m ? `${m[1]}-${m[2]}` : null, ships, odd, found: bulletsUnder(lines, 'Found'), notes: bulletsUnder(lines, 'Notes') };
  });
}

export function readNeeds(root = ROOT) {
  return walk(path.join(root, 'docs/plan/needs')).sort().map((file) => {
    const text = fs.readFileSync(file, 'utf8');
    const field = (k) => text.match(new RegExp(`^${k}:[ \\t]*(.*)$`, 'mi'))?.[1].trim() ?? null;
    const run = [...text.matchAll(/^Run:[ \t]*(.+)$/gmi)].map((m) => m[1].trim().replace(/^`|`$/g, ''));
    const body = text.split('\n').filter((l) => !/^(?:#|Need|Mac|Item|Run|Waits|Added):/i.test(l) && !/^# /.test(l)).join('\n').trim();
    return { file: path.relative(root, file).split(path.sep).join('/'), kind: field('Need')?.toLowerCase(), mac: field('Mac')?.toLowerCase() ?? null,
      item: field('Item'), run, waits: field('Waits'), added: field('Added'), title: text.match(/^# (.+)$/m)?.[1] ?? '', body };
  });
}

// Every id the plan has ever written in bold, live or archived: what a log entry may name.
export function planIds(root = ROOT) {
  const ids = new Set();
  for (const f of [path.join(root, 'PLAN.md'), ...walk(path.join(root, 'docs/plan')).filter((f) => !f.includes(`${path.sep}log${path.sep}`) && !f.includes(`${path.sep}needs${path.sep}`))]) {
    if (!fs.existsSync(f)) continue;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/\*\*~*((?:QA-|[A-Z])?\d[\w.-]*)/g)) if (isId(cleanId(m[1]))) ids.add(cleanId(m[1]));
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\|\s*[\d.]+\s*\|\s*\*\*((?:QA-|[A-Z])?\d[\w.-]*)/gm)) ids.add(cleanId(m[1]));
  }
  return ids;
}

// Problems with the log and the needs, one line each; [] is clean.
export function lint(root = ROOT) {
  const bad = []; const ids = planIds(root); const log = readLog(root);
  const foundAnywhere = new Set(log.flatMap((e) => e.found.map((f) => f.id)));
  for (const e of log) {
    if (!e.date) bad.push(`${e.file}: not under docs/plan/log/<yyyy-mm>/<dd>-<slug>.md`);
    for (const o of e.odd) bad.push(`${e.file}: ${o}`);
    if (!e.ships) { bad.push(`${e.file}: no "Ships:" line (write "Ships: none" if it ships nothing)`); continue; }
    for (const id of e.ships) {
      if (!isId(id)) bad.push(`${e.file}: "${id}" in Ships is not a plan id`);
      else if (!ids.has(id) && !foundAnywhere.has(id)) bad.push(`${e.file}: ships ${id}, which no section and no Found names`);
    }
    for (const n of e.notes) if (!ids.has(n.id) && !foundAnywhere.has(n.id)) bad.push(`${e.file}: a note on ${n.id}, which the plan does not have`);
  }
  for (const n of readNeeds(root)) {
    if (!KINDS.includes(n.kind)) bad.push(`${n.file}: "Need:" is ${n.kind ?? 'missing'}, not one of ${KINDS.join(', ')}`);
    if (!n.item || !n.item.split(/[,\s]+/).every((i) => ids.has(cleanId(i)) || foundAnywhere.has(cleanId(i)))) bad.push(`${n.file}: "Item:" ${n.item ?? 'missing'} is not an id in the plan`);
    if (!n.waits) bad.push(`${n.file}: no "Waits:" line (who is held until this is answered)`);
    if (n.kind === 'mac' && (!MACS.includes(n.mac) || !n.run.length)) bad.push(`${n.file}: a Mac need takes "Mac: ${MACS.join('|')}" and at least one "Run:" command`);
  }
  return bad;
}

// The PR an entry came in by, from the subject of the commit that added it ("... (#1636)").
function prOf(root, rel) {
  try {
    const s = execFileSync('git', ['-C', root, 'log', '--diff-filter=A', '--format=%s', '--', rel], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return s.match(/\(#(\d+)\)\s*$/m)?.[1] ?? null;
  } catch { return null; }
}

// Where an item stands in a live section file: its line and the end of its block (the next
// heading, or the next item no deeper than it).
const indentOf = (l) => l.match(/^\s*/)[0].length;
function findItem(files, id) {
  for (const f of files) {
    const at = f.lines.findIndex((l) => ITEM.test(l) && cleanId(l.match(FIRST_ID)?.[1] ?? '') === id);
    if (at >= 0) return { f, at, end: blockEnd(f.lines, at) };
  }
  return null;
}
function blockEnd(lines, at) {
  const ind = indentOf(lines[at]); let i = at + 1;
  while (i < lines.length && !HEAD.test(lines[i]) && !(ITEM.test(lines[i]) && indentOf(lines[i]) <= ind)) i++;
  while (i > at + 1 && !lines[i - 1].trim()) i--;   // keep the blank lines that part it from the next block
  return i;
}
const extends_ = (child, parent) => child.length > parent.length && child.startsWith(parent) && /^[-a-z]/.test(child[parent.length]);

// Carry every log entry into the live section files. Returns what it did, one line each; with
// write false it only says.
export function fold(root = ROOT, { write = true } = {}) {
  const live = path.join(root, 'docs/plan');
  // The ledger (ledger*.md) is a record moved whole out of PLAN.md, which a fold never wrote to; it still does not.
  const files = fs.readdirSync(live).filter((f) => f.endsWith('.md') && f !== 'README.md' && !f.startsWith('ledger')).sort()
    .map((name) => { const text = fs.readFileSync(path.join(live, name), 'utf8'); return { name, text, lines: text.split('\n') }; });
  const known = planIds(root); const did = []; const log = readLog(root);
  const archived = new Set(fs.existsSync(path.join(live, 'archive')) ? fs.readdirSync(path.join(live, 'archive')).filter((f) => f.endsWith('.md'))
    .flatMap((f) => [...fs.readFileSync(path.join(live, 'archive', f), 'utf8').matchAll(/\*\*~*((?:QA-|[A-Z])?\d[\w.-]*)/g)].map((m) => cleanId(m[1]))) : []);
  const tags = new Map(log.map((e) => { const pr = prOf(root, e.file); return [e, `${e.date}${pr ? `, #${pr}` : ''}`]; }));
  // Every entry's new items go in before any entry's notes and marks, so an item one entry finds
  // and a later one (by path) ships is marked in the same fold, and a second fold has nothing to do.
  for (const e of log) {
    for (const it of e.found) {
      if (known.has(it.id)) continue;
      const liveIds = files.flatMap((f) => f.lines.filter((l) => ITEM.test(l)).map((l) => cleanId(l.match(FIRST_ID)?.[1] ?? '')));
      const parent = liveIds.filter((p) => extends_(it.id, p)).sort((a, b) => b.length - a.length)[0];
      let place;
      if (parent) {
        const p = findItem(files, parent); let end = p.end;
        for (;;) { const next = end + (p.f.lines.slice(end).findIndex((l) => l.trim())); if (next < end) break;
          const id = cleanId(p.f.lines[next]?.match(FIRST_ID)?.[1] ?? ''); if (!ITEM.test(p.f.lines[next] ?? '') || !extends_(id, parent)) break; end = blockEnd(p.f.lines, next); }
        place = { f: p.f, at: end, indent: p.f.lines[p.at].match(/^\s*/)[0] };
      } else {
        const sec = it.id.match(/^(\d+)/)?.[1]; const f = sec && files.filter((x) => x.name.startsWith(`${sec.padStart(2, '0')}-`)).at(-1);
        if (!f) { did.push(`unplaced ${it.id} (${e.file}): no family and no section ${sec ?? '?'} file; place it by hand`); continue; }
        let end = f.lines.length; while (end > 0 && !f.lines[end - 1].trim()) end--;
        place = { f, at: end, indent: '' };
      }
      place.f.lines.splice(place.at, 0, ...(place.at > 0 && place.f.lines[place.at - 1].trim() && !place.indent ? [''] : []), ...it.lines.map((l) => place.indent + l));
      known.add(it.id); did.push(`found ${it.id} → ${place.f.name}${parent ? ` after ${parent}'s family` : ' (end)'}`);
    }
  }
  for (const e of log) {
    const tag = tags.get(e);
    for (const n of e.notes) {
      const p = findItem(files, n.id); const text = n.lines.join(' ').replace(/^- \*\*[^*]+\*\*:?\s*/, '').trim();
      if (!p) { did.push(`note on ${n.id} (${e.file}): not live; left in the log`); continue; }
      if (p.f.lines.slice(p.at, p.end).some((l) => l.trim() === `- ${tag}: ${text}`)) continue;
      p.f.lines.splice(p.end, 0, `${p.f.lines[p.at].match(/^\s*/)[0]}  - ${tag}: ${text}`);
      did.push(`note ${n.id} → ${p.f.name}`);
    }
    for (const id of e.ships ?? []) {
      const p = findItem(files, id);
      if (!p) {                                                       // archived already: done; anywhere else (a table row, a numbered list): say so
        if (!archived.has(id)) did.push(`unmarked ${id} (${e.file}): not a live item line (a table row or a numbered step?); mark it by hand`);
        continue;
      }
      const l = p.f.lines[p.at];
      if (/^\s*(?:- )?~~|— \*\*Shipped\*\*/.test(l)) continue;
      const open = l.indexOf('**'); const close = l.indexOf('**', open + 2);
      if (open < 0 || close < 0) { did.push(`ship ${id}: no bold title on ${p.f.name}:${p.at + 1}; mark it by hand`); continue; }
      p.f.lines[p.at] = `${l.slice(0, close + 2)} — **Shipped** ${tag} (\`${e.file}\`).${l.slice(close + 2)}`;
      did.push(`shipped ${id} in ${p.f.name}`);
    }
  }
  if (write) for (const f of files) { const t = f.lines.join('\n'); if (t !== f.text) fs.writeFileSync(path.join(live, f.name), t); }
  return did;
}

// The check: today's log and needs read clean, and a made plan folds to known answers.
function selfTest() {
  const fails = []; const ok = (c, msg) => { console.log(`${c ? 'ok' : 'FAIL'}  ${msg}`); if (!c) fails.push(msg); };
  const bad = lint();
  ok(bad.length === 0, `every log entry and need in this tree reads (${readLog().length} entries, ${readNeeds().length} needs)${bad.length ? `:\n      ${bad.join('\n      ')}` : ''}`);

  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'planlog-'));
  const put = (rel, s) => { fs.mkdirSync(path.dirname(path.join(t, rel)), { recursive: true }); fs.writeFileSync(path.join(t, rel), s); };
  put('PLAN.md', '# plan\n');
  put('docs/plan/90-made.md', ['# 90. A made section', '', '- **90a** (S): the first item.', '  more of it.', '- **90a-1** (S): its child.',
    '- **90a-1b** (S): a lettered sibling.', '', '- **90b** (M): the second item.', '', '## 90c. A heading', '', '- **90c-1.** A titled item. Text.', '', '| 1 | **90e** a step in a table | |', ''].join('\n'));
  put('docs/plan/archive/.keep', '');
  put('docs/plan/log/2026-12/16-made.md', ['# made', '', 'Ships: 90a-1, 90c-1, 90a-2, 90e', '', 'Story.', '', '## Found',
    '- **90a-2** (S): found and shipped in one PR.', '- **90a-1c** (S, open): a new sibling.', '  wrapped.', '- **90d** (S, open): no family.', '',
    '## Notes', '- **90b**: still open, learned this.', ''].join('\n'));
  put('docs/plan/needs/90b-air.md', 'Need: mac\nMac: air\nItem: 90b\nRun: npm run gridmove -- --line 2\nWaits: an AG brief\nAdded: 2026-12-16\n\nThe reading.\n');
  put('docs/plan/needs/90a-bad.md', 'Need: mac\nItem: 90z\n');
  const lt = lint(t);
  ok(lt.length === 3 && lt.some((l) => l.includes('90a-bad') && l.includes('Item')) && lt.some((l) => l.includes('Waits')) && lt.some((l) => l.includes('"Run:"')),
    `a need missing its Item, Waits and Run reads as three faults, the good one as none (${lt.length})`);
  fs.rmSync(path.join(t, 'docs/plan/needs/90a-bad.md'));
  put('docs/plan/log/2026-12/15-bad.md', '# bad\n\nShips: 90q, 3\n\n## Found items\n* **90r** x\n\n## Notes\n- **90z**: on nothing\n');
  const lb = lint(t).filter((l) => l.includes('15-bad'));
  ok(lb.length === 5 && ['90q', '"3"', 'Found items', '* **90r**', '90z'].every((w) => lb.some((l) => l.includes(w))),
    `a log entry shipping an unknown id and a number, under a misspelt heading, with a starred bullet and a note on nothing reads as five faults (${lb.length}: ${lb.join(" / ")})`);
  put('docs/plan/log/2026-12/15-bad.md', '# no ships\n');
  ok(lint(t).some((l) => l.includes('15-bad') && l.includes('no "Ships:"')), 'an entry with no Ships line is a fault');
  fs.rmSync(path.join(t, 'docs/plan/log/2026-12/15-bad.md'));
  put('docs/plan/log/2026-12/16-a-early.md', '# a\n\nShips: 90a-3\n');
  put('docs/plan/log/2026-12/16-z-late.md', '# z\n\nShips: none\n\n## Found\n- **90a-3** (S): found by a later entry than the one that ships it.\n');
  put('docs/plan/needs/90a-mbp.md', "Need: mac\nMac: mbp\nItem: 90a\nRun: npm run halfhour\nWaits: x\nAdded: 2026-12-15\n");
  put('docs/plan/needs/90a-any.md', "Need: mac\nMac: any\nItem: 90a\nRun: echo 'it''s'\nWaits: x\nAdded: 2026-12-14\n");
  const node = (s, ...a) => execFileSync(process.execPath, [path.join(ROOT, 'scripts', s), ...a], { encoding: 'utf8' });
  const batch = node('needs.mjs', 'batch', '--mac', 'air', '--out', path.join(t, 'out'), '--root', t);
  ok(batch.includes('npm run gridmove -- --line 2') && batch.includes("echo 'it''s'") && !batch.includes('npm run halfhour')
    && batch.indexOf('90a-any') < batch.indexOf('90b-air') && batch.trimEnd().endsWith('> "$OUT/DONE"'),
    "the Air's batch takes its own and the any-Mac readings, oldest first, not the MacBook Pro's, and writes DONE last");
  execFileSync('bash', ['-c', batch.replaceAll('npm run gridmove -- --line 2', 'echo made')]);
  ok(fs.readFileSync(path.join(t, 'out/90b-air.log'), 'utf8').includes('exit 0') && fs.existsSync(path.join(t, 'out/DONE')), 'the batch runs: each reading to its own log with its exit code, then DONE');
  { const d = node('planfold.mjs', '--root', t, '--dry'); ok(/^10 changes \(dry/m.test(d), `planfold --dry on the made tree says what it would do (${d.trim().split('\n').at(-1)})`); };
  const did = fold(t); const after = fs.readFileSync(path.join(t, 'docs/plan/90-made.md'), 'utf8').split('\n');
  const at = (id) => after.findIndex((l) => l.includes(`**${id}`));
  ok(at('90a-1c') > at('90a-1b') && at('90a-1c') < at('90b'), 'a found item goes after its whole family (after 90a-1b, before 90b)');
  ok(after[at('90a-1c') + 1] === '  wrapped.', "a found item keeps its wrapped lines");
  ok(after.filter((l) => l.trim()).at(-1).startsWith('- **90d**') && at('90d') > at('90c-1'), 'a found item with no family goes at the end of its section');
  ok(/^- \*\*90a-1\*\* — \*\*Shipped\*\* 2026-12-16 \(`docs\/plan\/log\/2026-12\/16-made\.md`\)\. \(S\)/.test(after[at('90a-1')]), `a shipped item is marked after its bold title: ${after[at('90a-1')]}`);
  ok(/^- \*\*90c-1\.\*\* — \*\*Shipped\*\*/.test(after[at('90c-1')]), 'a titled item ("**90c-1.**") is marked too');
  ok(/— \*\*Shipped\*\*/.test(after[at('90a-2')]), 'an item found and shipped in the same entry is added, then marked');
  ok(after[at('90b') + 1] === '  - 2026-12-16: still open, learned this.', 'a note goes under its item as a dated sub-bullet');
  ok(!/Shipped/.test(after[at('90a')]) && !/Shipped/.test(after[at('90b')]), 'items the entry does not ship stay open');
  ok(/— \*\*Shipped\*\*/.test(after[at('90a-3')]), 'an item one entry finds and an earlier one ships is marked in the same fold');
  ok(did.filter((d) => d.startsWith('shipped')).length === 4, `the fold says what it did (${did.length} lines)`);
  ok(did.some((d) => d.startsWith('unmarked 90e')), 'a shipped id that stands in a table is printed for the run to mark by hand');
  const again = fold(t).filter((d) => !d.startsWith('unmarked'));
  ok(again.length === 0 && fs.readFileSync(path.join(t, 'docs/plan/90-made.md'), 'utf8') === after.join('\n'), 'a second fold changes nothing');
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/planarchive.mjs'), '--root', t], { stdio: 'ignore' });
  const swept = fs.readFileSync(path.join(t, 'docs/plan/90-made.md'), 'utf8'); const arch = fs.readFileSync(path.join(t, 'docs/plan/archive/90-made.md'), 'utf8');
  ok(!swept.includes('**90a-1**') && arch.includes('**90a-1**') && !swept.includes('**90c-1.**') && swept.includes('**90a-1c**') && swept.includes('**90b**'),
    'planarchive moves what the fold marked shipped, and nothing it left open');
  ok(lint(t).length === 0, 'the made log still reads after its items moved to the archive');
  fs.rmSync(t, { recursive: true, force: true });
  console.log(fails.length ? `\n${fails.length} FAIL` : '\nplanlog: all ok');
  process.exit(fails.length ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) selfTest();
