/**
 * The page's hold on a song render whose plate is in a worker (PLAN
 * 50d-5c-2, 50d-5e-3b).
 *
 * What was wrong. A song render takes the plate through `VisualizerRender`
 * (`sim/frameTypes.ts`): `begin`, a `step` a frame, `settle`, `end`. The
 * engine writes that object into a box the handle reads, which is only an
 * object the renderer can call while the engine is on the renderer's thread.
 * Behind `?engine=worker` there was nothing to hand out, so the worker
 * plate's `render()` answered null and Render Song and the loop render said
 * the plate was not up, on a plate that was drawing.
 *
 * What this is. The same five calls, each posted as a `render` message
 * (`engine/messages.ts`, `RenderAct`) with an id, and each answer matched to
 * its call by that id: `renderBegun` for `begin`, a `renderFrame` for a
 * `step`, `done` for `settle` and `end`. The engine's side is
 * `engine/renderLane.ts`. Three things are this side's to get right.
 *
 *   - The seed. The renderer sets the show's seed on this thread before it
 *     calls `begin` (`setShowSeed`), and the look is laid from it. The worker
 *     has its own copy of that module, so `begin` reads this thread's seed
 *     and sends it with the message. The renderer's calls are unchanged.
 *   - The frame. The worker makes the VideoFrame in the task that drew it
 *     and transfers it with the answer, so the page's encoder gets the
 *     worker's frame itself, not a copy of its pixels: a 4K frame is 33 MB
 *     as bytes, and a song is thousands of them.
 *   - The sound. A frame's reading goes across as an `ear` does
 *     (`wireEar`): the bands as numbers and the onsets' reading without its
 *     spectrum, which nothing on the engine's side reads.
 *
 * Answers are matched by id and by nothing else. A reply can only be late,
 * not out of order (one worker, one lane), but the digest's ask and a
 * frame's answer are in flight together during a checked render, and
 * matching by "the oldest call waiting" would hand one the other's answer.
 * A call the engine refuses comes back as an error on its id and rejects
 * here, which is the throw the renderer gets from the plate on one thread.
 * A call made when no worker is open rejects at once, and the calls still
 * waiting when the plate closes are rejected then: the page's post drops or
 * holds a message for a worker that is not there, and a render that waited
 * on its answer would wait for good, with the song's encoder open.
 *
 * There is no give-up timer. The crash report's asks give up after two
 * seconds because a report is worth nothing late (`plateWorker.ts`); a
 * frame at 4K on a slow GPU can honestly take longer than that, and a
 * render that drops a frame is a wrong film.
 *
 * The hold is one object for the life of the page's plate, with the calls as
 * its own properties: the app compares holds by identity to tell whose
 * render is running, and the film's render spreads one to lay its own
 * `begin` over it (`app/useSongRendering.ts`).
 *
 * Proven by `npm run renderwire`, which runs this against the engine's lane
 * in two realms that share no module, with a structured clone between them.
 */
import { showSeed } from '../lib/rng';
import { wireEar, type AnswerValue, type RenderAct, type WireReading } from '../engine/messages';
import type { ToWorker, FromWorker } from '../engine/workerLane';
import type { VisualizerRender, FrameDigest } from '../sim/frameTypes';

type Answer = Extract<FromWorker, { type: 'answer' }>;

export interface WorkerRender {
  /** The hold the handle's `render()` hands out. */
  hold: VisualizerRender;
  /** An `answer` from the worker: true when it was one of this hold's, so the plate's own asks never see it. */
  answer: (m: Answer) => boolean;
  /** The plate closed: every call still waiting is rejected. */
  closed: () => void;
}

/**
 * `post` is the plate's (it holds a message while the worker starts);
 * `nextId` hands out ids from the plate's one counter, so a render's ids
 * never meet an ask's; `open` says whether a worker is there to answer.
 */
export function makeWorkerRender(
  post: (m: ToWorker, transfer?: Transferable[]) => void,
  nextId: () => number,
  open: () => boolean,
): WorkerRender {
  const pending = new Map<number, { resolve: (v: AnswerValue) => void; reject: (err: Error) => void }>();

  const waitFor = (send: (id: number) => void): Promise<AnswerValue> => new Promise((resolve, reject) => {
    if (!open()) { reject(new Error('the plate is not up, so there is nothing to render')); return; }
    const id = nextId();
    pending.set(id, { resolve, reject });
    send(id);
  });
  const act = (render: RenderAct) => waitFor((id) => post({ type: 'render', id, render }));
  /** The answer a call is owed, or a throw that names what came instead. */
  const expect = <W extends AnswerValue['what']>(v: AnswerValue, what: W): Extract<AnswerValue, { what: W }> => {
    if (v.what !== what) throw new Error(`the engine answered a render's ${what} with ${v.what}`);
    return v as Extract<AnswerValue, { what: W }>;
  };

  const hold: VisualizerRender = {
    begin: async (o) => {
      const v = expect(await act({ act: 'begin', ...o, seed: showSeed() }), 'renderBegun');
      return { grid: v.grid, lookId: v.lookId, stepRate: v.stepRate };
    },
    step: async (audio, timestampUs, durationUs) => {
      const heard = audio ? wireEar({ type: 'ear', at: 0, bands: audio, reading: (audio.features ?? null) as WireReading | null }) : null;
      const v = expect(await act({ act: 'step', timestampUs, durationUs, bands: heard?.bands ?? null, reading: heard?.reading ?? null }), 'renderFrame');
      if (v.picture.kind !== 'bitmap') throw new Error(`a render's frame came as ${v.picture.kind}, not the frame itself`);
      return v.picture.bitmap as VideoFrame;
    },
    digest: async (): Promise<FrameDigest | null> =>
      expect(await waitFor((id) => post({ type: 'ask', id, ask: { what: 'digest' } })), 'digest').digest,
    settle: async () => { expect(await act({ act: 'settle' }), 'done'); },
    /*
      Not awaited, as on one thread: the renderer calls `end` from a
      `finally` and goes on. The lane runs it after whatever is still
      running, so an `end` behind a `begin` that has not answered still
      gives the plate back. Its answer, or its error, has nobody waiting; a
      closed plate has nothing to give back.
    */
    end: () => { act({ act: 'end' }).catch(() => {}); },
  };

  return {
    hold,
    answer: (m) => {
      const mine = pending.get(m.id);
      if (!mine) return false;
      pending.delete(m.id);
      if (m.value) mine.resolve(m.value);
      else mine.reject(new Error(m.error ?? 'the engine answered a render call with nothing'));
      return true;
    },
    closed: () => {
      const waiting = [...pending.values()];
      pending.clear();
      for (const w of waiting) w.reject(new Error('the plate closed during the render'));
    },
  };
}
