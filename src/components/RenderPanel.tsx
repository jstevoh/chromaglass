import React, { useEffect, useState } from 'react';
import { Film, X } from 'lucide-react';
import type { SongRenderState } from '../hooks/useSongRender';
import { estimateFilmBytes } from '../lib/render';
import { FREE_RENDER_MAX_HEIGHT, isFreeTierGated } from '../lib/tierGates';
import { TierLockBanner } from './TierLock';
import { LIT } from './ui';

/**
 * Render this song: the size, the rate and the seed, then progress and a
 * cancel.
 *
 * Opened from the music player, because a render is of the song that is
 * loaded there: nothing on the Perform desk moves for it, and the panel sits
 * over the plate like the shelf does, above the player. Every choice starts
 * where it should for a film someone will keep: 1080p, 60 fps, and tonight's
 * seed, so a render of a night that looked right is that night's dice. A
 * seed typed here is a whole number, or a word (it is hashed, as `?seed=` is).
 *
 * The line under the choices says how many frames that is and where the
 * film goes, before anything is pressed; on a browser with no WebCodecs at
 * all, that it cannot and that Record still captures the screen. Where the
 * film cannot be written to disk as it renders (no File System Access), it
 * is held in memory until the end, and the panel says about how much that
 * is, and warns outright past a size a tab may not hold: a render that runs
 * for twenty minutes and then dies at the download is the worst way to
 * find out.
 *
 * Sized for the room, like every control on the desks: hit targets of at
 * least 24 px, text of at least 11 px, nothing a person has to read below
 * 60% white.
 */

/** Past this, a film held in memory is a real risk to the tab. */
const MEMORY_WARN_BYTES = 1.5e9;

export const RENDER_SIZES = [
  { id: '1080p', label: '1080p', width: 1920, height: 1080 },
  { id: '720p', label: '720p', width: 1280, height: 720 },
  { id: '4k', label: '4K', width: 3840, height: 2160 },
  { id: 'square', label: 'Square 1080', width: 1080, height: 1080 },
  { id: 'vertical', label: 'Portrait 1080', width: 1080, height: 1920 },
  { id: 'vertical-720', label: 'Portrait 720', width: 720, height: 1280 },
] as const;

const isFreeRenderSize = (w: number, h: number) =>
  Math.min(w, h) <= FREE_RENDER_MAX_HEIGHT && Math.max(w, h) <= 1280;
export const RENDER_RATES = [60, 30, 24] as const;
export const LOOP_LENGTHS = [3, 4, 5, 6, 7, 8] as const;

export interface RenderChoice {
  width: number;
  height: number;
  fps: number;
  seed: string;
  loop?: { seconds: number; startSec?: number };
}

function parseStartSec(raw: string): number | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  const parts = s.split(':');
  if (parts.length === 2) {
    const m = Number(parts[0]);
    const sec = Number(parts[1]);
    if (Number.isFinite(m) && Number.isFinite(sec) && m >= 0 && sec >= 0) return m * 60 + sec;
  }
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

interface Props {
  songName: string;
  songSeconds: number;
  currentSeed: number;
  state: SongRenderState;
  running: boolean;
  /** Whether a sequence or a song's show is running and will be stopped for the render. */
  showRunning: boolean;
  webcodecs: boolean;
  streamsToDisk: boolean;
  onRender: (c: RenderChoice) => void;
  onCancel: () => void;
  onClose: () => void;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function RenderPanel(p: Props) {
  const freeGated = isFreeTierGated();
  const [loopMode, setLoopMode] = useState<boolean>(false);
  const [loopSeconds, setLoopSeconds] = useState<number>(8);
  const [loopStart, setLoopStart] = useState<string>('');
  const [sizeId, setSizeId] = useState<string>(() => (freeGated ? '720p' : '1080p'));
  const [fps, setFps] = useState<number>(60);
  const [seed, setSeed] = useState<string>(String(p.currentSeed));
  useEffect(() => { if (!p.running) setSeed((s) => s || String(p.currentSeed)); }, [p.currentSeed, p.running]);
  useEffect(() => {
    const current = RENDER_SIZES.find((s) => s.id === sizeId);
    if (freeGated && (!current || !isFreeRenderSize(current.width, current.height))) {
      setSizeId('720p');
    }
  }, [freeGated, sizeId]);
  const pickLoopMode = (loop: boolean) => {
    setLoopMode(loop);
    if (loop) {
      setFps(30);
      setSizeId(freeGated ? 'vertical-720' : 'vertical');
    }
  };
  const chosenRaw = RENDER_SIZES.find((s) => s.id === sizeId);
  const chosen = (chosenRaw && (!freeGated || isFreeRenderSize(chosenRaw.width, chosenRaw.height)))
    ? chosenRaw
    : (freeGated ? RENDER_SIZES[1] : RENDER_SIZES[0]);
  const clipSeconds = loopMode ? loopSeconds : p.songSeconds;
  const frames = Math.ceil(clipSeconds * fps);
  const filmBytes = estimateFilmBytes(chosen.width, chosen.height, fps, clipSeconds);
  const size = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);
  const st = p.state;
  const pct = st.frames > 0 ? Math.round((st.frame / st.frames) * 100) : 0;
  const finished = st.phase === 'done' || st.phase === 'failed' || st.phase === 'cancelled';

  return (
    <div className="fixed bottom-28 left-1/2 z-50 -translate-x-1/2 w-[min(92vw,460px)] rounded-2xl border border-white/10 bg-black/85 p-3 backdrop-blur-xl shadow-2xl" data-testid="render-panel">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-white/70">
          <Film size={12} /> Render this song
        </span>
        <button onClick={p.onClose} disabled={p.running} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10 text-white/70 disabled:opacity-30" aria-label="Close the render panel" data-testid="render-close"><X size={13} /></button>
      </div>
      <p className="px-1 text-[12px] text-white/80 truncate" title={p.songName}>{p.songName} · {clock(p.songSeconds)}</p>

      {freeGated && (
        <TierLockBanner
          feature="full-render"
          className="mt-2"
          summary="Free-site renders are 720p (landscape or portrait) with the ChromaGlass mark. Unlocked by ChromaGlass Home or Pro for 1080p & 4K unmarked song renders."
          dataAttrs={{
            'data-cg-app-tile': 'full-render',
            'data-cg-render-free-cap': '720p',
          }}
        />
      )}

      {!p.webcodecs ? (
        <p className="mt-2 rounded-lg bg-amber-500/10 px-2 py-1.5 text-[12px] leading-relaxed text-amber-100" data-testid="render-unsupported">
          This browser cannot render a song: it has no WebCodecs (Chrome and Edge do). The Record button still captures the show as it plays, with MediaRecorder, which drops frames when the machine is busy.
        </p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 px-1 text-[11px] text-white/70">
            <span>Make</span>
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Make">
              <button role="radio" aria-checked={!loopMode} disabled={p.running} onClick={() => pickLoopMode(false)} data-testid="render-mode-song"
                className={`h-6 rounded-full border px-2.5 ${!loopMode ? LIT : 'border-white/20 text-white/70 hover:text-white'} disabled:opacity-60`}>
                Full song
              </button>
              <button role="radio" aria-checked={loopMode} disabled={p.running} onClick={() => pickLoopMode(true)} data-testid="render-mode-loop"
                className={`h-6 rounded-full border px-2.5 ${loopMode ? LIT : 'border-white/20 text-white/70 hover:text-white'} disabled:opacity-60`}>
                Loop for a Canvas
              </button>
            </div>
            {loopMode && (
              <>
                <span>Length</span>
                <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Length">
                  {LOOP_LENGTHS.map((s) => (
                    <button role="radio" aria-checked={loopSeconds === s} key={s} disabled={p.running} onClick={() => setLoopSeconds(s)} data-testid={`render-loop-${s}`}
                      className={`h-6 rounded-full border px-2.5 ${loopSeconds === s ? LIT : 'border-white/20 text-white/70 hover:text-white'} disabled:opacity-60`}>
                      {s} s
                    </button>
                  ))}
                </div>
                <span>Start</span>
                <input value={loopStart} disabled={p.running} onChange={(e) => setLoopStart(e.target.value)} placeholder="Loudest stretch" data-testid="render-loop-start"
                  className="h-6 w-40 rounded-md border border-white/20 bg-white/5 px-2 font-mono text-[11px] text-white/90 placeholder:text-white/40 disabled:opacity-60"
                  title="Leave blank to start at the song's loudest stretch, or type a start time (seconds or m:ss)." />
              </>
            )}
            <span>Size</span>
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Size">
              {RENDER_SIZES.map((s) => {
                const locked = freeGated && !isFreeRenderSize(s.width, s.height);
                return (
                  <button role="radio" aria-checked={sizeId === s.id} key={s.id} disabled={p.running || locked} onClick={() => !locked && setSizeId(s.id)} data-testid={`render-size-${s.id}`}
                    data-cg-render-locked={locked ? s.id : undefined}
                    title={locked ? 'In the ChromaGlass app (Home & Pro)' : undefined}
                    className={`h-6 rounded-full border px-2.5 ${sizeId === s.id ? LIT : 'border-white/20 text-white/70 hover:text-white'} disabled:opacity-40`}>
                    {s.label}
                  </button>
                );
              })}
            </div>
            <span>Rate</span>
            <div className="flex gap-1" role="radiogroup" aria-label="Rate">
              {RENDER_RATES.map((r) => (
                <button role="radio" aria-checked={fps === r} key={r} disabled={p.running} onClick={() => setFps(r)} data-testid={`render-fps-${r}`}
                  className={`h-6 rounded-full border px-2.5 ${fps === r ? LIT : 'border-white/20 text-white/70 hover:text-white'} disabled:opacity-60`}>
                  {r} fps
                </button>
              ))}
            </div>
            <span>Seed</span>
            <input value={seed} disabled={p.running} onChange={(e) => setSeed(e.target.value)} data-testid="render-seed"
              className="h-6 w-40 rounded-md border border-white/20 bg-white/5 px-2 font-mono text-[11px] text-white/90 disabled:opacity-60"
              title="Tonight's seed by default: the same seed and look render the same film. A word works too." />
          </div>
          <p className="mt-2 px-1 text-[11px] leading-relaxed text-white/60">
            {chosen.width}x{chosen.height} at {fps} fps: {frames.toLocaleString()} frames, every one computed, none dropped, about {size(filmBytes)}.
            {loopMode && ' Seamless H.264 MP4 loop with a 0.5 s crossfade and no audio track.'}
            {!loopMode && p.streamsToDisk && ' Written to a file you choose as it renders.'}
            {' '}The film plays the look on the plate now, with Evolve if it is on.
            {p.showRunning && ' The running sequence or song show stops for the render: it does not play in a render yet.'}
          </p>
          {!p.streamsToDisk && (
            <p className={`mt-2 rounded-lg px-2 py-1.5 text-[11px] leading-relaxed ${filmBytes > MEMORY_WARN_BYTES ? 'bg-amber-500/15 text-amber-100' : 'bg-white/5 text-white/70'}`} data-testid="render-memory">
              This browser cannot write to disk as it renders, so the whole film, about {size(filmBytes)}, is held in memory until it is downloaded at the end.
              {filmBytes > MEMORY_WARN_BYTES && ' That may be more than a tab can hold: a smaller size, a lower rate or Chrome, which writes to disk as it goes, is safer.'}
            </p>
          )}
        </>
      )}

      {st.phase !== 'idle' && (
        <div className="mt-2 px-1" data-testid="render-progress">
          {st.format && <p className="text-[11px] text-white/60">{st.format}</p>}
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className={`h-full ${st.phase === 'failed' ? 'bg-red-400' : st.phase === 'done' ? 'bg-emerald-400' : 'bg-white/70'}`} style={{ width: `${finished ? 100 : pct}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-white/70" data-testid="render-message">
            {st.phase === 'frames' ? `Frame ${st.frame.toLocaleString()} of ${st.frames.toLocaleString()}${st.remainingS !== null && st.frame > 0 ? ` · about ${clock(st.remainingS)} left` : ''}` : st.message}
          </p>
        </div>
      )}

      <div className="mt-3 flex justify-end gap-2">
        {p.running ? (
          <button onClick={p.onCancel} className="rounded-full border border-red-400/40 bg-red-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-red-100 hover:bg-red-500/25" data-testid="render-cancel">
            Cancel
          </button>
        ) : p.webcodecs && (
          <button onClick={() => p.onRender({ width: chosen.width, height: chosen.height, fps, seed, ...(loopMode ? { loop: { seconds: loopSeconds, startSec: parseStartSec(loopStart) } } : {}) })} className="rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-white/25" data-testid="render-start">
            {finished ? 'Render again' : loopMode ? 'Render loop' : 'Render'}
          </button>
        )}
      </div>
    </div>
  );
}
