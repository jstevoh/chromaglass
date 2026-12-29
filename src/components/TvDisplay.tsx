import { useCallback, useEffect, useRef, useState } from 'react';
import { useRemoteLink } from '../hooks/useRemoteLink';
import { useWakeLock } from '../hooks/useWakeLock';
import { showKeyFromUrl, type RemoteMessage, type TvSignal } from '../lib/remoteProtocol';
import { forgetTvKey, keepTvKey, keptTvKey } from '../lib/tvKey';
import type { TvLook } from '../lib/tvLooks';
import { TV_FILMS, tvFilmUrl } from '../lib/tvFilms';
import { NIGHT_MAX, NIGHT_STEP, nightReadout } from '../lib/nightLamp';
import { nowPlayingFromSearch, parseTvNowPlaying, type TvNowPlaying } from '../lib/tvNowPlaying';
import TvRemote from './TvRemote';
import { at } from '../lib/basePath';

/**
 * A TV at home (PLAN 12-tv, route 2): the laptop's plate, played as video.
 *
 * Opened at `/tv?key=…` on the laptop's show server, from a TV's browser or
 * the TV app's WebView (the Android TV shell, 12-tv's second PR), or a phone
 * or tablet propped up as a second screen, which is this page's phone
 * version: the same page, the picture fitted to whichever way the screen is
 * held. It runs no visualizer and asks for no GPU: the laptop sends what it
 * drew (lib/tvFeed.ts says why), and this page answers the offer, shows the
 * track and nothing else. So it works on a box whose GPU could never run the
 * solver, and on a plain http address, where WebGPU would not start but a
 * peer connection does.
 *
 * When there is no show (the laptop's page is closed, or reloading), the TV
 * is never a blank screen: it plays the channel's films of the plate, the
 * six 1920s records whole (lib/tvFilms.ts, PLAN 12-tv-2f), one after another,
 * from the site's address for them, and goes live by itself when the show
 * comes back (the relay says `tv-show`). They were the press clips, served by
 * the laptop, until the owner asked for better and longer ones (2026-11-14);
 * the films now come from the internet, so a TV with no internet skips each
 * and, when all have failed, shows the brand's logo on black rather than a
 * film that never starts. Playing them with the laptop switched off
 * altogether is 12-tv's sign-in item (the TV then talks to the site).
 *
 * The logo (the same file as the Android TV app's loading screen,
 * public/brand/chromaglass-logo-512.png) heads the four digits of pairing
 * and the line at the bottom, and stands in for the films when none plays.
 *
 * What it says, in a line at the bottom that fades after a few seconds: that
 * it is live, that the show is off, or why it was turned away (a wrong key,
 * three TVs already, or a copy without Home or Pro). No pointer and no
 * controls on the picture: a TV is driven by a remote with no cursor. The
 * remote picks the look the Mac plays (PLAN 12-tv-remote, TvRemote.tsx says
 * which keys); the phone remote still drives everything else. F or a tap
 * asks for full screen, and so does the first OK in a TV's own browser.
 *
 * With no key at all (the Android TV app opening a Mac for the first time, or
 * `/tv` typed bare), it asks the relay to pair (PLAN 12-tv-2): four digits fill
 * the screen over the films, the laptop shows the same four with Allow, and
 * the key the relay then hands over is kept (lib/tvKey.ts) for next time.
 */

/** The brand's mark, as the TV app's loading screen shows it. */
export const TV_LOGO = at('/brand/chromaglass-logo-512.png');
/**
 * How long the TV waits for a connection once the show says it is here, before
 * it starts over: an offer lost, or ICE that found no road. Ten seconds is
 * many times a home network's handshake (about 100 ms on the check's loopback).
 * Once connected it waits for the first frame as long as that takes.
 */
export const TV_CONNECT_MS = 10_000;
/** The jitter buffer the TV asks for, in ms: a frame or so of slack on Wi-Fi, without the half second a default player holds. */
export const TV_JITTER_MS = 50;

type TvState = 'looking' | 'live' | 'films' | 'tier' | 'full' | 'denied' | 'locked' | 'lost' | 'pairing' | 'refused' | 'busy' | 'again';
/** The refusals pairing explains itself, which the link's bare `denied` must not write over. */
const PAIR_SAYS: ReadonlySet<TvState> = new Set(['pairing', 'refused', 'busy', 'again']);
/** How long a TV turned away because four others were asking waits before asking again. */
export const TV_BUSY_MS = 30_000;

const SAYS: Record<TvState, string> = {
  looking: 'Looking for the show…',
  live: 'Live from the show',
  films: 'The show is off: playing films until it starts',
  tier: 'Playing on a TV needs ChromaGlass Home or Pro on the computer running the show',
  full: 'Three TVs are already showing this show',
  denied: 'This address has the wrong show key: copy the TV address again from the computer running the show',
  locked: 'Too many wrong keys from this network: trying again in a few minutes',
  lost: 'The picture did not arrive: starting over',
  pairing: 'Waiting for the computer running the show to allow this TV',
  refused: 'The computer running the show said no to this TV',
  busy: 'Too many TVs are asking to join at once: asking again in a moment',
  again: 'Asking the show again…',
};

/**
 * Start again without the key that failed: a reload, with the URL's key taken
 * off when it was a TV's own (the Android app puts the kept one there), so
 * the fresh page asks to pair. A show key in the URL is the person's, left as it is.
 */
function startOver() {
  const url = new URL(window.location.href);
  if (/^tv-/.test(url.searchParams.get('key') ?? '')) url.searchParams.delete('key');
  window.location.replace(url.toString());
}

export default function TvDisplay() {
  const [state, setState] = useState<TvState>('looking');
  const [says, setSays] = useState(true);
  const [film, setFilm] = useState(0);
  /** Films that failed one after another; at TV_FILMS.length there is no internet, and the logo stands in. */
  const [filmFailed, setFilmFailed] = useState(0);
  const [code, setCode] = useState<string | null>(null);
  const [looks, setLooks] = useState<{ presets: TvLook[]; active: string | null }>({ presets: [], active: null });
  // A URL's key wins; else the one kept from pairing; else this TV pairs.
  const [kept] = useState(() => (showKeyFromUrl() ? null : keptTvKey()));
  const liveRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const sendRef = useRef<(m: RemoteMessage) => void>(() => {});
  const stuckRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useWakeLock(true);

  const hangUp = useCallback(() => {
    if (stuckRef.current) { clearTimeout(stuckRef.current); stuckRef.current = null; }
    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) { pc.ontrack = null; pc.onicecandidate = null; pc.onconnectionstatechange = null; try { pc.close(); } catch { /* closed */ } }
    if (liveRef.current) liveRef.current.srcObject = null;
  }, []);

  /*
    The picture did not come: a TV left waiting forever on a black screen
    would be the worst thing it could do. Starting over is a reload: a fresh
    hello is what makes the relay hand the display a new join, and a TV page
    holds nothing a reload would lose.
  */
  const armStuck = useCallback(() => {
    if (stuckRef.current) clearTimeout(stuckRef.current);
    stuckRef.current = setTimeout(() => {
      setState('lost');
      setTimeout(() => window.location.reload(), 2000);
    }, TV_CONNECT_MS);
  }, []);

  const onOffer = useCallback(async (sdp: string) => {
    hangUp();
    const pc = new RTCPeerConnection({ iceServers: [] });
    pcRef.current = pc;
    armStuck();
    pc.onicecandidate = (e) => sendRef.current({ type: 'tv-signal', signal: { kind: 'ice', candidate: e.candidate ? e.candidate.toJSON() : null } });
    pc.ontrack = (e) => {
      // Ask for a short jitter buffer: Chrome's own holds more than a sofa needs.
      try { (e.receiver as RTCRtpReceiver & { jitterBufferTarget?: number }).jitterBufferTarget = TV_JITTER_MS; } catch { /* the browser's own */ }
      const v = liveRef.current;
      if (!v) return;
      v.srcObject = e.streams[0] ?? new MediaStream([e.track]);
      void v.play().catch(() => { /* muted autoplay is allowed; a refusal waits for a press */ });
    };
    pc.onconnectionstatechange = () => {
      if (pcRef.current !== pc) return;
      // Connected is not stuck: a plate drawing slowly sends its first frame
      // late, and the films stay up until it comes (measured: the real app on
      // a software GPU, a frame every few seconds, restarted this page every
      // ten seconds while it timed only the frame).
      if (pc.connectionState === 'connected' && stuckRef.current) { clearTimeout(stuckRef.current); stuckRef.current = null; }
      if (pc.connectionState === 'failed') { hangUp(); setState('lost'); setTimeout(() => window.location.reload(), 2000); }
    };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (pcRef.current !== pc) return;
      sendRef.current({ type: 'tv-signal', signal: { kind: 'answer', sdp: pc.localDescription?.sdp ?? answer.sdp ?? '' } });
    } catch {
      hangUp();
      setState('lost');
    }
  }, [hangUp, armStuck]);

  const onSignal = useCallback((s: TvSignal) => {
    if (s.kind === 'offer') void onOffer(s.sdp);
    else if (s.kind === 'ice') void pcRef.current?.addIceCandidate(s.candidate ?? undefined).catch(() => { /* stale */ });
    else if (s.kind === 'refused') { hangUp(); setState(s.reason); }
  }, [onOffer, hangUp]);

  const link = useRemoteLink({
    role: 'tv',
    keptKey: kept,
    pair: true,
    onMessage: (m) => {
      if (m.type === 'tv-code') {
        setCode(m.code);
        setState('pairing');
      } else if (m.type === 'tv-key') {
        keepTvKey(m.key);
        setCode(null);
        setState('looking');
      } else if (m.type === 'denied' && m.reason === 'unpaired') {
        // The Mac forgot this TV (or it is another Mac): pair again.
        forgetTvKey();
        setState('again');
        setTimeout(startOver, 1500);
      } else if (m.type === 'denied' && m.reason === 'expired') {
        setCode(null);
        setState('again');
        setTimeout(startOver, 1500);
      } else if (m.type === 'denied' && m.reason === 'busy') {
        setState('busy');
        setTimeout(startOver, TV_BUSY_MS);
      } else if (m.type === 'denied' && m.reason === 'refused') {
        setCode(null);
        setState('refused');
      } else if (m.type === 'tv-show') {
        if (m.here) { setState((s) => (s === 'live' ? s : 'looking')); armStuck(); }
        else { hangUp(); setState('films'); }
      } else if (m.type === 'tv-signal') {
        onSignal(m.signal);
      } else if (m.type === 'tv-looks') {
        setLooks({ presets: Array.isArray(m.presets) ? m.presets : [], active: m.active ?? null });
      }
    },
  });
  sendRef.current = link.send;
  useEffect(() => {
    if (link.status === 'denied') { hangUp(); setState((s) => (PAIR_SAYS.has(s) ? s : 'denied')); }
    else if (link.status === 'locked') { hangUp(); setState('locked'); }
    // No relay here at all (the site itself, or the laptop gone): films.
    else if (link.status === 'offline' || link.status === 'connecting') { hangUp(); setState((s) => (s === 'looking' || s === 'live' ? 'films' : s)); }
  }, [link.status, hangUp]);
  useEffect(() => hangUp, [hangUp]);

  // Live once a frame has been drawn, not when the track arrived: the films
  // stay up until there is a picture to cut to.
  useEffect(() => {
    const v = liveRef.current;
    if (!v) return;
    const onFrame = () => {
      if (!pcRef.current || !v.videoWidth) return;
      if (stuckRef.current) { clearTimeout(stuckRef.current); stuckRef.current = null; }
      setState('live');
    };
    v.addEventListener('playing', onFrame);
    v.addEventListener('resize', onFrame);
    return () => { v.removeEventListener('playing', onFrame); v.removeEventListener('resize', onFrame); };
  }, []);

  // The line at the bottom: up for six seconds after each change, then gone.
  // A refusal stays, since it is the only thing on the screen worth reading.
  useEffect(() => {
    setSays(true);
    if (state !== 'live' && state !== 'films') return;   // pairing's line stays too
    const t = setTimeout(() => setSays(false), 6000);
    return () => clearTimeout(t);
  }, [state]);

  const fullScreen = useCallback(() => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => { /* the TV app is full screen already */ });
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'f' || e.key === 'F') fullScreen(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [fullScreen]);
  // OK in a TV's own browser goes full screen first, as it did before the
  // remote picked looks; in the TV app (full screen already) it is Random at once.
  const fullScreenFirst = useCallback(() => {
    if (window.ChromaglassTv || document.fullscreenElement || !document.documentElement.requestFullscreen) return false;
    fullScreen();
    return true;
  }, [fullScreen]);
  const pickLook = useCallback((presetId: string) => link.send({ type: 'tv-pick', presetId }), [link]);

  // Idle Ember silence breathing on Google TV / `/tv`: when a live WebRTC plate settles
  // into dark silence (an LP side ended or playlist paused) for >= 4.5 s, crossfade a dim,
  // ultra-slow warm tube ember glow over `#000` black instead of leaving a dead black screen,
  // and snap back to the live picture the moment luminance rises again.
  const [idleEmber, setIdleEmber] = useState(false);
  useEffect(() => {
    if (state !== 'live') {
      setIdleEmber(false);
      return;
    }
    const probe = document.createElement('canvas');
    probe.width = 16;
    probe.height = 9;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) return;

    let darkMs = 0;
    const timer = setInterval(() => {
      const v = liveRef.current;
      if (!v || v.readyState < 2 || !v.videoWidth) {
        darkMs = 0;
        setIdleEmber(false);
        return;
      }
      try {
        pctx.drawImage(v, 0, 0, 16, 9);
        const data = pctx.getImageData(0, 0, 16, 9).data;
        let lumaSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          lumaSum += data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
        }
        const meanLuma = lumaSum / ((data.length / 4) * 255);
        if (meanLuma < 0.03) {
          darkMs = Math.min(30_000, darkMs + 500);
          if (darkMs >= 4500) setIdleEmber(true);
        } else if (meanLuma >= 0.05) {
          darkMs = 0;
          setIdleEmber(false);
        }
      } catch {
        /* video frame not readable */
      }
    }, 500);
    return () => clearInterval(timer);
  }, [state]);

  // Night Lamp warm gel & grey glass on `/tv` (shares `nightLamp.ts` with the desk & Lamp CG-L1):
  // pressing N cycles Off -> 0.5 -> 1.0 (2200 K · 33%) -> 1.5 -> 2.0 (1650 K · 11%).
  const [night, setNight] = useState<number>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('night');
      const raw = q ?? localStorage.getItem('chromaglass:tv-night:v1');
      const v = raw === null ? 0 : Number(raw);
      return Number.isFinite(v) ? Math.max(0, Math.min(NIGHT_MAX, v)) : 0;
    } catch { return 0; }
  });
  const [nightNote, setNightNote] = useState<string | null>(null);
  const [nowPlaying, setNowPlaying] = useState<TvNowPlaying | null>(() => nowPlayingFromSearch(window.location.search));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'n' && e.key !== 'N')) return;
      setNight((prev) => {
        const next = prev >= NIGHT_MAX - 0.05 ? 0 : Math.round((prev + 0.5) * 10) / 10;
        try { localStorage.setItem('chromaglass:tv-night:v1', String(next)); } catch { /* ignore */ }
        setNightNote(`Night: ${nightReadout(next)}`);
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => setNightNote(null), 2600);
        return next;
      });
    };
    const onMessage = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== 'object') return;
      const d = e.data as Record<string, unknown>;
      if (d.type === 'cg-now-playing') {
        setNowPlaying(parseTvNowPlaying(d.nowPlaying ?? d));
      } else if (d.type === 'cg-night' && typeof d.night === 'number' && Number.isFinite(d.night)) {
        const next = Math.max(0, Math.min(NIGHT_MAX, d.night));
        setNight(next);
        try { localStorage.setItem('chromaglass:tv-night:v1', String(next)); } catch { /* ignore */ }
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const live = state === 'live';
  const films = !live;
  const showEmber = (live && idleEmber) || (films && filmFailed >= TV_FILMS.length);
  const nightDark = night > 0 ? Math.min(0.84, 1 - NIGHT_STEP ** night) : 0;
  const nightWarm = night > 0 ? Math.min(0.46, night * 0.22) : 0;
  const accentColor = nowPlaying?.palette?.[0] || '#f5c162';
  return (
    <div
      className="fixed inset-0 bg-black select-none overflow-hidden"
      data-testid="tv-page"
      data-state={state}
      onClick={fullScreen}
    >
      <style>{`
        @keyframes cgTvEmberBreath {
          0%   { opacity: 0.72; transform: scale(1.00) translate3d(-1.2%, -0.7%, 0); }
          50%  { opacity: 1.00; transform: scale(1.04) translate3d(1.0%, 0.6%, 0); }
          100% { opacity: 0.80; transform: scale(1.01) translate3d(-0.4%, 0.9%, 0); }
        }
      `}</style>
      <video
        ref={liveRef}
        data-testid="tv-live"
        className="absolute inset-0 h-full w-full object-contain"
        style={{ opacity: live ? 1 : 0 }}
        muted
        autoPlay
        playsInline
      />
      <div
        data-testid="tv-ember"
        data-active={showEmber ? 'true' : 'false'}
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: showEmber ? 1 : 0,
          transition: showEmber ? 'opacity 2800ms ease' : 'opacity 320ms ease-out',
          background: 'radial-gradient(42% 36% at 50% 54%, rgba(235, 92, 18, 0.28), rgba(120, 26, 5, 0.13) 48%, rgba(0, 0, 0, 0) 82%)',
          animation: showEmber ? 'cgTvEmberBreath 7.2s ease-in-out infinite alternate' : 'none',
        }}
      />
      {films && filmFailed >= TV_FILMS.length && (
        <img src={TV_LOGO} alt="ChromaGlass" data-testid="tv-logo" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[28vh] h-[28vh]" />
      )}
      {films && filmFailed < TV_FILMS.length && (
        <video
          key={film}
          data-testid="tv-film"
          className="absolute inset-0 h-full w-full object-contain"
          src={tvFilmUrl(TV_FILMS[film % TV_FILMS.length])}
          muted
          autoPlay
          playsInline
          onPlaying={() => setFilmFailed(0)}
          onEnded={() => setFilm((f) => f + 1)}
          onError={() => { setFilmFailed((n) => n + 1); setFilm((f) => f + 1); }}
        />
      )}
      <div
        data-testid="tv-night-gel"
        data-night={night.toFixed(1)}
        className="pointer-events-none absolute inset-0 transition-[opacity,background] duration-300"
        style={{
          opacity: night > 0 ? 1 : 0,
          background: night > 0
            ? `linear-gradient(rgba(180, 75, 10, ${nightWarm.toFixed(3)}), rgba(120, 40, 5, ${nightWarm.toFixed(3)})), rgba(0, 0, 0, ${nightDark.toFixed(3)})`
            : 'transparent',
        }}
      />
      {nowPlaying && nowPlaying.playing && (
        <div
          data-testid="tv-now-playing"
          className="pointer-events-none absolute left-[4vw] bottom-[10vh] flex max-w-[66vw] items-center gap-4 rounded-2xl bg-black/75 px-5 py-3.5 text-white backdrop-blur-md"
          style={{ border: `1px solid ${accentColor}55` }}
        >
          {nowPlaying.artworkUrl && (
            <img src={nowPlaying.artworkUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover shadow-lg" />
          )}
          <div className="min-w-0">
            <span
              className="mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest"
              style={{ background: `${accentColor}26`, color: accentColor, border: `1px solid ${accentColor}55` }}
            >
              {nowPlaying.source}
            </span>
            <div className="truncate font-semibold leading-tight" style={{ fontSize: 'clamp(18px, 2vw, 30px)' }}>
              {nowPlaying.title}
            </div>
            {(nowPlaying.artist || nowPlaying.album) && (
              <div className="truncate text-white/75" style={{ fontSize: 'clamp(13px, 1.3vw, 20px)' }}>
                {[nowPlaying.artist, nowPlaying.album].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        </div>
      )}
      {nightNote && (
        <div
          data-testid="tv-night-note"
          className="pointer-events-none absolute top-[4vh] right-[4vw] rounded-full border border-amber-300/35 bg-black/75 px-4 py-1.5 text-sm font-medium text-amber-200 backdrop-blur-md"
        >
          {nightNote}
        </div>
      )}
      {state === 'pairing' && code && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white text-center px-[6vw]" data-testid="tv-pair">
          <img src={TV_LOGO} alt="" className="w-[14vh] h-[14vh] mb-[3vh]" />
          <div className="opacity-80" style={{ fontSize: 'clamp(16px, 2.4vw, 40px)' }}>To show ChromaGlass on this TV, allow it on the computer running the show</div>
          <div className="font-mono font-semibold tracking-[0.3em] my-[4vh]" style={{ fontSize: 'clamp(56px, 14vw, 240px)' }} data-testid="tv-pair-code">{code}</div>
          <div className="opacity-60" style={{ fontSize: 'clamp(13px, 1.6vw, 26px)' }}>It shows there as “A TV wants to join” with these four digits: press Allow.</div>
        </div>
      )}
      <TvRemote
        presets={looks.presets}
        active={looks.active}
        enabled={looks.presets.length > 0 && (state === 'live' || state === 'looking')}
        pick={pickLook}
        fullScreenFirst={fullScreenFirst}
      />
      <div
        data-testid="tv-says"
        className="absolute left-0 right-0 bottom-0 px-[4vw] pb-[4vh] pt-[8vh] text-white/85 transition-opacity duration-1000 pointer-events-none"
        style={{
          opacity: says ? 1 : 0,
          fontSize: 'clamp(14px, 1.8vw, 28px)',
          background: 'linear-gradient(to top, rgba(0,0,0,0.65), rgba(0,0,0,0))',
        }}
      >
        <img src={TV_LOGO} alt="" className="inline-block align-middle mr-[0.5em] w-[1.6em] h-[1.6em]" />
        <span className="font-semibold tracking-wide align-middle">ChromaGlass</span>
        <span className="opacity-70 align-middle"> · {SAYS[state]}</span>
      </div>
    </div>
  );
}
