/*
  Stage Lights (Art-Net out, PLAN 63-1): one shared control block for Settings
  → Stage → Wall on the desk and the Wall & Mapping sheet on the phone (`touch`
  lifts targets to 44 px). Shown only while a show server is connected to send
  UDP (`useLightsOut()` non-null), matching `OscOutRow`.
*/
import { useEffect, useState } from 'react';
import { LIT, Slider } from './index';
import { Info } from '../Info';
import { LIGHTS_ORDERS, lightsOutLine, type LightsOrder } from '../../lib/lightsOut';
import { configureLightsOut, locateLightsOut, useLightsOut } from '../../app/lightsNow';

export function LightsOutRow({ touch = false, testId = 'lights-out' }: {
  touch?: boolean;
  testId?: string;
}) {
  const lights = useLightsOut();
  const [hostDraft, setHostDraft] = useState(lights?.host ?? '127.0.0.1');
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    if (lights) {
      setHostDraft(lights.host);
      setRefused(false);
    }
  }, [lights?.host]);

  if (!lights) return null;

  const commitHost = () => {
    if (hostDraft.trim() === lights.host) { setRefused(false); return; }
    setRefused(!configureLightsOut({ host: hostDraft }));
  };

  const btn = touch ? 'min-h-11 rounded-xl px-4 text-[14px]' : 'min-h-9 rounded-lg px-3 text-[13px]';
  const field = touch ? 'h-11 rounded-xl text-[14px]' : 'h-9 rounded-lg text-[12px]';

  return (
    <div className="mt-5 flex flex-col gap-3 border-t border-white/[0.07] pt-4" data-testid={`${testId}-section`}>
      <div className="text-[13px] font-medium text-text">Stage Lights (Art-Net)</div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => configureLightsOut({ on: !lights.on })}
          aria-pressed={lights.on}
          data-testid={testId}
          title="Send the plate's colours to house DMX lights or Capture over Art-Net"
          className={`${btn} flex-none border font-medium transition-all ${lights.on ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
        >
          Stage lights
        </button>
        <input
          value={hostDraft}
          onChange={(e) => { setHostDraft(e.target.value); setRefused(false); }}
          onBlur={commitHost}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          aria-label="Art-Net node IP address"
          aria-invalid={refused}
          inputMode="decimal"
          spellCheck={false}
          data-testid={`${testId}-host`}
          className={`${field} w-36 border bg-white/5 px-3 font-mono outline-none focus:border-accent-border ${refused ? 'border-red-400/60' : 'border-white/10'}`}
        />
        <button
          type="button"
          onClick={() => locateLightsOut(!lights.locating)}
          disabled={!lights.on || !lights.pro}
          aria-pressed={lights.locating}
          data-testid={`${testId}-locate`}
          title="Flash patched fixtures at 50% white for two seconds to verify your club DMX patch"
          className={`${btn} flex-none border font-medium transition-all disabled:opacity-50 ${lights.locating ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
        >
          {lights.locating ? 'Locating…' : 'Locate'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-[11px] text-dim">
          Universe
          <input
            type="number"
            min={0}
            max={32767}
            value={lights.universe}
            onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) configureLightsOut({ universe: n }); }}
            data-testid={`${testId}-universe`}
            className={`${field} w-full border border-white/10 bg-white/5 px-2.5 font-mono text-text outline-none focus:border-accent-border`}
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-dim">
          Fixtures
          <input
            type="number"
            min={1}
            max={170}
            value={lights.count}
            onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) configureLightsOut({ count: n }); }}
            data-testid={`${testId}-count`}
            className={`${field} w-full border border-white/10 bg-white/5 px-2.5 font-mono text-text outline-none focus:border-accent-border`}
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-dim">
          Start ch
          <input
            type="number"
            min={1}
            max={512}
            value={lights.start}
            onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) configureLightsOut({ start: n }); }}
            data-testid={`${testId}-start`}
            className={`${field} w-full border border-white/10 bg-white/5 px-2.5 font-mono text-text outline-none focus:border-accent-border`}
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-dim">
          Order
          <select
            value={lights.order}
            onChange={(e) => configureLightsOut({ order: e.target.value as LightsOrder })}
            data-testid={`${testId}-order`}
            className={`${field} w-full border border-white/10 bg-white/5 px-2 font-mono uppercase text-text outline-none focus:border-accent-border`}
          >
            {LIGHTS_ORDERS.map((o) => (
              <option key={o} value={o} className="bg-gray-900">{o.toUpperCase()}</option>
            ))}
          </select>
        </label>
      </div>

      <Slider
        label="Rig Ceiling"
        value={lights.ceiling}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => configureLightsOut({ ceiling: v })}
        display={`${Math.round(lights.ceiling * 100)}%`}
        touch={touch}
        testId={`${testId}-ceiling`}
      />

      <span className="text-[12px] leading-snug text-dim" data-testid={`${testId}-says`}>
        {refused ? 'Not an IPv4 address. Type it like 127.0.0.1, 2.0.0.20 or 192.168.1.255.' : lightsOutLine(lights)}
      </span>
      <Info>
        Sends the plate's dye layers to an Art-Net DMX node or Capture 2026 (Pro). <span className="text-white/70">Rig Ceiling</span> caps room brightness so house lights frame the projection instead of washing it out; <span className="text-white/70">Locate</span> flashes 50% white for two seconds to check your patch at load-in.
      </Info>
    </div>
  );
}
