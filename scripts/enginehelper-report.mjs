/**
 * 13-native-11 for `npm run enginehelper`: the whole debug report crosses the helper's pipe as
 * a line the app can take in, and frames go on being drawn while it is asked for.
 *
 * What was reported (2027-01-02, the three-hour soak's trial on the laptop): the Metal plate
 * drew 75 frames in three seconds and then none. The soak starts the helper with `?debug` and
 * reads `chromaglassDebug()` twice a second, and one answer was a line of 100.9 MB: the
 * solvers' typed arrays, written out a named field a cell (scripts/dawnplate-wire.mjs says
 * how). Every check of the helper was green, since none had asked for the report.
 *
 * Two halves. `reportWire` (node, no GPU) holds the line's rule on made answers: a long
 * array is its kind and length, a short one crosses as it did, nothing outside a debug
 * answer is touched; the control writes the same answer the old way and must be over the bar.
 * `reportRun` opens the real helper as the soak does, draws, asks for the whole report and
 * counts the line, then draws on.
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { wireLine, WIRE_ARRAY } from './dawnplate-wire.mjs';

/** The most one report may weigh on the pipe, in characters. It reads about 240 thousand; the line before was 103 million. */
export const REPORT_BAR = 1_000_000;

export function reportWire(line) {
  const grid = new Float32Array(512 * 512).fill(0.125), short = new Float32Array([1, 2, 3]), edge = new Uint8Array(WIRE_ARRAY).fill(7);
  const dice = Array.from({ length: 80_000 }, (_, i) => i / 7), names = Array.from({ length: WIRE_ARRAY + 1 }, (_, i) => ({ pass: `p${i}` }));
  const value = { rung: 3, heard: { volume: 0.5 }, fluids: [{ dye: grid, twice: { dye: grid }, tint: short, edge, list: [1, 2, 3], dice, names }] };
  const answer = { type: 'answer', id: 9, value: { what: 'debug', value } };
  const said = wireLine(answer), old = `${JSON.stringify(answer)}\n`;
  const back = JSON.parse(said).value.value, f = back.fluids[0];
  line(said.endsWith('\n') && said.indexOf('\n') === said.length - 1 && said.length < 20_000 && old.length > REPORT_BAR
    && f.dye.cut === 'Float32Array' && f.dye.length === grid.length && f.twice.dye.cut === 'Float32Array' && f.dice.cut === 'Array' && f.dice.length === dice.length,
    `a debug answer's long arrays cross as their kind and length: ${said.length} characters with two 512² grids and a list of ${dice.length} numbers in it (bar under 20000, one line), ${old.length} written the old way (the control, bar over ${REPORT_BAR})`);
  line(JSON.stringify(f.tint) === JSON.stringify(short) && Object.keys(f.edge).length === WIRE_ARRAY && f.list.length === 3 && f.names.length === names.length && f.names[9].pass === 'p9' && back.rung === 3 && back.heard.volume === 0.5,
    `what a check reads crosses as it did: an array of ${short.length} and one of ${WIRE_ARRAY} cell by cell (${Object.keys(f.edge).length}), the plain list, a list of ${f.names.length} named things, the numbers`);
  const other = { type: 'answer', id: 1, value: { what: 'snapshot', rows: new Uint8Array(WIRE_ARRAY + 1) } };
  line(wireLine(other) === `${JSON.stringify(other)}\n`, 'an answer that is not the debug report is written as it was, whatever it carries');
}

export function reportRun({ root, cache, index, wire, open, before = 4, after = 4, capSecs = 200 }) {
  return new Promise((done) => {
    // `?debug` and nothing else, as the soak's own environment starts it (nativesoakPage.mjs, HELPER_QUERY).
    const child = spawn(process.execPath, [join(root, 'scripts/dawnplate-host.mjs'), join(cache, 'plate.mjs')], { env: { ...process.env, CG_DAWN_NPM: index, CG_HELPER_QUERY: '?debug', CG_HELPER_SURFACES: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
    const send = (o) => child.stdin.write(`${JSON.stringify(o)}\n`);
    const r = { bytes: 0, keys: 0, heard: false, frames: null, solver: false, drewBefore: 0, drewAfter: 0, faults: [] };
    const chunks = []; let frame = 0, asked = false, ended = false;
    const end = () => { if (!ended) { ended = true; send({ type: 'close' }); child.stdin.end(); } };
    const guard = setTimeout(() => child.kill(), capSecs * 1000);
    child.stderr.on('data', (d) => { const s = String(d); if (!/artificially reduced/.test(s)) process.stderr.write(s); });
    const took = (text) => {
      let m;
      try { m = JSON.parse(text); } catch { process.stderr.write(`helper stdout: ${text.slice(0, 200)}\n`); return; }
      if (ended) return;
      if (m.type === 'ready') send({ draw: frame++ % 2 });
      else if (m.type === 'fault' || m.error) r.faults.push(String(m.message ?? m.error).slice(0, 120));
      else if (m.type === 'answer' && m.id === 900) {
        const v = m.value?.value ?? {};
        r.bytes = text.length; r.keys = Object.keys(v).length; r.heard = 'heard' in v; r.frames = v.webgpu?.frames ?? null;
        // The solver is still named in the report, its arrays cut: a report with no solver in it would be small for the wrong reason.
        r.solver = /"cut":"Float32Array"/.test(text);
      } else if (m.drawn !== undefined) {
        if (m.drew) { if (r.bytes) r.drewAfter++; else r.drewBefore++; }
        if (r.drewBefore >= before && !asked) { asked = true; send({ type: 'ask', id: 900, ask: { what: 'debug', key: '' } }); }
        if (r.drewAfter >= after) { end(); return; }
        setTimeout(() => send({ draw: frame++ % 2 }), m.drew ? 0 : 50);
      }
    };
    // Gathered in pieces and joined at a newline, so the reader of this check is not the slow one.
    child.stdout.on('data', (d) => {
      let rest = d, k;
      while ((k = rest.indexOf(10)) >= 0) { chunks.push(rest.subarray(0, k)); rest = rest.subarray(k + 1); took(Buffer.concat(chunks.splice(0)).toString('utf8')); }
      chunks.push(rest);
    });
    child.on('exit', (code) => { clearTimeout(guard); done({ ...r, code }); });
    send({ type: 'hello', port: 'page', version: wire, origin: performance.timeOrigin });
    send({ type: 'open', width: 480, height: 270, dpr: 1, role: 'show', settings: open.settings, desk: open.desk, target: { kind: 'surfaces', ids: [] } });
  });
}

export const reportOk = (r) => r.code === 0 && r.bytes > 0 && r.bytes < REPORT_BAR && r.keys > 20 && r.heard && typeof r.frames === 'number' && r.solver && r.drewAfter >= 4 && r.faults.length === 0;
