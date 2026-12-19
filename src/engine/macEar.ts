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
 * one's. While the worklet says the ear hears the room, or the port has gone
 * quiet (EAR_WORKLET_STALE_S), the page's messages go as before, as the
 * worker's end reads the page's in the same cases.
 *
 * The page's clock is the reading's clock: `toPage` puts the worklet's times
 * on it, as the ten-a-second messages always carried them.
 */
import { EarWorkletReadings } from '../lib/earWorkletReadings';
import { EAR_WORKLET_STALE_S, type EarWorkletMessage } from '../lib/earHop';
import type { EarMsg } from './messages';

export interface MacEar {
  /** The worklet's lent port: read it here (a new one replaces and closes the last, as when the ear restarts). */
  port: (p: MessagePort) => void;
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
 * clock in milliseconds (a check passes its own).
 */
export function makeMacEar(send: (m: EarMsg) => void, now: () => number = () => performance.now()): MacEar {
  let readings = new EarWorkletReadings(null);
  let port: MessagePort | null = null;
  let room = false;
  let bands: EarMsg['bands'] = null;
  let arrivals = 0, sent = 0, held = 0;
  const live = () => !!port && !room && now() / 1000 - readings.arrivedAt <= EAR_WORKLET_STALE_S;
  return {
    port: (p) => {
      port?.close();
      // A fresh reader: a restarted ear is a new context, on a clock of its own.
      readings = new EarWorkletReadings(null);
      room = false;
      port = p;
      p.onmessage = (e: MessageEvent<EarWorkletMessage>) => {
        arrivals++;
        room = !!e.data.room;
        // A room's readings are the page's: the operator's clicks are taken out there, where the gestures are marked.
        if (room) return;
        const t = now();
        readings.receive(e.data, t / 1000, false);
        const r = readings.take();
        // No bands yet: the page has not published once, and an `ear` with none is a silence the helper would hear.
        if (!r || !bands) return;
        sent++;
        // The worklet's reading before the wire's copy, as the page's own `ear` carries its reading (`wireReading` makes the copy).
        send({ type: 'ear', at: t, bands, reading: r });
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
