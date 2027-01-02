/*
  Phone remote Stage Lights card (PLAN 63-3): touch-friendly Rig Ceiling,
  Rig Energy, and Locate controls shown on a connected phone remote whenever
  the laptop's show server has Stage Lights active.
*/
import { LIT } from './index';
import type { LightsOutState } from '../../app/lightsNow';

export function RemoteLightsCard({
  lights,
  connected,
  onCeiling,
  onEnergy,
  onLocate,
}: {
  lights: LightsOutState;
  connected: boolean;
  onCeiling: (v: number) => void;
  onEnergy: (v: number) => void;
  onLocate: (on: boolean) => void;
}) {
  if (!lights.on) return null;
  const ceiling = Math.max(0, Math.min(1, lights.ceiling));
  const energy = Math.max(0, Math.min(1, lights.energy ?? 0.5));
  const groups = lights.rig?.fixtures?.length ?? 0;

  return (
    <div
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
      data-testid="remote-lights-card"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12px] font-semibold uppercase tracking-[0.2em] text-dim">Stage Lights</div>
          <div className="truncate text-[12px] text-text-2">
            {!lights.pro
              ? 'Needs Pro licence on the show laptop'
              : groups > 0
                ? `${lights.rig?.name || 'Venue Rig'} · ${groups} groups → ${lights.host}`
                : `${lights.count} × ${lights.order.toUpperCase()} → ${lights.host}`}
          </div>
        </div>
        <button
          type="button"
          disabled={!connected || !lights.pro}
          aria-pressed={lights.locating}
          onClick={() => onLocate(!lights.locating)}
          data-testid="remote-lights-locate"
          className={`min-h-11 flex-none rounded-xl border px-3.5 text-[12px] font-semibold transition-all disabled:opacity-45 ${
            lights.locating ? LIT : 'border-white/10 bg-white/5 text-text'
          }`}
        >
          {lights.locating ? 'Locating…' : 'Locate'}
        </button>
      </div>

      <label className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-text-2">Rig Ceiling</span>
          <span className="font-mono tabular-nums text-text">{Math.round(ceiling * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={ceiling}
          disabled={!connected || !lights.pro}
          onChange={(e) => onCeiling(Number(e.target.value))}
          data-testid="remote-rig-ceiling"
          className="h-11 w-full accent-amber-400"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-text-2">Rig Energy</span>
          <span className="font-mono tabular-nums text-text">{Math.round(energy * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={energy}
          disabled={!connected || !lights.pro}
          onChange={(e) => onEnergy(Number(e.target.value))}
          data-testid="remote-rig-energy"
          className="h-11 w-full accent-amber-400"
        />
      </label>
    </div>
  );
}
