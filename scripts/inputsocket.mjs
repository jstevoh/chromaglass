/**
 * Does the Mac app find its audio interface when it opens with it in another
 * USB socket? (npm run inputsocket, PLAN.md 14g-1b.)
 *
 * macOS knows an interface with no serial number by the port it is in, so one
 * packed after rehearsal and plugged into the next socket along at the show is
 * a new input with a new id. While the app is open that is handled (24.2): the
 * same name on an id that was not there before is that interface. At a launch it
 * is not, because WebKit gives a page no input's id or name until the page has
 * opened one. The app asks for the old id every three seconds, is told there is
 * none, and sees a list of blanks; the plate plays to silence, with the
 * interface plugged in, until somebody opens the panel and picks it by hand.
 * Opening the default input once, unheard, is what unlocks the names.
 *
 * The page is the app's own sound hooks (`useSoundState`, `useSoundSource`) in
 * Chromium, told it is the Mac app, over a stand-in for the inputs that does
 * what WebKit does: blanks until one has opened, no `devicechange` promised, an
 * id that is not there refused as `OverconstrainedError`. The app's three-second
 * look round is run every 100 ms, which changes how long this takes and nothing
 * else.
 *
 *   `moved`   launched with the interface in another socket: it is what the show
 *             hears, its new id is kept for the next launch, the warning is down;
 *   `later`   launched with the cable out, then plugged into another socket.
 *
 * Controls: the same socket opens at once, and plugged in later is found, both
 * today. Round them, true today and easy to break with the fix: an interface
 * that is not there is still waited for with its name on the warning, and
 * nothing else is heard in its place, neither the laptop's own microphone nor
 * another make of interface; no input is left open; and the default is opened
 * once at most to learn the names, not every three seconds of a show, each of
 * which would light the microphone's lamp.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['moved', 'later'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the old id asked for again and again and nothing heard. Any other miss fails. */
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
      import { AUDIO_INPUT_KEY, AUDIO_SOURCE_KEY, MAC_MICROPHONE_KEY } from './src/app/shared';
      import { useSoundState } from './src/app/useSoundState';
      import { useSoundSource } from './src/app/useSoundSource';
      import { useInputLost } from './src/app/inputLostNow';
      const mic = { id: 'usb-socket-1', name: 'Stage Interface' };
      localStorage.setItem(AUDIO_INPUT_KEY, mic.id);
      localStorage.setItem(MAC_MICROPHONE_KEY, JSON.stringify(mic));
      for (const s of [localStorage, sessionStorage]) s.setItem(AUDIO_SOURCE_KEY, 'microphone');
      function App() {
        const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
        const s = useSoundState(), simulatedRef = useRef(null), wallRef = useRef(null);
        useSoundSource({ ...s, audioStream, setAudioStream, simulatedRef, wallRef });
        const lost = useInputLost();
        (window as any).now = {
          source: s.audioSource, kept: localStorage.getItem(AUDIO_INPUT_KEY), lost: lost?.label ?? null,
          heard: audioStream?.getAudioTracks()[0]?.label ?? null,
        };
        return null;
      }
      createRoot(document.getElementById('root')!).render(<App />);`,
  },
  bundle: true, write: false, format: 'esm', jsx: 'automatic', logLevel: 'error', outdir: 'out',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty', '.wgsl': 'text' },
})).outputFiles.find((f) => f.path.endsWith('.js')).text;
const server = createServer((req, res) => {
  if (req.url === '/page.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); return; }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module" src="/page.js"></script>');
}).listen(0);

const LAPTOP = { id: 'built-in', label: 'Laptop Microphone' }, OTHER = { id: 'usb-other', label: 'Podcast Interface' };
const HOME = { id: 'usb-socket-1', label: 'Stage Interface' }, NEXT = { id: 'usb-socket-2', label: 'Stage Interface' };

/** The Mac app's inputs as WebKit hands them to a page, with `plugged` in. */
const inputs = (plugged) => {
  window.__CHROMAGLASS_NATIVE__ = { shell: 'desktop' };
  const every = window.setInterval.bind(window);
  window.setInterval = (fn, ms, ...a) => every(fn, ms === 3000 ? 100 : ms, ...a);
  window.plugged = plugged;
  window.asks = [];
  window.tracks = [];
  let named = false;
  const ctx = new AudioContext();
  const md = new EventTarget();
  md.enumerateDevices = async () => window.plugged.map((d) => ({ kind: 'audioinput', groupId: '', deviceId: named ? d.id : '', label: named ? d.label : '' }));
  md.getUserMedia = async (c) => {
    // Only `exact` is refused when it is not there; an id that is a wish, or a blank, gets the default, and is counted as it.
    const of = typeof c.audio === 'object' ? c.audio.deviceId : null, exact = of?.exact || null, wish = window.plugged.find((p) => p.id === (of?.ideal ?? of));
    window.asks.push(exact ?? wish?.id ?? null);
    await new Promise((r) => setTimeout(r, 5));
    const d = exact ? window.plugged.find((p) => p.id === exact) : wish ?? window.plugged[0];
    if (!d) throw new DOMException('no such input', 'OverconstrainedError');
    named = true;
    const stream = ctx.createMediaStreamDestination().stream, track = stream.getAudioTracks()[0];
    Object.defineProperty(track, 'label', { value: d.label });
    track.getSettings = () => ({ deviceId: d.id });
    window.tracks.push(track);
    return stream;
  };
  Object.defineProperty(navigator, 'mediaDevices', { value: md });
};

const browser = await launchChromium(chromium);
const wrong = [];
/** One launch with `plugged` in, and `then` plugged in after half a second of it: what the app says and hears two seconds on (twenty looks round). */
async function launch(plugged, then) {
  const context = await browser.newContext(), page = await context.newPage();
  page.on('pageerror', (e) => wrong.push(e.message));
  await page.addInitScript(inputs, plugged);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.now && window.asks.length > 0);
  if (then) { await page.waitForTimeout(500); await page.evaluate((p) => { window.plugged = p; }, then); }
  await page.waitForTimeout(2000);
  const got = await page.evaluate(() => ({ ...window.now, asks: window.asks, live: window.tracks.filter((t) => t.readyState === 'live').map((t) => t.label) }));
  await context.close();
  return got;
}
const [home, homeLater, moved, movedLater, gone, other] = await Promise.all([
  launch([LAPTOP, HOME]), launch([LAPTOP], [LAPTOP, HOME]), launch([LAPTOP, NEXT]), launch([LAPTOP], [LAPTOP, NEXT]), launch([LAPTOP]), launch([LAPTOP, OTHER]),
]).finally(async () => { await browser.close(); server.close(); });

const count = (g, id) => g.asks.filter((a) => a === id).length;
const say = (g) => `hears ${g.heard ?? 'nothing'}${g.lost ? `, says "${g.lost}" is missing` : ''}; asked for the old socket ${count(g, HOME.id)} times, the new ${count(g, NEXT.id)}, the default ${count(g, null)}; ${g.live.length} open`;
const hears = (g, d) => g.source === 'microphone' && g.heard === d.label && g.kept === d.id && !g.lost && g.live.length === 1 && g.live[0] === d.label && g.asks.at(-1) === d.id;
const waits = (g) => g.source === 'none' && g.heard === null && g.lost === HOME.label && g.kept === HOME.id && g.live.length === 0;
/** Today's miss: it waits, asking for the id of a socket with nothing in it for ever, and never learns a name. */
const asksOnly = (g) => waits(g) && count(g, HOME.id) > 5 && count(g, null) === 0;

check('control: the interface in its own socket is what the show hears, at once', !wrong.length && hears(home, HOME) && home.asks.length === 1, wrong[0] ?? say(home));
check('control: and plugged into its own socket after the launch', hears(homeLater, HOME), say(homeLater));
owing('moved', 'launched with the interface in another socket, the show hears it and keeps its new id (14g-1b)', hears(moved, NEXT), say(moved), asksOnly(moved));
owing('later', 'and so it does plugged into another socket after the launch (14g-1b)', hears(movedLater, NEXT), say(movedLater), asksOnly(movedLater));
check('an interface that is not there is waited for by name, and the laptop\'s microphone is not heard in its place', waits(gone), say(gone));
check('nor is another make of interface', waits(other) && count(other, OTHER.id) === 0, say(other));
check('the default input is opened once at most to learn the names', [home, homeLater, moved, movedLater, gone, other].every((g) => count(g, null) <= 1), `${Math.max(...[home, homeLater, moved, movedLater, gone, other].map((g) => count(g, null)))} times at most, in twenty looks round`);

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
