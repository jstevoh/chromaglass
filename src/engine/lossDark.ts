/**
 * How long the plate is dark after a lost device, and where that time went
 * (PLAN 54r-4b, 54r-3).
 *
 * The recovery used to log one line, "a new device", at the moment the device
 * was up and its pipelines built. Nothing had been drawn by then, so the log
 * of a real loss said the show came back and not when the room saw it. The
 * plan's promise is a dark of a second, and with nobody timing it the promise
 * could be neither kept nor broken.
 *
 * The clock runs from the loss to the first frame of the new device that the
 * GPU has *finished*, not the first one asked for: a frame's commands are
 * handed over in a millisecond or two, and on a device that has compiled
 * nothing yet the GPU can sit on them for seconds. `onSubmittedWorkDone` is
 * the only word from the other side, so the end is that.
 *
 * Between the two it is cut at the points where a different thing is waited
 * on, because each has its own cure:
 *
 * - `wait`: the tries' backoff and the asks that were refused, up to the ask
 *   that was answered. A driver still resetting; nothing here can shorten it.
 * - `device`: the ask that was answered, adapter and device.
 * - `pipelines`: the opening's pipelines built ahead (gpu/prepare.ts). Warm,
 *   the browser's shader cache should answer most of them.
 * - `frame`: the solver, its fields laid from the ring, the first step and
 *   the first picture, until the GPU has done it.
 *
 * A device lost again before it drew is the same dark carrying on, not a new
 * one: the room has seen nothing since the first loss. So a second loss keeps
 * the first one's start and is counted in `losses`.
 *
 * Plain numbers in, plain numbers out, no GPU and no clock of its own, so
 * `npm run lossdark` can hold the arithmetic in node.
 */
export interface LossDark {
  /** When the plate went dark (−1: it is not dark). */
  lostAt: number;
  /** When the ask now in hand was made, when it was answered, and when its pipelines were built (−1: not yet). */
  askedAt: number;
  deviceAt: number;
  readyAt: number;
  /** Devices lost in this dark. */
  losses: number;
  /** The last dark, once it ended. */
  last: DarkReading | null;
}

/** One dark, in milliseconds: `ms` in all, and the four parts that add up to it. */
export interface DarkReading { ms: number; wait: number; device: number; pipelines: number; frame: number; losses: number }

export function makeLossDark(): LossDark {
  return { lostAt: -1, askedAt: -1, deviceAt: -1, readyAt: -1, losses: 0, last: null };
}

/** A device was lost. */
export function darkLost(d: LossDark, now: number): void {
  if (d.lostAt < 0) { d.lostAt = now; d.losses = 0; }
  d.losses++;
  d.askedAt = d.deviceAt = d.readyAt = -1;
}

/** A device is asked for. Only the ask that is answered counts, so each one starts its parts again. */
export function darkAsked(d: LossDark, now: number): void {
  if (d.lostAt < 0) return;
  d.askedAt = now;
  d.deviceAt = d.readyAt = -1;
}

/** The ask was answered with a device. */
export function darkDevice(d: LossDark, now: number): void { if (d.lostAt >= 0) d.deviceAt = now; }

/** Its opening pipelines are built, and the show is laid on it. */
export function darkReady(d: LossDark, now: number): void { if (d.lostAt >= 0) d.readyAt = now; }

/**
 * The GPU finished a frame with the plate in it. The reading if that ended a
 * dark, else null. A dark that never reached `darkReady` cannot be ended by a
 * frame: the one that finished was the lost device's own, reported late.
 */
export function darkDrawn(d: LossDark, now: number): DarkReading | null {
  if (d.lostAt < 0 || d.readyAt < 0) return null;
  const r: DarkReading = {
    ms: now - d.lostAt,
    wait: d.askedAt - d.lostAt,
    device: d.deviceAt - d.askedAt,
    pipelines: d.readyAt - d.deviceAt,
    frame: now - d.readyAt,
    losses: d.losses,
  };
  d.lostAt = d.askedAt = d.deviceAt = d.readyAt = -1;
  d.last = r;
  return r;
}

const s = (ms: number) => `${(ms / 1000).toFixed(ms < 9950 ? 2 : 1)} s`;

/** The log's line for one dark. */
export function darkLine(r: DarkReading): string {
  return `the plate was dark for ${s(r.ms)}: ${s(r.wait)} waiting to ask, ${s(r.device)} for the device, ${s(r.pipelines)} for its pipelines, ${s(r.frame)} to the first picture${r.losses > 1 ? ` (${r.losses} devices lost on the way)` : ''}`;
}
