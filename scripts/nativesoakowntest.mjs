#!/usr/bin/env node
/**
 * Which processes the native soak's memory marks add up (scripts/nativesoakOwn.mjs).
 *
 *   npm run nativesoakpage   (runs this after scripts/nativesoakpagetest.mjs)
 *
 * nativesoak.mjs runs only on a Mac, so what it takes for its own is checked
 * here on rows and listings in the shape the Mac gave.
 */
import { appWebKit, domainListing, domainPids, goneProcesses, ownProcessMark, webKitOwner } from './nativesoakOwn.mjs';
import { processMemoryMark } from './nativesoakPage.mjs';

let fails = 0;
const check = (name, cond, why) => {
  if (!cond) fails++;
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${name}${why ? `: ${why}` : ''}`);
};

/*
  Which processes are the soak's. The 12-24 show soak summed every WebKit
  process on the Mac, a debug build someone else had left running came up
  halfway through with a 3.65 GB GPU process of its own, and the memory mark
  read +191% over an app that had held. Here the same shape: the soak's app
  (pid 200, under caffeinate's exec, with caffeinate's forked child 201 and the
  plate helper 210), its three WebKit processes, and a stray app (300) with
  three of its own. All six WebKit processes have launchd as their parent, so
  only launchd's per-process domain says whose they are; the listing is in the
  words `launchctl print pid/N` printed on the Mac (macOS 27.2.1).
*/
{
  const row = (pid, ppid, rssMB, comm) => ({ pid, ppid, rssMB, cpu: 1, comm });
  const xpc = (name) => `/System/Library/Frameworks/WebKit.framework/Versions/A/XPCServices/com.apple.WebKit.${name}.xpc/Contents/MacOS/com.apple.WebKit.${name}`;
  const rowsAt = (strayMB) => [
    row(1, 0, 20, '/sbin/launchd'), row(100, 1, 80, 'node'),
    row(200, 100, 300, '/x/ChromaGlassNative'), row(201, 200, 2, 'caffeinate'), row(210, 200, 150, '/x/ChromaGlassPlate'),
    row(220, 1, 800, xpc('GPU')), row(221, 1, 700, xpc('WebContent')), row(222, 1, 20, xpc('Networking')),
    row(300, 1, 300, '/y/ChromaGlassNative'), row(320, 1, strayMB, xpc('GPU')), row(321, 1, strayMB, xpc('WebContent')), row(322, 1, 20, xpc('Networking')),
  ];
  const listing = (...lines) => `pid/200 = {\n\ttype = pid\n\tservices = {\n${lines.map((l) => `\t\t${l}\n`).join('')}\t}\n\n\tunmanaged processes = {\n\t\t     320      -\tcom.apple.WebKit.GPU.NOT-A-SERVICE\n\t}\n}\n`;
  const own = listing('     222      -  \tcom.apple.WebKit.Networking.A86225BF', '       0      -  \tcom.apple.WebKit.WebContent', '       0      -  \tcom.apple.WebKit.GPU', '     220      -  \tcom.apple.WebKit.GPU.ED6FE7B5', '     221      -  \tcom.apple.WebKit.WebContent.391ADD71');
  const domain = (pid) => (pid === 200 ? own : pid === 201 ? listing() : '');
  check('whose: launchd\'s listing gives the pids of its services block, no pid 0 and nothing from another block', domainPids(own).join() === '222,220,221' && domainPids(listing()).length === 0 && domainPids('').length === 0 && domainPids('Could not print domain: 125: Domain does not support specified action').length === 0, domainPids(own).join());
  const got = appWebKit(rowsAt(3650), 200, domain);
  const pids = (rows) => rows.map((p) => p.pid).join();
  check('whose: the app and everything under it, and only its own three WebKit processes; a stray app\'s are left out', pids(got.app) === '200,201,210' && pids(got.webkit) === '220,221,222', `app ${pids(got.app)}; webkit ${pids(got.webkit)}`);
  const child = appWebKit([...rowsAt(3650), row(230, 210, 40, xpc('WebContent'))], 200, () => '');
  check('whose: a WebKit process whose parent is under the app counts without a listing, and counts once', pids(child.webkit) === '230' && pids(child.app) === '200,201,210', `app ${pids(child.app)}; webkit ${pids(child.webkit)}`);
  // Where the app is a child of the process launched, only its own listing names the helpers.
  const under = appWebKit([...rowsAt(3650), row(190, 100, 2, 'caffeinate')].map((p) => (p.pid === 200 ? { ...p, ppid: 190 } : p)), 190, domain);
  check('whose: the helpers listed for a process under the launched one are found', pids(under.webkit) === '220,221,222', `webkit ${pids(under.webkit)}`);
  // An hour in which the app holds and the stray starts at minute 30 and grows: the mark reads the app alone.
  const series = (pick) => Array.from({ length: 60 }, (_, i) => {
    const ps = pick(rowsAt(i < 30 ? 0 : 200 + 40 * (i - 30))).filter((p) => /WebContent$/.test(p.comm) && p.rssMB > 0);
    return { t: 60 * (i + 1), v: ps.reduce((a, p) => a + p.rssMB, 0), ids: ps.map((p) => p.pid) };
  });
  const fit = (pick) => processMemoryMark([{ name: 'WebContent', points: series(pick) }], 60);
  const mine = fit((rows) => appWebKit(rows, 200, domain).webkit), all = fit((rows) => rows);
  check('whose: the 50 MB/h mark over the app\'s own WebContent passes, where the sum of every WebKit process fails on the stray', mine.ok === true && all.ok === false, `own: ${mine.why} | all: ${all.why}`);
  // And the other way round: a listing that stops being readable must not leave the memory marks passing over nothing.
  const read = (domainText) => Array.from({ length: 3 }, (_, i) => {
    const { webkit } = appWebKit(rowsAt(3650), 200, domainText);
    const ids = (re) => webkit.filter((p) => re.test(p.comm)).map((p) => p.pid);
    return { minute: i + 2, webContentIds: ids(/WebKit\.WebContent$/), webGpuIds: ids(/WebKit\.GPU$/) };
  });
  const found = ownProcessMark(read(domain)), lost = ownProcessMark(read(() => ''));
  check('whose: a run that found the app\'s page and GPU processes every minute passes', found.ok === true, found.why);
  check('whose: a run whose listing could not be read fails, and names the first minute', lost.ok === false && /3 of 3 minutes/.test(lost.why) && /minute 2\b/.test(lost.why), lost.why);
  const oneShort = read(domain);
  oneShort[2] = { ...oneShort[2], webGpuIds: [] };
  check('whose: one minute without the GPU process fails, and so does a run with no minute at all', ownProcessMark(oneShort).ok === false && /minute 4\b/.test(ownProcessMark(oneShort).why) && ownProcessMark([]).ok === false, ownProcessMark(oneShort).why);
  const noPage = read(domain);
  noPage[1] = { ...noPage[1], webContentIds: [] };
  check('whose: one minute without the page process fails', ownProcessMark(noPage).ok === false && /minute 3\b/.test(ownProcessMark(noPage).why), ownProcessMark(noPage).why);
  let calls = 0;
  const once = domainListing(() => (++calls === 1 ? { status: null, error: new Error('ETIMEDOUT') } : { status: 0, stdout: own }), 200);
  const never = domainListing(() => ({ status: 125, stderr: 'Domain does not support specified action\n' }), 200);
  check('whose: a listing that fails once is asked again', once.text === own && once.error === '' && calls === 2, `${calls} calls`);
  check('whose: a listing that keeps failing says why, on the failed mark\'s line', never.text === '' && /exit 125 Domain does not support/.test(ownProcessMark(read(() => ''), never.error).why), ownProcessMark(read(() => ''), never.error).why);
}

/*
  The probe watcher's question (54r-1n-s13): the same listing, asked once a
  second, so how often launchd is asked is part of what is checked.
*/
{
  const xpc = (name) => `/S/com.apple.WebKit.${name}.xpc/Contents/MacOS/com.apple.WebKit.${name}`;
  const rows = (...more) => [[100, 1, 'caffeinate -dimsu /x/ChromaGlassNative'], [101, 100, '/x/ChromaGlassNative'], ...more].map(([pid, ppid, args]) => ({ pid, ppid, args }));
  const ours = [[150, 1, xpc('WebContent')], [151, 1, xpc('GPU')]], theirs = [400, 1, xpc('WebContent')];
  const list = (...pids) => `pid/101 = {\n\tservices = {\n${pids.map((n) => `\t\t ${n}      -  \tcom.apple.WebKit.x\n`).join('')}\t}\n}\n`;
  let asked = 0, answer = (pid) => (pid === 101 ? list(150, 151) : list());
  const owner = webKitOwner(100, async (pid) => { asked++; return answer(pid); });
  const ids = async (r) => [...await owner(r)].sort((a, b) => a - b).join();
  const first = await ids(rows(...ours)), firstAsked = asked;
  await ids(rows(...ours));
  check('probes whose: the app\'s page and GPU processes, and launchd is asked about each of the tree\'s two processes once', first === '150,151' && firstAsked === 2 && asked === 2, `${first}; ${asked} listings over two looks`);
  asked = 0;
  for (let i = 0; i < 10; i++) await ids(rows(...ours, theirs));
  check('probes whose: another app\'s page process is never ours, and after three answers is not asked about again', await ids(rows(...ours, theirs)) === '150,151' && asked === 6, `${asked} listings over ten looks`);
  // A new page process of the app's (WebKit replaced one) is asked about when it appears.
  answer = (pid) => (pid === 101 ? list(151, 160) : list());
  check('probes whose: a process that replaces one of the app\'s is found, and the one that left is forgotten', await ids(rows([151, 1, xpc('GPU')], [160, 1, xpc('WebContent')], theirs)) === '151,160');
  // A number that left the list and came back is asked about afresh: it is somebody else now, or ours now.
  answer = (pid) => (pid === 101 ? list(151, 400) : list());
  await ids(rows([151, 1, xpc('GPU')]));
  check('probes whose: a number that left the list and came back is asked about again', await ids(rows([151, 1, xpc('GPU')], theirs)) === '151,400');
  // launchctl failing says nothing about who owns what: however long it fails, the answer is found when it comes back.
  let works = false;
  const late = webKitOwner(100, async (pid) => (!works && pid === 101 ? null : pid === 101 ? list(150) : list()));
  for (let i = 0; i < 6; i++) await late(rows(...ours));
  works = true;
  check('probes whose: six failed listings do not settle a process as somebody else\'s', [...await late(rows(...ours))].join() === '150');
  const at = (minute, webContentIds, webGpuIds) => ({ minute, webContentIds, webGpuIds });
  const held = [at(11, [150], [151]), at(12, [150], [151]), at(13, [150, 160], [151])];
  const swapped = [at(11, [150], [151]), at(12, [], [151]), at(13, [160], [151])];
  check('replaced: processes that stay, and one that joins them, are not reported', goneProcesses(held).length === 0 && goneProcesses([]).length === 0);
  const gone = goneProcesses(swapped);
  check('replaced: a page process gone and another in its place is reported once, at the minute it shows, across a minute with no reading', gone.length === 1 && gone[0].pid === 150 && gone[0].minute === 13 && gone[0].kind === 'WebContent', JSON.stringify(gone));
}

console.log(fails ? `FAIL  ${fails} of the checks on whose processes the soak reads` : "ok  the soak's memory marks read the app it launched and nothing else running beside it");
process.exitCode = fails ? 1 : 0;
