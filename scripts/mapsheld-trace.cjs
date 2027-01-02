/*
 * Stands in for a dawn.node and says which buffers are let go of while their map waits
 * (PLAN 13-native-9e-5, `npm run mapsheld`).
 *
 * The Mac app's plate helper ended with exit 11 because Dawn's Node binding reads a freed
 * record when a buffer is destroyed or unmapped before its `mapAsync` has been answered
 * (13-native-9e, `npm run dawnmaps`). mac/dawn/apply.mjs mends the binding, so the engine may
 * do that now, but which of the engine's buffers did it was never named: 43 grid changes in the
 * cloud and three watched launches on the Mac saw none. This is how it is seen. The host loads
 * this file as its Dawn (`CG_DAWN_NODE`), it loads the real one (`CG_REAL_DAWN`) and hands it
 * on unchanged, but for `mapAsync`, `destroy` and `unmap` on a buffer: each still calls Dawn's
 * own, in the same order with the same arguments, and a destroy or an unmap that finds the
 * buffer's map unanswered is written to `CG_MAPTRACE` with the buffer's label and the stack
 * that did it.
 *
 * Written with a synchronous write, a line at a time, so that what was seen is on disk if the
 * process dies of it a moment later. The last line, `end`, is written as the process leaves, so
 * a log without one is a helper that died. `CG_MAPTRACE_MARK` is a buffer label to count the
 * destroys of, waiting or not: the check uses the solver's first readback slot, destroyed once
 * for each solver let go, to know its grid moves really happened.
 *
 * What it does not read: a buffer whose device is destroyed under its map (counted in `end`,
 * never a let-go line), and a buffer wrapper collected mid-map, which no call announces.
 */
const fs = require('node:fs');
const real = require(process.env.CG_REAL_DAWN);
const fd = fs.openSync(process.env.CG_MAPTRACE, 'a');
const put = (o) => fs.writeSync(fd, `${JSON.stringify(o)}\n`);
/** The engine's frames above this file's own, without the folders they sit in. */
const where = () => new Error().stack.split('\n').slice(3, 11).map((s) => s.trim().replace(/\(.*\//, '('));
const B = real.globals.GPUBuffer.prototype;
/** Each buffer's maps that nothing has answered yet. A count, since a second map asked while the first waits is rejected at once and would otherwise hide the first. */
const waiting = new WeakMap();
const mark = process.env.CG_MAPTRACE_MARK;
let maps = 0;
let marks = 0;
/** Maps unanswered on every buffer together, for a device destroyed under them. */
let out = 0;
let devices = 0;

const mapAsync = B.mapAsync;
B.mapAsync = function (...a) {
  const mapped = mapAsync.apply(this, a);
  maps++;
  out++;
  waiting.set(this, (waiting.get(this) ?? 0) + 1);
  // On the promise before the engine's own handlers are, so it is counted answered before they
  // run: the unmap in a readback's handler is an ordinary one and must not be counted.
  const done = () => { out--; waiting.set(this, waiting.get(this) - 1); };
  mapped.then(done, done);
  return mapped;
};
for (const name of ['destroy', 'unmap']) {
  const own = B[name];
  B[name] = function (...a) {
    if (waiting.get(this) > 0) put({ what: name, label: this.label, at: where() });
    if (name === 'destroy' && mark && this.label === mark) marks++;
    return own.apply(this, a);
  };
}
// A device destroyed with maps out is not the fault: Dawn answers those maps itself, once, and
// no JavaScript call has rejected them first. It is counted so that the check can say what a
// close did, since the helper's close destroys its device and never the solver's buffers.
const D = real.globals.GPUDevice.prototype;
const destroyDevice = D.destroy;
D.destroy = function (...a) {
  if (out > 0) devices++;
  return destroyDevice.apply(this, a);
};
process.on('exit', (code) => put({ what: 'end', code, maps, marks, devices }));
module.exports = real;
