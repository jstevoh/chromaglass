/**
 * The ear on the Mac app's helper, sixty times a second (PLAN 13-native-6b-15).
 *
 * What was wrong. In a web worker the engine hears the ear on a port of its
 * own (`workerEar.ts`, PLAN 50d-5e-6): the AudioWorklet posts each reading the
 * moment a hit lands and otherwise every 60th of a second, straight to the
 * worker. A port cannot cross the Mac app's lane, which is one JSON line at a
 * time through the web view's script message handler (`macWire.ts`), so on
 * the helper the engine heard the sound only as the page's `ear` messages:
 * ten a second (`useAudioAnalyzer`'s EAR_VIEW_MS), each queued behind the
 * page's thread. A kick reached the helper's plate up to a tenth of a second
 * late, and the reading that carried it stood for six frames.
 *
 * What this does. The page takes the port the worker would have had and
 * reads it here, on the page, with the same arithmetic the worker's end runs
 * (`EarWorkletReadings`: the clock offset from the earliest arrivals, every
 * hit since the last take handed once), and sends each new reading on as an
 * `ear` line, with the page's last bands under it. So the helper hears what a
 * worker hears, sixty a second and on every hit, and the only thing between
 * the audio thread and the helper is this page's queue for one message and
 * the lane's hops (timed by `npm run enginehop`, 6b-2).
 *
 * The page's own ten-a-second `ear` stops while this one is live: two streams
 * of readings would hand the helper each hit twice, once in each, and the
 * frame's onset folds would see the slower copy's reading after the faster
 * one's. While the port has gone quiet (EAR_WORKLET_STALE_S) the page's
 * messages go as before, as the worker's end reads the page's then.
 *
 * A room's readings go this way too (PLAN 50d-5e-6c), with the operator's own
 * clicks taken out by the page's marks (`handSounds`), which are on this very
 * page. Until then a microphone was the one source still heard ten times a
 * second. What the worker's end has and this one cannot: a reading goes on the
 * wire the moment it arrives, so a knock whose event the page has not handled
 * yet is not judged a second time at a frame's take. The page's thread runs
 * both, and an input event is ahead of a port's message in its queue, so the
 * mark is there unless the knock beat the event to the page altogether.
 *
 * The page's clock is the reading's clock: `toPage` puts the worklet's times
 * on it, as the ten-a-second messages always carried them.
 *
 * How old the sound is (PLAN 54i-13a). With the System audio tap as the
 * source, the port comes with the tap's heard clock (`tapClock.ts`): for the
 * context time a reading ends at, the wall time the Mac heard that sample.
 * The line then carries it as `heard`, put on the page's clock the way `at`
 * is (wall less the page's time origin), so the helper, which already puts
 * `at` on its own clock for the ear's hop, can put `heard` there too and
 * print how long the sound took from the tap to its plate. Only the newest
 * message's `t` is asked: `take()` hands the newest reading with the hits
 * since folded in, so the newest window is the one the line stands for. With
 * no clock, or a `t` the clock holds no packet for, the line goes without
 * `heard`, as every line did before.
 */
import { EarWorkletReadings } from '../lib/earWorkletReadings';
import { EAR_WORKLET_STALE_S, type EarWorkletMessage } from '../lib/earHop';
import { handSounds, type HandSounds } from '../lib/handSounds';
import type { EarMsg } from './messages';
import type { HeardClock } from '../lib/tapClock';

export interface MacEar {
  /** The worklet's lent port: read it here (a new one replaces and closes the last, as when the ear restarts); `heard` is the tap's clock when the source is the System audio tap. */
  port: (p: MessagePort, heard?: HeardClock) => void;
  /** The page's own `ear`: keeps its bands, and says whether it should still go to the helper (true while the port is not live). */
  page: (m: EarMsg) => boolean;
  /** For the checks: whether the port is the one heard, readings in, `ear` lines out, the page's messages held back. */
  state: () => { live: boolean; room: boolean; arrivals: number; sent: number; held: number };
  close: () => void;
}

/**
 * `send` takes each reading as `usePlateInbox`'s `ear` carries it (the page's
 * bands, the reading on the page's clock), for the caller to put on the wire
 * as it puts the page's own (`plateWorker`'s `send`); `now` is the page's
 * clock in milliseconds (a check passes its own, and its own `hands`), `origin` the wall time that
 * clock started at (performance.timeOrigin), which puts a wall stamp on it.
 */
export function makeMacEar(send: (m: EarMsg) => void, now: () => number = () => performance.now(), origin: () => number = () => performance.timeOrigin, hands: HandSounds = handSounds): MacEar {
  let readings = new EarWorkletReadings(hands);
  let port: MessagePort | null = null;
  let room = false;
  let bands: EarMsg['bands'] = null;
  let arrivals = 0, sent = 0, held = 0;
  const live = () => !!port && now() / 1000 - readings.arrivedAt <= EAR_WORKLET_STALE_S;
  return {
    port: (p, heard) => {
      port?.close();
      // A fresh reader: a restarted ear is a new context, on a clock of its own.
      readings = new EarWorkletReadings(hands);
      room = false;
      port = p;
      p.onmessage = (e: MessageEvent<EarWorkletMessage>) => {
        arrivals++;
        room = !!e.data.room;
        const t = now();
        readings.receive(e.data, t / 1000, room);
        const r = readings.take();
        // No bands yet: the page has not published once, and an `ear` with none is a silence the helper would hear.
        if (!r || !bands) return;
        sent++;
        // The worklet's reading before the wire's copy, as the page's own `ear` carries its reading (`wireReading` makes the copy).
        const wall = heard?.heardAt(e.data.t);
        const line: EarMsg = { type: 'ear', at: t, bands, reading: r };
        if (typeof wall === 'number') line.heard = wall - origin();
        send(line);
      };
    },
    page: (m) => {
      bands = m.bands;
      if (!live()) return true;
      held++;
      return false;
    },
    state: () => ({ live: live(), room, arrivals, sent, held }),
    close: () => { port?.close(); port = null; },
  };
}
