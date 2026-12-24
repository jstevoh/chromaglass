import { Camera, Volume2, VolumeX } from 'lucide-react';
import { saveStill, useRecordNow } from '../app/recordNow';
import { clockText } from '../lib/performanceTake';

/**
 * What the Mac app recorded when the wall plays on the Metal plate
 * (PLAN 13-native-9b), for the desk's Record panel and the phone's Record
 * sheet alike, so the two never drift apart.
 *
 * Why this exists at all: on the Metal plate the picture is drawn by the
 * app's helper into IOSurfaces under a transparent page, so the page's own
 * canvas holds nothing. The page's MediaRecorder would film an empty canvas
 * with no plate and, under the app, no sound either. So Record goes to the
 * app (`src/app/useMacTake.ts`), which writes the take from the surfaces it
 * draws (HEVC Main10 HLG when the plate is half-float) with the sound this
 * Mac plays, into the show's folder. The page never holds that file, so
 * there is no Download or Share here: the line says where it went instead.
 *
 * Renders nothing unless the app's door is open or the app has answered
 * once, so the browser and Electron see no change at all.
 */
export function MetalRecord({ compact = false }: { compact?: boolean }) {
  const metal = useRecordNow().metal;
  if (!metal) return null;
  const take = metal.lastTake;
  const still = metal.lastStill;
  const size = (b: number): string =>
    b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`;
  return (
    <div
      className={`rounded-lg border border-border ${compact ? 'bg-elevated/50 p-3' : 'bg-surface p-4'} space-y-2`}
      data-testid="metal-record"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-text">Recorded by the Mac app</div>
          <div className="text-[12px] text-muted">
            The Metal plate is filmed from the app&apos;s own surfaces, saved to the show&apos;s folder.
          </div>
        </div>
        {metal.door && (
          <button
            type="button"
            onClick={() => { saveStill(); }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border-strong px-3 py-1.5 text-[12px] font-medium text-text hover:bg-hover transition-colors"
            data-testid="metal-save-still"
          >
            <Camera size={13} />
            Save a still
          </button>
        )}
      </div>
      {take && (
        <div className="flex items-center gap-2 text-[12px] font-mono text-muted" data-testid="metal-last-take">
          {take.sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
          <span className="min-w-0 truncate">
            {take.filename} · {clockText(take.seconds)}
            {take.sizeBytes > 0 ? ` · ${size(take.sizeBytes)}` : ''}
            {take.hdr ? ' · HDR (HLG)' : ''}
            {take.sound ? ' · with this Mac\u2019s sound' : ' · silent'}
          </span>
        </div>
      )}
      {still && (
        <div className="text-[12px] font-mono text-muted" data-testid="metal-last-still">
          Still: {still.filename} · {still.width}×{still.height}
        </div>
      )}
      {metal.error && (
        <p className="rounded bg-red-950/40 border border-red-800/50 px-3 py-2 text-[12px] text-red-300" data-testid="metal-record-error">
          {metal.error}
        </p>
      )}
    </div>
  );
}
