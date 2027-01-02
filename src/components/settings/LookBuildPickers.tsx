import React, { useRef, useState } from 'react';
import { PALETTE } from '../../constants';
import { PRESETS } from '../../presets';
import { HELD_PRESETS } from '../../lib/lavaHold';
import { REMADE_LOOKS } from '../../lib/remadeLooks';
import { DEFAULT_LIQUID_TYPES, type VisualizerSettings } from '../../types';
import {
  AREA_BANDS, AREA_BAND_NAMES, AREA_R_MAX, AREA_R_MIN, MAX_LOOK_AREAS, MAX_LOOK_DYES, MAX_LOOK_LIQUIDS, POUR_STYLES, POUR_STYLE_NAMES,
  formatLookAreas,
} from '../../lib/lookBuild';
import { lookPartsShown } from '../../lib/lookParts';
import type { PlateArea } from '../../lib/plateAreas';
import { LIT } from '../ui';

/*
  The pickers a look is built with (PLAN 59-54; lib/lookBuild.ts says what the
  five settings are and why they are settings).

  One component for the sheet's Build section, the phone's Looks sheet and the
  remote, because the phone shares and never forks: `thumb` only makes every
  target 44 px tall and the dish wider. Each picker shows what the look has
  now, whether that was picked here or is the look's own, and edits from
  there: the first tap on a built-in's dyes takes its own list and changes
  that, so nobody starts from an empty row to get one colour different. "Its
  own" beside a picker empties the setting again.

  The areas are picked on a drawing of the dish, where they are, as the patch
  bay's are (phone/AreaPicker.tsx): a tap on bare glass puts one there, a tap
  on one picks it, and the picked one is dragged, sized and given its liquid,
  its part of the music and up to three of the look's dyes. A drag is kept
  here until the finger lifts and written once, so the plate (and Undo) hear
  one move and not sixty.
*/
export function LookBuildPickers({ settings, onSetting, lookId, onLay, thumb = false, disabled = false, testId = 'build' }: {
  settings: Partial<VisualizerSettings>;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  /** The look on the plate, for what "its own" is. */
  lookId?: string | null;
  /** Lays the plate again with the look, where the caller can (the sheet): the picture and the pools are only seen then. */
  onLay?: () => void;
  /** Thumb-sized targets (the phone and the remote). */
  thumb?: boolean;
  /** Grey and switch off every picker and the dish when the remote has no live show. */
  disabled?: boolean;
  testId?: string;
}) {
  // Under the sheet's own name for it, which is how `npm run panel` finds a setting's control.
  const onUpdate = onSetting;
  const parts = lookPartsShown(lookId, settings);
  // A look saved from one that has since been remade keeps the old picture (lib/remadeLooks.ts), which the list below no longer holds.
  const aside = PRESETS.some(p => p.id === parts.opening) ? undefined : HELD_PRESETS.find(p => p.id === parts.opening);
  const [picked, setPicked] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ i: number; x: number; y: number } | null>(null);
  const dish = useRef<SVGSVGElement | null>(null);

  const H = thumb ? 'min-h-[44px] px-3 text-[14px]' : 'min-h-[28px] px-2 text-[12px]';
  const chip = (on: boolean) => `${H} rounded-lg border ${on ? LIT : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'}`;
  const SIZE = thumb ? 240 : 200;
  const hex = (i: number) => PALETTE[i]?.hex ?? '#888888';
  const head = (label: string, byHand: boolean, key: keyof VisualizerSettings, note: string) => (
    <div className="mb-1.5 mt-4 flex items-center justify-between gap-2">
      <span className={`${thumb ? 'text-[14px]' : 'text-[13px]'} font-medium opacity-80`}>{label}</span>
      <span className="flex items-center gap-2 text-[12px] opacity-60">
        {byHand ? 'picked here' : note}
        {byHand && (
          <button type="button" className={`${chip(false)} whitespace-nowrap`} onClick={() => onSetting({ [key]: '' } as Partial<VisualizerSettings>)}
            data-testid={`${testId}-own-${key}`}>Its own</button>
        )}
      </span>
    </div>
  );

  // ── Dyes ──
  const setDyes = (dyes: readonly number[]) => onUpdate({ lookDyes: dyes.join(',') });
  const toggleDye = (i: number) => {
    const has = parts.dyes.includes(i);
    if (has && parts.dyes.length > 1) setDyes(parts.dyes.filter(d => d !== i));
    else if (!has && parts.dyes.length < MAX_LOOK_DYES) setDyes([...parts.dyes, i]);
  };

  // ── Pour styles ──
  const togglePour = (s: string) => {
    const has = parts.pours.includes(s);
    if (has && parts.pours.length > 1) onUpdate({ lookPours: parts.pours.filter(p => p !== s).join(',') });
    else if (!has) onUpdate({ lookPours: [...parts.pours, s].join(',') });
  };

  // ── Liquids: a bag, so a bottle counted twice is poured twice as often ──
  const countOf = (id: string) => parts.liquids.filter(l => l === id).length;
  const moreLiquid = (id: string) => {
    const n = countOf(id);
    const rest = parts.liquids.filter(l => l !== id);
    const room = MAX_LOOK_LIQUIDS - rest.length;
    // One more, and round again to none once it has three or the dish is full; never down to an empty dish.
    const next = n >= 3 || n >= room ? 0 : n + 1;
    const bag = [...rest, ...Array<string>(next).fill(id)];
    if (bag.length > 0) onUpdate({ lookLiquids: bag.join(',') });
  };

  // ── Areas ──
  const areas = parts.areas.map((a, i) => (drag && drag.i === i ? { ...a, x: drag.x, y: drag.y } : a));
  const setAreas = (next: readonly PlateArea[]) => onUpdate({ lookAreas: formatLookAreas(next) });
  const at = (e: React.PointerEvent | React.MouseEvent) => {
    const box = dish.current?.getBoundingClientRect();
    if (!box) return null;
    let x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
    // Held on the glass: a middle off the dish is a pool laid on nothing.
    const d = Math.sqrt(x * x + y * y);
    if (d > 0.46) { x *= 0.46 / d; y *= 0.46 / d; }
    return { x: x + 0.5, y: y + 0.5 };
  };
  const addArea = (e: React.MouseEvent) => {
    if (disabled) return;
    const p = at(e);
    if (!p || parts.areas.length >= MAX_LOOK_AREAS) return;
    // The first dye no other area leads with, so a new place is a new colour.
    const used = new Set(parts.areas.map(a => a.dye));
    const n = Math.max(1, parts.dyes.length);
    let dye = 0;
    while (dye < n - 1 && used.has(dye)) dye++;
    setAreas([...parts.areas, { ...p, r: 0.12, liquid: 'water', band: 'any', dye, dyes: [dye] }]);
    setPicked(parts.areas.length);
  };
  const change = (i: number, patch: Partial<PlateArea>) => setAreas(parts.areas.map((a, k) => (k === i ? { ...a, ...patch } : a)));
  const sel = picked !== null && picked < parts.areas.length ? parts.areas[picked] : null;
  const family = (a: PlateArea) => (a.dyes && a.dyes.length ? a.dyes : [a.dye, a.dye + 1]);
  const dyeAt = (k: number) => hex(parts.dyes.length ? parts.dyes[((k % parts.dyes.length) + parts.dyes.length) % parts.dyes.length] : -1);
  const toggleAreaDye = (k: number) => {
    if (picked === null || !sel) return;
    const fam = family(sel);
    const next = fam.includes(k) ? fam.filter(d => d !== k) : [...fam, k].slice(0, 3);
    if (next.length) change(picked, { dye: next[0], dyes: next });
  };

  return (
    <div data-testid={testId}>
      <fieldset disabled={disabled} className={`m-0 min-w-0 border-0 p-0 ${disabled ? 'opacity-65' : ''}`}>
      {head('Dyes', parts.byHand.dyes, 'lookDyes', parts.dyes.length ? 'the look\'s own' : 'a fresh palette each time')}
      <div className="mb-2 flex min-h-[28px] flex-wrap items-center gap-1.5" data-testid={`${testId}-dyes`}>
        {parts.dyes.map((d, k) => (
          <span key={`${d}-${k}`} className="inline-block h-6 w-6 rounded-full border border-white/30" style={{ background: hex(d) }} title={PALETTE[d]?.name} />
        ))}
        {parts.dyes.length === 0 && <span className="text-[12px] opacity-60">None picked: tap colours below.</span>}
      </div>
      <div className={`grid ${thumb ? 'grid-cols-6' : 'grid-cols-8'} gap-1.5`}>
        {PALETTE.map((c, i) => {
          const on = parts.dyes.includes(i);
          return (
            <button key={c.name} type="button" title={c.name} aria-label={c.name} aria-pressed={on} onClick={() => toggleDye(i)}
              data-testid={`${testId}-dye-${i}`}
              className={`${thumb ? 'h-11' : 'h-7'} rounded-md border-2 ${on ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'}`}
              style={{ background: c.hex }} />
          );
        })}
      </div>

      {head('Pour styles', parts.byHand.pours, 'lookPours', 'the look\'s own')}
      <div className="flex flex-wrap gap-1.5" data-testid={`${testId}-pours`}>
        {POUR_STYLES.map(s => (
          <button key={s} type="button" aria-pressed={parts.pours.includes(s)} onClick={() => togglePour(s)} className={chip(parts.pours.includes(s))}
            data-testid={`${testId}-pour-${s}`}>{POUR_STYLE_NAMES[s]}</button>
        ))}
      </div>

      {head('Liquids on the dish', parts.byHand.liquids, 'lookLiquids', parts.liquids.length ? 'the look\'s own' : 'none')}
      <div className="flex flex-wrap gap-1.5" data-testid={`${testId}-liquids`}>
        {DEFAULT_LIQUID_TYPES.map(l => {
          const n = countOf(l.id);
          return (
            <button key={l.id} type="button" aria-pressed={n > 0} onClick={() => moreLiquid(l.id)} className={chip(n > 0)} title={l.description}
              data-testid={`${testId}-liquid-${l.id}`}>{l.name}{n > 1 ? ` ×${n}` : ''}</button>
          );
        })}
      </div>
      <p className="mt-1 text-[12px] leading-snug opacity-60">Tap again for more of one: a bottle counted twice is poured twice as often.</p>

      {head('Areas of the dish', parts.byHand.areas, 'lookAreas', parts.areas.length ? 'the look\'s own' : 'none: the music works from the middle')}
      <div className={`flex ${thumb ? 'flex-col' : 'flex-row'} gap-3`}>
        <svg ref={dish} width={SIZE} height={SIZE} viewBox="0 0 1 1" className="shrink-0 touch-none select-none rounded-full" role="group"
          aria-disabled={disabled || undefined}
          aria-label="The dish: tap bare glass to add an area, tap an area to pick it, drag it to move it" data-testid={`${testId}-dish`}>
          <circle cx={0.5} cy={0.5} r={0.49} fill="#0b0910" stroke="#ffffff33" strokeWidth={0.008} onClick={addArea} />
          {areas.map((a, i) => {
            const fam = family(a);
            const on = picked === i;
            return (
              <g key={i} role="button" tabIndex={disabled ? -1 : 0} aria-pressed={on} aria-disabled={disabled || undefined} aria-label={`Area ${i + 1}: ${a.liquid}, ${AREA_BAND_NAMES[a.band]}`}
                data-testid={`${testId}-area-${i}`} className={`${disabled ? 'cursor-not-allowed' : 'cursor-grab'} outline-none`}
                onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setPicked(i); } }}
                onPointerDown={(e) => { if (disabled) return; setPicked(i); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const p = at(e); if (p) setDrag({ i, ...p }); }}
                onPointerMove={(e) => { if (!disabled && drag && drag.i === i) { const p = at(e); if (p) setDrag({ i, ...p }); } }}
                onPointerUp={() => { if (disabled) { setDrag(null); return; } if (drag && drag.i === i) { const moved = Math.abs(drag.x - parts.areas[i].x) + Math.abs(drag.y - parts.areas[i].y) > 0.004; if (moved) change(i, { x: drag.x, y: drag.y }); setDrag(null); } }}
                onPointerCancel={() => setDrag(null)}>
                {/* A target never under 44 px across, as the patch bay's picker holds its own. */}
                <circle cx={a.x} cy={a.y} r={Math.max(a.r, 22 / SIZE)} fill="transparent" />
                <circle cx={a.x} cy={a.y} r={a.r} fill={dyeAt(fam[0])} fillOpacity={on ? 0.95 : 0.6} stroke={on ? '#fff' : 'none'} strokeWidth={0.012} />
                {fam[1] !== undefined && <circle cx={a.x + a.r * 0.35} cy={a.y - a.r * 0.35} r={a.r * 0.4} fill={dyeAt(fam[1])} fillOpacity={on ? 0.95 : 0.6} />}
                <text x={a.x} y={a.y + 0.02} textAnchor="middle" fontSize={0.06} fill="#fff" style={{ pointerEvents: 'none' }}>{i + 1}</text>
              </g>
            );
          })}
        </svg>
        <div className="min-w-0 flex-1 text-[12px]">
          {!sel && (
            <p className="leading-snug opacity-60">
              {parts.areas.length === 0 ? 'Tap the dish to put an area there: a place with its own liquid, its own dyes and its own part of the music.'
                : parts.areas.length >= MAX_LOOK_AREAS ? 'Tap an area to change it.' : 'Tap an area to change it, or bare glass to add one.'}
            </p>
          )}
          {sel && picked !== null && (
            <div className="flex flex-col gap-2" data-testid={`${testId}-area-editor`}>
              <label className="flex items-center gap-2">
                <span className="w-14 shrink-0 opacity-60">Liquid</span>
                <select value={sel.liquid} onChange={(e) => change(picked, { liquid: e.target.value })} data-testid={`${testId}-area-liquid`}
                  className={`${thumb ? 'h-11 text-[16px]' : 'py-1'} min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-2 text-white/85`}>
                  {DEFAULT_LIQUID_TYPES.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 opacity-60">Music</span>
                <span className="flex flex-wrap gap-1">
                  {AREA_BANDS.map(b => (
                    <button key={b} type="button" aria-pressed={sel.band === b} onClick={() => change(picked, { band: b })} className={chip(sel.band === b)}
                      data-testid={`${testId}-area-band-${b}`}>{AREA_BAND_NAMES[b]}</button>
                  ))}
                </span>
              </div>
              <label className="flex items-center gap-2">
                <span className="w-14 shrink-0 opacity-60">Size</span>
                <input type="range" min={AREA_R_MIN} max={AREA_R_MAX} step={0.01} value={sel.r} data-testid={`${testId}-area-size`}
                  onChange={(e) => change(picked, { r: Number(e.target.value) })} className={`${thumb ? 'h-11' : ''} min-w-0 flex-1`} />
              </label>
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 opacity-60">Dyes</span>
                <span className="flex flex-wrap gap-1.5">
                  {parts.dyes.map((d, k) => (
                    <button key={`${d}-${k}`} type="button" title={PALETTE[d]?.name} aria-label={PALETTE[d]?.name} aria-pressed={family(sel).includes(k)}
                      onClick={() => toggleAreaDye(k)} data-testid={`${testId}-area-dye-${k}`}
                      className={`${thumb ? 'h-11 w-11' : 'h-7 w-7'} rounded-full border-2 ${family(sel).includes(k) ? 'border-white' : 'border-transparent opacity-50'}`}
                      style={{ background: hex(d) }} />
                  ))}
                </span>
              </div>
              <button type="button" className={`${chip(false)} self-start`} data-testid={`${testId}-area-remove`}
                onClick={() => { setAreas(parts.areas.filter((_, k) => k !== picked)); setPicked(null); }}>Remove this area</button>
            </div>
          )}
        </div>
      </div>

      {head('Opening picture', parts.byHand.opening, 'lookOpening', parts.opening ? 'the look\'s own' : 'plain pools')}
      <select value={parts.opening} onChange={(e) => onUpdate({ lookOpening: e.target.value })} data-testid={`${testId}-opening`}
        className={`${thumb ? 'h-11 text-[16px]' : 'py-1.5 text-[12px]'} w-full rounded-lg border border-white/10 bg-black/30 px-2 text-white/85`}>
        {!parts.opening && <option value="">Plain pools{parts.areas.length ? ', one in each area' : ''}</option>}
        {parts.opening && <option value="default">Plain pools{parts.areas.length ? ', one in each area' : ''}</option>}
        {aside && <option value={aside.id}>{aside.name}{REMADE_LOOKS[aside.id] ? ', before it was remade' : ''}</option>}
        {PRESETS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <p className="mt-1 text-[12px] leading-snug opacity-60">
        The picture the plate is laid with when the look starts, in this look's dyes. It is seen when the look is laid{onLay ? '' : ': save the look, then Go to it'}.
      </p>
      {onLay && (
        <button type="button" onClick={onLay} className={`${chip(false)} mt-2`} data-testid={`${testId}-lay`}
          title="Clears the plate and lays this look's opening picture, its areas' pools and its liquids">Lay the plate now</button>
      )}

      <div className="mb-1.5 mt-4 text-[13px] font-medium opacity-80">Paper</div>
      <div className="grid grid-cols-2 gap-2">
        {(['paperA', 'paperB'] as const).map((key) => (
          <label key={key} className={`flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2 ${thumb ? 'min-h-[44px]' : 'py-1.5'}`}>
            <span className="text-[13px] font-medium opacity-60">{key === 'paperA' ? 'Paper A' : 'Paper B'}</span>
            <input type="color" value={settings[key] ?? '#000000'} onChange={(e) => onSetting({ [key]: e.target.value } as Partial<VisualizerSettings>)}
              data-testid={`${testId}-${key}`} className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0" />
          </label>
        ))}
      </div>
      <p className="mt-1 text-[12px] leading-snug opacity-60">The backdrop's two colours, seen when Camera is set to Photograph.</p>
      </fieldset>
    </div>
  );
}
