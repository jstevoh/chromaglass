/**
 * Add-ons at the show server (PLAN 61c-1): what they are sent, and the guard
 * they go through.
 *
 * An add-on is a stranger's script running in the laptop's own page, walled
 * off there (src/addons/). It could have moved the dials from there too. It
 * goes through here instead because the guard is here: the same one a gadget
 * on the network meets (deviceGuard.js), with the same dials, paces and hands,
 * and the performer's own hand winning. A second set of rules in the page would
 * be a second way in.
 *
 * So to the guard an add-on is a gadget that may play. Its id carries a dash,
 * which a gadget's never does (devices.js), so neither can be taken for the
 * other. There is no key and no pairing: only the laptop's page can speak for
 * one, and it only does while the performer has it on. Nothing is kept: after a
 * restart, or a page that went away, none is on.
 *
 *   page → here   addon-on {addon}      it is on, and may be heard
 *                 addon-say {addon,say} one message it sent, as its text
 *                 addon-off {addon}     it is over
 *   here → page   addon-in {addon,ok}   whether it may be, with why not
 *                 addon-answer {addon,answer}
 *                 addon-feed {feed}, addon-beat {beat}    for all of that page's
 *                 addon-out {addon,reason,words}          ended from here
 *
 * With none on, nothing here is sent and nothing is worked out.
 */
import { feedOf } from './deviceFeed.js';

/**
 * The rule the add-ons' worker is served with, and it alone: load nothing, call
 * nothing. `wasm-unsafe-eval` lets it run the WebAssembly it is handed. The
 * browser holds the worker to this whatever the code in it does, and the worker
 * will not start without it (src/addons/addonWorker.ts).
 */
export const ADDON_CSP = "default-src 'none'; script-src 'wasm-unsafe-eval'";
export const addonHeaders = (path) => (/[\\/]addonWorker-[\w-]+\.js$/.test(path) ? { 'Content-Security-Policy': ADDON_CSP } : {});

const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** How many a page may have on. The page's own count is the same (ADDONS_MAX, src/addons/limits.ts); this is for a page that is not ours. */
const MOST = 4;

/**
 * `guard` is the device guard, `send` puts an object on a page's socket,
 * `allowed` says whether this licence has add-ons, `joining` is called before
 * one is let in and `left` when the last has gone (what the guard knows of the
 * dials is only as old as the last listener, remote-server.js).
 */
export function createAddons({ guard, send, allowed, joining, left }) {
  /** page's socket → the names it has on */
  const pages = new Map();
  let beats = 0;
  const idOf = (name) => `addon-${name}`;
  const count = () => [...pages.values()].reduce((n, on) => n + on.size, 0);
  const drop = (socket, name) => {
    const on = pages.get(socket);
    if (!on?.delete(name)) return false;
    if (!on.size) pages.delete(socket);
    // What it held is let go of and its glides stop where they are. Its pace is kept, so off and on again is not a new second.
    guard.stop(idOf(name));
    if (!count()) left();
    return true;
  };

  const desk = {
    'addon-on'(socket, name) {
      const no = (reason, words) => send(socket, { type: 'addon-in', addon: name, ok: false, reason, words });
      if (!allowed()) return no('licence', 'add-ons need ChromaGlass Home or Pro');
      // The same name from a second page would be one gadget with two bodies.
      if ([...pages.values()].some((on) => on.has(name))) return no('twice', 'it is running already');
      if ((pages.get(socket)?.size ?? 0) >= MOST) return no('many', `${MOST} add-ons are running already`);
      joining();
      if (!pages.has(socket)) pages.set(socket, new Set());
      pages.get(socket).add(name);
      console.log(`  add-on ${name} on (${count()} now)`);
      send(socket, { type: 'addon-in', addon: name, ok: true });
      send(socket, { type: 'request-state' });
    },
    'addon-say'(socket, name, { say }) {
      if (!pages.get(socket)?.has(name)) return;
      const id = idOf(name);
      if (!guard.counted(id)) {
        drop(socket, name);
        send(socket, { type: 'addon-out', addon: name, reason: 'flood' });
        return;
      }
      send(socket, { type: 'addon-answer', addon: name, answer: guard.hear({ id, mode: 'play' }, typeof say === 'string' ? say : '') });
    },
    'addon-off'(socket, name) { if (drop(socket, name)) console.log(`  add-on ${name} off (${count()} now)`); },
  };

  return {
    count,
    /** True when it was one of these. `socket` is null when it did not come from the laptop's page: known for what it is, and dropped. */
    hear(socket, message) {
      if (!Object.hasOwn(desk, message.type)) return false;
      if (socket && typeof message.addon === 'string' && NAME.test(message.addon)) desk[message.type](socket, message.addon, message);
      return true;
    },
    /** One `lights` report from a page: its own add-ons read it, as the contract's feed. */
    report(socket, lights) { if (pages.has(socket)) send(socket, { type: 'addon-feed', feed: feedOf(lights) }); },
    /** The plate pressed on a beat. */
    beat(socket) { if (pages.has(socket)) send(socket, { type: 'addon-beat', beat: { type: 'beat', t: Math.round(performance.now()), n: ++beats } }); },
    /** The page's link has gone. */
    gone(socket) { for (const name of [...(pages.get(socket) ?? [])]) drop(socket, name); },
    /** All of them, from here: the switch, or a licence that no longer has them. */
    end(reason) {
      for (const [socket, on] of [...pages]) for (const name of [...on]) { drop(socket, name); send(socket, { type: 'addon-out', addon: name, reason }); }
    },
  };
}
