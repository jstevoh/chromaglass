/**
 * How far the GPU runs behind the frames' submits: the time from a frame's
 * submit to `queue.onSubmittedWorkDone()` resolving, which is the GPU
 * finishing everything queued up to that frame (PLAN 47p-7c-2n).
 *
 * The governor judged the GPU by its timestamps alone (`gpuTimes.ts`), what
 * each timed pass cost. On the owner's new Mac they said Lava Lamp at 1024²
 * cost 6 to 11 ms a frame on a 120 Hz screen, and the governor's budget was a
 * 60 Hz frame's, so it saw room; the same frames were finishing 47.5 ms
 * after their submit (p50, `npm run framecost`), the GPU 94% busy, a queue
 * five refreshes deep. The lag is the GPU's own word on whether it keeps up,
 * whatever was timed and whatever else shares it (another app, a CI job on
 * the same Mac, passes nobody put a timestamp on).
 *
 * One probe in flight at a time: the next is asked for at the first frame
 * after the last one answered, so a GPU 47 ms behind is read about twenty
 * times a second and one on time about once a frame. The two callbacks are
 * made once, here, so a probe allocates nothing of ours (the promise is the
 * browser's). A device that refuses the call (headless SwiftShader rejects
 * it, 47p-7c-2i) or is lost turns the probe off for good and answers -1 from
 * then on, which zeroes the governor's lag: it judges by the timestamps as before.
 */
export class GpuLag {
  /** The last lag read (ms), 0 until one has landed. */
  private ms = 0;
  /** When the probe in flight was asked for (ms, `performance.now()`), -1 with none in flight. */
  private sentAt = -1;
  private off = false;
  private readonly done = () => { this.ms = performance.now() - this.sentAt; this.sentAt = -1; };
  private readonly lost = () => { this.off = true; this.ms = 0; this.sentAt = -1; };

  /** Called once a frame after its submits: asks for a reading if none is in flight, and answers the latest (ms), -1 once the device cannot say. */
  probe(queue: GPUQueue | null | undefined): number {
    if (this.off) return -1;
    if (queue && this.sentAt < 0) {
      this.sentAt = performance.now();
      queue.onSubmittedWorkDone().then(this.done, this.lost);
    }
    return this.ms;
  }
}
