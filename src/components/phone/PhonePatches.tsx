import { memo } from 'react';
import { AREA_TARGETS, HAND_VOLUME_MAX, dropperOf, hasSpot, isAreaTarget, placeOf, reachOf, spotPatch } from '../../lib/areaCords';
import { PATCH_TARGETS } from '../../lib/sceneMap';
import type { MusicRole, SceneMapping, VisualizerSettings } from '../../types';
import { featuresFor } from '../settings/patchLists';
import { Slider, Tag } from '../ui';
import { SectionLabel } from './PhoneUi';

/**
 * Every patch cord on the active look (PLAN 38x-6), on the phone's Sound
 * sheet.
 *
 * The sheet used to carry only three music-hand sliders (`HAND_SLIDERS`:
 * Kick Pour, Bass Pulse and Bass Press), so every other cord on a look — the
 * mid's Stream, the energy's Swell, the bass's Heat, a look's own snare stir
 * or area pour — had no depth, Size or Volume under a thumb on the Sound
 * sheet. This lists every cord in `settings.sceneMappings` with its Depth,
 * plus Size for hands (`isAreaTarget` except Bottle) and Volume for pours
 * (`areaPour` without a reagent liquid), calling the same `areaCords` helpers
 * and writing the same `sceneMappings` array the desk's patch bay edits.
 */
const ROLE_NAMES: Record<MusicRole, string> = {
  pulse: 'Pulse',
  heat: 'Heat',
  press: 'Press',
  bloom: 'Kick Bloom',
  stream: 'Stream',
  swell: 'Swell',
  bottle: 'Bottle',
  dose: 'Dose',
  air: 'Air',
  stone: 'Air stone',
  needle: 'Needle',
  spin: 'Spin',
  blow: 'Blow',
};

function sourceLabel(m: SceneMapping, settings: VisualizerSettings): string {
  const source = m.source ?? 'room';
  if (source === 'bands' && m.band) {
    return `${Math.round(m.band[0])}–${Math.round(m.band[1])} Hz`;
  }
  const found = featuresFor(source, settings).find(([v]) => v === m.feature)?.[1] ?? String(m.feature);
  if (source === 'room') return `Room: ${found}`;
  if (source === 'film') return `Film: ${found}`;
  return found;
}

function targetLabel(m: SceneMapping): string {
  if (isAreaTarget(m.setting)) {
    const name = AREA_TARGETS.find(t => t.key === m.setting)?.plate ?? String(m.setting);
    return m.area !== undefined ? `${name} · Area ${m.area + 1}` : name;
  }
  const name = PATCH_TARGETS.find(t => t.key === m.setting)?.label ?? String(m.setting);
  return typeof m.layer === 'number' ? `${name} · Layer ${m.layer + 1}` : name;
}

export const PhonePatches = memo(function PhonePatches({ settings, onSetting }: {
  settings: VisualizerSettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
}) {
  const maps = settings.sceneMappings ?? [];

  const patchCord = (idx: number, patch: Partial<SceneMapping>) => {
    const list = settings.sceneMappings ?? [];
    const cur = list[idx];
    if (!cur) return;
    const next = [...list];
    next[idx] = { ...cur, ...patch };
    onSetting({ sceneMappings: next });
  };

  return (
    <div className="mt-3" data-testid="phone-patch-list">
      <SectionLabel>Patches</SectionLabel>
      {maps.length === 0 ? (
        <p className="text-[12px] text-dim" data-testid="phone-patch-list-empty">No patches on this look.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {maps.map((m, i) => {
            const hand = isAreaTarget(m.setting);
            const showSize = hand && m.setting !== 'areaHue';
            const showVolume = m.setting === 'areaPour' && !m.liquid;
            const showSpot = hasSpot(m);
            const size = showSize ? reachOf(m) : 1;
            const volume = showVolume ? dropperOf(m) : 0;
            const spot = showSpot ? placeOf(m) : null;
            return (
              <div key={i} className="rounded-lg border border-border bg-elevated/50 px-3 pt-2.5 pb-1" data-testid={`phone-patch-${i}`}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="min-w-0 text-[13px] font-medium leading-snug text-text" data-testid={`phone-patch-label-${i}`}>
                    {sourceLabel(m, settings)} → {targetLabel(m)}
                  </span>
                  {m.role && <Tag>{ROLE_NAMES[m.role] ?? m.role}</Tag>}
                </div>
                <div className="[&>*:last-child]:mb-1">
                  <Slider
                    label="Depth"
                    value={m.depth}
                    min={-1}
                    max={1}
                    step={0.01}
                    onChange={(v) => patchCord(i, { depth: v })}
                    display={m.depth.toFixed(2)}
                    touch
                    testId={`phone-patch-depth-${i}`}
                  />
                  {showSize && (
                    <Slider
                      label="Size"
                      value={size}
                      min={0.02}
                      max={1}
                      step={0.01}
                      onChange={(v) => patchCord(i, { size: v })}
                      display={`${Math.round(size * 100)}%`}
                      touch
                      testId={`phone-patch-size-${i}`}
                    />
                  )}
                  {showVolume && (
                    <Slider
                      label="Volume"
                      value={volume}
                      min={0}
                      max={HAND_VOLUME_MAX}
                      step={0.1}
                      onChange={(v) => patchCord(i, v <= 0 ? { volume: undefined, drops: undefined } : { volume: v })}
                      display={volume > 0 ? `${volume.toFixed(1)} dr` : 'wash'}
                      touch
                      testId={`phone-patch-volume-${i}`}
                    />
                  )}
                  {spot && (
                    <div data-testid={`phone-patch-at-${i}`}>
                      <Slider
                        label="Spot across"
                        value={spot[0]}
                        min={-1}
                        max={1}
                        step={0.01}
                        onChange={(v) => patchCord(i, spotPatch(m, 0, v))}
                        display={`${Math.round(spot[0] * 100)}%`}
                        help="Where on the dish this hand works, left to right, when not set to an area."
                        touch
                        testId={`phone-patch-at-x-${i}`}
                      />
                      <Slider
                        label="Spot down"
                        value={spot[1]}
                        min={-1}
                        max={1}
                        step={0.01}
                        onChange={(v) => patchCord(i, spotPatch(m, 1, v))}
                        display={`${Math.round(spot[1] * 100)}%`}
                        help="Where on the dish this hand works, top to bottom, when not set to an area."
                        touch
                        testId={`phone-patch-at-y-${i}`}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
