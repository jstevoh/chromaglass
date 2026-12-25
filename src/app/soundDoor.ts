import { useEffect, type RefObject } from 'react';

/**
 * Where a song is on its road to the ear, for the checks (`?debug`,
 * `window.chromaglassSound`, PLAN 54r-1n-s6).
 *
 * The native Mac app played a song through a three-hour soak while the ear
 * read exactly 0, and the soak's rows held only the two ends: a clock that
 * moved and a level that did not. Between them lie an element that may be
 * muted or in error, a context that may be suspended, a stream whose track may
 * have ended, and the ear's own context. This reads each of them, so the row
 * says which one stopped.
 *
 * `road.peak` is the loudest sample of the last 2048 on the element's own
 * node, before the stream destination: above zero with a silent ear, the loss
 * is downstream of it; zero, the element gave the graph nothing. It is an
 * AnalyserNode hung on that node the first time somebody asks, so a show
 * nobody is debugging has none. That first answer is null, not 0: nothing has
 * passed the node yet, and `npm run secondsong` read a playing song as 0 there.
 * Null too when the node's context has not moved since the last look: a stopped
 * context hands back the samples it stopped on, so a song cut off by one would
 * read as loud as its last moment for the rest of the night. `road.state` says
 * which it was. `road` is null where the element gives its own stream
 * (Chromium), which has no such node.
 *
 * `element.d` is 'endless' for a player that takes the file for a stream with no
 * end, null only while the length is unknown: the soak whose clock ran to
 * 10,864 s on a song of 386 s looks like the first, and JSON writes both as null.
 */
interface SoundDoorDeps {
  musicElRef: RefObject<HTMLAudioElement | null>;
  musicCtxRef: RefObject<{ ctx: AudioContext; src: MediaElementAudioSourceNode; dest: MediaStreamAudioDestinationNode } | null>;
  /** The stream the show's ear is on now. */
  audioStream: MediaStream | null;
}

/** One track as the check reads it: `live`, `ended`, `live muted`; `none` for a stream with no sound. */
const trackWords = (s: MediaStream | null | undefined): string | null => {
  if (!s) return null;
  const t = s.getAudioTracks()[0];
  return t ? `${t.readyState}${t.muted ? ' muted' : ''}${t.enabled ? '' : ' off'}` : 'none';
};
const clock = (ctx: AudioContext) => ({ state: ctx.state as string, t: Math.round(ctx.currentTime * 10) / 10 });

export function useSoundDoor({ musicElRef, musicCtxRef, audioStream }: SoundDoorDeps) {
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('debug')) return;
    let tap: { of: AudioNode; node: AnalyserNode; buf: Float32Array<ArrayBuffer>; at: number } | null = null;
    window.chromaglassSound = () => {
      const el = musicElRef.current, held = musicCtxRef.current;
      let peak: number | null = null;
      if (held) {
        if (tap?.of !== held.src) {
          const node = held.ctx.createAnalyser();
          node.fftSize = 2048;
          held.src.connect(node);
          tap = { of: held.src, node, buf: new Float32Array(2048), at: held.ctx.currentTime };
        } else if (held.ctx.state === 'running' && held.ctx.currentTime > tap.at) {
          tap.at = held.ctx.currentTime;
          tap.node.getFloatTimeDomainData(tap.buf);
          peak = tap.buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        }
      }
      const earContext = (window as unknown as { __earContext?: AudioContext }).__earContext;
      return {
        element: el ? {
          t: el.currentTime, d: Number.isFinite(el.duration) ? el.duration : el.duration === Infinity ? 'endless' : null, paused: el.paused, ended: el.ended,
          muted: el.muted, volume: el.volume, error: el.error?.code ?? null, ready: el.readyState,
        } : null,
        road: held ? { ...clock(held.ctx), track: trackWords(held.dest.stream), peak } : null,
        // The ear hears `stream`; `same` says it is the road's own and not one let go.
        ear: { stream: trackWords(audioStream), same: held && audioStream ? held.dest.stream === audioStream : null, context: earContext ? clock(earContext) : null },
      };
    };
    return () => { delete window.chromaglassSound; if (tap) try { tap.of.disconnect(tap.node); } catch { /* let go with its context */ } };
  }, [musicElRef, musicCtxRef, audioStream]);
}
