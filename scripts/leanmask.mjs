/**
 * `npm run leanmask` (PLAN 19ak-a9b, `src/gpu/displayLean.ts`): which displays a device that cannot build
 * the whole one may ask for. No browser and no GPU, a second to run.
 *
 * A lean display is named by a mask, one bit for each effect it keeps. There are more effects than the 32
 * bits JavaScript's own `|` and `&` work on, so the masks are joined by hand in two halves (`maskOr`), and a
 * bit lost in the joining is an effect missing from the picture with nothing red: the draw is right in
 * every other way. So every gate is joined with every other and read back one bit at a time, on both sides
 * of bit 32. Then the device: only SwiftShader is told its whole display is too big. Any other answer on a
 * real GPU would take the whole display away from a Mac; the other way round ends the GPU process.
 *
 * What it cannot see is the plate asking for the joined mask, which `npm run cartridge -- --live` reads in
 * the running app by turning on an effect the opening look cannot reach.
 */
import { displayGateTests, gateBit, leanCovers, maskHas, maskOr, WHOLE_DISPLAY, wholeDisplayTooBig } from '../src/gpu/displayLean';

let red = 0;
const check = (name, ok, detail) => { if (!ok) red++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} (${detail})`); };

const n = displayGateTests().length;
check('the gates pass bit 32, so the halves are both in use', n > 33, `${n} gates`);

const bits = (m) => Array.from({ length: n }, (_, i) => i).filter((i) => maskHas(m, i)).join();
let wrong = '';
let pairs = 0;
for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
  pairs++;
  const m = maskOr(gateBit(a), gateBit(b));
  const want = [...new Set([a, b])].sort((x, y) => x - y).join();
  if (bits(m) !== want && !wrong) wrong = `${a} with ${b} holds ${bits(m) || 'nothing'}`;
}
check('two gates joined are those two and no other', !wrong, wrong || `${pairs} pairs`);

let uncovered = '';
for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
  const m = maskOr(gateBit(a), gateBit(b));
  for (let c = 0; c < n; c++) if (leanCovers(m, gateBit(c)) !== (c === a || c === b) && !uncovered) uncovered = `${a} with ${b}, asked for ${c}`;
}
check('the joined display covers a draw that needs either, and none that needs another', !uncovered, uncovered || `${pairs * n} draws`);

let all = 0;
for (let i = 0; i < n; i++) all = maskOr(all, gateBit(i));
check('every gate joined one at a time is the whole display', all === WHOLE_DISPLAY, `${all} against ${WHOLE_DISPLAY}`);

const says = (info) => wholeDisplayTooBig({ adapterInfo: info });
const software = ['swiftshader', 'SwiftShader'].map((architecture) => says({ vendor: 'google', architecture }));
const real = [{ vendor: 'apple', architecture: 'metal-3' }, { vendor: 'nvidia', architecture: 'lovelace' }, { vendor: '', architecture: '' }, undefined].map(says);
check('only SwiftShader is told the whole display is too big', software.every(Boolean) && !real.some(Boolean), `SwiftShader ${software.join(', ')}; Apple, NVIDIA, unnamed, no info ${real.join(', ')}`);

console.log(red ? `\n${red} failed` : '\nall ok');
process.exit(red ? 1 : 0);
