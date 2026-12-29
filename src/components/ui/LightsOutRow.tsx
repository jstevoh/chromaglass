/*
  Stage Lights (Art-Net out, PLAN 63-1, 63-3): one shared control block for
  Settings → Stage → Wall on the desk and the Wall & Mapping sheet on the phone
  (`touch` lifts targets to 44 px). Shown only while a show server is connected
  to send UDP (`useLightsOut()` non-null), matching `OscOutRow`.
*/
import { useEffect, useState } from 'react';
import { LIT, Slider } from './index';
import { Info } from '../Info';
import { LIGHTS_FADE_PRESETS, LIGHTS_ORDERS, LIGHTS_PROTOCOLS, lightsOutLine, sacnMulticastHost, type LightsOrder, type LightsProtocol } from '../../lib/lightsOut';
import { configureLightsOut, locateLightsOut, useLightsOut } from '../../app/lightsNow';
import { LightsRigEditor } from './LightsRigEditor';

export function LightsOutRow({ touch = false, testId = 'lights-out' }: {
  touch?: boolean;
  testId?: string;
}) {
  const lights = useLightsOut();
  const [hostDraft, setHostDraft] = useState(lights?.host ?? '127.0.0.1');
  const [refused, setRefused] = useState(false);
  const [rigOpen, setRigOpen] = useState(false);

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

  const hasRig = Boolean(lights.rig && lights.rig.fixtures.length > 0);
  const showEditor = rigOpen || hasRig;
  const btn = touch ? 'min-h-11 rounded-xl px-4 text-[14px]' : 'min-h-9 rounded-lg px-3 text-[13px]';
  const field = touch ? 'h-11 rounded-xl text-[14px]' : 'h-9 rounded-lg text-[12px]';

  return (
    <div className="mt-5 flex flex-col gap-3 border-t border-white/[0.07] pt-4" data-testid={`${testId}-section`}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13px] font-medium text-text">Stage Lights ({lights.protocol === 'sacn' ? 'sACN E1.31' : 'Art-Net'})</div>
        <button
          type="button"
          onClick={() => setRigOpen((v) => !v)}
          aria-expanded={showEditor}
          data-testid={`${testId}-rig-toggle`}
          className={`${touch ? 'min-h-11 rounded-xl px-3 text-[13px]' : 'min-h-7 rounded-lg px-2.5 text-[11px]'} border transition-all ${
            showEditor ? LIT : 'border-white/10 bg-white/5 text-text-2 hover:bg-white/10'
          }`}
        >
          {hasRig ? `Venue rig (${lights.rig!.fixtures.length})` : (rigOpen ? 'Hide venue rig' : 'Venue rig patch')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {LIGHTS_PROTOCOLS.map((proto: LightsProtocol) => (
          <button
            key={proto}
            type="button"
            onClick={() => configureLightsOut({ protocol: proto })}
            aria-pressed={lights.protocol === proto}
            data-testid={`${testId}-proto-${proto}`}
            className={`${touch ? 'min-h-11 rounded-xl px-3 text-[13px]' : 'min-h-7 rounded-lg px-2.5 text-[11px]'} border font-medium transition-all ${
              lights.protocol === proto ? LIT : 'border-white/10 bg-white/5 text-text-2 hover:bg-white/10'
            }`}
          >
            {proto === 'sacn' ? 'sACN (E1.31)' : 'Art-Net'}
          </button>
        ))}
        {lights.protocol === 'artnet' ? (
          <button
            type="button"
            onClick={() => configureLightsOut({ artSync: !lights.artSync })}
            aria-pressed={lights.artSync}
            data-testid={`${testId}-artsync`}
            title="Send Art-Net ArtSync after each multi-fixture frame to prevent LED pixel-bar tearing"
            className={`${touch ? 'min-h-11 rounded-xl px-3 text-[13px]' : 'min-h-7 rounded-lg px-2.5 text-[11px]'} border transition-all ${
              lights.artSync ? LIT : 'border-white/10 bg-white/5 text-text-2 hover:bg-white/10'
            }`}
          >
            ArtSync
          </button>
        ) : (
          <button
            type="button"
            onClick={() => configureLightsOut({ sacnMulticast: !lights.sacnMulticast })}
            aria-pressed={lights.sacnMulticast}
            data-testid={`${testId}-sacn-multicast`}
            title={`Route sACN universes via IPv4 multicast (${sacnMulticastHost(lights.universe)}) instead of unicast IP`}
            className={`${touch ? 'min-h-11 rounded-xl px-3 text-[13px]' : 'min-h-7 rounded-lg px-2.5 text-[11px]'} border transition-all ${
              lights.sacnMulticast ? LIT : 'border-white/10 bg-white/5 text-text-2 hover:bg-white/10'
            }`}
          >
            {lights.sacnMulticast ? 'Multicast' : 'Unicast'}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => configureLightsOut({ on: !lights.on })}
          aria-pressed={lights.on}
          data-testid={testId}
          title="Send the plate's colours to house DMX lights or Capture over Art-Net or sACN"
          className={`${btn} flex-none border font-medium transition-all ${lights.on ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
        >
          Stage lights
        </button>
        {!(lights.protocol === 'sacn' && lights.sacnMulticast) && (
          <input
            value={hostDraft}
            onChange={(e) => { setHostDraft(e.target.value); setRefused(false); }}
            onBlur={commitHost}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
            aria-label={lights.protocol === 'sacn' ? 'sACN unicast IP address' : 'Art-Net node IP address'}
            aria-invalid={refused}
            inputMode="decimal"
            spellCheck={false}
            data-testid={`${testId}-host`}
            className={`${field} w-36 border bg-white/5 px-3 font-mono outline-none focus:border-accent-border ${refused ? 'border-red-400/60' : 'border-white/10'}`}
          />
        )}
        <button
          type="button"
          onClick={() => locateLightsOut(!(lights.locating && !lights.locatingGroupId))}
          disabled={!lights.on || !lights.pro}
          aria-pressed={lights.locating && !lights.locatingGroupId}
          data-testid={`${testId}-locate`}
          title="Flash patched fixtures at 50% white for two seconds to verify your club DMX patch"
          className={`${btn} flex-none border font-medium transition-all disabled:opacity-50 ${lights.locating && !lights.locatingGroupId ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
        >
          {lights.locating && !lights.locatingGroupId ? 'Locating…' : 'Locate'}
        </button>
      </div>

      {!hasRig && (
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
      )}

      <Slider
        label="Rig Ceiling"
        value={lights.ceiling}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => configureLightsOut({ ceiling: v })}
        display={`${Math.round(lights.ceiling * 100)}%`}
        midiKey="rig:ceiling"
        touch={touch}
        testId={`${testId}-ceiling`}
      />

      <Slider
        label="Rig Energy"
        value={lights.energy}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => configureLightsOut({ energy: v })}
        display={`${Math.round(lights.energy * 100)}%`}
        midiKey="rig:energy"
        touch={touch}
        testId={`${testId}-energy`}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-dim">Fade</span>
        {LIGHTS_FADE_PRESETS.map((ms) => (
          <button
            key={ms}
            type="button"
            onClick={() => configureLightsOut({ fadeMs: ms })}
            aria-pressed={lights.fadeMs === ms}
            data-testid={`${testId}-fade-${ms}`}
            title="Smooth transition time for blackout and Rig Ceiling changes (Hold fixtures stay steady)"
            className={`${touch ? 'min-h-10 rounded-xl px-3 text-[13px]' : 'min-h-7 rounded-lg px-2 text-[11px]'} border transition-all ${
              lights.fadeMs === ms ? LIT : 'border-white/10 bg-white/5 text-text-2 hover:bg-white/10'
            }`}
          >
            {ms === 0 ? 'Instant' : `${ms / 1000}s`}
          </button>
        ))}
      </div>

      {showEditor && (
        <LightsRigEditor
          rig={lights.rig}
          ceiling={lights.ceiling}
          energy={lights.energy}
          flashLimit={lights.flashLimit}
          defaultUniverse={lights.universe}
          canLocate={lights.on && lights.pro}
          locating={lights.locating}
          locatingGroupId={lights.locatingGroupId}
          touch={touch}
          testId={testId}
          onRigChange={(nextRig) => {
            if (!nextRig) setRigOpen(false);
            configureLightsOut({
              rig: nextRig,
              ...(nextRig ? { ceiling: nextRig.ceiling, energy: nextRig.energy, flashLimit: nextRig.flashLimit } : {}),
            });
          }}
          onFlashLimitChange={(on) => configureLightsOut({ flashLimit: on })}
          onLocateGroup={(groupId) => locateLightsOut(!(lights.locating && lights.locatingGroupId === groupId), groupId)}
        />
      )}

      <span className="text-[12px] leading-snug text-dim" data-testid={`${testId}-says`}>
        {refused ? 'Not an IPv4 address. Type it like 127.0.0.1, 2.0.0.20 or 192.168.1.255.' : lightsOutLine(lights)}
      </span>
      <Info>
        Sends the plate's dye layers to an Art-Net DMX node or Capture 2026 (Pro). <span className="text-white/70">Rig Ceiling</span> caps room brightness so house lights frame the projection instead of washing it out; <span className="text-white/70">Rig Energy</span> scales beat accents and mover sweeps (both MIDI-learnable under Tools); <span className="text-white/70">Locate</span> flashes 50% white for two seconds.
      </Info>
    </div>
  );
}
