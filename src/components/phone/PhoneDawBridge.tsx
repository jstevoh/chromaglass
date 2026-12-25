import { useState } from 'react';
import { Radio, Trash2 } from 'lucide-react';
import { DAW_SLOTS, dawInstanceLabel, type DawBridgeStatus } from '../../lib/dawBridge';
import { followDawInstance } from '../../app/dawNow';
import { LEARNABLE_SETTINGS, sourceLabel, targetLabel, type MidiTarget } from '../../lib/midi';
import { canUseHomeFeature } from '../../lib/tierGates';
import type { MidiController } from '../../hooks/useMidi';
import { livePresetId } from '../../presets';
import type { AudioSource } from '../../app/shared';
import { LIT } from '../ui';

export interface PhoneDawBridgeProps {
  audioSource: AudioSource;
  onAudioSource: (s: AudioSource) => void;
  dawStatus?: DawBridgeStatus;
  midi?: MidiController;
  presets: { id: string; name: string }[];
}

/** The More sheet's DAW bridge switch and slot bindings (PLAN.md 13.7a). */
export function PhoneDawBridge({ audioSource, onAudioSource, dawStatus, midi, presets }: PhoneDawBridgeProps) {
  const [slotIdx, setSlotIdx] = useState(0);
  const [settingKey, setSettingKey] = useState<string>(String(LEARNABLE_SETTINGS[0]?.key ?? 'audioImpact'));
  const slotBindings = (midi?.map.bindings ?? []).filter(b => b.source.kind === 'slot');
  const chosenSetting = LEARNABLE_SETTINGS.find(s => String(s.key) === settingKey) ?? LEARNABLE_SETTINGS[0];
  const chosenTarget: MidiTarget | null = chosenSetting
    ? { kind: 'setting', key: chosenSetting.key, min: chosenSetting.min, max: chosenSetting.max }
    : null;
  const isLearning = !!(midi?.learning && chosenTarget && JSON.stringify(midi.learning.target) === JSON.stringify(chosenTarget));
  const dawOn = audioSource === 'daw';
  const dawLocked = !!(dawStatus?.locked || !canUseHomeFeature());
  const instances = dawStatus?.instances ?? [];
  const showSwitcher = !dawLocked && (instances.length > 1 || (!dawStatus?.on && instances.length > 0));
  const presetName = (id: string) => presets.find(p => p.id === livePresetId(id))?.name;

  return (
    <div className="mt-3 flex flex-col gap-2" data-testid="phone-daw-bridge">
      <div className="text-[12px] font-bold uppercase tracking-widest text-muted">DAW bridge</div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onAudioSource(dawOn ? 'none' : 'daw')}
          aria-pressed={dawOn}
          disabled={dawLocked && !dawOn}
          data-testid="phone-daw-switch"
          className={`flex h-12 shrink-0 items-center gap-2 rounded-lg border px-4 text-[14px] font-medium disabled:opacity-45 ${dawOn ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'}`}
        >
          <Radio size={16} />
          <span>{dawOn ? 'DAW on' : 'DAW'}</span>
        </button>
        {/* Wrap cleanly beside the 48 px DAW button instead of truncating at 259 px on a 390 px phone (PLAN 55-13c). */}
        <span className="min-w-0 flex-1 text-[13px] leading-snug text-muted" data-testid="phone-daw-status">
          {dawLocked
            ? 'Part of Home'
            : dawStatus?.error
              ? dawStatus.error
              : dawStatus?.on
                ? dawInstanceLabel(dawStatus)
                : instances.length > 0
                  ? `${instances.length} waiting`
                  : dawOn
                    ? 'Listening on 127.0.0.1:9024'
                    : 'Audio, transport and 32 slots from Logic or Live'}
        </span>
      </div>
      {showSwitcher && (
        <select
          value={dawStatus?.on ? (dawStatus.instance ?? '') : ''}
          onChange={e => { if (e.target.value) followDawInstance(e.target.value); }}
          aria-label="Followed DAW bridge instance"
          data-testid="phone-daw-instance-select"
          className="h-12 min-w-0 rounded-lg border border-border bg-elevated px-3 text-[14px] text-text outline-none"
        >
          {!dawStatus?.on && <option value="" disabled>Switch to plugin…</option>}
          {instances.map(inst => (
            <option key={inst.instance} value={inst.instance}>{dawInstanceLabel(inst)}</option>
          ))}
        </select>
      )}
      {midi && !dawLocked && (
        <div className="flex flex-col gap-1.5" data-testid="phone-daw-slots">
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={slotIdx}
              onChange={e => setSlotIdx(Number(e.target.value))}
              aria-label="DAW bridge slot"
              data-testid="phone-daw-slot-select"
              className="h-12 min-w-0 rounded-lg border border-border bg-elevated px-3 text-[14px] text-text outline-none"
            >
              {Array.from({ length: DAW_SLOTS }, (_, i) => (
                <option key={i} value={i}>{`Slot ${i + 1}`}</option>
              ))}
            </select>
            <select
              value={settingKey}
              onChange={e => setSettingKey(e.target.value)}
              aria-label="Setting for DAW bridge slot"
              data-testid="phone-daw-target-select"
              className="h-12 min-w-0 rounded-lg border border-border bg-elevated px-3 text-[14px] text-text outline-none"
            >
              {LEARNABLE_SETTINGS.map(s => (
                <option key={String(s.key)} value={String(s.key)}>{s.label}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => { if (chosenTarget) midi.bindSlot(slotIdx, chosenTarget); }}
              data-testid="phone-daw-bind"
              className="flex h-12 items-center justify-center rounded-lg border border-border-strong bg-elevated px-3 text-[14px] font-medium text-text active:bg-active"
            >
              {`Bind Slot ${slotIdx + 1}`}
            </button>
            <button
              type="button"
              aria-pressed={isLearning}
              onClick={() => {
                if (!chosenTarget) return;
                if (isLearning) midi.cancelLearn();
                else midi.learn(chosenTarget, 'absolute');
              }}
              data-testid="phone-daw-learn"
              className={`flex h-12 items-center justify-center rounded-lg border px-3 text-[14px] font-medium ${isLearning ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'}`}
            >
              {isLearning ? 'Move a slot…' : 'Learn from DAW'}
            </button>
          </div>
          {slotBindings.length > 0 && (
            <div className="flex flex-col gap-1" data-testid="phone-daw-binding-list">
              {slotBindings.map(b => (
                <div
                  key={b.id}
                  data-testid={`phone-daw-binding-${b.source.number}`}
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-border bg-elevated pl-3 pr-1 text-[13px]"
                >
                  <span className="shrink-0 font-mono text-muted">{sourceLabel(b.source)}</span>
                  <span className="min-w-0 flex-1 leading-snug text-text">{targetLabel(b.target, presetName)}</span>
                  <button
                    type="button"
                    onClick={() => midi.removeBinding(b.id)}
                    aria-label={`Remove ${sourceLabel(b.source)} binding`}
                    data-testid={`phone-daw-slot-remove-${b.source.number}`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-muted active:bg-active"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
