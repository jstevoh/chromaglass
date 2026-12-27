/**
 * 13-native-6b-29 for `npm run enginehelper`: an open the helper could not
 * finish says so in a word of its own, and no other fault says it.
 *
 * What was reported (2026-12-24, the native app on the owner's laptop, the
 * plate under the page): the stage stood on "Starting the graphics" with no
 * plate for as long as anyone waited. The helper had answered the page's
 * `open` with one fault, "importIOSurface: no IOSurface 280 … at
 * openSurfaces", 1.90 s after launch, and was still alive 30 s later. The
 * app takes the plate back when the helper ends or cannot start; a helper
 * that lives on after a failed open did neither, and the page only logs a
 * fault, so nothing ever drew.
 *
 * The obvious rule, "a fault before the first `ready` is fatal", is wrong in
 * both directions, which is why the helper says a word instead. A fault's
 * `kind` does not tell them apart: the failed open is a `crash`, and so are
 * a message of an unknown type, a look sent before any open and a frame that
 * threw, none of which cost the plate. A lost device says a fault too and
 * mounts again by itself. And an open can fail long after the first `ready`
 * (the page rebuilt and opened again, 6b-13), where the stage waits the same
 * way. What is fatal is exactly this: an `open` came in and the helper will
 * not answer it with `ready`. Only the helper knows that, so it says
 * `{ "opened": null, "error": … }` after the fault, as it says
 * `{ "resized": null, … }` for a resize it could not do: one of its own words
 * for the app (no `type`, so not the engine's wire, which this leaves as it
 * is), which the app reads as "give the page its plate back"
 * (PlateFallback.openFailed, held in scripts/macshell-plate.mjs).
 *
 * One helper, every line sent at once (the helper takes its lines one at a
 * time, in order, so what it says back is in order too):
 *  1. a message of a type the wire does not have: a `crash` fault that costs
 *     nothing (the control: it must say no `opened`);
 *  2. an open naming an IOSurface. The cloud's Dawn has no `importIOSurface`
 *     at all, so `openSurfaces` throws where the laptop's threw, after the
 *     engine mounted: the fault, then the word;
 *  3. a resize, straight after the failed open (13-native-6b-29d). The engine
 *     mounts before the surfaces are made, so a failed open used to leave a
 *     whole engine up that nobody had been told of: it held the solver's
 *     memory, and it took this resize as if the plate were open. It must be
 *     closed with the open that failed, and then there is nothing to resize:
 *     `resized: null`, "no engine to resize";
 *  4. an open with no ids (the helper's own textures): `ready`, which is
 *     also what says the helper outlived the failed one;
 *  5. two frames, the device lost, frames until two are drawn on the new
 *     device: a `deviceLost` fault and no word (the other control).
 *
 * `openFailBars` reads what came back; enginehelper.mjs prints the line.
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';

/** The IOSurface the failed open names: the id the laptop's fault named. Any id fails on a Dawn with no import. */
export const NO_SURFACE = 280;

export function openFailRun({ root, cache, index, query, wire, open, again = 2, capSecs = 150 }) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: query, CG_HELPER_SURFACES: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const got = [];
    let buf = '', frame = 0, phase = 'opening', drewAfter = 0, lostAt = 0, ended = false;
    const end = () => { if (!ended) { ended = true; send({ type: 'close' }); child.stdin.end(); } };
    const guard = setTimeout(() => child.kill(), capSecs * 1000);
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, k); buf = buf.slice(k + 1);
        let m;
        try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
        got.push(m);
        if (ended) continue;
        // Nothing here waits on the word itself: the good open is already sent, so a helper that says no word runs the
        // same life and the bars, not a timeout, say what was missing.
        if (m.type === 'ready') { phase = 'first'; send({ draw: frame++ % 2 }); }
        else if (m.drawn !== undefined && phase === 'first') {
          if (frame >= 2) { phase = 'after'; lostAt = performance.now(); send({ lose: true }); }
          send({ draw: frame++ % 2 });
        } else if (m.drawn !== undefined && phase === 'after') {
          if (m.drew && m.dev > 1) drewAfter++;
          if (drewAfter >= again || (performance.now() - lostAt) / 1000 > capSecs - 60) end();
          // A frame not drawn while the new device builds asks the next one 50 ms later, as life() does.
          else setTimeout(() => send({ draw: frame++ % 2 }), m.drew ? 0 : 50);
        }
      }
    });
    child.on('exit', (code) => { clearTimeout(guard); done({ code, got, frames: frame, drewAfter }); });
    const opening = { type: 'open', width: 256, height: 256, dpr: 1, role: 'show', settings: open.settings, desk: open.desk };
    send({ type: 'hello', port: 'page', version: wire, origin: performance.timeOrigin });
    send({ type: 'no-such-message-6b-29' });
    send({ ...opening, target: { kind: 'surfaces', ids: [NO_SURFACE] } });
    send({ resize: { width: 256, height: 256, dpr: 1, surfaces: [] } });
    send({ ...opening, target: { kind: 'surfaces', ids: [] } });
  });
}

/**
 * What the run said, as the places in its answers the bars are about. `-1`
 * is "never said". The word is every answer that carries an `opened` key at
 * all, whatever its value, so a helper that said it twice, or said it for a
 * fault that cost nothing, is counted.
 */
export function openFailBars({ code, got, drewAfter }) {
  const at = (f, from = 0) => got.findIndex((m, i) => i >= from && f(m));
  const words = got.map((m, i) => ({ m, i })).filter(({ m }) => m && typeof m === 'object' && 'opened' in m);
  const unknown = at((m) => m.type === 'fault' && /no engine message of type/.test(m.message ?? ''));
  const failed = at((m) => m.type === 'fault' && /importIOSurface/.test(m.message ?? ''));
  const ready = at((m) => m.type === 'ready');
  const readies = got.filter((m) => m.type === 'ready').length;
  const lost = ready < 0 ? -1 : at((m) => m.type === 'fault' && m.kind === 'deviceLost', ready);
  const word = words[0];
  const resizes = got.map((m, i) => ({ m, i })).filter(({ m }) => m && typeof m === 'object' && 'resized' in m);
  const left = resizes[0];
  // One answer, after the word and before the good open's `ready`: an engine still up answers with the size it took.
  const closed = resizes.length === 1 && left.m.resized === null && /no engine to resize/.test(left.m.error ?? '') && left.i > (word?.i ?? Infinity) && left.i < ready;
  const ok = code === 0
    && unknown >= 0 && failed > unknown
    && words.length === 1 && word.i === failed + 1 && word.m.opened === null && typeof word.m.error === 'string' && /importIOSurface/.test(word.m.error)
    && readies === 1 && ready > word.i
    && closed
    && lost > ready && drewAfter >= 2;
  return { ok, words: words.length, wordAt: word?.i ?? -1, wordError: typeof word?.m?.error === 'string' ? word.m.error.split('\n')[0].slice(0, 80) : null, closed, resizeSaid: left ? JSON.stringify(left.m).slice(0, 120) : null, unknown, failed, ready, readies, lost, drewAfter, code };
}

/**
 * 13-native-6b-29k: an open `openApp` itself gives up on, after it has started
 * its engine, leaves no engine behind.
 *
 * The leg above fails in `openSurfaces`, after `openApp` handed the host an
 * app it could close. This one fails inside `openApp`, past `runEngine`, so
 * the host never gets anything to close and only `openApp` can. It is a real
 * refusal, not a seam: the query holds the screen SDR by hand
 * (`?screen=sdr`), the open names half-float surfaces, and the engine
 * configures 8-bit. Before the fix the engine went on living after the word:
 * a `status` two seconds later (its solver built, 256²) and its crash
 * reporter's count, for as long as the helper ran.
 *
 * So nothing the engine says may follow the word. The wait is long beside the
 * two seconds the status took on software Vulkan, and the `lane` question
 * after it is what says the silence is a closed engine and not a dead helper.
 */
export const QUIET_SECS = 8;
export function openThrowRun({ root, cache, index, query, wire, open, capSecs = 150 }) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: `${query}&screen=sdr`, CG_HELPER_SURFACES: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const got = [];
    let buf = '', asked = false;
    const guard = setTimeout(() => child.kill(), capSecs * 1000);
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    child.stdout.on('data', (d) => {
      buf += d;
      let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const text = buf.slice(0, k); buf = buf.slice(k + 1);
        let m;
        try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text}\n`); continue; }
        got.push(m);
        if ('opened' in m && !asked) { asked = true; setTimeout(() => send({ lane: true }), QUIET_SECS * 1000); }
        else if (m.lane !== undefined) { send({ type: 'close' }); child.stdin.end(); }
      }
    });
    child.on('exit', (code) => { clearTimeout(guard); done({ code, got }); });
    send({ type: 'hello', port: 'page', version: wire, origin: performance.timeOrigin });
    send({ type: 'open', width: 256, height: 256, dpr: 1, role: 'show', settings: open.settings, desk: open.desk, target: { kind: 'surfaces', ids: [], format: 'rgba16float' } });
  });
}

export function openThrowBars({ code, got }) {
  const word = got.findIndex((m) => 'opened' in m);
  // The refusal that is past `runEngine`: any other error would mean the run never started an engine to leave behind.
  const refused = word >= 0 && got[word].opened === null && /the engine configured bgra8unorm/.test(got[word].error ?? '');
  const lane = got.findIndex((m, i) => i > word && m.lane !== undefined);
  const after = got.slice(word + 1).filter((m) => m.lane === undefined).map((m) => m.type ?? Object.keys(m)[0]);
  // A closed engine is mute (`post` drops its words), so silence on the pipe does not show it was closed: the helper's
  // count of what closed engines tried to post does. An engine left unclosed behind that mute still posts its reads.
  const late = got[lane]?.lane?.lives?.late;
  const threw = got.some((m) => /closing the refused engine threw/.test(m.message ?? ''));
  const ok = code === 0 && refused && lane > word && after.length === 0 && !!late && Object.keys(late).length === 0 && !threw;
  return { ok, refused, after, outlived: lane > word, code, late, threw };
}
