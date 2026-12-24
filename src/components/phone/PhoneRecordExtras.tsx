import { useState } from 'react';
import { Play, Square, Trash2, Volume2, VolumeX } from 'lucide-react';
import { askRecord, useRecordNow } from '../../app/recordNow';
import { useSoundNow, soundSourceShort, soundSourceWords } from '../../app/soundNow';
import { isDesktopApp } from '../../lib/platform';
import type { VideoFormat, VideoQuality } from '../../hooks/useRecorder';
import { clockText } from '../../lib/performanceTake';
import { LIT, Segmented, SwitchPill } from '../ui';
import { SectionLabel } from './PhoneUi';
import { MetalRecord } from '../MetalRecord';

const QUALITY_OPTIONS: readonly { id: VideoQuality; label: string; rate: string }[] = [
  { id: 'master', label: 'Master', rate: '30 Mbps' },
  { id: 'standard', label: 'Standard', rate: '12 Mbps' },
  { id: 'compact', label: 'Compact', rate: '5 Mbps' },
];

/**
 * The phone Record sheet's Plate video options and Takes list (PLAN 44k-11a):
 * sound in the video, quality, frame rate, container format, and kept Takes
 * with Replay / Stop and delete.
 *
 * Reads recording state from `app/recordNow.ts` and dispatches through
 * `askRecord`, calling the same `useRecording` / `useMusicIntelligence`
 * callbacks as `RecordPanel.tsx`, keeping `PhoneStage.tsx` under its size bar.
 */
export function PhoneRecordExtras({ recordingOn }: { recordingOn: boolean }) {
  const rec = useRecordNow();
  const soundNow = useSoundNow();
  const desktop = isDesktopApp();
  const soundShort = soundSourceShort(soundNow.source, desktop);
  const soundWords = soundSourceWords(soundNow, desktop);
  const soundSwitchLabel = soundShort ? `Sound in the video: ${soundShort}` : 'Sound in the video';
  const [formatNote, setFormatNote] = useState<string | null>(null);
  const replayingTake = rec.replaying !== null ? rec.takes.find((t) => t.n === rec.replaying) ?? null : null;

  return (
    <div className="flex flex-col gap-3" data-testid="phone-record-extras">
      <MetalRecord compact />
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated/50 p-3" data-testid="phone-record-audio">
        <div className="flex min-w-0 items-center gap-2.5">
          {rec.sound ? (
            <Volume2 size={16} className="shrink-0 text-accent-text" />
          ) : (
            <VolumeX size={16} className="shrink-0 text-muted" />
          )}
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-text">{soundSwitchLabel}</div>
            <div className="text-[12px] leading-snug text-muted">
              {rec.sound
                ? (soundShort
                    ? `Adds what the plate is hearing (${soundWords}) to the video file.`
                    : 'Adds what the plate is hearing to the video file. Nothing is listening right now.')
                : 'A silent video of the plate.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={rec.sound}
          aria-label={soundSwitchLabel}
          disabled={recordingOn}
          onClick={() => { askRecord({ do: 'options', sound: !rec.sound }); }}
          data-testid="phone-record-audio-toggle"
          className="flex min-h-[48px] w-12 shrink-0 items-center justify-center rounded-md p-1 disabled:opacity-65"
        >
          <SwitchPill on={rec.sound} />
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <SectionLabel>Quality</SectionLabel>
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Quality">
          {QUALITY_OPTIONS.map((q) => {
            const selected = rec.quality === q.id;
            return (
              <button
                key={q.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={recordingOn}
                onClick={() => { askRecord({ do: 'options', quality: q.id }); }}
                data-testid={`phone-record-quality-${q.id}`}
                className={`flex min-h-[52px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition-colors disabled:opacity-65 ${
                  selected ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'
                }`}
              >
                <span className="text-[13px] font-medium">{q.label}</span>
                <span className={`text-[12px] ${selected ? 'text-on-lit' : 'text-muted'}`}>{q.rate}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <SectionLabel>Frame rate</SectionLabel>
        <Segmented
          value={rec.fps}
          options={[[60, '60 fps'], [30, '30 fps']] as const}
          onChange={(fps) => { askRecord({ do: 'options', fps }); }}
          height={52}
          fill
          disabled={recordingOn}
          testId="phone-record-fps"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <SectionLabel>Format</SectionLabel>
        <Segmented
          value={rec.format}
          options={[['auto', 'Auto'], ['webm', 'WebM'], ['mp4', 'MP4']] as readonly (readonly [VideoFormat, string])[]}
          onChange={(format) => {
            const err = askRecord({ do: 'options', format });
            setFormatNote(err);
          }}
          height={52}
          fill
          disabled={recordingOn}
          testId="phone-record-format"
        />
        {formatNote && (
          <p className="text-[12px] leading-snug text-dim" role="status" data-testid="phone-record-format-note">
            {formatNote}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2" data-testid="phone-record-takes">
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>Saved takes ({rec.takeCount})</SectionLabel>
          {replayingTake && (
            <button
              type="button"
              onClick={() => { askRecord({ do: 'take-stop' }); }}
              data-testid="phone-take-stop"
              className="flex min-h-[48px] items-center gap-1.5 rounded-lg border border-accent-border px-3 text-[13px] font-medium text-accent-text active:bg-accent-bg"
            >
              <Square size={12} className="fill-current" />
              <span>Stop replay</span>
            </button>
          )}
        </div>

        {rec.takes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-center" data-testid="phone-takes-empty">
            <p className="text-[13px] font-medium text-text">No takes yet</p>
            <p className="mt-1 text-[12px] leading-snug text-muted">
              Choose Take or Both above, then paint. ChromaGlass keeps your strokes to replay with the song.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-elevated/50" data-testid="phone-takes-list">
            {rec.takes.map((perf) => {
              const isReplaying = rec.replaying === perf.n;
              return (
                <div key={perf.id} className="flex items-center justify-between gap-2 p-3" data-testid={`phone-take-row-${perf.id}`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-text">
                      {perf.title ?? 'Untitled take'}
                      {perf.artist ? <span className="text-muted"> · {perf.artist}</span> : null}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[12px] text-dim">
                      {clockText(perf.seconds)} · {perf.gestures} gestures · {perf.clock === 'song' ? 'Song-synced' : 'Wall clock'}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={isReplaying}
                      onClick={() => {
                        askRecord(isReplaying ? { do: 'take-stop' } : { do: 'take-replay', id: perf.id });
                      }}
                      data-testid={`phone-take-replay-${perf.id}`}
                      className={`flex min-h-[48px] items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                        isReplaying ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'
                      }`}
                    >
                      {isReplaying ? <Square size={12} className="fill-current" /> : <Play size={12} />}
                      <span>{isReplaying ? 'Stop' : 'Replay'}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${perf.title ?? 'take'}`}
                      onClick={() => { askRecord({ do: 'take-delete', id: perf.id }); }}
                      data-testid={`phone-take-delete-${perf.id}`}
                      className="flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-elevated text-muted active:border-live-border active:text-live"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
