#!/usr/bin/env node
/**
 * Which processes the native soak's memory marks add up, and the mark on memory in use
 * (scripts/nativesoakOwn.mjs).
 *
 *   npm run nativesoakpage   (runs this after scripts/nativesoakpagetest.mjs)
 *
 * nativesoak.mjs runs only on a Mac, so what it takes for its own is checked
 * here on rows and listings in the shape the Mac gave.
 */
import { spawn } from 'node:child_process';
import { appWebKit, askFootprint, domainListing, domainPids, footprintAsk, footprintReading, footprints, goneProcesses, memoryMark, ownProcessMark, webKitOwner } from './nativesoakOwn.mjs';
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

/*
  Memory in use (54r-1n-u). Resident memory counts pages a process has freed
  and macOS has not yet taken back; `footprint` does not. The report below is
  in the shape the tool prints: a header line with the process's name and
  number, its regions, then "Auxiliary data" with the ledger's figure, which is
  the one Activity Monitor calls Memory, and the highest it has ever been.
*/
const report = (...ps) => ps.map(([name, pid, now, peak = now]) => `======================================================================
${name} [${pid}]: 64-bit    Footprint: 12345 B (16384 bytes per page)
======================================================================

  Dirty      Clean  Reclaimable    Regions    Category
    ---        ---          ---        ---    ---
12345 B        0 B          0 B         12    WebKit Malloc
    ---        ---          ---        ---    ---
12345 B        0 B          0 B         12    TOTAL

Auxiliary data:
    phys_footprint: ${now}
    phys_footprint_peak: ${peak}
`).join('\n');
{
  const MB = 1048576;
  const read = footprints(report(['ChromaGlassNative', 200, `${200 * MB} B`, `${900 * MB} B`], ['com.apple.WebKit.WebContent', 150, `${592 * MB} B`], ['Web [old] Content', 151, '1 GB']));
  check('footprint: each process\'s own figure, not its peak and not the header\'s', read.get(200) === 200 && read.get(150) === 592 && read.size === 3, JSON.stringify([...read]));
  check('footprint: a name with brackets in it is still read by its number, and units are turned to MB', read.get(151) === 1024 && footprints(report(['a', 7, '2048 KB'])).get(7) === 2 && footprints(report(['a', 7, '52 MB'])).get(7) === 52);
  check('footprint: a process whose report has no figure is absent, not nought, and does not take the next one\'s', (() => { const two = footprints(report(['a', 7, `${5 * MB} B`]).replace(/phys_footprint.*\n/g, '') + report(['b', 8, `${6 * MB} B`])); return !two.has(7) && two.get(8) === 6; })());

  /*
    Several processes in one answer, as macOS 27 printed them on a Mac (names
    kept, a third process added in the same shape). After a process's own
    regions come the ones it shares, headed `Shared with name [number]:`, and
    only then its ledger figure. Read as a header, that line hands each figure
    to a neighbour: with two processes they swap and the sum is right by luck,
    with three one is written over and the sum is wrong.
  */
  const shared = `zsh [74332]: 64-bit    Footprint: 2048360 B (16384 bytes per page)
  2015592 B      589824 B           0 B         91    TOTAL
Shared with sleep [74416]:
    32768 B           0 B           0 B          2    TOTAL
    phys_footprint: ${3 * MB} B
    phys_footprint_peak: ${3 * MB} B
sleep [74416]: 64-bit    Footprint: 1212656 B (16384 bytes per page)
  1179888 B       49152 B           0 B         72    TOTAL
Shared with zsh [74332]:
    32768 B           0 B           0 B          2    TOTAL
Shared with zsh [74332], node [74500]:
    32768 B           0 B           0 B          2    TOTAL
    phys_footprint: ${5 * MB} B
    phys_footprint_peak: ${5 * MB} B
node [74500]: 64-bit    Footprint: 1212656 B (16384 bytes per page)
Shared with zsh [74332]:
    32768 B           0 B           0 B          2    TOTAL
    phys_footprint: ${11 * MB} B
    phys_footprint_peak: ${11 * MB} B
Shared with sleep [74416], zsh [74332]:
        0 B           0 B           0 B        892    TOTAL
  3228248 B      638976 B           0 B       1059    TOTAL
`;
  const three = footprints(shared);
  check('footprint: memory shared with a neighbour does not hand one process\'s figure to another', three.get(74332) === 3 && three.get(74416) === 5 && three.get(74500) === 11 && three.size === 3, JSON.stringify([...three]));
  check('footprint: a figure cut off before its unit is not read as bytes', !footprints(report(['a', 7, '6207'])).has(7));

  // One reading: the app and its WebKit processes must all be in it.
  const ask = (answers) => { const asked = []; const run = async (pids) => { asked.push(pids); return answers[Math.min(asked.length, answers.length) - 1]; }; return { run, asked }; };
  const good = { stdout: report(['app', 200, `${200 * MB} B`], ['page', 150, `${600 * MB} B`], ['gpu', 151, `${1000 * MB} B`], ['helper', 210, `${40 * MB} B`]), error: null };
  const noPage = { stdout: report(['app', 200, `${200 * MB} B`], ['gpu', 151, `${1000 * MB} B`], ['helper', 210, `${40 * MB} B`]), error: null };
  const noHelper = { stdout: report(['app', 200, `${200 * MB} B`], ['page', 150, `${600 * MB} B`], ['gpu', 151, `${1000 * MB} B`]), error: null };
  const who = (alive = () => true) => ({ must: [200, 150, 151], others: [210], alive });
  const one = ask([good]);
  const sum = await footprintReading(one.run, who());
  check('footprint reading: the app, its helper and its WebKit processes are added up from one call', sum.mb === 1840 && !sum.error && one.asked.length === 1 && one.asked[0].join() === '200,150,151,210', JSON.stringify(sum));
  const second = ask([{ stdout: '', error: 'timed out' }, good]);
  check('footprint reading: one failed call is asked again', (await footprintReading(second.run, who())).mb === 1840 && second.asked.length === 2);
  const lost = ask([noPage]);
  const without = await footprintReading(lost.run, who(() => false));
  check('footprint reading: without the page\'s figure there is no sum, and the line says which process', without.mb === null && /150/.test(without.error) && lost.asked.length === 2, JSON.stringify(without));
  const failed = await footprintReading(ask([{ stdout: '', error: 'command not found' }]).run, who(() => false));
  check('footprint reading: a tool that never answers is no reading, and its own words are kept', failed.mb === null && /command not found/.test(failed.error), JSON.stringify(failed));
  check('footprint reading: a process under the app that has exited is left out', (await footprintReading(ask([noHelper]).run, who((pid) => pid !== 210))).mb === 1800);
  check('footprint reading: one that is still alive and not read is a missing reading', (await footprintReading(ask([noHelper]).run, who())).mb === null);
  check('footprint reading: no WebKit process and no app is not a sum of nought', (await footprintReading(ask([good]).run, { must: [], others: [], alive: () => true })).mb === null);

  const stopped = ask([{ ...good, cut: true, error: 'no answer in 15 s' }]);
  const partial = await footprintReading(stopped.run, who());
  check('footprint reading: an answer that was cut short is not used, though every process seems to be in it', partial.mb === null && /no answer in 15 s/.test(partial.error) && stopped.asked.length === 2, JSON.stringify(partial));
  check('footprint reading: the tool\'s remark about one that has ended does not cost the rest', (await footprintReading(ask([{ ...noHelper, cut: false, error: 'footprint: Unable to find pid for process matching \'210\'' }]).run, who((pid) => pid !== 210))).mb === 1800);

  // Who has to be in it. The soak launches caffeinate, and the app is a process under that.
  const bin = '/repo/mac/.build/release/ChromaGlassNative';
  const tree = [{ pid: 190, comm: 'caffeinate' }, { pid: 200, comm: bin }, { pid: 210, comm: '/usr/local/bin/node' }];
  const list = footprintAsk(tree, [{ pid: 150 }, { pid: 151 }], bin);
  check('footprint reading: the app itself has to be in it, and caffeinate above it does not', list.must.join() === '200,150,151' && list.others.join() === '190,210', JSON.stringify(list));
  const bare = footprintAsk([tree[0]], [], bin), empty = footprintAsk([], [], bin);
  const noApp = await footprintReading(ask([{ stdout: report(['caffeinate', 190, `${2 * MB} B`]) }]).run, { ...bare, alive: () => true });
  check('footprint reading: with the app not in the list of processes there is no figure, not caffeinate\'s 2 MB', noApp.mb === null && noApp.error && empty.must.length === 0 && footprintAsk([tree[0]], [{ pid: 150 }], bin).must.length === 0, JSON.stringify(noApp));

  /*
    The mark, on the two three hour runs it was changed for. Run 1 held by both
    figures (resident +17%, in use about +22%). Run 2 failed on resident alone,
    2671 to 3605 MB, while the page and its GPU process went from 1630 to 1765
    MB in use: the rest was memory already freed.
  */
  const run = (early, late, res = [2000, 2000], length = 180) => Array.from({ length: length - 1 }, (_, i) => i + 2).map((minute) => ({ minute, footprintMB: minute > 90 ? late : early, app: { rssMB: 200 }, webkit: { rssMB: (minute > 90 ? res[1] : res[0]) - 200 } }));
  const first = memoryMark(run(1500, 1830, [2300, 2691]), 180);
  check('memory: run 1, +22% in use, passes', first.ok && first.growth === 22, first.why);
  const freed = memoryMark(run(1630, 1765, [2671, 3605]), 180);
  check('memory: run 2, +35% resident over +8% in use, passes, and both are on the line', freed.ok && freed.growth === 8 && freed.resident.growth === 35 && /1630 → 1765 MB/.test(freed.why) && /2671 → 3605 MB/.test(freed.why), freed.why);
  const kept = memoryMark(run(1600, 2100, [3000, 3000]), 180);
  check('memory: +31% in use fails though resident is flat', !kept.ok && kept.growth === 31 && kept.resident.growth === 0, kept.why);
  check('memory: the bar is still 25%, held at 25 and failed at 26', memoryMark(run(1000, 1250), 180).ok && !memoryMark(run(1000, 1260), 180).ok);
  const hair = memoryMark(run(1000, 1254), 180);
  check('memory: 25.4% is over 25%, and the line does not call it 25', !hair.ok && /25\.4%/.test(hair.why), hair.why);
  // The windows are minutes 11 to 40 and the last 30: what is outside them does not move the figure.
  const outside = run(1000, 1000).map((m) => (m.minute <= 10 || (m.minute > 40 && m.minute <= 150) ? { ...m, footprintMB: 9000 } : m));
  check('memory: only minutes 10 to 40 and the last 30 are compared', memoryMark(outside, 180).growth === 0, memoryMark(outside, 180).why);
  for (const at of [25, 100, 170]) {
    const holed = run(1500, 1500).map((m) => (m.minute === at ? { ...m, footprintMB: null, footprintWhy: 'no figure for 150' } : m));
    const mark = memoryMark(holed, 180);
    check(`memory: one minute with no reading fails it (minute ${at}), and says which and why`, !mark.ok && mark.why.includes(`minute ${at}`) && mark.why.includes('no figure for 150'), mark.why);
  }
  check('memory: rows that never carried a reading fail', !memoryMark(run(undefined, undefined), 180).ok);
  check('memory: a three hour run with no minutes to judge fails', !memoryMark([], 180).ok && !memoryMark(run(1000, 1000).filter((m) => m.minute < 120), 180).ok);
  // A run that stops early leaves part of a window, and one minute is not a half hour's average.
  for (const [what, keep] of [['ends at minute 151', (m) => m.minute <= 151], ['has only minute 40 of the first window', (m) => m.minute >= 40], ['is short by its last minute', (m) => m.minute < 180]]) {
    const part = memoryMark(run(1000, 1000).filter(keep), 180);
    check(`memory: a three hour run that ${what} is not judged a pass`, !part.ok && /of 30 minutes/.test(part.why), part.why);
  }
  const trial = memoryMark(run(1000, 1900, [2000, 2000], 20), 20);
  check('memory: growth in a run under an hour is not judged', trial.ok && /too short/.test(trial.why), trial.why);
  check('memory: but a short trial still fails when the tool gave no reading, so it is found before the long run', !memoryMark(run(null, null, [2000, 2000], 20), 20).ok);
}

/*
  On a Mac, the real tool on real processes. Everything above reads reports
  written by hand, so it would stay green if macOS worded a line differently,
  and then every minute of a three hour soak would have no reading. One process
  holds 300 MB, one is caffeinate, which the soak runs the app under, and one
  has ended, as a helper can between the listing and the reading.
*/
if (process.platform === 'darwin') {
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  const holder = spawn(process.execPath, ['-e', 'const b = Buffer.alloc(300 * 1024 * 1024, 7); console.log(b.length); setTimeout(() => console.log(b[9]), 60000)'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const awake = spawn('caffeinate', ['-t', '60'], { stdio: 'ignore' });
  const ended = spawn('true', { stdio: 'ignore' });
  await Promise.all([new Promise((r) => holder.stdout.once('data', r)), new Promise((r) => ended.once('exit', r))]);
  const began = Date.now();
  const alone = await footprintReading(askFootprint, { must: [holder.pid], others: [], alive });
  const seconds = (Date.now() - began) / 1000;
  check('on this Mac: a process holding 300 MB reads 300 to 450 MB in use', alone.mb >= 300 && alone.mb <= 450, `${JSON.stringify(alone)}, ${seconds.toFixed(1)} s`);
  const both = await footprintReading(askFootprint, { must: [holder.pid, awake.pid], others: [], alive });
  check('on this Mac: caffeinate is read with it', both.mb >= alone.mb - 20 && !both.error, JSON.stringify(both));
  const past = await footprintReading(askFootprint, { must: [holder.pid], others: [awake.pid, ended.pid], alive });
  check('on this Mac: a process that has ended does not cost the others their figure', past.mb >= 300 && !past.error, JSON.stringify(past));
  const lost = await footprintReading(askFootprint, { must: [holder.pid, ended.pid], others: [], alive });
  check('on this Mac: a page that has ended is a missing reading, not a smaller sum', lost.mb === null && lost.error.includes(String(ended.pid)), JSON.stringify(lost));
  // Each figure on its own process, asked together: see the shared regions above. Two that hold different amounts and one small, in both orders.
  const small = spawn(process.execPath, ['-e', 'const b = Buffer.alloc(100 * 1024 * 1024, 7); console.log(b.length); setTimeout(() => console.log(b[9]), 60000)'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => small.stdout.once('data', r));
  for (const pids of [[holder.pid, small.pid, awake.pid], [awake.pid, small.pid, holder.pid]]) {
    const each = footprints((await askFootprint(pids)).stdout);
    check('on this Mac: three asked together each get their own figure', each.size === 3 && each.get(holder.pid) >= 300 && each.get(small.pid) >= 100 && each.get(small.pid) < 250 && each.get(awake.pid) < 50, JSON.stringify([...each]));
  }
  holder.kill(); awake.kill(); small.kill();
} else console.log('--  the real footprint tool is on a Mac only: its six lines were not run here');

console.log(fails ? `FAIL  ${fails} of the checks on whose processes the soak reads` : "ok  the soak's memory marks read the app it launched and nothing else running beside it");
process.exitCode = fails ? 1 : 0;
