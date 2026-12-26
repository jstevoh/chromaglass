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
