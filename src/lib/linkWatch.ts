/**
 * When the phone's link to the laptop is dead, though nobody has said so
 * (PLAN 54n-4b, the iPad on a USB-C cable).
 *
 * What was wrong. A cable pulled out, or a Wi-Fi left behind, sends nothing. A
 * WebSocket on top of it stays "open" until the operating system gives up on
 * the packets it never got an answer to, which is minutes, and all that time
 * the remote said "Linked" and every hand went into a socket nobody was at the
 * other end of. The remote does come back by itself once it knows, so the whole
 * of the wait was finding out.
 *
 * What is watched. The remote already sends a `clock-ping` every two seconds
 * (eight quick ones first) and the show server answers each at once. A link is
 * dead when LINK_DEAD_PINGS of them in a row have gone out with nothing at all
 * heard since the first, and that first one is over LINK_DEAD_MS old. So a
 * dead link is known in six to eight seconds.
 *
 * Why both numbers. Time alone would call a sleeping page dead: an iPad put
 * behind another app stops this page's timers, and the first thing it sees when
 * it wakes is a ping that is minutes old, with the answer still waiting to be
 * read. Counting pings is safe against that, because a page that was not
 * running sent none. The count alone would call a stutter dead during the
 * opening burst, when three pings are three quarters of a second. Anything
 * heard clears it, not only the answers: a message that arrived came over the
 * link, whatever it said.
 *
 * Only a server that has answered a ping is judged. One from before the relay
 * clock never answers, and would otherwise be hung up on every six seconds for
 * ever. The answer is remembered from one connection to the next, because the
 * page only ever talks to the server that served it: a cable that comes back
 * and goes again before the first answer would otherwise leave a connection
 * nobody judges, which is the fault this file is here for.
 *
 * A pure module (no React, no socket, no clock of its own: `now` is passed in),
 * so `npm run controller` measures the rule on made pings.
 */

/** Pings in a row with nothing heard. */
export const LINK_DEAD_PINGS = 3;
/** And how old the first of them must be, milliseconds. Longer than a bad moment on a venue's Wi-Fi. */
export const LINK_DEAD_MS = 5000;

export interface LinkWatch {
  /** A new connection: the count starts over, what is known of the server stays. */
  opened(): void;
  /** A ping went out. */
  sent(now: number): void;
  /** Something arrived. `answer` when it was the answer to a ping. */
  heard(answer?: boolean): void;
  /** The page woke or was put away: pings from before say nothing about the link. */
  woke(): void;
  dead(now: number): boolean;
}

export function createLinkWatch(): LinkWatch {
  let answers = false;
  let unheard = 0;
  let first = 0;
  return {
    opened() { unheard = 0; },
    sent(now) {
      if (unheard === 0) first = now;
      unheard++;
    },
    heard(answer = false) {
      if (answer) answers = true;
      unheard = 0;
    },
    woke() { unheard = 0; },
    dead(now) { return answers && unheard >= LINK_DEAD_PINGS && now - first > LINK_DEAD_MS; },
  };
}
