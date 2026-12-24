import { memo } from 'react';
import { Moon } from 'lucide-react';
import { onAir, useLiveShow } from '../../lib/liveShow';
import { LIVE } from '../ui';
import { formatDuration, showInTrouble } from './OnAirPill';
import { slotState, type StageStatus } from './stageMode';

/*
  How the strip narrows (55-2, the Laws of UX pass of 2026-12-23). At
  1440 x 900 the strip is 665 px wide; at 1280 x 800, the owner's laptop
  window and a common projector-desk width, it is 550 px, and every one of
  its five slots was cut: "LIVE Lav…", "ARMED N…", "EAR Ear o…", "WALL Pr…",
  "LOST" with nothing after it (scratch measure of main 7047bbc: scrollWidth
  past clientWidth on all five). Each slot had a fixed share (22%, 22%, 20%,
  20%, the rest) whatever it held, the mono category word ahead of the value
  took a third of it, and "Stage mode" took 95 px of the row. What was cut
  was always the state, the one thing a performer glances at the strip for.

  So the strip is a size container and gives way in steps, each step losing
  what reads least: under DETAIL_AT the detail after a label's first " · "
  goes ("Live · Projector" reads "Live") and the Stage mode switch keeps its
  moon only; under WORDS_AT the category words go too, kept for the screen
  reader, each slot still told by its glyph and shape (the solid dot and
  border of Live, the dashed frame and ▸ of Armed, the wall's rectangle).
  The whole label stays in every slot's title. Container widths, not the
  window's, because the strip heads the plate's column, whose width depends
  on the desk, the tab and the folded layout, not on the window alone.
  `npm run stagemode` line 2c measures it: at 1280 x 800 and 1024 x 768
  nothing in the strip is cut.

  On air the strip has a sixth slot, and the steps come sooner: the category
  words and the air slot's clock go under WORDS_AIR_AT (640 px), not 520.
  Measured on the first try with one threshold for both (`npm run liveshow`,
  55-2 lines): at 1280 x 800 the strip is 550 px, the air slot took 108 px
  with its clock, and Live, Armed, Ear and Wall were all cut again, Lost
  squeezed to 9 px. The header's pill keeps the clock in plain sight, so the
  strip's slot can say only "On air" when it is short of room; the state is
  what has to survive, not the minutes.
*/
const WORDS = 'sr-only @min-[520px]:not-sr-only';
const WORDS_AIR = 'sr-only @min-[640px]:not-sr-only';
const DETAIL = 'hidden @min-[700px]:inline';
const WORD_LOOK = 'shrink-0 font-mono text-[12px] uppercase tracking-wide';
const SENDING = 'border-live-border bg-live-bg text-live';

export interface StageStatusStripProps {
  status: StageStatus;
  stageMode: boolean;
  onToggleStageMode?: () => void;
  /** Spacing from the parent: the desk places the strip at the top of the plate's column. */
  className?: string;
}

/**
 * One fixed status strip across every desk tab (PLAN 54i-11).
 *
 * Five slots sit in a single unscrolling row: Live, Armed, Ear, Wall, Lost.
 * Live (slot 1, solid circle + solid border) is told apart from Armed
 * (slot 2, right chevron + dashed border) by both place and shape, never by
 * red against violet alone.
 */
export const StageStatusStrip = memo(function StageStatusStrip({
  status,
  stageMode,
  onToggleStageMode,
  className = '',
}: StageStatusStripProps) {
  const { live, armed, ear, wall, lost } = status;
  const lostText = lost.count > 0 ? lost.items.join(' · ') : 'None';
  const earSays = slotState(ear.label);
  const wallSays = slotState(wall.label);
  const show = useLiveShow();
  const air = onAir(show);
  const trouble = air && showInTrouble(show);
  const words = air ? WORDS_AIR : WORDS;
  const WORD = `${words} ${WORD_LOOK}`;

  return (
    <div
      className={`@container flex h-7 min-w-0 shrink-0 items-center justify-between gap-2 rounded-md border border-border bg-surface px-2 text-[12px] leading-none ${className}`}
      role="region"
      aria-label="Stage status"
      data-testid="stage-status-strip"
    >
      {/*
        The row's gaps and the dividers' padding close from 8 px to 6 px under
        520 px of strip. Measured 2026-12-23 at 1024 x 768 on air (strip
        393 px, six slots): "0 lost" needed about 42 px and its slot got 35,
        the text running 7 px past the box and the row scrolling (the text
        check in scripts/stripfit.mjs, liveshow's 55-2 line at 1024). Every
        other slot was already at its least, words for the screen reader
        only, so the room came from the five gaps and three dividers, 16 px,
        rather than from a name: a name cut is the fault this strip exists
        to avoid.
      */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden @min-[520px]:gap-2">
        {/*
          On air (55-2): the Live Show stream, here as well as in the header,
          because this strip is the one fixed place on every tab and the
          header's pill sits among a row of buttons. It leads the row and
          only exists while streaming, so the five slots keep their order
          and shapes. The live tone while every destination sends, solid red
          when one retries or is refused, the same rule as the header's pill.
          Under WORDS_AT, on air, the slot is its box and dot alone, "On air"
          kept for the screen reader and in its title: at 1024 x 768 the
          strip is 393 px and six worded slots wanted about 60 px more than
          that, every one of the others cut (55-2 lines in `npm run
          liveshow`). The header's pill still reads "On air" and the clock.
        */}
        {air && (
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border px-1.5 py-0.5 font-mono font-semibold tabular-nums ${trouble ? LIVE : SENDING}`}
            data-testid="stage-slot-air"
            data-live-state={trouble ? 'trouble' : 'live'}
            title={`On air ${formatDuration(show.seconds)} · ${trouble ? (show.soundError ? 'the sound is silent' : 'a destination is retrying or refused') : `sending to ${show.names.join(', ') || 'Live Show'}`}`}
          >
            <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${trouble ? 'bg-bg' : 'bg-live animate-pulse'}`} />
            <span className={`${WORDS} uppercase tracking-wide`}>On air</span>
            <span className={words}>{formatDuration(show.seconds)}</span>
          </span>
        )}

        {/* Slot 1 — Live: solid glyph + solid border */}
        <span
          className={`inline-flex min-w-0 max-w-[30%] shrink items-center gap-1.5 rounded-sm border px-1.5 py-0.5 ${
            live.blackout
              ? 'border-dashed border-border-strong bg-elevated text-text-2'
              : 'border-live/60 bg-elevated text-text'
          }`}
          data-testid="stage-slot-live"
          data-slot-shape={live.blackout ? 'hollow' : 'solid'}
          title={`Live on plate: ${live.name}`}
        >
          <span
            aria-hidden
            className={`h-2 w-2 shrink-0 rounded-full ${
              live.blackout ? 'border border-dashed border-text-2 bg-transparent' : 'bg-live'
            }`}
          />
          <span className={`${WORD} font-semibold text-text-2`}>Live</span>
          <span className="truncate font-medium text-text">{live.name}</span>
        </span>

        {/* Slot 2 — Armed (Next): dashed frame + chevron arrow */}
        <span
          className="inline-flex min-w-0 max-w-[30%] shrink items-center gap-1.5 rounded-sm border border-dashed border-accent-border bg-bg px-1.5 py-0.5 text-text-2"
          data-testid="stage-slot-armed"
          data-slot-shape="dashed"
          title={armed.name ? `Armed next: ${armed.name}` : 'Nothing armed next'}
        >
          <span aria-hidden className="shrink-0 font-mono text-[12px] leading-none text-accent-text">▸</span>
          <span className={`${WORD} text-muted`}>Armed</span>
          <span className="truncate font-medium text-text-2">{armed.name ?? 'None'}</span>
        </span>

        {/* Slot 3 — What the ear hears */}
        <span
          className="inline-flex min-w-0 shrink items-center gap-1.5 border-l border-border pl-1.5 @min-[520px]:pl-2 text-text-2"
          data-testid="stage-slot-ear"
          title={`Ear: ${ear.label}`}
        >
          <span
            aria-hidden
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              !ear.listening ? 'bg-dim' : ear.deaf ? 'bg-warn' : 'bg-ok'
            }`}
          />
          <span className={`${WORD} text-muted`}>Ear</span>
          <span className={`truncate ${ear.deaf ? 'text-warn' : 'text-text-2'}`}>
            {earSays.state}
            {earSays.detail && <span className={DETAIL}> · {earSays.detail}</span>}
          </span>
        </span>

        {/* Slot 4 — What the wall shows */}
        <span
          className="inline-flex min-w-0 shrink items-center gap-1.5 border-l border-border pl-1.5 @min-[520px]:pl-2 text-text-2"
          data-testid="stage-slot-wall"
          title={`Wall: ${wall.label}`}
        >
          <span
            aria-hidden
            className={`h-2 w-2.5 shrink-0 rounded-[2px] border ${
              wall.connected ? 'border-ok bg-ok/25' : 'border-dim bg-transparent'
            }`}
          />
          <span className={`${WORD} text-muted`}>Wall</span>
          <span className="truncate text-text-2">
            {wallSays.state}
            {wallSays.detail && <span className={DETAIL}> · {wallSays.detail}</span>}
          </span>
        </span>

        {/* Slot 5 — Anything lost */}
        <span
          className="inline-flex min-w-0 flex-1 items-center gap-1.5 border-l border-border pl-1.5 @min-[520px]:pl-2"
          data-testid="stage-slot-lost"
          data-lost-count={lost.count}
          title={lost.count > 0 ? `Lost: ${lostText}` : 'Nothing lost'}
        >
          {/*
            With something lost the count leads and the word goes ("2 lost ·
            Ear quiet · Film camera", "2 lost" when narrow); with nothing lost
            it reads "Lost None", or "0 lost" once the words have gone, the
            shortest phrase that still says which slot it is: "None" alone
            reads as Armed's "None" beside it, and on air at 1024 x 768 the
            row had no room for "None lost" (55-2 lines in `npm run liveshow`).
          */}
          {lost.count > 0 ? (
            <span className="truncate font-medium text-warn">
              {lost.count} lost<span className={DETAIL}> · {lostText}</span>
            </span>
          ) : (
            <>
              <span className={`${WORD} text-muted`}>Lost</span>
              <span className="whitespace-nowrap text-muted">
                <span className={air ? 'hidden @min-[640px]:inline' : 'hidden @min-[520px]:inline'}>None</span>
                <span className={air ? '@min-[640px]:hidden' : '@min-[520px]:hidden'}>0 lost</span>
              </span>
            </>
          )}
        </span>
      </div>

      {onToggleStageMode && (
        <button
          type="button"
          role="switch"
          aria-checked={stageMode}
          aria-label="Stage mode"
          onClick={onToggleStageMode}
          data-testid="desk-stage-mode"
          title="Stage mode: darken the desk and phone around the plate"
          data-stage-keep=""
          className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-sm border px-2 font-sans text-[12px] font-medium transition-colors ${
            stageMode
              ? 'border-lit bg-lit text-on-lit'
              : 'border-border-strong bg-elevated text-text-2 hover:bg-hover hover:text-text'
          }`}
        >
          <Moon size={12} className="shrink-0" aria-hidden />
          <span className={DETAIL}>{stageMode ? 'Stage mode on' : 'Stage mode'}</span>
        </button>
      )}
    </div>
  );
});
