import { memo, useEffect, useRef, useState } from 'react';
import { readLiveAudio } from '../app/earNow';
import type { AudioData } from '../lib/audioData';
import { BAND_COUNT, BAND_EDGES_HZ, BAND_HIGH_HZ, BAND_LOW_HZ, SOUND_SOURCES } from '../lib/audioFeatures';
import { Segmented } from './ui';

/**
 * Live audio analyzer row for the Mixer (PLAN 34c).
 *
 * Producers see the sound itself in the same stack as the plates and sources:
 * - Spectrum: the 8 log-spaced bands (40 Hz–16 kHz) the plate hears plus the
 *   fine log-frequency trace from the ear's spectrum.
 * - Scope: zero-crossing-triggered time-domain waveform.
 * - Spectrogram: scrolling log-frequency waterfall over recent frames.
 * - Goniometer: M/S stereo phase vectorscope (L at -45°, R at +45°, Mid
 *   vertical, Side horizontal; mono draws a vertical line along Mid).
 *
 * Everything is drawn onto `<canvas>` elements from refs inside an
 * `IntersectionObserver`-gated `requestAnimationFrame` loop. Neither the ear's
 * readings nor the animation loop ever trigger a React re-render or DOM write
 * per frame (PLAN 30a-4).
 */

export type AnalyzerView = 'spectrum' | 'scope' | 'spectrogram' | 'goniometer';

const ANALYZER_VIEWS: readonly (readonly [AnalyzerView, string])[] = [
  ['spectrum', 'Spectrum'],
  ['scope', 'Scope'],
  ['spectrogram', 'Spectrogram'],
  ['goniometer', 'Goniometer'],
];

const LOG_SPAN = Math.log(BAND_HIGH_HZ / BAND_LOW_HZ);
// Matches FLOOR_BELOW_REF_DB (60 dB) in audioFeatures.ts so the global floor..ref window maps to 0..1.
const SPEC_DB_SPAN = 60;
const SPECTRO_W = 160;
const SPECTRO_H = 96;

const xToHz = (u: number): number =>
  BAND_LOW_HZ * Math.exp(Math.max(0, Math.min(1, u)) * LOG_SPAN);

/** Precomputed 256-entry RGB colour ramp for the spectrogram (dark -> violet -> amber -> white). */
const SPECTRO_LUT: Uint8ClampedArray = (() => {
  const lut = new Uint8ClampedArray(256 * 3);
  const stops: readonly [number, number, number, number][] = [
    [0.00, 10, 10, 11],
    [0.25, 49, 27, 107],
    [0.55, 139, 92, 246],
    [0.82, 251, 191, 36],
    [1.00, 250, 250, 250],
  ];
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let s0 = stops[0];
    let s1 = stops[stops.length - 1];
    for (let k = 0; k < stops.length - 1; k++) {
      if (t >= stops[k][0] && t <= stops[k + 1][0]) {
        s0 = stops[k];
        s1 = stops[k + 1];
        break;
      }
    }
    const span = s1[0] - s0[0];
    const u = span > 0 ? (t - s0[0]) / span : 0;
    lut[i * 3] = Math.round(s0[1] + (s1[1] - s0[1]) * u);
    lut[i * 3 + 1] = Math.round(s0[2] + (s1[2] - s0[2]) * u);
    lut[i * 3 + 2] = Math.round(s0[3] + (s1[3] - s0[3]) * u);
  }
  return lut;
})();

function sampleLogIntensity(audio: AudioData, u: number): number {
  const f = audio.features;
  if (f?.silent) return 0;
  const hz = xToHz(u);
  if (f?.spectrum && f.hzPerBin && f.spectrum.length > 2) {
    const spec = f.spectrum;
    const floor = f.floor ?? -120;
    const k = Math.max(1, Math.min(spec.length - 1, Math.round(hz / f.hzPerBin)));
    return Math.max(0, Math.min(1, (spec[k] - floor) / SPEC_DB_SPAN));
  }
  if (audio.frequencyData.length > 2) {
    const hzPerBin = 24000 / audio.frequencyData.length;
    const k = Math.max(1, Math.min(audio.frequencyData.length - 1, Math.round(hz / hzPerBin)));
    return Math.max(0, Math.min(1, audio.frequencyData[k] / 255));
  }
  return 0;
}

function peakInBand(
  len: number,
  hzPerBin: number,
  lo: number,
  hi: number,
  inclusiveHi: boolean,
  readVal: (k: number) => number,
): number {
  let peak = 0;
  let hit = false;
  for (let k = 1; k < len; k++) {
    const hz = k * hzPerBin;
    if (hz >= lo && (inclusiveHi ? hz <= hi : hz < hi)) {
      hit = true;
      const v = readVal(k);
      if (v > peak) peak = v;
    }
  }
  if (!hit) {
    const mid = Math.max(1, Math.min(len - 1, Math.round(Math.sqrt(lo * hi) / hzPerBin)));
    peak = readVal(mid);
  }
  return Math.max(0, Math.min(1, peak));
}

export function fillBandLevels(audio: AudioData | null, out: Float32Array): void {
  out.fill(0);
  if (!audio) return;
  const f = audio.features;
  if (f?.silent) return;
  const bandDbStart = SOUND_SOURCES.length;
  const floor = f?.floor ?? -120;
  if (f?.db && f.db.length >= bandDbStart + BAND_COUNT) {
    for (let i = 0; i < BAND_COUNT; i++) {
      out[i] = Math.max(0, Math.min(1, (f.db[bandDbStart + i] - floor) / SPEC_DB_SPAN));
    }
    return;
  }
  if (f?.spectrum && f.hzPerBin && f.spectrum.length > 2) {
    const spec = f.spectrum;
    for (let i = 0; i < BAND_COUNT; i++) {
      out[i] = peakInBand(spec.length, f.hzPerBin, BAND_EDGES_HZ[i], BAND_EDGES_HZ[i + 1], i === BAND_COUNT - 1,
        k => (spec[k] - floor) / SPEC_DB_SPAN);
    }
    return;
  }
  if (audio.frequencyData.length > 2) {
    const freq = audio.frequencyData;
    const hzPerBin = 24000 / freq.length;
    for (let i = 0; i < BAND_COUNT; i++) {
      out[i] = peakInBand(freq.length, hzPerBin, BAND_EDGES_HZ[i], BAND_EDGES_HZ[i + 1], i === BAND_COUNT - 1,
        k => freq[k] / 255);
    }
    return;
  }
  if (f?.bands) {
    for (let i = 0; i < BAND_COUNT; i++) {
      out[i] = Math.max(0, Math.min(1, f.bands[i] ?? 0));
    }
  }
}

export function drawSpectrum(ctx: CanvasRenderingContext2D, W: number, H: number, audio: AudioData | null, bandScratch: Float32Array): void {
  ctx.fillStyle = '#0a0a0b';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  const bandW = W / BAND_COUNT;
  for (let i = 0; i < BAND_COUNT; i++) {
    const sx = i * bandW;
    if (i > 0) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, H);
      ctx.stroke();
    }
    ctx.fillText(String(i + 1), sx + 3, 10);
  }

  if (!audio) return;
  fillBandLevels(audio, bandScratch);

  const usableH = H - 6;
  for (let i = 0; i < BAND_COUNT; i++) {
    const v = bandScratch[i];
    if (v <= 0.005) continue;
    const bh = v * usableH;
    const bx = i * bandW + 2;
    const bw = Math.max(2, bandW - 4);
    ctx.fillStyle = 'rgba(139, 92, 246, 0.38)';
    ctx.fillRect(bx, H - bh, bw, bh);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.95)';
    ctx.fillRect(bx, H - bh, bw, 2);
  }

  if (!audio.features?.silent && (audio.features?.spectrum || audio.frequencyData.length > 2)) {
    ctx.beginPath();
    const steps = 72;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const y = H - sampleLogIntensity(audio, u) * usableH;
      if (s === 0) ctx.moveTo(0, y);
      else ctx.lineTo(u * W, y);
    }
    ctx.strokeStyle = 'rgba(250, 250, 250, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
}

export function drawScope(ctx: CanvasRenderingContext2D, W: number, H: number, audio: AudioData | null): void {
  ctx.fillStyle = '#0a0a0b';
  ctx.fillRect(0, 0, W, H);

  const midY = H / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(W, midY);
  ctx.stroke();

  const td = audio?.timeDomainData;
  if (!td || td.length < 2 || audio?.features?.silent) {
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(W, midY);
    ctx.stroke();
    return;
  }

  // Rising zero-crossing trigger in the first half so periodic tones hold still.
  let trigger = 0;
  const half = td.length >> 1;
  for (let i = 1; i < half; i++) {
    if (td[i - 1] <= 128 && td[i] > 128) {
      trigger = i;
      break;
    }
  }
  const span = Math.min(256, td.length - trigger);
  const amp = H * 0.44;
  ctx.strokeStyle = '#c4b5fd';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < span; i++) {
    const x = (i / (span - 1)) * W;
    const s = (td[trigger + i] - 128) / 128;
    const y = midY - s * amp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function advanceSpectrogram(
  off: HTMLCanvasElement,
  offCtx: CanvasRenderingContext2D,
  col: ImageData,
  audio: AudioData | null,
): void {
  offCtx.drawImage(off, -1, 0);
  const data = col.data;
  for (let y = 0; y < SPECTRO_H; y++) {
    const u = 1 - y / (SPECTRO_H - 1);
    const v = audio ? sampleLogIntensity(audio, u) : 0;
    const idx = Math.max(0, Math.min(255, Math.round(v * 255))) * 3;
    const p = y * 4;
    data[p] = SPECTRO_LUT[idx];
    data[p + 1] = SPECTRO_LUT[idx + 1];
    data[p + 2] = SPECTRO_LUT[idx + 2];
    data[p + 3] = 255;
  }
  offCtx.putImageData(col, SPECTRO_W - 1, 0);
}

export function drawGoniometer(ctx: CanvasRenderingContext2D, W: number, H: number, audio: AudioData | null): void {
  ctx.fillStyle = '#0a0a0b';
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const cy = H / 2;
  const r = Math.min(W, H) * 0.43;
  const diag = r * Math.SQRT1_2;

  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.moveTo(cx - diag, cy - diag);
  ctx.lineTo(cx + diag, cy + diag);
  ctx.moveTo(cx + diag, cy - diag);
  ctx.lineTo(cx - diag, cy + diag);
  ctx.stroke();

  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fillText('L', cx - diag - 7, cy - diag + 3);
  ctx.fillText('R', cx + diag + 2, cy - diag + 3);

  const td = audio?.timeDomainData;
  if (!td || td.length === 0 || audio?.features?.silent) {
    ctx.fillStyle = 'rgba(196, 181, 253, 0.5)';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Optional stereo channels if ever added on AudioData; the ear today supplies mono timeDomainData (L === R).
  const stereo = audio as AudioData & { leftTimeDomainData?: Uint8Array; rightTimeDomainData?: Uint8Array };
  const left = stereo.leftTimeDomainData ?? td;
  const right = stereo.rightTimeDomainData ?? td;
  const n = Math.min(left.length, right.length);

  let peak = 0;
  for (let i = 0; i < n; i++) {
    const al = Math.abs(left[i] - 128);
    const ar = Math.abs(right[i] - 128);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  if (peak < 1) {
    ctx.fillStyle = 'rgba(196, 181, 253, 0.5)';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Scale so +/-1 mono (M = sqrt(2)) reaches 0.96 * r inside the circle.
  const scale = r * 0.68;
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.88)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const l = (left[i] - 128) / 128;
    const rCh = (right[i] - 128) / 128;
    const s = (l - rCh) * Math.SQRT1_2;
    const m = (l + rCh) * Math.SQRT1_2;
    const x = cx + s * scale;
    const y = cy - m * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

export interface MixerAnalyzerProps {
  /** Phone layout: shows one view at a time with a thumb-sized Segmented picker. */
  touch?: boolean;
  /** Reader override for tests; defaults to `readLiveAudio` from `app/earNow.ts`. */
  readAudio?: () => AudioData | null;
  testId?: string;
}

export const MixerAnalyzer = memo(function MixerAnalyzer({
  touch = false,
  readAudio = readLiveAudio,
  testId = 'mixer-analyzer',
}: MixerAnalyzerProps) {
  const [view, setView] = useState<AnalyzerView>('spectrum');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const spectrumRef = useRef<HTMLCanvasElement | null>(null);
  const scopeRef = useRef<HTMLCanvasElement | null>(null);
  const spectrogramRef = useRef<HTMLCanvasElement | null>(null);
  const goniometerRef = useRef<HTMLCanvasElement | null>(null);
  const spectroOffRef = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; col: ImageData } | null>(null);
  const bandScratchRef = useRef(new Float32Array(BAND_COUNT));
  const readAudioRef = useRef(readAudio);
  readAudioRef.current = readAudio;
  const viewRef = useRef(view);
  viewRef.current = view;
  const touchRef = useRef(touch);
  touchRef.current = touch;

  useEffect(() => {
    let raf = 0;
    let seen = false;
    let lastAudio: AudioData | null | undefined = undefined;
    let lastMode = '';

    const ensureSpectroBuffer = () => {
      if (spectroOffRef.current) return spectroOffRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = SPECTRO_W;
      canvas.height = SPECTRO_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#0a0a0b';
      ctx.fillRect(0, 0, SPECTRO_W, SPECTRO_H);
      const col = ctx.createImageData(1, SPECTRO_H);
      spectroOffRef.current = { canvas, ctx, col };
      return spectroOffRef.current;
    };

    const draw = () => {
      raf = 0;
      const audio = readAudioRef.current();
      const mode = touchRef.current ? viewRef.current : 'all';
      const audioMoved = audio !== lastAudio;
      if (audioMoved || mode !== lastMode) {
        lastAudio = audio;
        lastMode = mode;

        if (audioMoved && audio) {
          const buf = ensureSpectroBuffer();
          if (buf) advanceSpectrogram(buf.canvas, buf.ctx, buf.col, audio);
        }

        const specCanvas = spectrumRef.current;
        if (specCanvas) {
          const ctx = specCanvas.getContext('2d');
          if (ctx) drawSpectrum(ctx, specCanvas.width, specCanvas.height, audio, bandScratchRef.current);
        }

        const scopeCanvas = scopeRef.current;
        if (scopeCanvas) {
          const ctx = scopeCanvas.getContext('2d');
          if (ctx) drawScope(ctx, scopeCanvas.width, scopeCanvas.height, audio);
        }

        const spectroCanvas = spectrogramRef.current;
        if (spectroCanvas) {
          const ctx = spectroCanvas.getContext('2d');
          const buf = ensureSpectroBuffer();
          if (ctx && buf) ctx.drawImage(buf.canvas, 0, 0, spectroCanvas.width, spectroCanvas.height);
        }

        const gonioCanvas = goniometerRef.current;
        if (gonioCanvas) {
          const ctx = gonioCanvas.getContext('2d');
          if (ctx) drawGoniometer(ctx, gonioCanvas.width, gonioCanvas.height, audio);
        }
      }
      if (seen) raf = requestAnimationFrame(draw);
    };

    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      seen = true;
      raf = requestAnimationFrame(draw);
      return () => { cancelAnimationFrame(raf); };
    }
    const io = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      if (seen && !raf) raf = requestAnimationFrame(draw);
    });
    io.observe(node);
    return () => { io.disconnect(); cancelAnimationFrame(raf); raf = 0; };
  }, [touch, view]);

  if (touch) {
    return (
      <div ref={rootRef} className="rounded-lg border border-border px-2 pb-2 pt-1.5" data-testid={testId}>
        <div className="mb-1.5 flex items-center justify-between px-0.5">
          <span className="text-[14px] font-medium text-text">Analyzer</span>
        </div>
        <div className="mb-2">
          <Segmented
            value={view}
            onChange={setView}
            options={ANALYZER_VIEWS}
            height={52}
            fill
            testId={`${testId}-view`}
          />
        </div>
        <div className="overflow-hidden rounded-md border border-border bg-bg">
          {view === 'spectrum' && (
            <canvas ref={spectrumRef} width={320} height={116} className="block h-[116px] w-full" data-testid={`${testId}-spectrum`} aria-label="Spectrum analyzer" />
          )}
          {view === 'scope' && (
            <canvas ref={scopeRef} width={320} height={116} className="block h-[116px] w-full" data-testid={`${testId}-scope`} aria-label="Oscilloscope" />
          )}
          {view === 'spectrogram' && (
            <canvas ref={spectrogramRef} width={320} height={116} className="block h-[116px] w-full" data-testid={`${testId}-spectrogram`} aria-label="Spectrogram" />
          )}
          {view === 'goniometer' && (
            <canvas ref={goniometerRef} width={160} height={160} className="mx-auto block h-[116px] w-[116px]" data-testid={`${testId}-goniometer`} aria-label="Stereo goniometer" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="rounded-lg border border-border px-2 pb-2 pt-1.5" data-testid={testId}>
      <div className="mb-1.5 px-0.5 text-[13px] font-medium text-text">Analyzer</div>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="overflow-hidden rounded-md border border-border bg-bg">
          <div className="px-1.5 pt-0.5 text-[12px] text-muted">Spectrum</div>
          <canvas ref={spectrumRef} width={200} height={84} className="block h-[56px] w-full" data-testid={`${testId}-spectrum`} aria-label="Spectrum analyzer" />
        </div>
        <div className="overflow-hidden rounded-md border border-border bg-bg">
          <div className="px-1.5 pt-0.5 text-[12px] text-muted">Scope</div>
          <canvas ref={scopeRef} width={200} height={84} className="block h-[56px] w-full" data-testid={`${testId}-scope`} aria-label="Oscilloscope" />
        </div>
        <div className="overflow-hidden rounded-md border border-border bg-bg">
          <div className="px-1.5 pt-0.5 text-[12px] text-muted">Spectrogram</div>
          <canvas ref={spectrogramRef} width={200} height={84} className="block h-[56px] w-full" data-testid={`${testId}-spectrogram`} aria-label="Spectrogram" />
        </div>
        <div className="overflow-hidden rounded-md border border-border bg-bg">
          <div className="px-1.5 pt-0.5 text-[12px] text-muted">Goniometer</div>
          <canvas ref={goniometerRef} width={112} height={112} className="mx-auto block h-[56px] w-[56px]" data-testid={`${testId}-goniometer`} aria-label="Stereo goniometer" />
        </div>
      </div>
    </div>
  );
});
