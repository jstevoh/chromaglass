// Show mode (PLAN.md 13-native-1v): the native Mac app turns the Mac's own settings to a
// show's and owes every one of them back. Part of `npm run macshell`'s core, so it runs
// wherever Swift does, CI's Linux job included, and touches nobody's Mac: the settings are a
// file (`PretendSettings` in ShowMode.swift), the rules, the journal, the lock and the
// second process that waits for the app to die are the ones the app runs.
//
// What is judged is the file on disk after each ending, against the one written before it:
//
//  - THE SWITCH. On, the settings read a show's; off, they read exactly what they did.
//  - KILLED. The app's whole process group is killed outright, as macOS clears away a
//    crashed app. The watcher is a process of its own outside that group, and has everything
//    back within seconds with nobody opening the app again. Opened again, the app is told to
//    turn Show mode back on, since it is the same show; after a quit it is not.
//  - KILLED HALF WAY. Between every two of the changes, with each made slow, and with no
//    watcher at all, so only what was written down first can put it back.
//  - THE POWER. App and watcher both gone: the next launch puts it back. A death eleven
//    minutes old is a show that is over.
//  - NOT OURS. Settings that already suited a show, a hand's change during it, and another
//    copy of the app that is still playing are left alone.
//  - A SETTING THAT WILL NOT MOVE stays owed, with the value it had first.
//
// What this cannot see is macOS obeying: Night Shift, the Dock's corners and Do Not Disturb
// themselves. `npm run macshell -- --showmode` on a Mac does (`showModeOnThisMac`), reading
// each setting before, during and after a switch-off and a kill. It is asked for by name because the Mac's
// own settings change for some seconds.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { same } from './macshell-windows.mjs';

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const until = async (ask, ms = 8000) => {
  const by = Date.now() + ms;
  for (;;) {
    if (ask()) return true;
    if (Date.now() > by) return false;
    await wait(25);
  }
};

/** A Mac with all of it wrong: a warm screen due at sunset, three corners that go off
 *  when the mouse lands there, one that needs Command held, calls let through. */
const HOME = {
  night: { schedule: 1, warm: false },
  corners: { tl: { action: 5, modifier: 0 }, tr: { action: 10, modifier: 0 }, bl: { action: 2, modifier: 1048576 }, br: { action: 14, modifier: 0 } },
  focus: false,
};
const SHOW = {
  night: { schedule: 0, warm: false },
  corners: { ...HOME.corners, tl: { action: 1, modifier: 0 }, tr: { action: 1, modifier: 0 }, br: { action: 1, modifier: 0 } },
  focus: true,
};

/** Do Not Disturb by the name macOS gives it, on a Mac in English. */
const DND = 'Do Not Disturb';

export async function showModeCore({ check, probeSays, probe, scratch }) {
  let made = 0;
  const mac = (settings = HOME) => {
    const dir = join(scratch, `showmode-${made += 1}`);
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'pretend-settings.json');
    const put = (now) => writeFileSync(file, JSON.stringify(now));
    put(settings);
    const read = () => {
      try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; }
    };
    const journal = join(dir, 'showmode.json');
    return { dir, put, read, journal, owed: () => existsSync(journal), is: (want) => { const { slow, stuck, silent, ...now } = read() ?? {}; return same(now, want); } };
  };
  const lines = (r) => r.stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const run = (m, ...words) => {
    const r = probeSays('showmode', m.dir, ...words);
    if (r.status !== 0) throw new Error(`cgshell-probe showmode ${words.join(' ')}: status ${r.status} ${r.stderr || r.stdout}`);
    return lines(r);
  };
  /** The app with Show mode on, in a process group of its own, until it is killed. */
  const open = (m, word = 'on') => {
    const child = spawn(probe, ['showmode', m.dir, word, 'wait'], { detached: true, stdio: ['ignore', 'pipe', 'inherit'] });
    let said = '';
    child.stdout.on('data', (d) => { said += d; });
    const gone = new Promise((done) => child.on('exit', done));
    return {
      up: () => until(() => said.includes('\n')),
      kill: async () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone already */ } await gone; },
    };
  };
  const now = (m) => JSON.stringify(m.read());

  // ── the switch ──
  {
    const m = mac();
    const app = open(m);
    await app.up();
    const on = m.is(SHOW), kept = m.owed() && (statSync(m.journal).mode & 0o777) === 0o600;
    check('Show mode: on, Night Shift, the three live corners and notifications are a show\'s, and what they were is on disk for the owner alone', on && kept, on ? '' : now(m));
    await app.kill();
    // The watcher's half, judged below; here it only has to be over before the next line.
    await until(() => !m.owed());
    const n = mac();
    const [report, off] = run(n, 'on-alone', 'off');
    check('Show mode: turned off, every setting reads exactly what it did, one that was never set included',
      n.is(HOME) && !n.owed() && off.back === true && same(report, { quiet: 'changed', night: true, corners: true }), `${now(n)} ${JSON.stringify(report)}`);
  }

  // ── killed ──
  {
    const m = mac();
    const app = open(m);
    await app.up();
    const held = m.is(SHOW);
    const at = Date.now();
    await app.kill();
    const back = await until(() => m.is(HOME) && !m.owed());
    check('Show mode: the app killed with its whole process group, everything is back and nobody opened it again', held && back, back ? `${((Date.now() - at) / 1000).toFixed(1)} s` : now(m));
    const [first, second] = run(m, 'recover', 'recover');
    check('Show mode: opened again after a crash it is the same show, once', first.again === true && second.again === false, JSON.stringify([first, second]));
  }
  {
    const m = mac();
    run(m, 'on', 'leave');
    const back = await until(() => m.is(HOME) && !m.owed());
    const [r] = run(m, 'recover');
    check('Show mode: quit with it on, everything is back and the next launch starts with it off', back && r.again === false, back ? JSON.stringify(r) : now(m));
  }

  // ── killed half way through turning on, with no watcher: only the journal can know ──
  {
    const slow = 0.15, stages = new Set(), wrong = [];
    for (let ms = 20; ms <= 620; ms += 60) {
      const m = mac({ ...HOME, slow });
      const app = open(m, 'on-alone');
      await until(() => m.owed(), 4000);
      await wait(ms);
      await app.kill();
      const s = m.read();
      stages.add([s.night.schedule === 0, s.corners.tl.action === 1, s.focus === true].map(Number).join(''));
      run(m, 'recover');
      if (!m.is(HOME) || m.owed()) wrong.push(`${ms} ms: ${now(m)}`);
    }
    check('Show mode: killed between any two of its changes, the next launch puts back what was changed by then',
      wrong.length === 0 && ['000', '100', '110', '111'].every((s) => stages.has(s)), wrong.join('; ') || `died at ${[...stages].sort().join(', ')}`);
  }

  // ── the power: app and watcher gone together ──
  {
    const died = async (minutes) => {
      const m = mac();
      const app = open(m, 'on-alone');
      await app.up();
      await app.kill();
      const then = Date.now() / 1000 - minutes * 60;
      utimesSync(m.journal, then, then);
      const [r] = run(m, 'recover');
      return { back: m.is(HOME) && !m.owed(), again: r.again };
    };
    const two = await died(2), eleven = await died(11);
    check('Show mode: the power gone, the next launch puts it back; two minutes on it is the same show, eleven it is not',
      same([two, eleven], [{ back: true, again: true }, { back: true, again: false }]), JSON.stringify([two, eleven]));
  }

  // ── not ours ──
  {
    const suited = { night: { schedule: 0, warm: false }, corners: { tl: { action: 1, modifier: 0 }, br: { action: 14, modifier: 1048576 } }, focus: true };
    const m = mac(suited);
    const [r] = run(m, 'on-alone', 'off');
    check('Show mode: a Mac already set for a show is told so and left as it was, its own Do Not Disturb on', m.is(suited) && r.quiet === 'already' && !m.owed(), `${now(m)} ${r.quiet}`);
  }
  {
    const m = mac();
    run(m, 'on-alone');
    const hand = { ...m.read(), night: { schedule: 2, warm: true } };
    hand.corners.tl = { action: 13, modifier: 0 };
    m.put(hand);
    run(m, 'off');
    const want = { ...HOME, night: { schedule: 2, warm: true }, corners: { ...HOME.corners, tl: { action: 13, modifier: 0 } } };
    check('Show mode: what a hand changed during the show stays as the hand left it, the rest comes back', m.is(want), now(m));
  }
  {
    const m = mac();
    const app = open(m);
    await app.up();
    const [r] = run(m, 'recover');
    const left = m.is(SHOW) && m.owed() && r.again === false;
    await app.kill();
    const back = await until(() => m.is(HOME) && !m.owed());
    check('Show mode: a second copy opened beside a show leaves the show\'s settings alone', left && back, `${JSON.stringify(r)} ${now(m)}`);
  }

  // ── a setting that will not move ──
  {
    const m = mac();
    run(m, 'on-alone');
    m.put({ ...m.read(), stuck: ['night'] });
    const [off] = run(m, 'off');
    const owed = off.back === false && m.owed() && m.read().focus === false;
    const again = run(m, 'recover')[0].again;
    // Warm now by somebody's schedule would be wrong to keep: the first "before" is the Mac's.
    run(m, 'on-alone');
    const { stuck, ...free } = m.read();
    m.put(free);
    run(m, 'off');
    check('Show mode: a setting that will not go back stays owed through another show, and goes back to what it was first',
      owed && again === false && m.is(HOME) && !m.owed(), `${JSON.stringify({ off, again })} ${now(m)}`);
  }
  {
    const { focus, ...deaf } = HOME;
    const m = mac(deaf);
    const [r] = run(m, 'on-alone', 'off');
    const n = mac({ ...HOME, stuck: ['corners', 'focus'] });
    const [s] = run(n, 'on-alone', 'off');
    check('Show mode: a Mac with no Do Not Disturb shortcut, or a setting macOS will not move, says which', r.quiet === 'missing' && m.is(deaf) && !m.owed()
      && same(s, { quiet: 'failed', night: true, corners: false }) && n.is(HOME), JSON.stringify([r, s]));
    // Not an answer of "none": a Mac whose macOS has taken the call away still has corners.
    const mute = mac({ ...HOME, silent: ['corners'] });
    const [u] = run(mute, 'on-alone', 'off');
    check('Show mode: a Mac that will not say how its corners are set is not told that they are off', same(u, { quiet: 'changed', night: true, corners: false }) && mute.is(HOME) && !mute.owed(), JSON.stringify(u));
  }

  {
    // Personal on, as it was on the first Mac this was tried on: Show mode took any Focus for
    // a silent Mac, said that notifications were silenced and had not touched them. A Focus of
    // the owner's lets through whoever they chose, so Do Not Disturb takes its place, the
    // answer says so, and what is owed back is Do Not Disturb off.
    const m = mac({ ...HOME, focus: 'Personal' });
    const [r] = run(m, 'on-alone');
    const during = m.read()?.focus;
    const written = JSON.parse(readFileSync(m.journal, 'utf8')).quiet;
    run(m, 'off');
    check('Show mode: another Focus on is not taken for a silent Mac: Do Not Disturb takes its place, says so and is owed back',
      r.quiet === 'over' && during === true && written === true && m.is(HOME) && !m.owed(), JSON.stringify([r.quiet, during, written, m.read()?.focus]));
  }
  {
    // The one-time step done with the show already up: the file gains the switch it lacked.
    const { focus, ...deaf } = HOME;
    const m = mac(deaf);
    const [r] = run(m, 'on-alone');
    m.put({ ...m.read(), focus: false });
    const [again] = run(m, 'quiet-again');
    const silenced = m.read()?.focus === true && JSON.parse(readFileSync(m.journal, 'utf8')).quiet === true;
    run(m, 'off');
    const over = run(m, 'quiet-again')[0];
    check('Show mode: the shortcut added during a show silences that show, and is owed back with the rest', r.quiet === 'missing' && again.quiet === 'changed' && silenced
      && m.is(HOME) && !m.owed() && over.quiet === 'failed', JSON.stringify([r, again, silenced, over, m.read()]));
  }

  // ── what the menu says ──
  {
    const mode = (width, height, hz) => ({ width, height, hz, scaled: false });
    const panel = { id: 1, key: 'PANEL', label: 'Built-in Retina Display', builtIn: true, mirrors: null, mode: mode(2940, 1912, 120), modes: [] };
    const wall = (over) => ({ id: 7, key: 'WALL', label: 'Check Projector', builtIn: false, mirrors: null, mode: mode(3840, 2160, 60), modes: [mode(3840, 2160, 60), mode(1920, 1080, 60)], ...over });
    const says = (over = {}) => {
      const r = probeSays('showmodelines', JSON.stringify({ report: { quiet: 'changed', night: true, corners: true }, attached: [panel, wall()], show: 1, battery: false, ...over }));
      if (r.status !== 0) throw new Error(`cgshell-probe showmodelines: status ${r.status} ${r.stderr}`);
      return JSON.parse(r.stdout.trim()).lines;
    };
    const well = says();
    const cases = [
      ['nothing wrong', {}, null, null],
      ['no shortcut', { report: { quiet: 'missing', night: true, corners: true } }, 'quiet', /NOT silenced.*set up/],
      ['Focus refused', { report: { quiet: 'failed', night: true, corners: true } }, 'quiet', /NOT silenced.*Control Center/],
      ['Night Shift unread', { report: { quiet: 'already', night: null, corners: true } }, 'night', /could not/],
      ['Night Shift refused', { report: { quiet: 'already', night: false, corners: true } }, 'night', /could not/],
      ['corners refused', { report: { quiet: 'already', night: true, corners: false } }, 'corners', /could not/],
      ['no projector', { attached: [panel] }, 'wall', /No projector/],
      ['mirrored', { attached: [panel, wall({ mirrors: 1 })] }, 'wall', /copying this screen/],
      ['4K at 30', { attached: [panel, wall({ mode: mode(3840, 2160, 30), modes: [mode(3840, 2160, 30), mode(1920, 1080, 60)] })] }, 'wall', /30 Hz.*Projector menu/],
      ['desks on the projector', { show: 7 }, 'wall', /controls are on the projector/],
      ['the projector the only screen', { attached: [wall()], show: 7 }, 'wall', /controls are on the only screen/],
      // The show is on the free outside screen, the desks' own is a monitor: the menu finds nothing wrong, and nor may this.
      ['desks on a monitor, the projector free', { attached: [panel, wall({ key: 'MONITOR', label: 'Check Monitor' }), wall({ id: 8 })], show: 7 }, null, null],
      ['sound to the projector', { sound: 'Check Projector' }, 'sound', /Check Projector/],
      ['on battery', { battery: true }, 'power', /charger/],
    ];
    const gaveWay = says({ report: { quiet: 'over', night: true, corners: true } }).find((l) => l.id === 'quiet');
    check('Show mode: the menu says that a Focus gave way, and not as a fault', gaveWay?.fine === true && /in place of the Focus/.test(gaveWay.text), JSON.stringify(gaveWay));
    const wrong = cases.filter(([, over, id, text]) => {
      const bad = says(over).filter((l) => !l.fine);
      return id === null ? bad.length !== 0 : !(bad.length === 1 && bad[0].id === id && text.test(bad[0].text));
    });
    check('Show mode: the menu names the one thing that is wrong, and nothing on a Mac that is ready', wrong.length === 0 && /3840 × 2160 at 60 Hz/.test(well.find((l) => l.id === 'wall')?.text ?? ''),
      wrong.length ? wrong.map(([n, over]) => `${n}: ${JSON.stringify(says(over).filter((l) => !l.fine))}`).join('; ') : `${cases.length} Macs; ready: ${well.map((l) => l.text).join(' / ')}`);
  }
  for (let i = 1; i <= made; i += 1) rmSync(join(scratch, `showmode-${i}`), { recursive: true, force: true });
}

/**
  Show mode on this Mac's own settings (`npm run macshell -- --showmode`): read, turned on,
  read, killed outright, and read again. The app is started by words that open no window
  (ShowModeTrial.swift), so nothing is drawn, the projector is not touched and no turn on the
  GPU is needed; the settings, the keeper and the watcher are the ones the app has.

  Twice: once ended by the switch, once killed with SIGKILL, which no program can catch. Each
  must leave the Mac reading what it read before.

  A Mac that already suits a show proves nothing about being put back: the one this was
  written on has Night Shift off and nothing in any corner. So the Mac is made to need it
  first, Night Shift warm and Mission Control in the top left corner, and the trial is against
  that. What the Mac had before any of it is put back at the end, and on Ctrl-C.
*/
export async function showModeOnThisMac({ check, note, program, scratch, overFocus = false }) {
  const say = (...words) => {
    const r = spawnSync(program, words, { encoding: 'utf8', timeout: 45_000 });
    try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return null; }
  };
  const read = () => say('--show-mode-read');
  const ofShow = (s) => s?.night?.schedule === 0 && s.night.warm === false
    && ['tl', 'tr', 'bl', 'br'].every((c) => { const { action, modifier } = s.corners?.[c] ?? {}; return action <= 1 || modifier !== 0; });
  const found = read();
  check('Show mode here: this Mac says how Night Shift and its four corners are set', !!found?.night && Object.keys(found.corners ?? {}).length === 4, JSON.stringify(found));
  if (!found?.night) return;
  // Which Focus is on, by name, from the shortcut asked to look and change nothing: nothing
  // outside macOS may read one. A Focus of the owner's gives way to Do Not Disturb and no app
  // can put it back, so with one on this stops, unless it was told that it may.
  const focus = () => say('--show-mode-quiet', 'look')?.focus ?? null;
  const theirs = found.shortcut ? focus() : null;
  if (found.shortcut) check('Show mode here: the shortcut says which Focus is on', theirs !== null, theirs === null ? 'no answer: a shortcut from before it could look, to be added again' : theirs || 'none');
  const gives = !!theirs && theirs !== DND;
  if (gives && !overFocus) {
    check('Show mode here: no Focus of the owner\'s is on, or -- --over-focus says it may be ended', false, `${theirs} is on; nothing was changed`);
    return;
  }
  // The Dock writes a corner down the first time it is told of one, so a corner nobody ever
  // set comes back from this trial written as "nothing" where before there was no line at all.
  // The two read the same, to the Dock and to the check at the end, and the first run on a real
  // Mac left one behind (2026-12-24, top left). The lines that were not there are taken out.
  const dock = (verb, key) => spawnSync('/usr/bin/defaults', [verb, 'com.apple.dock', key], { encoding: 'utf8' }).status === 0;
  const keys = ['tl', 'tr', 'bl', 'br'].flatMap((c) => [`wvous-${c}-corner`, `wvous-${c}-modifier`]);
  const written = () => keys.filter((key) => dock('read', key));
  const wrote = written();
  const asFound = () => {
    say('--show-mode-set', JSON.stringify({ night: found.night, corners: found.corners }));
    for (const key of written()) if (!wrote.includes(key)) dock('delete', key);
  };
  const stopped = () => { asFound(); process.exit(130); };
  process.once('SIGINT', stopped);
  try {
    say('--show-mode-set', JSON.stringify({ night: { schedule: 0, warm: true }, corners: { ...found.corners, tl: { action: 2, modifier: 0 } } }));
    const before = read();
    check('Show mode here: a Mac that needs it, warm and with Mission Control in a corner', before?.night?.warm === true && before.corners?.tl?.action === 2, JSON.stringify(before));
    for (const [how, killed] of [['the switch turned off', false], ['the app killed outright', true]]) {
      const folder = join(scratch, killed ? 'showmode-here-killed' : 'showmode-here-off');
      mkdirSync(folder, { recursive: true });
      const journal = join(folder, 'showmode.json');
      const app = spawn(program, ['--show-mode-hold', folder], { stdio: ['pipe', 'pipe', 'inherit'] });
      let said = '';
      app.stdout.on('data', (d) => { said += d; });
      const gone = new Promise((done) => app.once('exit', done));
      try {
        const spoke = await until(() => said.includes('\n'), 45_000);
        const { report, watcher } = spoke ? JSON.parse(said.split('\n')[0]) : {};
        const during = read();
        check(`Show mode here (${how}): Night Shift is held off and no corner answers the pointer`, report?.night === true && report.corners === true && watcher > 0 && ofShow(during), JSON.stringify({ report, during }));
        note(`Do Not Disturb: ${report?.quiet}${report?.quiet === 'missing' ? ' (the one-time shortcut is not on this Mac, so notifications were not asked about)' : ''}`);
        // On already is not proof that Show mode can turn it on, so it does not pass for one:
        // the first run here passed both lines with Personal on and nothing changed.
        if (found.shortcut) {
          const on = focus();
          check(`Show mode here (${how}): Do Not Disturb was off and Show mode turned it on`, ['changed', 'over'].includes(report?.quiet) && on === DND, `${theirs || 'no Focus'} before; ${report?.quiet}, and now ${on || 'none'}`);
        }
        const from = Date.now();
        if (killed) app.kill('SIGKILL'); else app.stdin.end('off\n');
        await gone;
        const back = await until(() => !existsSync(journal), 45_000);
        const took = ((Date.now() - from) / 1000).toFixed(1);
        const after = read();
        if (found.shortcut && theirs !== DND) {
          const left = focus();
          check(`Show mode here (${how}): Do Not Disturb is off again`, left !== null && left !== DND, `now ${left || 'none'}`);
          if (gives) note(`${theirs} ${left === theirs ? 'came back by itself' : 'did NOT come back: turn it on again in Control Center'}`);
        }
        check(`Show mode here (${how}): every setting reads what it did before`, spoke && back && same(before, after), spoke && back && same(before, after) ? `${took} s` : JSON.stringify({ before, after, journalGone: back }));
      } finally {
        // Whatever went wrong above, the app is ended and its watcher puts the Mac back.
        if (app.exitCode === null && app.signalCode === null) app.kill('SIGKILL');
        await until(() => !existsSync(journal), 45_000);
      }
    }
  } finally {
    asFound();
    process.removeListener('SIGINT', stopped);
    const left = read();
    // On a schedule, whether the screen is warm at this hour is macOS's to say.
    const kept = (s) => ({ ...s, night: s?.night?.schedule === 0 ? s.night : s?.night?.schedule });
    check('Show mode here: this Mac is left as it was found', same(kept(found), kept(left)) && same(wrote, written()), JSON.stringify({ ...left, dock: written() }));
  }
}
