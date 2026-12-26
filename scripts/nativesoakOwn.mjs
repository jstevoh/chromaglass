import { execFile } from 'node:child_process';
import { basename } from 'node:path';

/*
  Whose processes a soak is reading (54r-1n-s10): the native soak's memory
  marks are only as good as the list of processes they add up. Kept apart from
  nativesoakPage.mjs, which is past its size.
*/

/*
  Which processes are the app's. The page runs in WebKit's processes, which
  macOS starts under launchd and not under the app, so parentage alone does
  not find them. Until 12-25 every WebKit process that appeared after the app
  started was counted as its own: in the 12-24 show soak a debug build left
  running on the same Mac came up halfway through, its 3.65 GB GPU process
  joined the sum, and the memory mark read +191% over an app that had held.

  The "responsible pid" macOS keeps does not tell two apps apart: measured on
  macOS 27.2.1, two apps started under one launcher, one of them orphaned,
  and all their WebKit helpers reported the launcher's. launchd's own domain
  for a process does: `launchctl print pid/N` (no sudo) lists under
  `services` the XPC services started for that process, and the two apps'
  lists held their own three helpers each and nothing of the other's.
*/
export function domainPids(text) {
  // Only the services block: the listing has other blocks that name pids. A service not running is listed as pid 0.
  const block = /^\s*services = \{\n([\s\S]*?)^\s*\}/m.exec(String(text || ''));
  return block ? block[1].split('\n').map((l) => Number(l.match(/^\s*(\d+)\s+\S+\s+\S/)?.[1] ?? 0)).filter((pid) => pid > 0) : [];
}

/**
 * The app's processes (appPid and everything under it) and WebKit's processes
 * that are the app's: a child of that tree, or listed by launchd in the domain
 * of one of its processes. `domainText(pid)` is `launchctl print pid/<pid>`'s
 * output, '' where there is none.
 */
export function appWebKit(rows, appPid, domainText) {
  const tree = new Set([appPid]);
  for (let grew = true; grew;) { grew = false; for (const p of rows) if (!tree.has(p.pid) && tree.has(p.ppid)) { tree.add(p.pid); grew = true; } }
  const listed = new Set([...tree].flatMap((pid) => domainPids(domainText(pid))));
  const isWebKit = (p) => /com\.apple\.WebKit\./.test(p.comm);
  return { app: rows.filter((p) => tree.has(p.pid) && !isWebKit(p)), webkit: rows.filter((p) => isWebKit(p) && (tree.has(p.pid) || listed.has(p.pid))) };
}

/*
  Finding the app's WebKit processes through a listing Apple documents as not
  for programs to parse means it can change under us, and then the memory
  marks would add up the app without its page and pass. So the finding is a
  mark of its own: every minute judged must have had the app's WebContent and
  GPU processes.
*/
export function ownProcessMark(minutes, listingError = '') {
  const missed = minutes.filter((m) => !(m.webContentIds?.length && m.webGpuIds?.length));
  return { ok: minutes.length > 0 && missed.length === 0, why: `${missed.length} of ${minutes.length} minutes without one${missed.length ? `, first at minute ${missed[0].minute}` : ''}${missed.length && listingError ? `; ${listingError}` : ''}` };
}

/*
  One failed `launchctl` call would leave a whole minute without the app's
  processes and fail a three-hour run, so a call that fails is made once more.
  What it said is kept for the mark's line: an empty listing and a listing
  that could not be read otherwise look the same. `run(pid)` is spawnSync's
  result for `launchctl print pid/<pid>`.
*/
export function domainListing(run, pid) {
  let last;
  for (let tries = 0; tries < 2; tries++) {
    last = run(pid);
    if (last.status === 0) return { text: String(last.stdout), error: '' };
  }
  return { text: '', error: `launchctl print pid/${pid} failed: ${last.error?.message ?? `exit ${last.status}`} ${String(last.stderr ?? '').trim()}`.trim() };
}

/*
  The same question for the probe watcher (54r-1n-s13), which looks once a
  second and excuses the seconds a heap or vmmap held the soak's processes.
  Until 12-25 it took every WebKit process that began after the soak as the
  soak's, so a probe on another app's page excused this soak's slow seconds.
  It now asks launchd, as the memory marks do.

  A process's owner does not change, so launchd is asked about each WebKit
  process until it has answered and no more: once a second for three hours is
  not something to add to a Mac being measured. Other apps' WebKit processes
  are asked about three times, and only an answer from every process of the
  app's tree counts against that: a failed `launchctl` says nothing about who
  owns what. `domainText(pid)` answers a promise of `launchctl print
  pid/<pid>`'s output, or null where it failed. `rows` are {pid, ppid, args}.
*/
export function webKitOwner(appPid, domainText) {
  const own = new Set(), misses = new Map();
  return async (rows) => {
    const webkit = rows.filter((r) => /^\S*com\.apple\.WebKit\./.test(r.args.trim()));
    // A pid that left the list is forgotten: macOS hands numbers out again.
    const listedNow = new Set(webkit.map((r) => r.pid));
    for (const pid of [...own, ...misses.keys()]) if (!listedNow.has(pid)) { own.delete(pid); misses.delete(pid); }
    const unknown = webkit.filter((r) => !own.has(r.pid) && (misses.get(r.pid) ?? 0) < 3);
    if (!unknown.length) return Object.assign(new Set(own), { unsure: new Set() });
    const tree = new Set([appPid]);
    for (let grew = true; grew;) { grew = false; for (const r of rows) if (!tree.has(r.pid) && tree.has(r.ppid)) { tree.add(r.pid); grew = true; } }
    const texts = await Promise.all(rows.filter((r) => tree.has(r.pid) && !listedNow.has(r.pid)).map((r) => domainText(r.pid)));
    const listed = new Set(texts.flatMap((t) => domainPids(t)));
    const answered = texts.length > 0 && texts.every((t) => t !== null);
    for (const r of unknown) {
      if (tree.has(r.pid) || listed.has(r.pid)) own.add(r.pid);
      else if (answered) misses.set(r.pid, (misses.get(r.pid) ?? 0) + 1);
    }
    // unsure: pages nobody could be asked about this time. They are not ours yet,
    // and not anybody else's either, so a probe on one cannot be called clean.
    const unsure = new Set(answered ? [] : unknown.map((r) => r.pid).filter((pid) => !own.has(pid)));
    return Object.assign(new Set(own), { unsure });
  };
}

/*
  What a `launchctl print pid/<pid>` run amounts to. Exit 125, "Domain does not
  support specified action", is launchd answering that this process has no
  services of its own to list; counted as a failure it would leave every page on
  the Mac unsettled, and launchd asked about them once a second for the run.
  A timeout or any other error says nothing either way.
*/
export const domainAnswer = (err, out) => (!err ? out : err.code === 125 ? '' : null);

/*
  A WebKit process that leaves takes its memory out of the sum, and the one
  that replaces it starts small (54r-1n-s12). The page-plate soak's mark adds
  up whatever it finds each minute, so its line has to say when that happened.
  This reads and does not judge: whether a replaced process should fail that
  mark waits on seeing if WebKit retires processes in a long run.
*/
export function goneProcesses(minutes) {
  const gone = [];
  for (let i = 1; i < minutes.length; i++) {
    for (const [kind, key] of [['WebContent', 'webContentIds'], ['GPU', 'webGpuIds']]) {
      const now = new Set(minutes[i][key] ?? []);
      // A minute with none at all is a missing reading, which ownProcessMark counts.
      if (!now.size) continue;
      const before = minutes.slice(0, i).reverse().find((m) => m[key]?.length)?.[key] ?? [];
      for (const pid of before) if (!now.has(pid)) gone.push({ minute: minutes[i].minute, kind, pid });
    }
  }
  return gone;
}

/*
  Memory in use, and the mark that judges it (54r-1n-u).

  Until December 2026 the soak judged resident memory, the figure `ps` prints.
  That counts every page a process has touched and macOS has not yet taken back,
  and a process that has freed a page keeps it in that count until some other
  program wants the room. On a Mac with memory to spare nobody does, so resident
  memory drifts up with nothing leaking. Two three hour runs of the same build
  on the same Mac showed what that does to a mark: resident grew 17% in one,
  which passed, and 35% in the other, which failed, while the memory the page
  and its GPU process had in use grew about 22% and about 8%. So the mark
  failed the run whose use had grown less. The owner chose memory in use as the
  figure to judge on 2026-12-26, with the bar left at 25%.

  The figure in use is the kernel's own ledger for a process, phys_footprint:
  what it holds that could not be handed back without asking it, graphics memory
  included. Activity Monitor's Memory column is the same number, and macOS kills
  a program by it. `footprint` prints it for any process of ours without a
  password. Shared graphics memory can be charged to two processes at once, so
  a sum can read a little high; it reads high by the same amount all run, and
  the mark is about growth.
*/
const UNITS = { B: 1, BYTES: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };

/*
  What `footprint` printed, as process number → MB. Each process opens with a
  line `name [number]:` and carries its ledger figure further down under
  "Auxiliary data"; the figure on the header line is the tool's own sum of
  regions, which leaves out what it could not see, so it is not used. A process
  with no ledger line is left out of the map, never read as nought: a zero in
  the first half hour would make any growth look infinite, and one in the last
  would hide a leak.

  Only a line that also says `Footprint:` opens a process. Asked about several
  at once, the tool puts `Shared with zsh [74332]:` between a process's own
  regions and its ledger figure, and taken for a header that line gave every
  figure to a neighbour. A figure with no unit is a line cut off part way.
*/
export function footprints(text) {
  const read = new Map();
  let pid = null;
  for (const line of String(text ?? '').split('\n')) {
    const header = /\[(\d+)\]:.*\bFootprint:/.exec(line);
    if (header) { pid = Number(header[1]); continue; }
    const figure = /^\s*phys_footprint:\s*([\d.]+)\s*([A-Za-z]+)\s*$/.exec(line);
    const unit = figure && UNITS[figure[2].toUpperCase()];
    if (pid !== null && unit) read.set(pid, (Number(figure[1]) * unit) / UNITS.MB);
  }
  return read;
}

/*
  Asks `footprint` about these processes, for footprintReading. Not spawnSync,
  as the soak's `ps` is: it walks every region of a page holding hundreds of MB,
  and the soak's look for a heap or a vmmap (once a second) and the stream's own
  bytes must go on being read while it does. The timeout is a quarter of a
  minute so that two tries still end inside the minute they are for. `cut` says
  the tool did not end by itself, so what it printed may stop anywhere. A plain
  complaint is not that: asked about a process that has ended, it says so and
  still reports the others in full.
*/
export const askFootprint = (pids) => new Promise((done) => {
  execFile('footprint', ['-f', 'bytes', ...pids.flatMap((pid) => ['-p', String(pid)])], { encoding: 'utf8', timeout: 15_000, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
    done({ stdout, cut: Boolean(error) && typeof error.code !== 'number', error: error ? (error.killed ? 'no answer in 15 s' : (stderr || error.message).trim().split('\n')[0]) : '' });
  });
});

/*
  Which processes a reading is of, from what appWebKit found. The soak launches
  caffeinate and the app runs under it, so the app is looked for by its own
  path; caffeinate's process is the top of the tree and says nothing about the
  app. With the app not there, `must` is empty and the minute has no figure:
  the 2 MB of a caffeinate left alone is not the app's memory.
*/
export function footprintAsk(tree, webkit, appBin) {
  const apps = tree.filter((p) => p.comm === appBin || basename(p.comm) === basename(appBin));
  return { must: apps.length ? [...apps, ...webkit].map((p) => p.pid) : [], others: tree.filter((p) => !apps.includes(p)).map((p) => p.pid) };
}

/*
  One minute's memory in use: the app's own tree and its WebKit processes, asked
  of `footprint` in one call so the figures are of one moment. `run(pids)` gives
  back { stdout, error, cut }.

  The app and every WebKit process of its own (`must`) have to be in the answer.
  Leaving out one that could not be read would show memory falling at the very
  minute the reading broke. The rest of the tree (`others`: caffeinate's own
  process, a helper that comes and goes) may have ended between the listing and
  the reading, so one that is no longer alive is left out, and one that is alive
  and was not read is as missing as the app would be. A miss is asked again
  once, because a process starting up can refuse the first look, and after that
  the minute has no figure and says why.
*/
export async function footprintReading(run, { must, others, alive }) {
  if (!must.length) return { mb: null, error: 'no process of the app to read' };
  let error = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const pids = [...must, ...others];
    const answer = await run(pids);
    if (answer.cut) { error = `footprint did not finish (${answer.error})`; continue; }
    const read = footprints(answer.stdout);
    const missing = [...must.filter((pid) => !read.has(pid)), ...others.filter((pid) => !read.has(pid) && alive(pid))];
    if (!missing.length) return { mb: Math.round(pids.reduce((sum, pid) => sum + (read.get(pid) ?? 0), 0)), error: '' };
    error = `footprint gave no figure for ${missing.join(', ')}${answer.error ? ` (${answer.error})` : ''}`;
  }
  return { mb: null, error };
}

/*
  The mark. Memory in use over the last 30 minutes, against minutes 10 to 40,
  may be at most 25% higher; the windows and the bar are the ones resident
  memory was judged by. Resident is still worked out over the same windows and
  printed on the line, so a run can be set beside the older ones, and decides
  nothing.

  A judged minute with no reading fails the mark whatever the other minutes
  say, because growth between two halves that were not both measured is a guess.
  It fails a short run too, where growth itself is not judged: a twenty minute
  trial is how a tool that does not answer on some Mac gets found before three
  hours are spent on it.

  Both windows have to hold all thirty of their minutes: a run that stopped at
  minute 151 has one in the last half hour, and one minute is not its average.
  Growth is compared before it is rounded, so 25.4% is over the bar.
*/
export function memoryMark(judged, minutes) {
  const windowed = (value) => {
    const over = (from, to) => {
      const rows = judged.filter((m) => m.minute > from && m.minute <= to).map(value).filter(Number.isFinite);
      return { rows: rows.length, mean: rows.length ? rows.reduce((a, b) => a + b, 0) / rows.length : null };
    };
    const first = over(10, 40), last = over(minutes - 30, minutes);
    const ratio = first.mean && last.mean ? last.mean / first.mean : null;
    const whole = (mb) => (mb === null ? null : Math.round(mb));
    return { ratio, rows: [first.rows, last.rows], early: whole(first.mean), late: whole(last.mean), growth: ratio === null ? null : Math.round((ratio - 1) * 100) };
  };
  const inUse = windowed((m) => m.footprintMB);
  const resident = windowed((m) => m.app.rssMB + m.webkit.rssMB);
  const missing = judged.filter((m) => !Number.isFinite(m.footprintMB));
  const beside = resident.growth === null ? '' : `; resident, not judged, ${resident.early} → ${resident.late} MB (${resident.growth}%)`;
  const line = (ok, why) => ({ ok, why, early: inUse.early, late: inUse.late, growth: inUse.growth, resident });
  if (missing.length) return line(false, `no reading of memory in use in ${missing.length} of ${judged.length} minutes, first minute ${missing[0].minute}: ${missing[0].footprintWhy || 'no reason given'}${beside}`);
  if (minutes < 60) return line(true, 'too short to judge');
  if (inUse.growth === null) return line(false, 'no minutes to compare');
  if (inUse.rows.some((n) => n < 30)) return line(false, `the first half hour has ${inUse.rows[0]} of 30 minutes and the last ${inUse.rows[1]} of 30 minutes, too few to compare${beside}`);
  // 25.4% would print as 25% beside a failed mark, so just over the bar it keeps its decimals.
  const over = inUse.ratio > 1.25;
  const shown = over && inUse.growth <= 25 ? ((inUse.ratio - 1) * 100).toFixed(1) : inUse.growth;
  return line(!over, `${inUse.early} → ${inUse.late} MB in use (${shown}%)${beside}`);
}
