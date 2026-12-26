import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_FRAME_BYTES,
  relayInfo,
  remoteSocketUrl,
  showKeyFromUrl,
  type RemoteMessage,
  type RemoteState,
} from '../lib/remoteProtocol';
import { putGuests } from '../lib/guests';
import {
  RELAY_PING_BURST,
  RELAY_PING_BURST_MS,
  RELAY_PING_MS,
  makeRelayClock,
  stampHand,
  type RelayClock,
} from '../lib/relayClock';
import { REMOTE_LINK_METER } from '../lib/linkMeter';
import { createLinkWatch } from '../lib/linkWatch';
import { loadId } from '../lib/crashLog';

/**
 * 'denied' means the relay is there but this page's show key is wrong or missing.
 * 'locked' means this address gave three wrong keys and the relay is refusing it
 * for a few minutes (PLAN 14m); the link tries again by itself when that is over.
 */
export type RemoteStatus = 'connecting' | 'connected' | 'offline' | 'denied' | 'locked';

interface UseRemoteLinkOptions {
  /** `tv` is a TV at home playing the plate as video (PLAN 12-tv, components/TvDisplay.tsx); it takes the show key, as a mirror does. */
  role: 'display' | 'controller' | 'mirror' | 'tv' | 'guest';
  /** Called for every message addressed to this role. */
  onMessage?: (message: RemoteMessage) => void;
  /** Display only: called for binary frames (`CGPC` DAW bridge audio). */
  onBinary?: (data: ArrayBuffer) => void;
  /**
   * Display only: the current state, sent on connect, on request, and whenever
   * it changes. Controllers pass nothing. Prefer `buildState` + `listening` so
   * nothing is built or stringified while no peer is listening.
   */
  state?: RemoteState;
  /**
   * Display only: whether any peer that reads `state` is currently connected.
   * When false, `buildState` and `JSON.stringify` are skipped entirely (PLAN 46p).
   */
  listening?: boolean;
  /**
   * Display only: lazily builds the full snapshot (`full = true`) or an
   * incremental delta (`full = false`), returning null when nothing changed.
   */
  buildState?: (full: boolean) => RemoteMessage | null;
  /**
   * Skip connecting entirely. The display sets this when no relay is expected
   * (a Firebase-hosted page, say) so the app behaves exactly as it always has.
   */
  enabled?: boolean;
  /**
   * A TV only (PLAN 12-tv-2): the key it kept from pairing, used when the URL
   * carries none; and, with no key at all, ask the relay to pair by four
   * digits instead of being turned away. The key the relay then hands over
   * is used from that moment, reconnects included.
   */
  keptKey?: string | null;
  pair?: boolean;
}

/** Reconnect backoff, milliseconds. */
const RETRY_MIN = 500;
const RETRY_MAX = 8000;
/**
 * A remote's own ceiling, and how long it lets one try hang. The remote is in a
 * performer's hands and its laptop is in the same room, so when a cable or a
 * Wi-Fi comes back the wait must not be the backoff's (at 8 s the hand waited
 * up to 8 s more for a link that was already there). And a try made while the
 * cable was out has nobody to refuse it: the browser holds it for a minute or
 * more before giving up, with the link long back, so it is dropped and made
 * again (PLAN 54n-4b).
 *
 * Six seconds is for a laptop in the room. A remote on a `wss:` socket came through
 * the tunnel, where a name, a TLS handshake and a phone's own network can take
 * that long on a bad night and still arrive, and dropping it at six would keep
 * a slow phone from ever linking. No cable is pulled there, so it is given 20.
 */
const REMOTE_RETRY_MAX = 2000;
const REMOTE_CONNECT_MS = 6000;
const REMOTE_CONNECT_FAR_MS = 20_000;
/** How often a display with no relay in sight looks again for one. */
const PROBE_INTERVAL = 30000;

/**
 * One end of the phone-remote link.
 *
 * Reconnects on its own with backoff — a laptop lid closing or a phone
 * sleeping shouldn't need anyone to reload anything — and stays completely
 * silent when there's no relay to talk to.
 */
export function useRemoteLink({ role, onMessage, onBinary, state, listening = true, buildState, enabled = true, keptKey = null, pair = false }: UseRemoteLinkOptions) {
  const [status, setStatus] = useState<RemoteStatus>(enabled ? 'connecting' : 'offline');
  const socketRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(RETRY_MIN);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closedRef = useRef(false);
  const lockedRef = useRef(false);
  // Has a relay ever answered this page? Then one that stops answering is coming back.
  const seenRef = useRef(false);
  // The show key: from the URL a phone or display was given, or — on the
  // machine the server runs on — from the relay itself.
  const keyRef = useRef<string | null>(showKeyFromUrl() ?? keptKey);
  const pairRef = useRef(pair);
  pairRef.current = pair;

  // Handlers and state are read through refs so a re-render never tears the
  // socket down and reconnects.
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const onBinaryRef = useRef(onBinary);
  onBinaryRef.current = onBinary;
  const stateRef = useRef(state);
  stateRef.current = state;
  const listeningRef = useRef(listening);
  listeningRef.current = listening;
  const buildStateRef = useRef(buildState);
  buildStateRef.current = buildState;
  const snapshotTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryFnRef = useRef<() => void>(() => {});
  const retry = useCallback(() => { retryFnRef.current(); }, []);
  /*
    The show server's clock (lib/relayClock.ts, PLAN 54i-2b). A display and a
    phone both ping it, so a hand stamped on the phone and mapped on the
    display meet on one clock. A mirror, a TV and the assistant draw nothing
    from a hand's stamp and do not ping.
  */
  const clockRef = useRef<RelayClock | null>(null);
  if (clockRef.current === null) clockRef.current = makeRelayClock();
  const clock = clockRef.current;
  const pingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = useCallback((message: RemoteMessage, at?: number) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      // A phone's hand carries when it began, on the relay's clock, once that
      // clock is known; the display lays it Input Delay after that, so Wi-Fi's
      // wobble on the way is no longer in the lag (PLAN 54i-2b). Stamped here,
      // at the one door every hand goes out of, rather than in each of the
      // remote's handlers; a touch handler passes the event's `timeStamp` as
      // `at` (PLAN 54i-2g) so a phone slow to run its handler does not add that
      // lateness to the light. `stampHand` ignores an `at` that is not > 0 and
      // <= now, falling back to now.
      const raw = JSON.stringify(stampHand(message, role, clock, performance.now(), at));
      // The relay closes a socket that sends more than MAX_FRAME_BYTES (PLAN 14m),
      // so a message that large is dropped here and the link kept: losing one
      // oversized patch is better than every phone losing the laptop while it
      // reconnects. A string's UTF-8 is at most three bytes a character, so the
      // encoder runs only for a message that could be over.
      if (raw.length * 3 > MAX_FRAME_BYTES && new TextEncoder().encode(raw).length > MAX_FRAME_BYTES) {
        console.warn(`Not sent to the show server: a ${message.type} message over ${MAX_FRAME_BYTES >> 10} KB`);
        return;
      }
      socket.send(raw);
    }
  }, [clock, role]);

  useEffect(() => {
    if (!enabled) {
      setStatus('offline');
      return;
    }
    closedRef.current = false;
    lockedRef.current = false;

    const connect = () => {
      if (closedRef.current) return;
      // The display is on every page load, relay or not — a Firebase-hosted
      // page has nothing to talk to. Probe before opening a socket, since a
      // refused handshake is a console error nothing can suppress. A phone
      // was pointed here deliberately, so it connects straight away.
      // A guest comes from a card with its key in the address, as a phone does.
      if (role !== 'controller' && role !== 'guest') {
        void relayInfo().then((info) => {
          if (closedRef.current) return;
          if (info) {
            seenRef.current = true;
            // The display takes its own key (PLAN 14m), asked for again on every
            // connect since the server makes a new one each launch; a mirror on
            // the laptop takes the show key, as a phone does.
            const key = role === 'display' ? info.displayKey : info.key;
            if (key) keyRef.current = key;
            // The relay gives the display key only to the laptop at its own
            // name (localhost). The laptop's page opened at its Wi-Fi address
            // is told no key, and a display hello with none can only be
            // refused, so it stays off the relay and looks again later, as a
            // page with no relay does. (It used to say hello anyway, and
            // every try was a wrong key against the room's address.)
            if (role === 'display' && !keyRef.current) {
              setStatus('offline');
              timerRef.current = setTimeout(connect, PROBE_INTERVAL);
              return;
            }
            openSocket();
          } else if (seenRef.current) {
            // The relay was here and is gone: the show server restarting, or the
            // Mac app relaunching it. Look again on the short backoff, not the
            // half-minute probe for a page that never had one: `npm run showkey`
            // restarts the server under a linked phone and laptop, and on the
            // probe interval the laptop came back after the phone had given up
            // (a change on the laptop had not reached the phone in 25 s).
            scheduleRetry();
          } else {
            setStatus('offline');
            timerRef.current = setTimeout(connect, PROBE_INTERVAL);
          }
        });
        return;
      }
      openSocket();
    };

    const retryMax = role === 'controller' ? REMOTE_RETRY_MAX : RETRY_MAX;
    const watch = createLinkWatch();
    /** Ping now rather than in its turn, on the socket that is open; set by `onopen`. */
    let pingNow = () => {};

    const openSocket = () => {
      if (closedRef.current) return;
      let socket: WebSocket;
      try {
        socket = new WebSocket(remoteSocketUrl(role));
        socket.binaryType = 'arraybuffer';
      } catch {
        scheduleRetry();
        return;
      }
      socketRef.current = socket;
      const connectTimer = role !== 'controller' ? null : setTimeout(() => {
        if (socketRef.current === socket && socket.readyState === WebSocket.CONNECTING) hangUp();
      }, socket.url.startsWith('wss:') ? REMOTE_CONNECT_FAR_MS : REMOTE_CONNECT_MS);

      socket.onopen = () => {
        if (connectTimer) clearTimeout(connectTimer);
        watch.opened();
        retryRef.current = RETRY_MIN;
        setStatus('connected');
        const key = keyRef.current ?? undefined;
        socket.send(JSON.stringify({
          type: 'hello',
          role,
          key,
          pair: !key && pairRef.current ? true : undefined,
          deltas: role === 'controller' ? true : undefined,
          // The crash log's name for this page load, not a second one drawn here: it is
          // already different on every load, a seeded one included, which is all the
          // relay needs to know a page that came back from another phone.
          page: role === 'controller' ? loadId : undefined,
        } satisfies RemoteMessage));
        if (role === 'display' && stateRef.current) {
          socket.send(JSON.stringify({ type: 'state', state: stateRef.current } satisfies RemoteMessage));
        }
        // A burst to know the clock within two seconds, then one ping every
        // two to follow its drift. A server from before the relay clock never
        // answers, and every hand then lands as it arrives, as before.
        clock.reset();
        if (role === 'controller') REMOTE_LINK_METER.reset();
        if (role === 'display' || role === 'controller') {
          let sent = 0;
          const ping = () => {
            pingTimer.current = null;
            if (socketRef.current !== socket || socket.readyState !== WebSocket.OPEN) return;
            const t0 = performance.now();
            // Nothing heard for several pings: the cable is out or the Wi-Fi is
            // gone, and the socket will not say so for minutes (lib/linkWatch.ts).
            if (role === 'controller' && watch.dead(t0)) { hangUp(); return; }
            watch.sent(t0);
            socket.send(JSON.stringify({ type: 'clock-ping', t0 } satisfies RemoteMessage));
            // The phone's link meter counts the same pings (lib/linkMeter.ts, PLAN 54n-5).
            if (role === 'controller' && !document.hidden) REMOTE_LINK_METER.sent(t0);
            sent++;
            pingTimer.current = setTimeout(ping, sent < RELAY_PING_BURST ? RELAY_PING_BURST_MS : RELAY_PING_MS);
          };
          pingNow = () => {
            if (pingTimer.current) clearTimeout(pingTimer.current);
            ping();
          };
          ping();
        }
      };

      socket.onmessage = (event) => {
        watch.heard();
        if (event.data instanceof ArrayBuffer) {
          onBinaryRef.current?.(event.data);
          return;
        }
        let message: RemoteMessage;
        try {
          message = JSON.parse(String(event.data));
        } catch {
          return;   // a malformed frame is not worth tearing the link down for
        }
        if (message.type === 'denied') {
          if (message.reason === 'locked') {
            // Locked out for a few minutes: knocking sooner is refused unread and
            // only keeps the lock, so wait it out and try once more. The socket's
            // close is ignored (lockedRef) so its retry does not come early.
            lockedRef.current = true;
            setStatus('locked');
            timerRef.current = setTimeout(() => {
              lockedRef.current = false;
              connect();
            }, Math.max(RETRY_MAX, message.retryMs ?? 5 * 60_000));
            return;
          }
          // Wrong key: no point retrying with the same one. A TV's page
          // hears why too: pairing has more reasons than a wrong key.
          closedRef.current = true;
          setStatus('denied');
          if (role === 'tv' || role === 'guest') onMessageRef.current?.(message);
          return;
        }
        if (message.type === 'clock-pong') {
          const t2 = performance.now();
          watch.heard(true);
          clock.sample(message.t0, message.t1, t2);
          if (role === 'controller') REMOTE_LINK_METER.answered(message.t0, t2);
          return;
        }
        if (message.type === 'tv-key') keyRef.current = message.key;
        if (message.type === 'request-state' && role === 'display') {
          if (snapshotTimer.current) {
            clearTimeout(snapshotTimer.current);
            snapshotTimer.current = null;
          }
          if (buildStateRef.current) {
            const msg = buildStateRef.current(true);
            if (msg) send(msg);
          } else if (stateRef.current) {
            socket.send(JSON.stringify({ type: 'state', state: stateRef.current } satisfies RemoteMessage));
          }
          return;
        }
        // Who is playing as a guest goes to the one small store the desk's and
        // the phone's Guests rows read (lib/guests.ts), with this link's own
        // door back, so no component between here and there carries it.
        if (message.type === 'guests') { putGuests(message, send); return; }
        onMessageRef.current?.(message);
      };

      const lost = () => {
        if (connectTimer) clearTimeout(connectTimer);
        pingNow = () => {};
        socketRef.current = null;
        if (role === 'display' || role === 'controller') putGuests(null);
        if (pingTimer.current) { clearTimeout(pingTimer.current); pingTimer.current = null; }
        clock.reset();
        if (closedRef.current || lockedRef.current) return;   // refused, locked out, or torn down on purpose: keep that status
        scheduleRetry();
      };
      socket.onclose = lost;
      /**
       * Give this socket up without waiting for its close, which on a dead link
       * only comes when the operating system stops trying.
       */
      const hangUp = () => {
        socket.onclose = null;
        socket.onmessage = null;
        socket.onopen = null;
        socket.close();
        lost();
      };

      // An error is always followed by a close; let that path do the retrying.
      socket.onerror = () => {};
    };

    const scheduleRetry = () => {
      if (closedRef.current) return;
      setStatus(role === 'controller' ? 'offline' : 'connecting');
      timerRef.current = setTimeout(connect, retryRef.current);
      retryRef.current = Math.min(retryMax, retryRef.current * 2);
    };

    retryFnRef.current = () => {
      if (!enabled) return;
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      closedRef.current = false;
      lockedRef.current = false;
      retryRef.current = RETRY_MIN;
      const sock = socketRef.current;
      if (sock) {
        socketRef.current = null;
        sock.onclose = null;
        sock.close();
      }
      setStatus('connecting');
      connect();
    };

    connect();

    /*
      A phone that is locked, or put behind another app, stops this page's
      timers with a ping still out, and the answer is read when the page wakes:
      a round trip of however long the phone slept, which is the phone's nap
      and not the network's. Left in, every wake would print a late answer for
      a minute. So the meter starts its minute over whenever the page is hidden
      or shown, and counts no ping sent while it is hidden (PLAN 54n-5).
    */
    const onVisibility = () => {
      if (role !== 'controller') return;
      REMOTE_LINK_METER.reset();
      watch.woke();
      if (!document.hidden) lookAgain();
    };
    /**
     * The device says a network came up, or the page is back in front: find out
     * now instead of when the timer comes round. Only a remote that is waiting
     * between tries is moved on; one refused or locked out stays so. `online` is
     * used as a nudge and never believed the other way: an iPad on a cable with
     * its Wi-Fi off may well call itself offline.
     */
    const lookAgain = () => {
      if (closedRef.current || lockedRef.current) return;
      if (socketRef.current) { pingNow(); return; }
      if (!timerRef.current) return;
      clearTimeout(timerRef.current);
      timerRef.current = null;
      retryRef.current = RETRY_MIN;
      connect();
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (role === 'controller') window.addEventListener('online', lookAgain);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', lookAgain);
      closedRef.current = true;
      if (role === 'display' || role === 'controller') putGuests(null);
      retryFnRef.current = () => {};
      if (timerRef.current) clearTimeout(timerRef.current);
      if (pingTimer.current) { clearTimeout(pingTimer.current); pingTimer.current = null; }
      clock.reset();
      if (snapshotTimer.current) {
        clearTimeout(snapshotTimer.current);
        snapshotTimer.current = null;
      }
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, [enabled, role]);

  // Display: push a fresh snapshot or delta whenever the show changes while a
  // peer is listening — coalesced at 80 ms so a slider being dragged on a
  // phone doesn't come back as a snapshot per tick. When no peer is connected,
  // nothing is built or stringified (PLAN 46p).
  useEffect(() => {
    if (!listening && snapshotTimer.current) {
      clearTimeout(snapshotTimer.current);
      snapshotTimer.current = null;
    }
  }, [listening]);

  const notifyStateChanged = useCallback((immediate = false) => {
    if (role !== 'display' || !listeningRef.current || socketRef.current?.readyState !== WebSocket.OPEN) return;
    if (immediate) {
      if (snapshotTimer.current) {
        clearTimeout(snapshotTimer.current);
        snapshotTimer.current = null;
      }
      const msg = buildStateRef.current
        ? buildStateRef.current(false)
        : (stateRef.current ? ({ type: 'state', state: stateRef.current } satisfies RemoteMessage) : null);
      if (msg) send(msg);
      return;
    }
    if (snapshotTimer.current) return;   // one is already scheduled; it builds/diffs when it fires
    snapshotTimer.current = setTimeout(() => {
      snapshotTimer.current = null;
      if (!listeningRef.current || socketRef.current?.readyState !== WebSocket.OPEN) return;
      const msg = buildStateRef.current
        ? buildStateRef.current(false)
        : (stateRef.current ? ({ type: 'state', state: stateRef.current } satisfies RemoteMessage) : null);
      if (msg) send(msg);
    }, 80);
  }, [role, send]);

  useEffect(() => {
    if (role !== 'display' || !state) return;
    notifyStateChanged();
  }, [role, state, notifyStateChanged]);

  return { status, send, retry, notifyStateChanged, clock };
}
