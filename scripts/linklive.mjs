// A stand-in for Ableton Live on a real network: the session `npm run link` plays
// against the show server's Link peer, moved here unchanged (from scripts/link.mjs)
// so that `npm run macshell` can play the same session against the peer inside the
// native Mac app's helper (PLAN 54n-9). One stand-in, so the two checks cannot drift
// into two readings of the protocol.

import { LINK_GROUP, LINK_PORT, decodeMeasure, encodeDiscovery, encodeEndpoint, encodeEntries, encodeMeasure, encodeStartStop, encodeTimeline } from '../server/abletonLink.js';

export const key = (s) => s.charCodeAt(0) << 24 | s.charCodeAt(1) << 16 | s.charCodeAt(2) << 8 | s.charCodeAt(3);
// Link carries a tempo as whole microseconds a beat, so 140 bpm comes back as
// 140.00002: tempos are compared to a thousandth of a bpm, not exactly.
export const usPerBeat = (bpm) => Math.round(60e6 / bpm);
export const i64 = (n) => { const b = Buffer.alloc(8); b.writeBigInt64BE(BigInt(Math.round(n))); return b; };

/**
 * A stand-in for Live: a session of its own, announced four times a second,
 * pings answered, a tempo it can change the way Link's library changes one
 * (the beat runs on; the beat origin moves past the old one so peers adopt it).
 */
export function makeLive({ clock, ghostOffset, send, address, port, bpm }) {
  const ident = Buffer.from('LIVEsess', 'latin1');
  const ghost = () => clock() + ghostOffset;
  // Written out here rather than taken from `beatsAt`, so the peer's reading
  // of a timeline is checked against the protocol's and not against itself.
  // A session some way in: beat 16 fell 21.25 beats ago.
  const beatOf = (tl, g) => tl.beatOrigin + (g - tl.timeOrigin) / tl.microsPerBeat;
  let timeline = { microsPerBeat: usPerBeat(bpm), beatOrigin: 16, timeOrigin: ghost() - 21.25 * usPerBeat(bpm) };
  const state = () => [
    [key('tmln'), encodeTimeline(timeline)],
    [key('sess'), ident],
    [key('stst'), encodeStartStop({ playing: true, beats: 0, timestamp: 1 })],
    [key('mep4'), encodeEndpoint(address, port)],
  ];
  return {
    ident,
    beat: () => beatOf(timeline, ghost()),
    bpm: () => 60e6 / timeline.microsPerBeat,
    alive: () => send(encodeDiscovery(1, ident, state()), LINK_PORT, LINK_GROUP),
    bye: () => send(encodeDiscovery(3, ident, []), LINK_PORT, LINK_GROUP),
    setTempo(next) {
      const g = ghost();
      const b = beatOf(timeline, g);
      const beatOrigin = Math.max(b, timeline.beatOrigin + 1);
      const microsPerBeat = usPerBeat(next);
      timeline = { microsPerBeat, beatOrigin, timeOrigin: g + (beatOrigin - b) * microsPerBeat };
    },
    receive(buf, from) {
      const m = decodeMeasure(buf);
      if (m?.type === 1) {
        const pong = encodeEntries([[key('sess'), ident], [key('__gt'), i64(ghost())]]);
        send(encodeMeasure(2, Buffer.concat([pong, m.payload])), from.port, from.address);
      }
    },
  };
}
