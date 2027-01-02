/*
 * What one line of the helper's pipe may carry (PLAN 13-native-11, found by its soak).
 *
 * The helper answers the page in lines of JSON, and the page may ask for the engine's whole
 * debug report (`{ what: 'debug', key: '' }`, which is what `chromaglassDebug()` asks). In the
 * web's worker that answer is cloned, and a typed array inside it costs a copy. Here it is
 * written out as text: JSON has no typed arrays, so a Float32Array becomes an object with
 * one named field a cell, `{"0":0.13,"1":0.13,…}`. The report hands the solvers over by
 * reference, every array the processor side keeps with them, and some are reached twice.
 *
 * Measured 2027-01-02: one answer was 103,339,219 characters at a 512 grid on software Vulkan
 * and 100.9 MB on the owner's laptop, 98% of it under `fluids`. The Mac soak asks twice a
 * second. The app read nothing else from the pipe while that line came in, the words that say a
 * frame is drawn among it, so it stopped asking for frames: 71 to 75 frames in the first three
 * seconds and none after, on the two builds tried. A show never asks, so a show never saw it.
 *
 * A plain list of numbers can be as long: while a look's seeds are owed, the lay that laid them
 * keeps every number it drew (81,133 of them for Classic, `src/sim/solverLay.ts`), twice in the
 * report, 3.1 MB of text. It is there on some frames and not on others, so a report read once
 * small and once fourteen times that.
 *
 * So an array of numbers longer than `WIRE_ARRAY` crosses as what it is and how long, `{ "cut":
 * "Float32Array", "length": 262144 }`. Nothing read those cells across the pipe: the checks that
 * do read a solver's arrays drive a browser, where the worker's clone is left whole. A short one
 * (a colour, a matrix, a histogram) crosses as it always did, and so does a list of anything but
 * numbers. Only the debug answers are looked through: every other message is shaped for the wire
 * already, and a picture's pixels travel as base64 text.
 */
/** The longest array of numbers written out cell by cell. A 4×4 matrix is 16 and a histogram 256. */
export const WIRE_ARRAY = 256;

/** `JSON.stringify`'s replacer: a long array of numbers (or a raw buffer) becomes its kind and its length. */
const cut = (_key, v) => {
  if (Array.isArray(v) ? typeof v[0] !== 'number' : !ArrayBuffer.isView(v)) return v;
  const length = v.length ?? v.byteLength;
  return length > WIRE_ARRAY ? { cut: v.constructor.name, length } : v;
};

/** One message as the line the helper writes, newline included. */
export function wireLine(o) {
  const debug = o?.type === 'answer' && (o.value?.what === 'debug' || o.value?.what === 'debugCall');
  return `${debug ? JSON.stringify(o, cut) : JSON.stringify(o)}\n`;
}
