#!/usr/bin/env node
/**
 * Does the assistant's Undo of an imported set list put the room's Logo keep back too? (PLAN 37x-12e-e)
 *
 *   npm run setundo [-- --owed=undo,steps,quick]     (Chromium, no WebGPU and no build; about four seconds)
 *
 * What goes wrong. A set list file may carry a show block, which switches
 * Logo keep for the room (37x-12e): on, a revealed logo stays until the next
 * look; off, it goes after its beats. The assistant's import takes the set
 * and moves the switch in one edit. Its Undo takes back the set, the saved
 * sets and the sequences, and leaves the switch where the file put it. So a
 * set list brought in by mistake and taken back at once still decides how the
 * client's logo behaves for the rest of the night, and Undo said it was done.
 *
 * What is held is the app's own hook: `useSetActions` mounted in a page with
 * a set, a room and a ref that follows each render, as `App` gives it, and
 * asked through `askEdit`, the door the assistant's calls arrive at. The
 * door between the two is not read here, so a fix may give it any shape.
 * (`scripts/assistant-edit.mjs` holds the door itself, on a stand-in of it.)
 *
 *   `undo`   the room had it off and the file says on, and the other way
 *            round: after Undo the switch is where it was, with the set;
 *   `steps`  two imports, taken back one at a time, each give back what stood
 *            before that one;
 *   `quick`  import and Undo with no render between, where the room as last
 *            rendered still says what it said before the import. An Undo that
 *            asks "is it still as I left it?" of that would leave the switch.
 *
 * Round the fault stand the things a fix could break, which all hold today:
 *   what the performer moved since is theirs: a dimmer moved after the import
 *   stays moved (an Undo that puts back the whole room would take it), and so
 *   does Logo keep switched by hand after a file that said nothing of it;
 *   Logo keep switched by hand after a file that did name it is theirs as
 *   well, and the set still comes back: one switch touched is no reason to
 *   refuse the whole Undo, least of all where the file had not moved it;
 *   an Undo that is refused, because the performer has changed the set since,
 *   moves nothing in the room;
 *   and Undo of a later edit is only that edit's.
 *
 * Controls: the import does move the switch and the set, in every case read;
 * and Undo does put the set back.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['undo', 'steps', 'quick'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the set back and the switch as the file left it. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const js = (await build({
  stdin: {
    resolveDir: process.cwd(), loader: 'tsx', sourcefile: 'entry.tsx',
    contents: `
      import { useRef, useState } from 'react';
      import { createRoot } from 'react-dom/client';
      import { flushSync } from 'react-dom';
      import { useSetActions } from './src/app/useSetActions';
      import { askEdit } from './src/app/editNow';
      import { SETLIST_FORMAT, type SetList } from './src/lib/setList';
      import { DEFAULT_SETTINGS, type VisualizerSettings } from './src/types';

      let hand: { move(p: Partial<VisualizerSettings>): void; set(s: SetList): void };
      let now: { settings: VisualizerSettings; list: SetList };
      function Room({ keep }: { keep: boolean }) {
        const [settings, setSettings] = useState<VisualizerSettings>({ ...DEFAULT_SETTINGS, logoRevealKeep: keep });
        const [list, setList] = useState<SetList>({ name: 'Friday', items: [{ id: 'a', kind: 'look', ref: 'calm' }] });
        // As App does: the refs follow each render, and a patch goes on top of what is there.
        const settingsRef = useRef(settings); settingsRef.current = settings;
        const setListRef = useRef(list); setListRef.current = list;
        const updateSettings = (p: Partial<VisualizerSettings>) => setSettings((prev) => ({ ...prev, ...p }));
        const sequencer = { sequences: [], selectedId: '', putSequences() {}, removeSequence() {}, setSelectedId() {}, upsertSequence() {} };
        const presets = { userPresets: [], upsert() {} };
        useSetActions({
          changeSet: setList, userPresets: presets, sequencer, changeSaved() {}, setListRef, setLiveItemId() {}, userPresetsRef: useRef([]),
          sequencerRef: useRef(null), setShowSongs() {}, currentSong: null, rideKeys: [], settingsRef, updateSettings,
        } as unknown as Parameters<typeof useSetActions>[0]);
        hand = { move: updateSettings, set: setList };
        now = { settings, list };
        return null;
      }
      const file = (name: string, keep?: boolean) => JSON.stringify({ format: SETLIST_FORMAT, name, items: [{ look: 'acid' }, { look: 'calm' }], presets: [], sequences: [], ...(keep === undefined ? {} : { show: { logoRevealKeep: keep } }) });

      /** A room of its own, and the steps done to it, each rendered before the next unless a step holds several. */
      (window as any).play = (keep: boolean, steps: any[]) => {
        const root = createRoot(document.createElement('div'));
        flushSync(() => root.render(<Room keep={keep} />));
        const one = (s: any) => {
          if ('import' in s) return askEdit({ of: 'set', op: 'import', text: file(s.import, s.keep) });
          if (s.op === 'undo') return askEdit({ op: 'restore' });
          if (s.op === 'rename') return askEdit({ of: 'set', op: 'rename', name: s.name });
          if (s.op === 'move') { hand.move(s.patch); return { ok: true }; }
          if (s.op === 'reset') { hand.set({ ...now.list, name: s.name }); return { ok: true }; }
          throw new Error('no such step');
        };
        const seen = steps.map((s) => {
          let said: any;
          flushSync(() => { said = (Array.isArray(s) ? s : [s]).map(one); });
          return { set: now.list.name, items: now.list.items.length, keep: now.settings.logoRevealKeep, dimmer: now.settings.dimmer, ok: said.every((a: any) => a.ok), reason: said.map((a: any) => a.reason).filter(Boolean).join('; ') };
        });
        root.unmount();
        return seen;
      };
    `,
  },
  bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'error', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty', '.wgsl': 'text' },
})).outputFiles[0].text;

const server = createServer((req, res) => {
  const script = req.url === '/app.js';
  res.writeHead(200, { 'content-type': script ? 'text/javascript' : 'text/html' });
  res.end(script ? js : '<!doctype html><meta charset="utf-8"><script type="module" src="/app.js"></script>');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await launchChromium(chromium);
const page = await browser.newPage();
const wrong = [];
page.on('pageerror', (e) => wrong.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const play = (keep, ...steps) => page.evaluate(([k, s]) => window.play(k, s), [keep, steps]);

const undo = { op: 'undo' };
const say = (s) => `set "${s.set}", Logo keep ${s.keep ? 'on' : 'off'}${s.reason ? `, "${s.reason}"` : ''}`;
const back = (s) => s.ok && s.set === 'Friday' && s.items === 1;

const [on, off] = [await play(false, { import: 'Gig', keep: true }, undo), await play(true, { import: 'Gig', keep: false }, undo)];
const took = (s, name, keep) => s.ok && s.set === name && s.items === 2 && s.keep === keep;
check('control: a file that says Logo keep on, or off, takes the set and moves the switch, and Undo puts the set back', took(on[0], 'Gig', true) && took(off[0], 'Gig', false) && back(on[1]) && back(off[1]) && !wrong.length, wrong[0] ?? `on: ${say(on[0])}; off: ${say(off[0])}; after Undo: "${on[1].set}", "${off[1].set}"`);
owing('undo', 'Undo of an import puts Logo keep back where the room had it, off or on (37x-12e-e)', back(on[1]) && back(off[1]) && !on[1].keep && off[1].keep,
  `it was off, the file said on: ${say(on[1])}; it was on, the file said off: ${say(off[1])}`, back(on[1]) && back(off[1]) && on[1].keep && !off[1].keep);

const twice = await play(false, { import: 'Gig', keep: true }, { import: 'Late', keep: false }, undo, undo);
check('control: two imports in a row each take the set and move the switch', took(twice[0], 'Gig', true) && took(twice[1], 'Late', false), `${say(twice[0])}; ${say(twice[1])}`);
owing('steps', 'two imports taken back one at a time each give back what stood before them (37x-12e-e)', twice[2].set === 'Gig' && twice[2].keep && back(twice[3]) && !twice[3].keep,
  `off, then on, then off; first Undo: ${say(twice[2])}; second: ${say(twice[3])}`, twice[2].set === 'Gig' && !twice[2].keep && back(twice[3]) && !twice[3].keep);

const [quick] = await play(false, [{ import: 'Gig', keep: true }, undo]);
owing('quick', 'an import taken back before the app has drawn again puts it back too (37x-12e-e)', back(quick) && !quick.keep, say(quick), back(quick) && quick.keep);

const dim = await play(false, { import: 'Gig', keep: true }, { op: 'move', patch: { dimmer: 0.37 } }, undo);
check('a dimmer the performer moved after the import stays where they put it', back(dim[2]) && dim[1].dimmer === 0.37 && dim[2].dimmer === 0.37, `dimmer ${dim[0].dimmer}, moved to ${dim[1].dimmer}, after Undo ${dim[2].dimmer}`);
const plain = await play(false, { import: 'Gig' }, { op: 'move', patch: { logoRevealKeep: true } }, undo);
check('a file with no show block leaves the switch alone, and its Undo leaves what the performer set since', took(plain[0], 'Gig', false) && back(plain[2]) && plain[2].keep, `after the import: ${say(plain[0])}; switched on by hand, then Undo: ${say(plain[2])}`);
const [flipped, unmoved] = [await play(false, { import: 'Gig', keep: true }, { op: 'move', patch: { logoRevealKeep: false } }, undo), await play(true, { import: 'Gig', keep: true }, { op: 'move', patch: { logoRevealKeep: false } }, undo)];
check('Logo keep switched by hand after a file that named it stays as the hand left it, and the set still comes back', back(flipped[2]) && !flipped[2].keep && back(unmoved[2]) && !unmoved[2].keep, `the file moved it: ${say(flipped[2])}; the file left it as it was: ${say(unmoved[2])}`);
const theirs = await play(false, { import: 'Gig', keep: true }, { op: 'reset', name: 'Mine now' }, undo);
check('an Undo that is refused because the performer has changed the set moves nothing in the room', !theirs[2].ok && theirs[2].set === 'Mine now' && theirs[2].keep, say(theirs[2]));
const later = await play(false, { import: 'Gig', keep: true }, { op: 'rename', name: 'Gig two' }, undo);
check('Undo of a later edit takes back that edit alone', later[1].set === 'Gig two' && later[2].ok && later[2].set === 'Gig' && later[2].keep, `${say(later[1])}; after Undo: ${say(later[2])}`);

await browser.close(); server.close();
console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
