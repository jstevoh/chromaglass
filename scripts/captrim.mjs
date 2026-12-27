/**
 * The website's films stay out of the phone apps (PLAN 12-ctl-weight).
 *
 * Capacitor copies all of `dist/` into each phone app, and `public/` holds films
 * and pictures only the website shows: the press kit, the landing page's films
 * and the standby film come to about 46 MB, more than the rest of the app.
 * `scripts/cap-trim.mjs` takes them out as the `capacitor:copy:after` hook. That
 * hook is one line in package.json that nothing else runs, on a build made by
 * hand once a release, so if it were dropped, or a folder left its list, the
 * first to see it would be somebody downloading the app.
 *
 * So the copy is made here as Capacitor makes it: every file of `public/`, by
 * name and size, laid in both apps' folders of a throwaway project (as sparse
 * files, which weigh what they say and take no disk), with a `video` folder
 * besides, the one that was 81 MB and could come back. Then the hook's own words
 * out of package.json are run with the two variables Capacitor's command line
 * sets. Asked after it: the four folders are gone; every other file is there at
 * its size, the looks' pictures and the legal pages the apps link among them;
 * the other app's copy is as it was; and what is left has a ceiling, by folder,
 * so a new folder of films is noticed the day it is added and not at the store.
 * It reads `public/`, not a build: a film imported from `src/` would be outside it
 * (there are none; Vite would give it a name in `assets/`).
 *
 *   npm run captrim      no build, no phone tools, about a second
 *
 * A folder over the ceiling that the phone apps do need is a decision: write it
 * in KEPT with its reason. `music` is there because the pocket plate plays the
 * four shelf tracks with no network (12-ctl-weight-music).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

const OUT = ['video', 'press', 'landing', 'live'];
const APPS = { android: 'android/app/src/main/assets/public', ios: 'ios/App/App/public' };
/** Folders of `public/` allowed to weigh more than a megabyte in a phone app, and the most each may, in MB. */
const KEPT = { music: 40 };
const MB = 1024 * 1024, REST_MB = 1;
/** And everything outside KEPT together, in MB: 1.6 today. Many small films, or loose ones, weigh as much as a folder of them. */
const ALL_REST_MB = 3;

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** Every file under `dir`, by its path from there, with its size. */
const files = (dir, from = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = join(dir, e.name);
  return e.isDirectory() ? files(p, from) : [[relative(from, p), statSync(p).size]];
});
const top = (p) => (p.includes('/') ? p.slice(0, p.indexOf('/')) : p);
const same = (a, b) => a.length === b.length && a.every(([p, n], i) => p === b[i][0] && n === b[i][1]);
const sorted = (list) => list.sort((a, b) => (a[0] < b[0] ? -1 : 1));

const hook = JSON.parse(readFileSync('package.json', 'utf8')).scripts['capacitor:copy:after'];
check('package.json has the hook Capacitor runs after a copy', typeof hook === 'string' && hook.length > 0, hook ?? 'no "capacitor:copy:after"');

const shipped = [...files('public'), ['video/plate.mp4', 80 * MB]];
const weight = (list) => list.reduce((s, [, n]) => s + n, 0) / MB;
const want = sorted(shipped.filter(([p]) => !OUT.includes(top(p))));
// The folders the check is about have to be there to be taken out. If the
// website drops one, this line says so and its name comes out of both lists.
for (const name of OUT) check(`control: the copy starts with a \`${name}\` folder in it`, shipped.some(([p]) => top(p) === name));

const root = mkdtempSync(join(tmpdir(), 'captrim-'));
try {
  for (const dir of Object.values(APPS)) for (const [p, n] of shipped) {
    const to = join(root, dir, p);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, '');
    truncateSync(to, n);
  }
  const done = [];
  for (const [platform, dir] of Object.entries(APPS)) {
    const ran = spawnSync(hook ?? 'false', { shell: true, cwd: resolve('.'), encoding: 'utf8', env: { ...process.env, CAPACITOR_ROOT_DIR: root, CAPACITOR_PLATFORM_NAME: platform } });
    check(`${platform}: the hook runs`, ran.status === 0, (ran.stdout + ran.stderr).trim().split('\n').at(-1).slice(0, 200));
    done.push(platform);
    const left = sorted(files(join(root, dir)));
    const stay = OUT.filter((name) => existsSync(join(root, dir, name)));
    check(`${platform}: the website's films and press kit are out of the app`, stay.length === 0, stay.length ? `still there: ${stay.join(', ')}` : `${weight(shipped).toFixed(0)} MB copied, ${weight(left).toFixed(0)} left`);
    check(`${platform}: and nothing else is`, same(left, want), `${left.length} files left of ${want.length}`);
    for (const [other, at] of Object.entries(APPS)) if (!done.includes(other)) check(`${platform}: the ${other} app's copy is not touched`, files(join(root, at)).length === shipped.length);
    const by = {};
    for (const [p, n] of left) by[top(p)] = (by[top(p)] ?? 0) + n / MB;
    const rest = Object.entries(by).reduce((sum, [name, mb]) => sum + (name in KEPT ? 0 : mb), 0);
    check(`${platform}: and all of it together but the music is small`, rest <= ALL_REST_MB, `${rest.toFixed(1)} MB of ${ALL_REST_MB}`);
    const over = Object.entries(by).filter(([name, mb]) => mb > (KEPT[name] ?? REST_MB));
    check(`${platform}: no folder left in the app weighs more than it is allowed`, over.length === 0, over.length ? over.map(([name, mb]) => `${name} ${mb.toFixed(1)} MB of ${KEPT[name] ?? REST_MB}`).join(', ') : Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name, mb]) => `${name} ${mb.toFixed(1)} MB`).join(', '));
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(`\n${failed ? `${failed} FAILED` : 'all passed'}`);
process.exit(failed ? 1 : 0);
