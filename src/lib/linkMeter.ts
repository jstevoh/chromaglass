/**
 * How good the phone's link to the laptop is, read off the pings it already
 * sends (PLAN 54n-5).
 *
 * What was wrong. On a venue's network nobody on stage could tell a slow link
 * from a slow plate. The remote said "Linked" or it did not, and a link that
 * holds a hand for a third of a second every few seconds says "Linked" the
 * whole time. The only way to learn a room's Wi-Fi was to play on it and
 * guess (docs/venue-wifi.md is the written half of this: what network to
 * bring; this is the half that tells you, at soundcheck, whether the one you
 * are on is good enough).
 *
 * What is measured. The relay clock (lib/relayClock.ts, PLAN 54i-2b) already
 * sends the show server a `clock-ping` every two seconds and reads the
 * `clock-pong` that comes back. This keeps the last LINK_METER_WINDOW of them,
 * a minute's worth, and reads two numbers from them:
 *
 * - the round trip: the median of the answers that came back in time. The
 *   median and not the mean because the question is "what does a hand usually
 *   wait", and one stalled answer in thirty should move the second number,
 *   not this one. Not the minimum either: that is what the clock keeps, on
 *   purpose, and it is the best the link has done, not what it does.
 * - how many were late: an answer that took longer than LINK_LATE_MS, or one
 *   that has not come back at all that long after it was sent.
 *
 * Why "late" and not "lost". The plan's row calls this a loss meter, and loss
 * is what it is there to see, but the link is a WebSocket, which rides TCP,
 * and TCP loses nothing: a packet the radio gave up on is sent again, and
 * everything behind it waits for it. So on this link a lost packet is never
 * seen as a gap, only as an answer that arrives late, with the answers behind
 * it late too. The readout says what the phone can actually see. That waiting
 * is also exactly what an unreliable channel for the continuous controls
 * (the rest of 54n-5's row) would remove, so the share of late answers on a
 * real venue's network is the number that says whether that channel is worth
 * building.
 *
 * Why 200 ms. A Wi-Fi radio resends a frame that was not acknowledged within
 * a few milliseconds, several times, and a round trip that needed that is
 * still tens of milliseconds. Only when the radio gives up does TCP resend,
 * after its own timer, which is never shorter than about a fifth of a second
 * on the systems that publish the figure (Linux's floor is 200 ms). So a
 * round trip over 200 ms is, near enough, one that TCP had to rescue. It is
 * also twice RELAY_RTT_TRUST_MS, the round trip past which the relay clock
 * stops trusting an answer, so it is well clear of an ordinary busy moment.
 * Neither figure has been read on a venue's network yet
 * (docs/plan/needs/54n-4-venue-wifi-mac.md).
 *
 * Why it stays quiet until one answer has come back. A show server from
 * before the relay clock never answers a ping. Counting those as late would
 * print "100% late" on a link that is fine, so until the first answer of this
 * connection the reading is unknown and the remote draws nothing. After one
 * answer, silence counts: a link that has gone dead under an open socket
 * climbs to 100% within the minute.
 *
 * A pure module (no React, no socket, no clock of its own: `now` is passed
 * in) so that `npm run controller` drives this code with made pings and known
 * answers, not a copy of it.
 */

/** Pings kept: a minute at the relay clock's one in two seconds. */
export const LINK_METER_WINDOW = 30;
/** A round trip longer than this (ms), or no answer after it, is a late one. */
export const LINK_LATE_MS = 200;

export interface LinkReading {
  /** Whether any ping of this connection has been answered. Nothing below means anything until it has. */
  known: boolean;
  /** Pings judged: every answered one, and every unanswered one sent more than LINK_LATE_MS ago. */
  pings: number;
  /** Of those, the late ones. */
  late: number;
  /** late / pings, 0 while there are none. */
  lateShare: number;
  /** Median round trip (ms) of the answers that came back in time; NaN when none did. */
  rtt: number;
}

export interface LinkMeter {
  /** A ping left, at `t0` on this page's clock. */
  sent(t0: number): void;
  /** The answer to the ping sent at `t0` arrived at `t2` (same clock). An answer to a ping no longer kept is ignored. */
  answered(t0: number, t2: number): void;
  /** Forget everything: the link closed, and the next one may be another laptop. */
  reset(): void;
  /** The reading at `now` (same clock). */
  read(now: number): LinkReading;
}

/**
 * The meter. Two typed rings of `window` slots, like the relay clock's: a
 * ping's send time and its round trip (NaN until it is answered). A pong
 * carries its ping's `t0` back unchanged (the server echoes the number, and a
 * double survives JSON both ways), so the answer is matched to its slot by
 * that value, newest first: thirty compares, once every two seconds.
 */
export function makeLinkMeter(window = LINK_METER_WINDOW, lateMs = LINK_LATE_MS): LinkMeter {
  const sentAt = new Float64Array(window).fill(NaN);
  const rtts = new Float64Array(window).fill(NaN);
  let next = 0;
  let known = false;
  return {
    sent(t0) {
      if (!Number.isFinite(t0)) return;
      sentAt[next] = t0;
      rtts[next] = NaN;
      next = (next + 1) % window;
    },
    answered(t0, t2) {
      const r = t2 - t0;
      // A clock that went backwards, or a pong that is not ours to read.
      if (!Number.isFinite(r) || r < 0) return;
      for (let k = 1; k <= window; k++) {
        const i = (next - k + window) % window;
        if (sentAt[i] === t0 && Number.isNaN(rtts[i])) {
          rtts[i] = r;
          known = true;
          return;
        }
      }
    },
    reset() {
      sentAt.fill(NaN);
      rtts.fill(NaN);
      next = 0;
      known = false;
    },
    read(now) {
      let pings = 0;
      let late = 0;
      const inTime: number[] = [];
      for (let i = 0; i < window; i++) {
        if (Number.isNaN(sentAt[i])) continue;
        const r = rtts[i];
        if (Number.isNaN(r)) {
          // Still out. It is late once it has been out for longer than the
          // bar; before that it is neither, and is not counted at all, or
          // every reading taken just after a ping would be one short.
          if (now - sentAt[i] > lateMs) { pings++; late++; }
        } else {
          pings++;
          if (r > lateMs) late++;
          else inTime.push(r);
        }
      }
      inTime.sort((a, b) => a - b);
      const mid = inTime.length >> 1;
      const rtt = inTime.length === 0 ? NaN : inTime.length % 2 ? inTime[mid] : (inTime[mid - 1] + inTime[mid]) / 2;
      return { known, pings, late, lateShare: pings ? late / pings : 0, rtt };
    },
  };
}

/**
 * The reading as the remote prints it beside "Linked": "8 ms", "8 ms · 3%
 * late", "100% late" when nothing came back in time, and nothing at all while
 * the reading is unknown. A round trip under a millisecond (the laptop's own
 * browser, a check on loopback) prints "1 ms" rather than "0 ms", which reads
 * as a meter that is not working. A share that is not zero never prints "0%":
 * one late answer in thirty is 3%, and one in a window still filling is more.
 */
export function linkReadingText(reading: LinkReading): string {
  if (!reading.known || reading.pings === 0) return '';
  const ms = Number.isNaN(reading.rtt) ? '' : `${Math.max(1, Math.round(reading.rtt))} ms`;
  const pct = reading.late > 0 ? `${Math.max(1, Math.round(reading.lateShare * 100))}% late` : '';
  return ms && pct ? `${ms} · ${pct}` : ms || pct;
}

/**
 * Whether the reading is one to worry about: any late answer in the minute, or
 * a usual round trip past RELAY_RTT_TRUST_MS (lib/relayClock.ts), which is
 * where a hand stops being laid by its own time and lands as it arrives. The
 * bar is passed in rather than imported so this file stands alone.
 */
export function linkReadingPoor(reading: LinkReading, trustMs: number): boolean {
  return reading.known && (reading.late > 0 || reading.rtt > trustMs);
}

/**
 * The remote's one meter. A page that is the remote holds one link to one
 * laptop (`useRemoteLink` with the controller's role, hooks/useRemoteLink.ts),
 * and the banner that prints the reading is drawn by three screens (Draw,
 * Controls, Songs: components/RemoteChrome.tsx), none of which holds the link.
 * So the link writes here and the banner reads here, and the reading does not
 * have to be handed down through each screen's props to reach one line of
 * text. It is not app state: nothing is saved, nothing draws the plate from
 * it, and a reload starts it empty. A display, a mirror and a TV never write
 * to it.
 */
export const REMOTE_LINK_METER: LinkMeter = makeLinkMeter();
