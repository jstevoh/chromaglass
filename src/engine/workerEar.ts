/**
 * The ear's own port, the engine's end, in its worker (PLAN 50d-5e-6).
 *
 * What was wrong. An engine in a worker heard the sound only as `ear`
 * messages from the page, and the page sent one each time its ear published
 * a reading for the desks: ten times a second (`useAudioAnalyzer`'s
 * EAR_VIEW_MS), each queued behind whatever the page's thread was doing. The
 * page's own plate asks the ear at the top of every frame. So in a worker a
 * kick reached the plate up to a tenth of a second late, and the reading that
 * carried it stood for every frame until the next one came.
 *
 * What this does. The ear's hits are found on the audio thread already (the
 * AudioWorklet, PLAN 54i-3, `lib/earWorklet.ts`), which posts each reading the
 * moment a hit lands and otherwise every 60th of a second. The page lends the
 * worklet one end of a channel and sends this worker the other (the lane's
 * `earPort`), so each reading comes here from the audio thread with no stop on
 * the page's. Here the same arithmetic the page runs on the same messages
 * (`EarWorkletReadings`: the clock offset found from the earliest arrivals,
 * every hit since the last read handed once) turns it into the reading the
 * frame takes at its top; the worker's clock is the page's
 * (`workerGlobals.ts` shifts it), so the stamps are the same.
 *
 * A room's readings (PLAN 50d-5e-6c). When the ear hears the room through a
 * microphone it hears the operator's own clicks on the desk as well, and they
 * are taken out by the gestures' times (`lib/handSounds.ts`), which only the
 * page has. This file used to give a room's readings back to the page for
 * that, so a microphone, the usual source at a live show, was still heard
 * ten times a second. The page now posts each gesture's stamp (the lane's
 * `handMark`), and the marks kept here take the clicks out as the page's do.
 * A mark and its knock race here, by a post from the page's thread and by the
 * audio thread's: the readings judge a room's hit as it arrives and again as
 * the frame takes it (`EarWorkletReadings.publish`), by when the mark is
 * usually in. A page held for longer than that (a long task as the hand
 * lands) lets that one knock through as a kick, as the page's own ear does
 * when its thread is held.
 *
 * What stays the page's. The bands (volume, bass, mid, treble and the rest)
 * are the page's AnalyserNode's, read on the page's frames, and still come as
 * `ear` messages: this lays the port's onsets reading over the last of them.
 * And every reading while the port is quiet (EAR_WORKLET_STALE_S: no worklet,
 * a suspended context, `?earframes`), which is when the page's ear reads on
 * frames.
 */
import { EarWorkletReadings } from '../lib/earWorkletReadings';
import { EAR_WORKLET_STALE_S, type EarWorkletMessage } from '../lib/earHop';
import { HandSounds } from '../lib/handSounds';
import type { AudioData } from '../lib/audioData';
import type { AudioReading } from '../lib/audioFeatures';
import type { EarMsg } from './messages';

/*
  The kicks each way brought, for the checks (`npm run engineworker`, through
  `__cgEarPort` under ?debug): how many, and how old each was when it arrived
  here (arrival on this clock less the time it was heard, both the page's
  clock), the last 256. Counted as they come, by the time the hit was heard,
  so a reading that came twice counts once. Plain numbers in a ring, no
  allocation per message.
*/
const AGES = 256;
class KickTally {
  n = 0;
  private last = NaN;
  private readonly ages = new Float64Array(AGES);
  see(at: number | null, now: number): void {
    if (at === null || at === this.last) return;
    this.last = at;
    this.ages[this.n % AGES] = (now - at) * 1000;
    this.n++;
  }
  report(): { n: number; ages: number[] } { return { n: this.n, ages: Array.from(this.ages.subarray(0, Math.min(this.n, AGES))) }; }
}

/** The worker's end of the ear's port. */
export interface WorkerEar {
  /** The lane's `earPort`: listen on it (a new one replaces and closes the last, as when the ear restarts). */
  port: (p: MessagePort) => void;
  /** The lane's `handMark`: a gesture that makes a sound, at `at` seconds on the page's clock. */
  hand: (at: number) => void;
  /** What the frame asks at its top (`EngineHost.hear`): the page's last bands with the port's reading laid over, or the page's alone. */
  hear: () => AudioData | null;
  /** An `ear` from the page, tallied (the kicks it brought, as `state` reports them beside the port's). */
  page: (m: EarMsg) => void;
  /** For the `?debug` report: whether the port's reading is the one heard, how many readings came on it, and the kicks each way brought. */
  state: () => { live: boolean; room: boolean; arrivals: number; hops: number; port: { n: number; ages: number[] }; page: { n: number; ages: number[] } };
  close: () => void;
}

export function makeWorkerEar(heard: () => AudioData | null): WorkerEar {
  // Kept across ports: a hand that landed as the ear restarted is still in the room.
  const hands = new HandSounds();
  let readings = new EarWorkletReadings(hands);
  let port: MessagePort | null = null;
  let room = false;
  let arrivals = 0;
  const portKicks = new KickTally(), pageKicks = new KickTally();
  let lastH: AudioData | null = null, lastR: AudioReading | null = null, merged: AudioData | null = null;
  const live = () => !!port && performance.now() / 1000 - readings.arrivedAt <= EAR_WORKLET_STALE_S;
  return {
    port: (p) => {
      port?.close();
      // A fresh reader: a restarted ear is a new context, on a clock of its own.
      readings = new EarWorkletReadings(hands);
      lastR = null; merged = null;
      room = false;
      port = p;
      p.onmessage = (e: MessageEvent<EarWorkletMessage>) => {
        arrivals++;
        room = !!e.data.room;
        const now = performance.now() / 1000;
        const own = readings.swallowed.kick;
        readings.receive(e.data, now, room);
        const k = e.data.reading.onsets.kick;
        // The operator's own knock is no kick brought.
        if (k.hit && k.at !== null && readings.swallowed.kick === own) portKicks.see(readings.toPage(k.at), now);
      };
    },
    hand: (at) => hands.mark(at),
    /*
      As the page's own `hear` behaves: the same reading, the same object,
      until something new comes (a reading on the port, or the page's next
      bands), so a second ask in one frame (a render's end, a rebuild) takes
      no hits away from the next, and the frame's own "a reading it had not
      seen" (`fold.ts`) counts only new ones.
    */
    hear: () => {
      const h = heard();
      if (!h || !live()) return h;
      const r = readings.take();
      if (r) lastR = r;
      if (lastR && (r || h !== lastH)) { lastH = h; merged = { ...h, features: lastR }; }
      return merged ?? h;
    },
    page: (m) => {
      const k = m.reading?.onsets.kick;
      if (k?.hit) pageKicks.see(k.at, performance.now() / 1000);
    },
    state: () => ({ live: live(), room, arrivals, hops: readings.hops, port: portKicks.report(), page: pageKicks.report() }),
    close: () => { port?.close(); port = null; },
  };
}
