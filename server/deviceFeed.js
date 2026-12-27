/**
 * The `feed` message of docs/link.md, made from one of the page's `lights`
 * reports (PLAN 61c-1, for add-ons; 61a-3 sends the same one to gadgets).
 *
 * Made out of `feedMessages`, which is what OSC out sends, and not beside it:
 * the contract says a gadget and a VJ app at the same show read the same
 * plate, one number for one, and two sums of the plate's colour would sooner
 * or later be two colours. Pure, so a check reads what a socket would.
 *
 * `t` is the show server's own clock. `motion` is null until the page says how
 * the liquid moves (61a-3), which the contract allows for.
 */
import { SOUND_OUT, feedMessages } from './osc.js';

const r4 = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : 0);
const PRE = '/chromaglass/out/';

export function feedOf(report, t = performance.now()) {
  const at = new Map(feedMessages(report).map(([address, [value]]) => [address.slice(PRE.length), r4(value)]));
  const some = (head, names) => Object.fromEntries(names.map((k) => [k, at.get(`${head}/${k}`) ?? 0]));
  const layers = [], bands = [];
  for (let n = 1; at.has(`layer/${n}/red`); n++) layers.push(some(`layer/${n}`, ['red', 'green', 'blue', 'fill']));
  for (let n = 1; at.has(`band/${n}`); n++) bands.push(at.get(`band/${n}`));
  const m = report?.motion;
  return {
    type: 'feed', t: Math.max(0, Math.round(t)), layers,
    colour: some('colour', ['red', 'green', 'blue', 'hue', 'brightness']), master: at.get('master') ?? 0,
    sound: at.has('sound/level') ? some('sound', SOUND_OUT) : null, bands, bpm: at.get('bpm') ?? 0,
    motion: m && typeof m === 'object' ? { speed: r4(m.speed), turning: r4(m.turning), driftX: r4(m.driftX), driftY: r4(m.driftY) } : null,
  };
}
