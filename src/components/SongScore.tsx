import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import type { SongMap } from '../lib/musicTypes';
import { COMMON_ACTIONS, type ActionWhat, type ActionWhen, type SongShow } from '../lib/songShows';
import type { ShowStage } from '../lib/sequencer';
import type { AutomationLane } from '../lib/automationLanes';
import { AutomationLanes } from './AutomationLanes';
import {
  scoreOf, scoreStages, playhead, nudgeFor, nudgeStep, nudgeLabel, pinWhen, sectionName, mmss, hasBeat, type NudgeKind,
} from '../lib/songScore';

/**
 * The score (PLAN 28h): the song the show has heard, drawn as a lane of its
 * sections with its energy over them, the playhead where the show thinks the
 * song is, and the song's show laid on it as cues.
 *
 * One component for the desk's Score panel and the phone's Play sheet, so a
 * cue pinned on either is the same cue (the song's show, `songShows.ts`) and
 * a nudge from either moves the same clock. `touch` is the phone's sizes.
 *
 * The lane is one control, not a button per section: a ten-second intro in a
 * three-minute song is twelve pixels of a desk panel, under any finger's or
 * pointer's reach, so a tap picks the section under it and the arrows beside
 * the section's name step to the neighbours, which reaches the narrow ones.
 */

export type ScorePhase = 'none' | 'unmapped' | 'hearing' | 'analyzing' | 'ready';

/** A stage sequence drawn beside the song's sections on the lane (PLAN 28h-4). */
export interface SongScoreSequence {
  name: string;
  loop: boolean;
  running: boolean;
  activeStageIndex: number | null;
  stages: readonly Pick<ShowStage, 'id' | 'name' | 'seconds' | 'advance' | 'advanceSection'>[];
}

export interface SongScoreProps {
  songName: string | null;
  map: Pick<SongMap, 'isrc' | 'durationSec' | 'sections' | 'energyCurve' | 'automationLanes'> | null;
  phase: ScorePhase;
  positionSec: number;
  /** How far the nudge has moved the song, seconds. */
  nudgeSec: number;
  /** The tempo the show hears, for a beat's nudge; 0 when it has none. */
  bpm: number;
  /** How long the runtime counts the song as lasting, for "before the end" cues (`songDuration`). */
  durationSec: number | null;
  /** The song's show, when it has one. */
  show: SongShow | null;
  /** The song's sequence (running or bound to this song), shown against the sections. */
  sequence?: SongScoreSequence | null;
  onNudge: (deltaSec: number) => void;
  /** Worked out from the song's position at the press, not the one drawn (which can be half a second old). */
  onNudgeToSection: (kind: NudgeKind) => void;
  onResetNudge: () => void;
  /** Add a cue to the song's show (making the show, if the song has none). */
  onPin: (when: ActionWhen, what: ActionWhat) => void;
  onRemoveCue: (actionId: string) => void;
  /** Persist drawn automation lanes on the song map (desk, PLAN 34e). */
  onSaveLanes?: (lanes: AutomationLane[]) => void;
  /** Switch a drawn automation lane on or off (phone or desk, PLAN 34e). */
  onToggleLane?: (laneId: string, enabled: boolean) => void;
  onOpenSound?: () => void;
  touch?: boolean;
  /** Grey and switch off every show-changing control when the remote has no live show (section browsing stays live). */
  disabled?: boolean;
}

// Match the Songs panel menu's default pour entry so a one-tap quick-pin uses
// the same starting dye and amount (adjustable afterward in the Songs panel).
const DEFAULT_POUR: Extract<ActionWhat, { do: 'pour' }> = (() => {
  const found = COMMON_ACTIONS.find((c): c is typeof c & { what: Extract<ActionWhat, { do: 'pour' }> } => c.what.do === 'pour');
  return found ? { ...found.what } : { do: 'pour', color: '#4da3ff', amount: 0.6 };
})();

/** What a cue pinned on the score can do: the song show's own actions, the ones a section change asks for. */
const PIN_WHATS: { label: string; what: ActionWhat; title?: string }[] = [
  { label: 'Burst', what: { do: 'burst' } },
  { label: 'Next dyes', what: { do: 'dyes' } },
  { label: 'Zoom in', what: { do: 'zoom', zoom: 4, over: 3 } },
  { label: 'Whole plate', what: { do: 'zoom', zoom: 1, over: 3 } },
  { label: 'Kaleidoscope', what: { do: 'kaleidoscope', folds: 6 } },
  { label: 'Kaleido off', what: { do: 'kaleidoscope', folds: 0 } },
  { label: 'Drain', what: { do: 'drain' } },
  { label: 'To black', what: { do: 'blackout', over: 4 } },
  { label: 'Lights up', what: { do: 'lights-up', over: 3 } },
  {
    label: 'Pour dye',
    what: DEFAULT_POUR,
    title: `Pin a drop of dye (${DEFAULT_POUR.color}, amount ${DEFAULT_POUR.amount}); edit colour or amount in Songs`,
  },
];

/** A section's fill by its kind: the chorus is the lit one, the edges of the song the dim ones. */
const FILL: Record<string, string> = {
  chorus: 'var(--color-accent)',
  drop: 'var(--color-accent)',
  bridge: 'var(--color-live)',
  verse: 'var(--color-text-2)',
  intro: 'var(--color-dim)',
  outro: 'var(--color-dim)',
};

const SAYS: Record<Exclude<ScorePhase, 'ready'>, (song: string | null, touch?: boolean) => string> = {
  none: (_s, touch) => touch
    ? 'No song playing yet. Pick Audio input, Your file, A band in a box or a track on The shelf above and let a song play through once to build its score.'
    : 'No song playing yet. Start music in Sound (or turn on your microphone or interface) and let a song play through once to build its score.',
  unmapped: (s) => `${s ?? 'This song'} has not been heard through yet. Its score is ready after the first full listen.`,
  hearing: (s) => `Hearing ${s ?? 'this song'} for the first time. Its score is ready when it ends.`,
  analyzing: (s) => `Working out the shape of ${s ?? 'the song'}…`,
};

export function SongScore(p: SongScoreProps) {
  const score = useMemo(() => (p.map && p.phase === 'ready' ? scoreOf(p.map, p.show, p.durationSec) : null), [p.map, p.phase, p.show, p.durationSec]);
  const stages = useMemo(
    () => (p.map && p.phase === 'ready' && p.sequence?.stages.length
      ? scoreStages(p.sequence, p.map, p.durationSec)
      : []),
    [p.map, p.phase, p.sequence, p.durationSec],
  );
  const head = score ? playhead(score, p.positionSec) : null;
  // The section being looked at: one picked on the lane, or else the one the song is in.
  const [picked, setPicked] = useState<number | null>(null);
  const [every, setEvery] = useState(false);
  // A section picked in one song is not a section of the next.
  // Keyed on the map's song identity (`isrc` + `durationSec`) rather than object identity
  // so a JSON state update (e.g. pinning a cue from the remote phone) keeps the picked section.
  useEffect(() => { setPicked(null); }, [p.map?.isrc, p.map?.durationSec]);
  const sel = score ? score.sections[picked ?? head?.index ?? -1] ?? null : null;

  const hasStages = stages.length > 0;
  const stageH = hasStages ? (p.touch ? 30 : 24) : 0;
  const laneH = (p.touch ? 72 : 56) + stageH;
  const btnH = p.touch ? 'h-11 text-[14px]' : 'h-8 text-[12px]';
  // One or the other set of colours, never both: which of two classes wins is the stylesheet's order, not the list's.
  const btnOf = (on: boolean) => `${btnH} rounded-md border px-2.5 disabled:opacity-65 ${on
    ? 'border-accent-border bg-accent-bg text-accent-text'
    : 'border-border bg-elevated text-text-2 hover:bg-hover active:bg-active'}`;
  const btn = btnOf(false);
  const step = nudgeStep(p.bpm);
  const toStart = score ? nudgeFor(score, p.positionSec, 'section-start') : null;
  const toNext = score ? nudgeFor(score, p.positionSec, 'next-section') : null;
  const ready = !!score;

  const pickAt = (e: MouseEvent<HTMLButtonElement>) => {
    if (!score) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / Math.max(1, r.width);
    const i = score.sections.findIndex(s => x >= s.x0 && x < s.x1);
    setPicked(i >= 0 ? i : null);
  };

  return (
    <div className="flex flex-col gap-2 text-[13px]" data-testid="song-score">
      {score && head ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2 text-text-2" data-testid="score-now">
            <span className="text-text">{p.songName ?? 'This song'}</span>
            <span>
              {head.index !== null ? sectionName(score.sections[head.index], score.sections) : 'Between sections'}
              {' · '}{mmss(p.positionSec)} of {mmss(score.duration)}
            </span>
            {head.toNext !== null && <span className="text-dim">next in {mmss(head.toNext)}</span>}
          </p>
          <button
            type="button"
            onClick={pickAt}
            aria-label="The song's sections: pick one to put a cue on it"
            data-testid="score-lane"
            className="relative w-full overflow-hidden rounded-md border border-border bg-bg text-left"
            style={{ height: laneH }}
          >
            <span className="pointer-events-none absolute inset-x-0 top-0" style={{ bottom: stageH }}>
              {score.sections.map(s => (
                <span
                  key={s.index}
                  data-testid={`score-section-${s.index}`}
                  className="absolute bottom-0 top-0 border-r border-bg"
                  style={{
                    left: `${s.x0 * 100}%`, width: `${(s.x1 - s.x0) * 100}%`,
                    background: FILL[s.kind ?? ''] ?? 'var(--color-text-2)',
                    opacity: 0.18 + 0.32 * Math.max(0, Math.min(1, s.energy)) + (sel?.index === s.index ? 0.25 : 0),
                  }}
                />
              ))}
              {score.sections.map(s => (s.x1 - s.x0 > 0.07 ? (
                <span key={`l${s.index}`} className="pointer-events-none absolute top-1 truncate px-1 text-[12px] text-text"
                  style={{ left: `${s.x0 * 100}%`, width: `${(s.x1 - s.x0) * 100}%` }}>
                  {sectionName(s, score.sections)}
                </span>
              ) : null))}
              {score.energy.length > 1 && (
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                  <polyline
                    fill="none" stroke="var(--color-text)" strokeOpacity={0.55} strokeWidth={1.2} vectorEffect="non-scaling-stroke"
                    points={score.energy.map((v, i) => `${(i / (score.energy.length - 1)) * 100},${96 - v * 62}`).join(' ')}
                  />
                </svg>
              )}
              {score.cues.map((c, i) => (
                <span key={`${c.actionId}-${i}`} title={`${c.when}: ${c.what}`} data-testid="score-cue"
                  className="pointer-events-none absolute bottom-1 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-bg"
                  style={{ left: `${c.x * 100}%`, background: c.pinned ? 'var(--color-accent-text)' : 'var(--color-warn)' }} />
              ))}
            </span>
            {hasStages && (
              <span
                data-testid="score-stages"
                className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-border bg-bg/75"
                style={{ height: stageH }}
              >
                {stages.map((st, i) => {
                  const active = !!p.sequence?.running && p.sequence.activeStageIndex === st.index;
                  return (
                    <span
                      key={`${st.id}-${i}`}
                      data-testid={`score-stage-${st.index}`}
                      data-active={active ? 'true' : undefined}
                      title={`${st.index + 1}. ${st.name} (${mmss(st.start)}–${mmss(st.end)})`}
                      className="absolute bottom-0 top-0 flex items-center border-r border-border px-1"
                      style={{
                        left: `${st.x0 * 100}%`,
                        width: `${(st.x1 - st.x0) * 100}%`,
                        background: active ? 'var(--color-accent-bg)' : 'var(--color-elevated)',
                      }}
                    >
                      {st.x1 - st.x0 > 0.05 && (
                        <span className={`truncate ${p.touch ? 'text-[12px]' : 'text-[11px]'} font-medium ${active ? 'text-accent-text' : 'text-text-2'}`}>
                          {st.name}
                        </span>
                      )}
                    </span>
                  );
                })}
              </span>
            )}
            <span className="pointer-events-none absolute bottom-0 top-0 w-0.5 -translate-x-1/2 bg-text" style={{ left: `${head.x * 100}%` }} data-testid="score-playhead" />
          </button>
          {hasStages && p.sequence && (
            <p className="text-[12px] text-text-2" data-testid="score-sequence">
              Sequence: <span className="text-text">{p.sequence.name}</span>
              {p.sequence.running && p.sequence.activeStageIndex !== null && p.sequence.stages[p.sequence.activeStageIndex]
                ? ` · ${p.sequence.stages[p.sequence.activeStageIndex].name}`
                : ''}
            </p>
          )}
        </>
      ) : (
        <div className="flex flex-col items-start gap-2.5">
          <p className="leading-relaxed text-text-2" data-testid="score-says">{SAYS[p.phase === 'ready' ? 'unmapped' : p.phase](p.songName, p.touch)}</p>
          {p.phase === 'none' && p.onOpenSound && (
            <button
              type="button"
              onClick={p.onOpenSound}
              data-testid="score-open-sound"
              className={`${btnH} rounded-md bg-primary px-3 font-medium text-on-primary transition-opacity hover:opacity-90`}
            >
              Open Sound
            </button>
          )}
        </div>
      )}

      {/*
        The nudge only appears once a song is ready: in the empty state
        showing four disabled nudge buttons gave no clue what comes first.
      */}
      {ready && (
      <div className="flex flex-wrap items-center gap-1.5" data-testid="score-nudge">
        <button type="button" className={btn} disabled={p.disabled} onClick={() => p.onNudge(-step)} data-testid="score-nudge-earlier"
          title="The show is ahead of the song: move it back">
          − {hasBeat(p.bpm) ? 'beat' : '½ s'}
        </button>
        <button type="button" className={btn} disabled={p.disabled} onClick={() => p.onNudge(step)} data-testid="score-nudge-later"
          title="The show is behind the song: move it on">
          + {hasBeat(p.bpm) ? 'beat' : '½ s'}
        </button>
        <button type="button" className={btn} disabled={p.disabled || toStart === null} onClick={() => p.onNudgeToSection('section-start')} data-testid="score-section-now"
          title="The show reached this section early: it starts now">
          Section starts now
        </button>
        <button type="button" className={btn} disabled={p.disabled || toNext === null} onClick={() => p.onNudgeToSection('next-section')} data-testid="score-next-now"
          title="The song is already in the next section">
          Next section now
        </button>
        {nudgeLabel(p.nudgeSec) && (
          <button type="button" className={btn} disabled={p.disabled} onClick={p.onResetNudge} data-testid="score-nudge-reset" title="Take the nudge back out">
            {nudgeLabel(p.nudgeSec)} · reset
          </button>
        )}
      </div>
      )}

      {score && sel && (
        <div className="flex flex-col gap-1.5 border-t border-border pt-2" data-testid="score-section">
          <div className="flex items-center gap-1.5">
            <button type="button" className={btn} aria-label="The section before" disabled={sel.index === 0}
              onClick={() => setPicked(sel.index - 1)} data-testid="score-pick-prev">‹</button>
            <span className="min-w-0 flex-1 truncate text-text">
              {sectionName(sel, score.sections)} <span className="text-dim">{mmss(sel.start)}–{mmss(sel.end)}</span>
            </span>
            <button type="button" className={btn} aria-label="The section after" disabled={sel.index >= score.sections.length - 1}
              onClick={() => setPicked(sel.index + 1)} data-testid="score-pick-next">›</button>
            {picked !== null && (
              <button type="button" className={btn} onClick={() => setPicked(null)} data-testid="score-pick-follow" title="Back to the section the song is in">Now</button>
            )}
          </div>
          {score.cues.filter(c => c.section === sel.index).map((c, i) => (
            <div key={`${c.actionId}-${i}`} className="flex items-center gap-1.5 text-text-2" data-testid="score-section-cue">
              <span className="min-w-0 flex-1 truncate">{c.what} <span className="text-dim">({c.when.toLowerCase()})</span></span>
              <button type="button" className={btn} disabled={p.disabled} aria-label={`Remove ${c.what}`} onClick={() => p.onRemoveCue(c.actionId)} data-testid="score-cue-remove">×</button>
            </div>
          ))}
          {sel.kind && sel.kind !== 'any' && (
            <div className="flex gap-1.5" role="radiogroup" aria-label="Which sections the cue is on">
              <button type="button" role="radio" aria-checked={!every} onClick={() => setEvery(false)} data-testid="score-pin-this"
                className={btnOf(!every)}>
                This {sel.label.toLowerCase()} only
              </button>
              <button type="button" role="radio" aria-checked={every} onClick={() => setEvery(true)} data-testid="score-pin-every"
                className={btnOf(every)}>
                Every {sel.label.toLowerCase()}
              </button>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5" data-testid="score-pin">
            {PIN_WHATS.map(w => (
              <button key={w.label} type="button" className={btn} disabled={p.disabled} title={w.title}
                data-testid={`score-pin-${w.label.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => p.onPin(pinWhen(sel, every && !!sel.kind && sel.kind !== 'any'), { ...w.what })}>
                + {w.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {score && score.loose.length > 0 && (
        <p className="text-dim" data-testid="score-loose">
          Also, off the timeline: {score.loose.map(l => `${l.when.toLowerCase()}, ${l.what.toLowerCase()}`).join('; ')}.
        </p>
      )}

      {score && head && (p.onSaveLanes || p.onToggleLane) && (
        <AutomationLanes
          lanes={p.map?.automationLanes ?? []}
          playheadX={head.x}
          sectionStarts={score.sections.slice(1).map((s) => s.x0)}
          onSaveLanes={p.onSaveLanes}
          onToggleLane={p.onToggleLane}
          touch={p.touch}
          disabled={p.disabled}
        />
      )}
    </div>
  );
}
