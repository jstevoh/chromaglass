import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { PALETTE } from '../../constants';
import { LIT } from '../ui';
import { DEFAULT_LIQUID_TYPES } from '../../types';
import { padDoor, type PadDoor } from '../../lib/padDoor';
import { eventTime } from '../../lib/relayClock';
import { PAD_LAYOUT_HELP, PAD_LAYOUT_LABELS, padLayoutBindings, type PadLayout } from '../../lib/padLayouts';
import { PAD_TOOL_LABELS, padTargetLabel, type PadTarget } from '../../lib/padTarget';
import { padCaption } from '../../lib/padCaption';
import type { MidiTarget } from '../../lib/midi';

/**
 * The APC40's grid on the phone (PLAN 30c, 51c-5): the same four layouts,
 * the liquid pads held as long as a finger is on them, through the same engine
 * (lib/padDoor.ts into app/usePadHits.ts). Every feature ships its phone
 * version, and this is the controller's: a phone in the other hand is a
 * grid of pads too.
 *
 * Laid from `padLayoutBindings`, the board's own, so the phone cannot drift
 * from the APC40: row for row and pad for pad it is the same grid, and the
 * row of pickers under it is Track Select. A pen's pressure is the squeeze
 * (aftertouch's); a finger has none a browser can read, so it is a full one.
 * Projectors shows its Decks pad here read-only; Decks and the crossfade are
 * played on the phone's Mix sheet.
 */
const LAYOUTS: PadLayout[] = ['tools-colours', 'liquids-colours', 'liquids-tools', 'projectors'];
const ROWS = 5, COLS = 8;
const liquidOf = (id?: string) => DEFAULT_LIQUID_TYPES.find(l => l.id === id);

/** What a pad or a picker shows: its colour if it has one, the liquid's own if it is a liquid's, else grey. */
function swatch(t: MidiTarget): string {
  if (t.kind === 'pad' && t.dye !== undefined) return PALETTE[t.dye]?.hex ?? '#888888';
  if (t.kind === 'dye') return PALETTE[t.paletteIndex]?.hex ?? '#888888';
  if (t.kind === 'setting') return '#94a3b8';
  const liq = t.kind === 'pad' || t.kind === 'hand' ? liquidOf(t.liquid) : undefined;
  return liq?.own ?? liq?.color ?? '#5b6472';
}
function caption(t: MidiTarget, layout: PadLayout): string {
  if (t.kind === 'dye') return PALETTE[t.paletteIndex]?.name.split(' ').pop() ?? '';
  if (t.kind === 'hand') return t.tool ? PAD_TOOL_LABELS[t.tool] : liquidOf(t.liquid)?.name ?? '';
  if (t.kind === 'setting') return t.key === 'projDeck' ? 'Decks' : '';
  if (t.kind !== 'pad') return '';
  // The grid's first column names its row, and Liquids × Tools' top row its columns.
  if (layout === 'liquids-tools') return t.tool ? PAD_TOOL_LABELS[t.tool] : '';
  if (t.lane !== 0) return '';
  return t.tool ? PAD_TOOL_LABELS[t.tool] : liquidOf(t.liquid)?.name ?? '';
}

export function PhonePads({ testId = 'phone-pads', door, disabled = false }: {
  testId?: string;
  door?: PadDoor | null;
  disabled?: boolean;
}) {
  const [layout, setLayout] = useState<PadLayout>('tools-colours');
  const [picked, setPicked] = useState<number | null>(null);
  const held = useRef(new Set<number>());
  const doorRef = useRef<PadDoor | null>(null);
  doorRef.current = door !== undefined ? door : padDoor();
  const all = padLayoutBindings(layout, []);
  const grid: (MidiTarget | null)[] = Array.from({ length: ROWS * COLS }, () => null);
  for (const b of all) {
    if (b.source.kind === 'note' && b.source.number < ROWS * COLS && (b.target.kind === 'pad' || b.target.kind === 'setting')) {
      grid[(ROWS - 1 - Math.floor(b.source.number / COLS)) * COLS + (b.source.number % COLS)] = b.target;
    }
  }
  const pickers = all.filter(b => b.source.kind === 'note' && b.source.number >= ROWS * COLS).sort((a, b) => a.source.channel - b.source.channel);

  const squeezeOf = (e: ReactPointerEvent) => (e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1);
  const down = (i: number, t: PadTarget) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    held.current.add(i);
    doorRef.current?.hit(i, t, squeezeOf(e), eventTime(e.timeStamp, performance.now()));
  };
  const move = (i: number) => (e: ReactPointerEvent) => { if (!disabled && held.current.has(i) && e.pointerType === 'pen') doorRef.current?.press(i, squeezeOf(e)); };
  const up = (i: number) => () => { if (held.current.delete(i)) doorRef.current?.lift(i); };
  /*
    Let go of every held pad when the grid goes: closing the sheet with the
    other hand, or a layout switch remounting the pads, loses the pointer
    capture, and the pointerup that would lift the hold never arrives.
  */
  const liftAll = () => { for (const k of held.current) doorRef.current?.lift(k); held.current.clear(); };
  useEffect(() => liftAll, []);
  useEffect(() => { if (disabled) liftAll(); }, [disabled]);

  return (
    <div className="flex flex-col gap-1.5" data-testid={testId}>
      <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Pad layout">
        {LAYOUTS.map(l => (
          <button
            key={l}
            onClick={() => { liftAll(); setLayout(l); setPicked(null); }}
            disabled={disabled}
            role="radio"
            aria-checked={layout === l}
            className={`min-h-[44px] rounded-lg border px-1 text-[12px] disabled:opacity-65 ${layout === l ? LIT : 'border-white/10 text-text-2'}`}
            data-testid={`${testId}-layout-${l}`}
          >
            {PAD_LAYOUT_LABELS[l]}
          </button>
        ))}
      </div>
      {/*
        The pads are struck in time, so the whole cell is the pad (Fitts's
        law, PLAN 55-47). Drawn as 41 px squares with a 4 px gap at 390 px,
        each button was 41 px across, under the 44 pt a fingertip needs (Apple's
        HIG, and phoneTabs.mjs's floor for the tabs), and a strike that landed
        in a gap played nothing. Now the grid has no gap and each button pads
        its swatch by 2 px: the button is the 44.5 px cell, the swatch and the
        gap between swatches look exactly as before, and a strike between two
        pads plays the nearer one. Track Select under it the same way.
        `npm run fingertargets` measures both.

        A caption is the whole name, on two lines when it is wider than its
        swatch, broken at a syllable with a hyphen (lib/padCaption.ts): at
        12 px in a 40.5 px swatch, one line with an ellipsis cut Splatter,
        Streak, Alcohol, Orange and Ferrofluid, three on every layout (PLAN
        55-47d). The caption has no side padding, so Streak, which has no
        break, fits on its line.
      */}
      <div className="grid grid-cols-8 select-none" style={{ touchAction: 'none' }}>
        {grid.map((t, i) => t && (
          <button
            key={`${layout}-${i}`}
            onPointerDown={t.kind === 'pad' ? down(i, t) : undefined}
            onPointerMove={t.kind === 'pad' ? move(i) : undefined}
            onPointerUp={t.kind === 'pad' ? up(i) : undefined}
            onPointerCancel={t.kind === 'pad' ? up(i) : undefined}
            onLostPointerCapture={t.kind === 'pad' ? up(i) : undefined}
            onContextMenu={e => e.preventDefault()}
            disabled={disabled || t.kind !== 'pad'}
            aria-label={t.kind === 'pad' ? padTargetLabel(t, id => liquidOf(id)?.name ?? id, d => PALETTE[d]?.name ?? `Dye ${d + 1}`) : `Pad ${i + 1}: ${caption(t, layout)}`}
            className="group aspect-square min-h-[40px] p-0.5 disabled:opacity-65"
            data-testid={`${testId}-pad-${i}`}
          >
            <span
              className="flex h-full w-full items-end justify-center overflow-hidden rounded-md border border-black/40 text-[12px] leading-none text-black/80 group-active:brightness-150"
              style={{ backgroundColor: swatch(t) }}
              data-pad-swatch
            >
              <span className="w-full pb-0.5 text-center" data-pad-caption>{i < COLS || layout !== 'liquids-tools' ? padCaption(caption(t, layout)) : ''}</span>
            </span>
          </button>
        ))}
      </div>
      {/*
        The picked colour or tool is lit the way every chosen state on the
        phone is (LIT, as the layout row above): `npm run switches` found the
        old white border alone read on against off at 1.00:1 by fill, so on
        a dark sheet a picked pad did not look picked (PLAN 30c-6). The dye
        swatch stays as the inset bar along the bottom, so the colour still
        shows through the lit fill.
      */}
      <div className="grid grid-cols-8" role="radiogroup" aria-label="Track select">
        {pickers.map((b, i) => (
          <button
            key={`${layout}-pick-${i}`}
            onClick={() => {
              if (disabled) return;
              const t = b.target;
              if (t.kind === 'hand' || t.kind === 'dye') { doorRef.current?.pick(t); setPicked(i); }
            }}
            disabled={disabled}
            role="radio"
            aria-checked={picked === i}
            aria-label={caption(b.target, layout)}
            className="flex min-h-[48px] p-0.5 disabled:opacity-65"
            data-testid={`${testId}-pick-${i}`}
          >
            <span
              className={`flex min-w-0 flex-1 items-center justify-center overflow-hidden rounded-md border text-[12px] leading-tight ${picked === i ? LIT : 'border-white/10 text-text-2'}`}
              style={b.target.kind === 'dye' ? { boxShadow: `inset 0 -6px 0 ${swatch(b.target)}` } : undefined}
            >
              <span className="block w-full text-center" data-pad-caption>{padCaption(caption(b.target, layout))}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="text-[13px] leading-snug text-muted">
        {layout === 'projectors'
          ? `${PAD_LAYOUT_HELP[layout]} On the phone, switch Decks and move the crossfade in Mix.`
          : `${PAD_LAYOUT_HELP[layout]} Hold a pad and it keeps going: Drip drips, Pour pours, Press presses.`}
      </p>
    </div>
  );
}
