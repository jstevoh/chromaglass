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
