import { Crosshair, Microscope } from 'lucide-react';
import { LIT } from './ui';
import { shotLabel } from '../lib/macroCamera';
import { plateScaleOf, scaleZoomOf } from '../lib/plateScale';
import type { PlateScale, VisualizerSettings } from '../types';

/**
 * Under this plate width the chip goes short (55-40-zoomchip). The Reg / Macro
 * pair (58-1) made the chip 471 px wide, and the plate of a desk 1024 wide is
 * 393: the chip's ends hung over the panels on both sides, up to 39 px each.
 * The short form leaves out only what is said elsewhere: the microscope, which
 * the word Macro repeats, the cut time after Auto, which is in Auto's tooltip
 * and on its own dial, and the wide letter spacing. It stays one row rather
 * than wrapping to two because Blackout's chip hangs under it at a fixed step
 * (`BlackoutChip`), and a second row would land on that. 500 is the full
 * chip's 471, the 8 px it keeps at each side, and room for a longer cut time
 * (12.5 s makes it 484).
 *
 * The short chip sits closer too: 6 px each side of a word, not 8, and 2 px
 * between them, not 4. At the wide spacing it measured 379 of the plate's 393
 * in one Chromium, and in GitHub's it hung over the plate's edge
 * (`npm run layout`, red there and green here), so 7 px a side was no margin
 * for a browser that draws the same words a little wider.
 */
const FULL_CHIP_PLATE_PX = 500;

/**
 * Floating scale / zoom / camera chip over the plate (extracted from App.tsx
 * to keep App.tsx under its size ceiling, PLAN 58-1).
 */
export function MacroZoomChip({
  settings,
  frame,
  onZoom,
  onScale,
  onCamera,
}: {
  settings: VisualizerSettings;
  frame: { top: number; left: number; width: number } | null;
  onZoom: (dir: 1 | -1) => void;
  onScale: (scale: PlateScale) => void;
  onCamera: (mode: 'hold' | 'follow' | 'auto') => void;
}) {
  const scale = plateScaleOf(settings);
  const zoom = scaleZoomOf(settings);
  const short = !!frame && frame.width < FULL_CHIP_PLATE_PX;
  const pad = short ? 'px-1.5' : 'px-2';
  return (
    <div
      style={frame ? { top: frame.top + 8, left: frame.left + frame.width / 2 } : undefined}
      className={`fixed ${frame ? '' : 'top-3 left-1/2 translate-y-9 '}z-40 -translate-x-1/2 flex items-center ${short ? 'gap-0.5' : 'gap-1'} rounded-full border border-white/15 bg-black/60 px-2 py-1 text-[11px] font-bold uppercase ${short ? 'tracking-normal' : 'tracking-widest'} text-white/80 backdrop-blur-xl shadow-2xl`}
      data-testid="macro-zoom"
    >
      {!short && <Microscope size={12} className="ml-1" />}
      <div className="contents" role="radiogroup" aria-label="Scale">
        {(['regular', 'macro'] as const).map(s => (
          <button
            key={s}
            onClick={() => onScale(s)}
            role="radio"
            aria-checked={scale === s}
            data-testid={`macro-scale-${s}`}
            className={`rounded-full ${pad} py-0.5 ${scale === s ? LIT : 'hover:bg-white/15 text-white/60'}`}
          >
            {s === 'regular' ? 'Reg' : 'Macro'}
          </button>
        ))}
      </div>
      <span className="mx-1 h-3 w-px bg-white/20" />
      <button onClick={() => onZoom(-1)} className={`rounded-full ${pad} py-0.5 hover:bg-white/15`} title="Zoom out (− or the wheel over the plate)" aria-label="Zoom out" data-testid="macro-zoom-out">−</button>
      <span className="font-mono tabular-nums" data-testid="macro-zoom-value">{zoom.toFixed(1)}×</span>
      <button onClick={() => onZoom(1)} className={`rounded-full ${pad} py-0.5 hover:bg-white/15`} title="Zoom in (+ or the wheel over the plate)" aria-label="Zoom in" data-testid="macro-zoom-in">+</button>
      {/* Who moves the camera. Alt-drag pans; Alt-click fixes on a spot. Follow wears a crosshair; Auto names its cut (`macroHold`). */}
      <span className="mx-1 h-3 w-px bg-white/20" />
      <div className="contents" role="radiogroup" aria-label="Camera">
        {([
          ['hold', 'Hold', 'Hold still where it is aimed. Alt-drag on the plate to pan, Alt-click to fix on a spot; Evolve wanders it slowly.'],
          ['follow', 'Follow', 'Locked on: rides the liquid where it is aimed and never cuts away. Alt-click on something to follow it.'],
          ['auto', 'Auto', `Picks its own subjects: rides one for Shot Length (${shotLabel(settings.macroHold)}), then cuts to another.`],
        ] as const).map(([mode, label, title]) => (
          <button key={mode} onClick={() => onCamera(mode)} title={title}
            role="radio" aria-checked={(settings.macroCamera ?? 'hold') === mode} data-testid={`macro-camera-${mode}`}
            className={`flex items-center gap-1 rounded-full ${pad} py-0.5 ${(settings.macroCamera ?? 'hold') === mode ? LIT : 'hover:bg-white/15 text-white/60'}`}>
            {mode === 'follow' && <Crosshair size={11} aria-hidden />}
            {label}
            {mode === 'auto' && !short && <span className="font-normal normal-case tracking-normal opacity-70">cuts {shotLabel(settings.macroHold)}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
