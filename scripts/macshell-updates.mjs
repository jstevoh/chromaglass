// The native Mac app's updater (PLAN.md 13-native-4): the rules in
// mac/Sources/ChromaGlassShellCore/UpdateRules.swift, driven through `cgshell-probe updates`
// with stand-ins for Sparkle, the clock and the show. Part of `npm run macshell` (its
// core, so the cloud runs it with the rest of the core on Linux).
//
// Why these lines and not new ones: a buyer moves from the Electron app to this one at
// Gate A, and must not meet an updater with fewer manners. The Electron app's rules are
// held by `npm run updates` (scripts/updates.mjs), each line written after something a
// performer would have met. Every rule that line holds and that the two updaters share
// is written again here under the same words, so a reader can put the two lists side by
// side. What is not here, and why: the ad hoc branch (every packed copy of this app is
// signed with the Developer ID and notarized, desktop.yml's native job, so there is no
// .dmg to open in the browser), Squirrel.Mac's hand-over (Sparkle checks the signature
// and says "will install on quit" in one step, so `ready` comes from that one event),
// and the download's percent (Sparkle's silent path does not report one).
//
// The probe prints facts (the state, what the rules asked Sparkle for, the
// notifications, the boxes, the questions, the timers waiting); this script decides.

import { spawnSync } from 'node:child_process';

const SIX_HOURS = 6 * 60 * 60;
const SHOW = 'the show is on a projector';

/** Run one scenario: commands in, one parsed step per command out. */
function run(PROBE, commands) {
  const input = commands.map((c) => JSON.stringify(c)).join('\n') + '\n';
  const said = spawnSync(PROBE, ['updates'], { input, encoding: 'utf8', timeout: 30_000 });
  const steps = (said.stdout ?? '').split('\n').filter((l) => l.startsWith('step ')).map((l) => JSON.parse(l.slice(5)));
  if (steps.length !== commands.length) throw new Error(`the probe answered ${steps.length} of ${commands.length} commands: ${said.stdout} ${said.stderr ?? ''}`);
  return steps;
}

export function updatesCore({ check, PROBE }) {
  const start = (auto = true, off = null) => ({ start: { current: '1.3.0', auto, off } });

  // ── the switch on, no show: Sparkle fetches it silently and installs it on quit ──
  {
    const s = run(PROBE, [
      start(),
      { fire: true },
      { sparkle: 'found', version: '1.3.99' },
      { sparkle: 'ready', version: '1.3.99' },
      { fire: true }, { sparkle: 'found', version: '1.3.99' }, { sparkle: 'failed', message: 'The Internet connection appears to be offline.' },
      { act: true },
      { act: true },
    ]);
    check('updates (native): nothing is asked of the network before the first check is due', s[0].asks.length === 0 && JSON.stringify(s[0].timers) === '[20]', `asks ${JSON.stringify(s[0].asks)}, timers ${JSON.stringify(s[0].timers)}`);
    check('updates (native): the first check runs, and the next is set', JSON.stringify(s[1].asks) === '["look+fetch"]' && JSON.stringify(s[1].timers) === `[${SIX_HOURS}]`, `${JSON.stringify(s[1].asks)} ${JSON.stringify(s[1].timers)}`);
    check('updates (native): signed: a new version downloads by itself, with no box', s[2].state.status === 'downloading' && s[2].dialogs.length === 0 && s[2].notes.length === 0, s[2].state.status);
    check('updates (native): the menu says it is downloading, and is not a button', s[2].menu?.label === 'Downloading ChromaGlass 1.3.99…' && s[2].menu?.enabled === false, JSON.stringify(s[2].menu));
    check('updates (native): signed: ready, said once', s[3].state.status === 'ready' && s[3].notes.length === 1 && /ready/.test(s[3].notes[0][0]), s[3].notes.map((n) => n[0]).join(' | '));
    check('updates (native): signed: a later check (found again, then offline) keeps Restart to Update', s[6].state.status === 'ready' && s[6].menu?.label === 'Restart to Update to 1.3.99' && s[6].notes.length === 1, `${s[6].state.status} ${s[6].menu?.label}`);
    check('updates (native): signed: never restarts on its own', !s[6].asks.includes('installNow'));
    check('updates (native): signed: the click restarts into it', s[7].asks.filter((a) => a === 'installNow').length === 1);
    check('updates (native): signed: a second click does not ask twice', s[8].asks.filter((a) => a === 'installNow').length === 1);
    check('updates (native): the page is told what desktop/updates.js tells it, field for field', ['status', 'current', 'signed', 'auto', 'inPlace', 'version', 'url', 'percent', 'error'].every((k) => k in s[3].state) && s[3].state.current === '1.3.0' && s[3].state.signed === true, Object.keys(s[3].state).join(','));
  }

  // ── a show is on: nothing is fetched, and it is looked at again soon after ──
  {
    const s = run(PROBE, [
      start(), { busy: SHOW, fire: true },
      { sparkle: 'found', version: '1.3.99' },
      { busy: null, fire: true },
      { sparkle: 'found', version: '1.3.99' },
    ]);
    check('updates (native): during a show, a look fetches nothing', s[1].asks.at(-1) === 'look', JSON.stringify(s[1].asks));
    check('updates (native): during a show, found is offered, not fetched, and looked at again in ten minutes', s[2].state.status === 'available' && JSON.stringify(s[2].timers) === '[600]', `${s[2].state.status} ${JSON.stringify(s[2].timers)}`);
    check('updates (native): with the switch on, no notification for a version held back for a show', s[2].notes.length === 0);
    check('updates (native): once the show is off, the next look fetches it', s[3].asks.at(-1) === 'look+fetch' && s[4].state.status === 'downloading', `${JSON.stringify(s[3].asks)} ${s[4].state.status}`);
  }

  // ── a projector open, the switch off: no notification over the wall ──
  {
    const s = run(PROBE, [start(false), { quiet: true, fire: true }, { sparkle: 'found', version: '1.3.99' }]);
    check('updates (native): with a projector open: no notification', s[2].notes.length === 0);
    check('updates (native): with a projector open: still in the menu and the profile sheet', s[2].state.status === 'available' && s[2].menu?.label === 'Install ChromaGlass 1.3.99…');
  }

  // ── Install Updates Automatically off ──
  {
    const s = run(PROBE, [
      start(false), { fire: true },
      { sparkle: 'found', version: '1.3.99' },
      { fire: true }, { sparkle: 'found', version: '1.3.99' },
      { act: true },
      { sparkle: 'found', version: '1.3.99' },
      { sparkle: 'ready', version: '1.3.99' },
    ]);
    check('updates (native): auto off: a look fetches nothing', s[1].asks.at(-1) === 'look', JSON.stringify(s[1].asks));
    check('updates (native): auto off: a new version is available, to install in place, and nothing is fetched', s[2].state.status === 'available' && s[2].state.inPlace === true && !s[2].asks.includes('look+fetch'));
    check('updates (native): auto off: one notification says it is available', s[2].notes.length === 1 && /available/.test(s[2].notes[0][0]), s[2].notes.map((n) => n[0]).join(' | '));
    check('updates (native): auto off: the menu offers Install', s[2].menu?.label === 'Install ChromaGlass 1.3.99…', JSON.stringify(s[2].menu));
    check('updates (native): auto off: found again six hours on, still not fetched and not news again', !s[4].asks.includes('look+fetch') && s[4].notes.length === 1 && s[4].state.status === 'available');
    check('updates (native): auto off: Install fetches it', s[5].asks.at(-1) === 'look+fetch' && s[5].state.status === 'downloading', `${JSON.stringify(s[5].asks)} ${s[5].state.status}`);
    check('updates (native): auto off: what Install fetched installs on quit, or now with Restart to Update', s[7].state.status === 'ready' && s[7].menu?.label === 'Restart to Update to 1.3.99');
  }

  // ── Restart to Update in the middle of a show asks first ──
  {
    const s = run(PROBE, [
      start(), { fire: true }, { sparkle: 'found', version: '1.3.99' }, { sparkle: 'ready', version: '1.3.99' },
      { busy: 'the show is live', act: true },
      { answer: false },
      { act: true },
      { answer: true },
    ]);
    check('updates (native): Restart to Update during a show asks first', s[4].questions.length === 1 && /Restart into ChromaGlass 1\.3\.99/.test(s[4].questions[0]) && !s[4].asks.includes('installNow'));
    check('updates (native): Later restarts nothing', !s[5].asks.includes('installNow'));
    check('updates (native): Restart Now restarts', s[7].asks.filter((a) => a === 'installNow').length === 1 && s[7].questions.length === 2);
  }

  // ── the owner's assistant never restarts or downloads in the middle of a show, and never asks the room ──
  {
    const s = run(PROBE, [
      start(false), { fire: true }, { sparkle: 'found', version: '1.3.99' },
      { busy: SHOW, install: true },
      { busy: null, install: true },
      { sparkle: 'ready', version: '1.3.99' },
      { busy: SHOW, install: true },
      { busy: null, install: true },
    ]);
    check('updates (native): the assistant\'s Install during a show downloads nothing and says why', /downloads nothing/.test(s[3].said ?? '') && !s[3].asks.includes('look+fetch') && s[3].questions.length === 0, String(s[3].said));
    check('updates (native): after the show the assistant\'s Install fetches it', s[4].said === null && s[4].asks.at(-1) === 'look+fetch');
    check('updates (native): the assistant\'s restart during a show is refused, with no question', /never restarts/.test(s[6].said ?? '') && !s[6].asks.includes('installNow') && s[6].questions.length === 0, String(s[6].said));
    check('updates (native): the assistant\'s restart after the show restarts', s[7].said === null && s[7].asks.at(-1) === 'installNow');
  }

  // ── a look the performer asked for is answered; one by itself is not ──
  {
    const s = run(PROBE, [
      start(), { check: true }, { sparkle: 'notFound' },
      { check: true }, { sparkle: 'failed', message: 'The Internet connection appears to be offline.' },
      { fire: true }, { sparkle: 'failed', message: 'offline' },
    ]);
    check('updates (native): asked: up to date is said, and the state says none', s[2].dialogs.length === 1 && /up to date/.test(s[2].dialogs[0][0]) && s[2].state.status === 'none' && s[2].menu?.label === 'Check for Updates…', s[2].state.status);
    check('updates (native): asked, offline: says it could not reach the releases', s[4].dialogs.length === 2 && /Could not/.test(s[4].dialogs[1][0]) && s[4].state.status === 'error');
    check('updates (native): by itself, offline (a venue): says nothing', s[6].dialogs.length === 2 && s[6].notes.length === 0);
    check('updates (native): after an error the menu offers to look again', s[6].menu?.label === 'Check for Updates…');
  }

  // ── a download that fails, the switch turned back on, a copy that needs Sparkle's window ──
  {
    const s = run(PROBE, [
      start(), { fire: true }, { sparkle: 'found', version: '1.3.99' }, { sparkle: 'failed', message: 'download failed' },
      { act: true },
    ]);
    check('updates (native): the download fails: Install is offered again', s[3].state.status === 'available' && s[3].menu?.label === 'Install ChromaGlass 1.3.99…' && s[3].state.error === 'download failed', `${s[3].state.status} ${s[3].menu?.label}`);
    check('updates (native): and the click fetches it again', s[4].asks.at(-1) === 'look+fetch' && s[4].state.status === 'downloading');
    const t = run(PROBE, [start(false), { fire: true }, { sparkle: 'found', version: '1.3.99' }, { auto: true }]);
    check('updates (native): the switch turned on with a version waiting fetches it, and is kept', t[3].asks.at(-1) === 'look+fetch' && t[3].state.status === 'downloading' && JSON.stringify(t[3].saved) === '[true]');
    const u = run(PROBE, [start(false), { fire: true }, { sparkle: 'found', version: '1.3.99' }, { busy: SHOW, auto: true }]);
    check('updates (native): turned on during a show it waits, and looks again in ten minutes', !u[3].asks.includes('look+fetch') && JSON.stringify(u[3].timers) === '[600]', JSON.stringify(u[3].timers));
    const w = run(PROBE, [start(), { fire: true }, { sparkle: 'window', version: '1.3.99' }, { act: true }]);
    check('updates (native): a copy macOS must ask a password to replace is offered as Install, and the click opens Sparkle\'s own window', w[2].state.status === 'available' && w[2].notes.length === 1 && w[3].asks.at(-1) === 'window', JSON.stringify(w[3].asks));
  }

  // ── a copy that does not look ──
  {
    const s = run(PROBE, [start(true, 'run from the repository, not a packed app'), { check: true }]);
    check('updates (native): off: nothing is scheduled, no menu item', s[0].timers.length === 0 && s[0].menu === null && s[0].state.status === 'off');
    check('updates (native): off: asked anyway, it says why', s[1].dialogs.length === 1 && /off/.test(s[1].dialogs[0][0]) && s[1].asks.length === 0);
    const why = (o) => run(PROBE, [start(), { offReason: o }])[1].said;
    check('updates (native): a copy run from the repository does not look', /repository/.test(why({ packed: false, hasFeed: true, env: {} }) ?? ''));
    check('updates (native): the packed app with its feed looks', why({ packed: true, hasFeed: true, env: {} }) === null);
    check('updates (native): a packed app built without a feed does not look', /feed/.test(why({ packed: true, hasFeed: false, env: {} }) ?? ''));
    check('updates (native): with the network off it does not look', /network/.test(why({ packed: true, hasFeed: true, env: { CHROMAGLASS_OFFLINE: '1' } }) ?? ''));
    check('updates (native): CHROMAGLASS_NO_UPDATES switches it off', /CHROMAGLASS_NO_UPDATES/.test(why({ packed: true, hasFeed: true, env: { CHROMAGLASS_NO_UPDATES: '1' } }) ?? ''));
  }
}
