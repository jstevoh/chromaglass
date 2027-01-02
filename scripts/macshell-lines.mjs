// The Mac app's reading of its plate helper's output, cut into lines
// (mac/Sources/ChromaGlassShellCore/LineReader.swift, PLAN 13-native-11). Driven through
// `cgshell-probe lines`, part of `npm run macshell`'s core.
//
// On 2027-01-02 the soak's trial drew 75 frames and stood still: one 100 MB line was on the
// pipe, and the app looked through all it had of it again for every 64 KB that came, so no
// later line, a frame's answer among them, was read for minutes. What is promised here:
//   - the same lines come out however the pipe cuts them, empty lines and letters of more
//     than one byte included, and what has no newline yet is kept back;
//   - a long line costs its length, not its square. The control is the loop it replaced, kept
//     in the probe and timed on the same bytes in the same run: a bar in seconds would
//     measure the machine;
//   - the app's own reader is this one (the class compiles only on a Mac, so its source is read).
import { dawnPlateSource } from './dawnPlateSource.mjs';

export function linesCore({ check, probeSays, root }) {
  const said = (...args) => {
    const r = probeSays('lines', ...args);
    if (r.status !== 0) throw new Error(`cgshell-probe lines ${args[0]}: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop());
  };
  const want = ['{"drawn":1}', '', '{"type":"ready","adapter":"é 🎛"}', 'x'];
  const cut = said('cut', `${want.join('\n')}\n{"half":`);
  check('the plate helper\'s output is the same lines however the pipe cuts it, the unfinished one kept back',
    cut.same && cut.sizes > 40 && JSON.stringify(cut.lines) === JSON.stringify(want), `${cut.sizes} sizes of piece, all the same ${cut.same}; ${JSON.stringify(cut.lines)}`);

  const MB = 4, t = said('time', String(MB));
  const whole = (r) => r.lines === 1 && r.bytes === MB << 20;
  check('one long line on the helper\'s pipe is read at the cost of its length, at least ten times faster than the loop before',
    whole(t.reader) && whole(t.before) && t.before.seconds > 10 * t.reader.seconds,
    `${MB} MB in ${t.reader.seconds.toFixed(3)} s; the loop before, same bytes, ${t.before.seconds.toFixed(3)} s`);

  const text = dawnPlateSource(root).replace(/\/\/.*$/gm, '').replace(/\s+/g, '');
  check('the app reads its helper through that reader, and searches no buffer of its own',
    text.includes('varpending=LineReader()') && text.includes('forlineinpending.take(data){') && !text.includes('pending.firstIndex'), 'the class read as one');
}
