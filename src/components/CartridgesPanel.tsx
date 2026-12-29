import { memo, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import {
  addCartridgeText,
  applyCartridgePreset,
  removeCartridge,
  resetHardwareMap,
  setActiveCartridge,
  setCartridgeParam,
  setHardwareSlotOverride,
  triggerCartridgeButton,
  updateHardwareMapOptions,
  updateHardwareMapProfile,
  useCartridgeShelf,
} from '../app/cartridgeShelf';
import {
  resolveCgL1Slot,
  SYSTEM_HARDWARE_ACTIONS,
  type CartridgeControl,
  type CartridgeManifest,
  type CgL1Slot,
  type HardwareBinding,
} from '../lib/cartridge';
import { fileText } from '../lib/strangerFile';
import { LIT, Slider, SwitchPill } from './ui';

/**
 * Shared Visual Cartridges & CG-L1 Hardware Controls panel (Desktop Desk + Phone).
 *
 * Uses ChromaGlass's Slider primitive (never mixing knobs and sliders in one panel,
 * holding `npm run panelkinds`) plus a touch-native 2D Tilt/XY Dish pad, switches,
 * triggers, choice pills, color/palette pickers, presets, and 3-layer CG-L1 hardware
 * slot customization.
 */

const EDITABLE_SLOTS: ReadonlyArray<{ slot: CgL1Slot; label: string; group: string }> = [
  { slot: 'input.turn', label: 'INPUT Turn', group: 'Chicken-Head' },
  { slot: 'music.left', label: 'MUSIC Left', group: 'Music ┬' },
  { slot: 'music.right', label: 'MUSIC Right', group: 'Music ┬' },
  { slot: 'music.down', label: 'MUSIC Down', group: 'Music ┬' },
  { slot: 'pulse.turn', label: 'PULSE Turn', group: 'Brass Dial' },
  { slot: 'drift.turn', label: 'DRIFT Turn', group: 'Brass Dial' },
  { slot: 'visuals.left', label: 'VISUALS Left', group: 'Visuals ┬' },
  { slot: 'visuals.right', label: 'VISUALS Right', group: 'Visuals ┬' },
  { slot: 'visuals.down', label: 'VISUALS Down', group: 'Visuals ┬' },
];

function Pad2D({
  ctrl,
  value,
  onChange,
}: {
  ctrl: CartridgeControl;
  value: { x: number; y: number; z?: number };
  onChange: (next: { x: number; y: number; z?: number }) => void;
}) {
  const dragging = useRef(false);
  const update = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.max(-1, Math.min(1, ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1)) * 100) / 100;
    const y = Math.round(Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1)) * 100) / 100;
    onChange(ctrl.hasZ ? { ...value, x, y } : { x, y });
  };
  const release = () => {
    if (!dragging.current) return;
    dragging.current = false;
    if (ctrl.type === 'tilt' && ctrl.spring !== false) {
      onChange({ x: 0, y: 0 });
    }
  };
  const dish = ctrl.type === 'tilt';
  return (
    <div className="flex flex-col gap-1.5" data-testid={`cartridge-pad-${ctrl.key}`}>
      <div className="flex items-center justify-between text-[12px] text-white/75">
        <span>{ctrl.label}</span>
        <span className="font-mono text-[11px] text-dim">
          {value.x.toFixed(2)}, {value.y.toFixed(2)}
        </span>
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={ctrl.label}
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(value.x * 100)}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          update(e);
        }}
        onPointerMove={(e) => { if (dragging.current) update(e); }}
        onPointerUp={release}
        onPointerCancel={release}
        onDoubleClick={() => onChange(ctrl.hasZ ? { x: 0, y: 0, z: 0.5 } : { x: 0, y: 0 })}
        className={`relative mx-auto h-28 w-28 touch-none select-none border border-white/15 bg-black/50 ${
          dish ? 'rounded-full' : 'rounded-xl'
        }`}
      >
        <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white/10" />
        <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/10" />
        <span
          className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.8)]"
          style={{ left: `${(value.x + 1) * 50}%`, top: `${(value.y + 1) * 50}%` }}
        />
      </div>
    </div>
  );
}

function ControlView({
  cart,
  ctrl,
  value,
  touch,
}: {
  cart: CartridgeManifest;
  ctrl: CartridgeControl;
  value: unknown;
  touch: boolean;
}) {
  if (ctrl.type === 'knob' || ctrl.type === 'slider') {
    const num = Number.isFinite(Number(value)) ? Number(value) : Number(ctrl.value || 0);
    const unit = ctrl.unit ? ` ${ctrl.unit}` : '';
    return (
      <div className="-mb-2 last:-mb-3" data-cartridge-ctrl={ctrl.key}>
        <Slider
          label={ctrl.label}
          value={num}
          min={ctrl.min ?? 0}
          max={ctrl.max ?? 1}
          step={ctrl.step ?? ((ctrl.max ?? 1) - (ctrl.min ?? 0)) / 100}
          display={`${Math.round(num * 100) / 100}${unit}`}
          touch={touch}
          onChange={(v) => setCartridgeParam(cart.id, ctrl.key, v)}
        />
      </div>
    );
  }
  if (ctrl.type === 'tilt' || ctrl.type === 'xy') {
    const v = (value && typeof value === 'object' ? value : { x: 0, y: 0 }) as { x: number; y: number; z?: number };
    return (
      <Pad2D
        ctrl={ctrl}
        value={{ x: Number(v.x) || 0, y: Number(v.y) || 0, z: v.z }}
        onChange={(next) => setCartridgeParam(cart.id, ctrl.key, next)}
      />
    );
  }
  if (ctrl.type === 'toggle') {
    const on = Boolean(value);
    return (
      <div className="flex items-center justify-between gap-2 py-1" data-cartridge-ctrl={ctrl.key}>
        <span className="text-[12px] text-white/80">{ctrl.label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={ctrl.label}
          onClick={() => setCartridgeParam(cart.id, ctrl.key, !on)}
          className={`inline-flex items-center justify-center rounded-full px-1 ${touch ? 'min-h-11 min-w-11' : 'min-h-8 min-w-11'}`}
        >
          <SwitchPill on={on} />
        </button>
      </div>
    );
  }
  if (ctrl.type === 'button') {
    return (
      <button
        type="button"
        onClick={() => triggerCartridgeButton(cart.id, ctrl.key)}
        data-testid={`cartridge-btn-${ctrl.key}`}
        className={`w-full rounded-lg border border-amber-400/35 bg-amber-400/15 px-3 text-[12px] font-medium text-amber-200 hover:bg-amber-400/25 active:scale-[0.98] ${
          touch ? 'min-h-11' : 'min-h-8'
        }`}
      >
        {ctrl.label}
      </button>
    );
  }
  if (ctrl.type === 'choice' && ctrl.options?.length) {
    const cur = String(value ?? ctrl.value);
    return (
      <div className="flex flex-col gap-1.5" data-cartridge-ctrl={ctrl.key}>
        <span className="text-[12px] text-white/75">{ctrl.label}</span>
        <div className="flex flex-wrap gap-1.5">
          {ctrl.options.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={cur === opt}
              onClick={() => setCartridgeParam(cart.id, ctrl.key, opt)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                cur === opt
                  ? LIT
                  : 'bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (ctrl.type === 'color') {
    const hex = typeof value === 'string' ? value : '#f5c162';
    return (
      <label className="flex items-center justify-between gap-2 py-1 text-[12px] text-white/80">
        <span>{ctrl.label}</span>
        <input
          type="color"
          value={hex}
          onChange={(e) => setCartridgeParam(cart.id, ctrl.key, e.target.value)}
          className="h-7 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
        />
      </label>
    );
  }
  if (ctrl.type === 'palette') {
    const cols = Array.isArray(value) ? (value as string[]) : ['#dc2626', '#2563eb', '#f8fafc'];
    return (
      <div className="flex items-center justify-between gap-2 py-1">
        <span className="text-[12px] text-white/80">{ctrl.label}</span>
        <div className="flex gap-1.5">
          {cols.map((hex, i) => (
            <input
              key={i}
              type="color"
              value={hex}
              onChange={(e) => {
                const next = [...cols];
                next[i] = e.target.value;
                setCartridgeParam(cart.id, ctrl.key, next);
              }}
              className="h-7 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
            />
          ))}
        </div>
      </div>
    );
  }
  return null;
}

export const CartridgesPanel = memo(function CartridgesPanel({ touch = false }: { touch?: boolean }) {
  const shelf = useCartridgeShelf();
  const fileRef = useRef<HTMLInputElement>(null);
  const [panelIdx, setPanelIdx] = useState(0);
  const [showHw, setShowHw] = useState(false);
  const [hwScope, setHwScope] = useState<'global' | 'target'>('global');

  const active = shelf.cartridges.find((c) => c.id === shelf.activeId) ?? shelf.cartridges[0] ?? null;
  const activeParams = active ? (shelf.params[active.id] || {}) : {};
  const clampedPanelIdx = active && panelIdx < active.panels.length ? panelIdx : 0;
  const activePanel = active?.panels[clampedPanelIdx] ?? null;

  const cartControls = active
    ? active.panels.flatMap((p) => p.controls.map((c) => ({ key: c.key, label: `${p.title}: ${c.label}` })))
    : [];

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await fileText(file);
    addCartridgeText(text);
    setPanelIdx(0);
  };

  return (
    <div className="flex flex-col gap-3" data-testid="cartridges-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {shelf.cartridges.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={active?.id === c.id}
              onClick={() => { setActiveCartridge(c.id); setPanelIdx(0); }}
              className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${
                active?.id === c.id
                  ? LIT
                  : 'bg-white/5 text-white/75 hover:bg-white/10'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[12px] text-white/85 hover:bg-white/10"
          >
            Load .cgcart.json
          </button>
          <input ref={fileRef} type="file" accept=".json" onChange={onFile} className="hidden" />
        </div>
      </div>

      {shelf.error && (
        <p role="status" className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-[12px] text-amber-200">
          {shelf.error}
        </p>
      )}

      {active && (
        <div className="flex flex-col gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[13px] font-medium text-text">{active.name}</div>
              <div className="text-[11px] text-dim">
                by {active.author} · {active.renderer.toUpperCase()} · {active.panels.length} panels
              </div>
            </div>
            {!active.builtinSample && (
              <button
                type="button"
                onClick={() => removeCartridge(active.id)}
                className="text-[11px] text-white/50 hover:text-white/90"
              >
                Remove
              </button>
            )}
          </div>

          {active.presets.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {active.presets.map((preset, idx) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={shelf.presetIndex[active.id] === idx}
                  onClick={() => applyCartridgePreset(active.id, idx)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                    shelf.presetIndex[active.id] === idx
                      ? LIT
                      : 'bg-white/5 text-white/70 hover:bg-white/10'
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          )}

          {active.panels.length > 1 && (
            <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-2" role="tablist">
              {active.panels.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={clampedPanelIdx === idx}
                  onClick={() => setPanelIdx(idx)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    clampedPanelIdx === idx
                      ? LIT
                      : 'bg-white/[0.04] text-white/60 hover:text-white/90'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>
          )}

          {activePanel && (
            <div className="flex flex-col gap-2.5">
              {activePanel.controls.map((ctrl) => (
                <ControlView
                  key={ctrl.key}
                  cart={active}
                  ctrl={ctrl}
                  value={activeParams[ctrl.key] !== undefined ? activeParams[ctrl.key] : ctrl.value}
                  touch={touch}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* CG-L1 Brass Hardware Controls Customizer (3-layer precedence) */}
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
        <button
          type="button"
          aria-expanded={showHw}
          onClick={() => setShowHw((v) => !v)}
          className="flex w-full items-center justify-between text-left text-[12px] font-medium text-white/85"
          data-testid="cartridge-hw-toggle"
        >
          <span>Lamp CG-L1 Hardware Controls</span>
          <span className="text-[11px] text-dim">{showHw ? 'Hide' : 'Customize'}</span>
        </button>

        {showHw && (
          <div className="mt-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label="CG-L1 Profile"
                value={shelf.hardwareMap.profile}
                onChange={(e) => updateHardwareMapProfile(e.target.value as 'living-room' | 'late-night' | 'cartridge-lab')}
                className="rounded-md border border-white/15 bg-black/40 px-2 py-1 text-[12px] text-white"
              >
                <option value="living-room">Living Room (Factory)</option>
                <option value="late-night">Late Night Lamp</option>
                <option value="cartridge-lab">Cartridge Performer</option>
              </select>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-pressed={hwScope === 'global'}
                  onClick={() => setHwScope('global')}
                  className={`rounded px-2 py-1 text-[11px] ${hwScope === 'global' ? LIT : 'text-white/60'}`}
                >
                  Global
                </button>
                <button
                  type="button"
                  aria-pressed={hwScope === 'target'}
                  onClick={() => setHwScope('target')}
                  className={`rounded px-2 py-1 text-[11px] ${hwScope === 'target' ? LIT : 'text-white/60'}`}
                >
                  This Cartridge
                </button>
                <button
                  type="button"
                  onClick={() => resetHardwareMap()}
                  className="rounded px-2 py-1 text-[11px] text-white/60 hover:text-white"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11.5px] text-white/75">
              <span>Allow Cartridges to remap Input &amp; Music</span>
              <button
                type="button"
                role="switch"
                aria-checked={shelf.hardwareMap.allowCartridgeInputMusicRemap}
                onClick={() => updateHardwareMapOptions({ allowCartridgeInputMusicRemap: !shelf.hardwareMap.allowCartridgeInputMusicRemap })}
                className="inline-flex min-h-8 min-w-11 items-center justify-center rounded-full"
              >
                <SwitchPill on={shelf.hardwareMap.allowCartridgeInputMusicRemap} />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              {EDITABLE_SLOTS.map((meta) => {
                const res = resolveCgL1Slot(meta.slot, shelf.hardwareMap, active);
                const val = res.binding.control ? `ctrl:${res.binding.control}` : `act:${res.binding.action || 'none'}`;
                return (
                  <div key={meta.slot} className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="shrink-0 text-white/80">
                      {meta.label} <span className="text-[10px] text-dim">({res.source})</span>
                    </span>
                    <select
                      aria-label={meta.label}
                      value={val}
                      onChange={(e) => {
                        const v = e.target.value;
                        const binding: HardwareBinding | null = v === '__auto__'
                          ? null
                          : v.startsWith('ctrl:')
                            ? { control: v.slice(5) }
                            : { action: v.slice(4) };
                        setHardwareSlotOverride(meta.slot, binding, hwScope, active?.id || '');
                      }}
                      className="max-w-[180px] rounded border border-white/15 bg-black/50 px-1.5 py-1 text-[11px] text-white"
                    >
                      <option value="__auto__">↺ Inherit Default</option>
                      {cartControls.length > 0 && (
                        <optgroup label={`Cartridge (${active?.name})`}>
                          {cartControls.map((c) => (
                            <option key={c.key} value={`ctrl:${c.key}`}>{c.label}</option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Lamp Actions">
                        {SYSTEM_HARDWARE_ACTIONS.map((a) => (
                          <option key={a.id} value={`act:${a.id}`}>{a.label}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                );
              })}
            </div>
            <p className="text-[10.5px] text-dim">
              Kit starter guide for AI coding platforms: <code>kit/CARTRIDGE.md</code>. Dual T-slot hold (5s) is always hard-wired to Safe Mode.
            </p>
          </div>
        )}
      </div>
    </div>
  );
});
