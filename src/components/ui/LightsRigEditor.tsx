/*
  Load-in Venue Rig patch editor (PLAN 63-3): compact small-club fixture group
  editor with one-click templates, per-group Locate flash, pan/tilt safe-box
  sliders, Flash Limit toggle, and Save/Load `.chromaglass-rig.json`.
*/
import { useRef, useState } from 'react';
import { Download, FileUp, FolderOpen, Trash2 } from 'lucide-react';
import { LIT, Slider } from './index';
import {
  ACCENT_TRIGGERS, CAPTURE_CLUB_RIG, DIMMER_CURVES, LIGHTS_ROLES, RIG_FILE_EXT, RIG_TEMPLATES,
  formatSlotList, groupFromTemplate, nextFreeChannel, normalizeRigGroup, normalizeVenueRig,
  parseRigFile, parseSlotList, serializeRigFile,
  type AccentTrigger, type DimmerCurve, type LightsRole, type RigFixtureGroup, type RigGroupOverflow, type VenueRig,
} from '../../lib/lightsRig';
import {
  CLUB_FIXTURE_PRESETS, FIXTURE_FILE_ACCEPT, parseFixtureBytes,
  type ParsedFixtureMode, type ParsedFixtureProfile,
} from '../../lib/fixtureLibrary';
import { LIGHTS_ZONES, type LightsZone } from '../../lib/plateZones';
import { downloadText } from '../../lib/userPresets';
import { fileText } from '../../lib/strangerFile';

function GroupRow({
  group,
  overflow,
  locating,
  canLocate,
  touch,
  testId,
  onChange,
  onRemove,
  onLocate,
}: {
  group: RigFixtureGroup;
  overflow?: RigGroupOverflow;
  locating: boolean;
  canLocate: boolean;
  touch: boolean;
  testId: string;
  onChange: (next: RigFixtureGroup) => void;
  onRemove: () => void;
  onLocate: () => void;
}) {
  const [slotsDraft, setSlotsDraft] = useState(formatSlotList(group.slots));
  const field = touch ? 'h-11 rounded-xl text-[13px]' : 'h-8 rounded-lg text-[12px]';
  const btn = touch ? 'min-h-11 rounded-xl px-3 text-[13px]' : 'min-h-8 rounded-lg px-2.5 text-[11px]';

  const commitSlots = () => {
    const slots = parseSlotList(slotsDraft);
    const cells = group.role === 'bar' ? (group.cells ?? 1) : 1;
    const minStride = slots.length * cells;
    const next = normalizeRigGroup({ ...group, slots, stride: Math.max(group.stride, minStride) });
    if (next) {
      setSlotsDraft(formatSlotList(next.slots));
      onChange(next);
    }
  };

  const setField = (patch: Partial<RigFixtureGroup>) => {
    const next = normalizeRigGroup({ ...group, ...patch });
    if (next) {
      setSlotsDraft(formatSlotList(next.slots));
      onChange(next);
    }
  };

  const pan = group.panBounds ?? [0.25, 0.75];
  const tilt = group.tiltBounds ?? [0.2, 0.65];

  return (
    <div
      className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5"
      data-testid={`${testId}-group-${group.id}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          value={group.name}
          onChange={(e) => onChange({ ...group, name: e.target.value })}
          onBlur={() => setField({ name: group.name })}
          aria-label="Fixture group name"
          data-testid={`${testId}-group-name-${group.id}`}
          className={`${field} min-w-0 flex-1 border border-white/10 bg-white/5 px-2.5 text-text outline-none focus:border-accent-border`}
        />
        <select
          value={group.role}
          onChange={(e) => setField({ role: e.target.value as LightsRole })}
          aria-label="Fixture role"
          data-testid={`${testId}-group-role-${group.id}`}
          className={`${field} border border-white/10 bg-white/5 px-2 uppercase text-text outline-none focus:border-accent-border`}
        >
          {LIGHTS_ROLES.map((r) => (
            <option key={r} value={r} className="bg-gray-900">{r}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={onLocate}
          disabled={!canLocate}
          aria-pressed={locating}
          data-testid={`${testId}-group-locate-${group.id}`}
          title={`Flash ${group.name} at 50% white for two seconds`}
          className={`${btn} flex-none border font-medium transition-all disabled:opacity-45 ${locating ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
        >
          {locating ? 'Locating…' : 'Locate'}
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${group.name}`}
          data-testid={`${testId}-group-remove-${group.id}`}
          className={`${btn} flex-none border border-white/10 bg-white/5 text-dim hover:text-red-300`}
        >
          <Trash2 size={13} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <label className="flex flex-col gap-0.5 text-[10px] text-dim">
          Univ
          <input
            type="number"
            min={0}
            max={32767}
            value={group.universe}
            onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setField({ universe: n }); }}
            className={`${field} w-full border border-white/10 bg-white/5 px-2 font-mono text-text outline-none`}
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-dim">
          Start ch
          <input
            type="number"
            min={1}
            max={512}
            value={group.start}
            onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setField({ start: n }); }}
            className={`${field} w-full border border-white/10 bg-white/5 px-2 font-mono text-text outline-none`}
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-dim">
          Count
          <input
            type="number"
            min={1}
            max={170}
            value={group.count}
            onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setField({ count: n }); }}
            className={`${field} w-full border border-white/10 bg-white/5 px-2 font-mono text-text outline-none`}
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-dim">
          Stride
          <input
            type="number"
            min={1}
            max={512}
            value={group.stride}
            onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) setField({ stride: n }); }}
            className={`${field} w-full border border-white/10 bg-white/5 px-2 font-mono text-text outline-none`}
          />
        </label>
      </div>

      {group.role !== 'hold' && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-dim">
            <span>Wall zone</span>
            <select
              value={group.zone ?? 'auto'}
              onChange={(e) => {
                const z = e.target.value as LightsZone;
                setField({ zone: z === 'auto' ? undefined : z });
              }}
              data-testid={`${testId}-group-zone-${group.id}`}
              className={`${field} border border-white/10 bg-white/5 px-2 text-text outline-none`}
            >
              {LIGHTS_ZONES.map((z) => (
                <option key={z} value={z} className="bg-gray-900">
                  {z === 'auto' ? 'Auto (by stage layout)' : z === 'edge' ? 'Edge ring' : z === 'edge-left' ? 'Left edge strip' : z === 'edge-right' ? 'Right edge strip' : z[0].toUpperCase() + z.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-dim">
            <span>Curve</span>
            <select
              value={group.dimmerCurve ?? 'linear'}
              onChange={(e) => {
                const c = e.target.value as DimmerCurve;
                setField({ dimmerCurve: c === 'linear' ? undefined : c });
              }}
              data-testid={`${testId}-group-curve-${group.id}`}
              className={`${field} border border-white/10 bg-white/5 px-2 text-text outline-none`}
            >
              {DIMMER_CURVES.map((c) => (
                <option key={c} value={c} className="bg-gray-900">
                  {c === 'square' ? 'Smooth (x²)' : 'Linear'}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-dim">
            <span>Tint</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={group.whiteBalance ?? 0}
              onChange={(e) => {
                const wb = Number(e.target.value);
                setField({ whiteBalance: wb === 0 ? undefined : wb });
              }}
              aria-label="Colour temperature white balance"
              data-testid={`${testId}-group-wb-${group.id}`}
              className="w-20 accent-accent"
            />
            <span className="w-10 font-mono text-[10px]">
              {(group.whiteBalance ?? 0) === 0 ? '0' : (group.whiteBalance ?? 0) < 0 ? `W${Math.round(Math.abs(group.whiteBalance!) * 100)}` : `C${Math.round(group.whiteBalance! * 100)}`}
            </span>
          </label>
        </div>
      )}

      {group.role === 'bar' && (
        <label className="flex items-center gap-2 text-[11px] text-dim">
          <span>Cells / bar</span>
          <input
            type="number"
            min={1}
            max={170}
            value={group.cells ?? 1}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) setField({ cells: n, stride: Math.max(1, Math.round(n)) * group.slots.length });
            }}
            className={`${field} w-20 border border-white/10 bg-white/5 px-2 font-mono text-text outline-none`}
          />
        </label>
      )}

      {group.role === 'accent' && (
        <label className="flex items-center gap-2 text-[11px] text-dim">
          <span>Trigger</span>
          <select
            value={group.trigger ?? 'any'}
            onChange={(e) => setField({ trigger: e.target.value as AccentTrigger })}
            className={`${field} border border-white/10 bg-white/5 px-2 text-text outline-none`}
          >
            {ACCENT_TRIGGERS.map((t) => (
              <option key={t} value={t} className="bg-gray-900">{t}</option>
            ))}
          </select>
        </label>
      )}

      {group.role === 'hold' && (
        <Slider
          label="Hold level (survives blackout)"
          value={group.hold ?? 0}
          min={0}
          max={1}
          step={0.01}
          onChange={(v) => setField({ hold: v })}
          display={`${Math.round((group.hold ?? 0) * 100)}%`}
          touch={touch}
          testId={`${testId}-group-hold-${group.id}`}
        />
      )}

      {group.role === 'mover' && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-white/[0.06] bg-black/20 p-2">
          <div className="flex items-center justify-between text-[11px] text-dim">
            <span>Safe pan/tilt box (keeps beams off screen)</span>
            <button
              type="button"
              onClick={() => setField({ mirrorPair: !group.mirrorPair })}
              aria-pressed={Boolean(group.mirrorPair)}
              data-testid={`${testId}-group-mirror-${group.id}`}
              className={`rounded-md border px-2 py-0.5 text-[11px] ${group.mirrorPair ? LIT : 'border-white/10 bg-white/5 text-text-2'}`}
            >
              Mirror L/R
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Slider
              label="Pan min"
              value={pan[0]}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => setField({ panBounds: [Math.min(v, pan[1]), pan[1]] })}
              display={`${Math.round(pan[0] * 100)}%`}
              touch={touch}
              testId={`${testId}-group-pan-min-${group.id}`}
            />
            <Slider
              label="Pan max"
              value={pan[1]}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => setField({ panBounds: [pan[0], Math.max(v, pan[0])] })}
              display={`${Math.round(pan[1] * 100)}%`}
              touch={touch}
              testId={`${testId}-group-pan-max-${group.id}`}
            />
            <Slider
              label="Tilt min"
              value={tilt[0]}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => setField({ tiltBounds: [Math.min(v, tilt[1]), tilt[1]] })}
              display={`${Math.round(tilt[0] * 100)}%`}
              touch={touch}
              testId={`${testId}-group-tilt-min-${group.id}`}
            />
            <Slider
              label="Tilt max"
              value={tilt[1]}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => setField({ tiltBounds: [tilt[0], Math.max(v, tilt[0])] })}
              display={`${Math.round(tilt[1] * 100)}%`}
              touch={touch}
              testId={`${testId}-group-tilt-max-${group.id}`}
            />
          </div>
        </div>
      )}

      <label className="flex flex-col gap-0.5 text-[10px] text-dim">
        Channel slots
        <input
          value={slotsDraft}
          onChange={(e) => setSlotsDraft(e.target.value)}
          onBlur={commitSlots}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          spellCheck={false}
          aria-label="DMX channel slots"
          className={`${field} w-full border border-white/10 bg-white/5 px-2 font-mono text-[11px] text-text-2 outline-none focus:border-accent-border`}
        />
      </label>
      {overflow && (
        <p
          className="text-[11px] leading-snug text-amber-300"
          role="status"
          data-testid={`${testId}-group-overflow-${group.id}`}
        >
          {overflow.fits} of {overflow.count} fit in channels 1–512
        </p>
      )}
    </div>
  );
}

export function LightsRigEditor({
  rig,
  ceiling,
  energy,
  flashLimit,
  defaultUniverse,
  canLocate,
  locating,
  locatingGroupId,
  touch = false,
  testId = 'lights-out',
  onRigChange,
  onFlashLimitChange,
  onLocateGroup,
}: {
  rig: VenueRig | null;
  ceiling: number;
  energy: number;
  flashLimit: boolean;
  defaultUniverse: number;
  canLocate: boolean;
  locating: boolean;
  locatingGroupId: string | null;
  touch?: boolean;
  testId?: string;
  onRigChange: (next: VenueRig | null) => void;
  onFlashLimitChange: (on: boolean) => void;
  onLocateGroup: (groupId: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const fixtureFileRef = useRef<HTMLInputElement | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [importedProfile, setImportedProfile] = useState<ParsedFixtureProfile | null>(null);
  const current: VenueRig = rig ?? { name: 'Club Rig', ceiling, energy, flashLimit, vivid: true, fixtures: [] };
  const overflowById = new Map((rig?.overflow ?? []).map((entry) => [entry.id, entry]));

  const commitRig = (next: VenueRig) => {
    setFileError(null);
    onRigChange(normalizeVenueRig({ ...next, ceiling, energy, flashLimit }));
  };

  const addTemplate = (tpl: (typeof RIG_TEMPLATES)[number]) => {
    const added = groupFromTemplate(tpl, current.fixtures, defaultUniverse);
    commitRig({ ...current, fixtures: [...current.fixtures, added] });
  };

  const addGroupBlueprint = (idBase: string, blueprint: Omit<RigFixtureGroup, 'id' | 'start'>) => {
    const used = new Set(current.fixtures.map((g) => g.id));
    let id = idBase;
    let n = 2;
    while (used.has(id)) { id = `${idBase}-${n++}`; }
    const start = nextFreeChannel(current.fixtures, defaultUniverse);
    commitRig({
      ...current,
      fixtures: [...current.fixtures, { ...blueprint, id, universe: defaultUniverse, start }],
    });
  };

  const addImportedMode = (profile: ParsedFixtureProfile, mode: ParsedFixtureMode) => {
    const slug = `${profile.name}-${mode.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fixture';
    addGroupBlueprint(slug.slice(0, 48), mode.group);
    setImportedProfile(null);
  };

  const loadFixtureFile = async (file: File | null) => {
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const profile = await parseFixtureBytes(bytes, file.name);
      setFileError(null);
      if (profile.modes.length === 1) {
        addImportedMode(profile, profile.modes[0]);
      } else {
        setImportedProfile(profile);
      }
    } catch (err) {
      setImportedProfile(null);
      setFileError(err instanceof Error ? err.message : 'Could not read fixture profile.');
    }
  };

  const updateGroup = (index: number, nextGroup: RigFixtureGroup) => {
    const fixtures = current.fixtures.map((g, i) => (i === index ? nextGroup : g));
    commitRig({ ...current, fixtures });
  };

  const removeGroup = (index: number) => {
    const fixtures = current.fixtures.filter((_, i) => i !== index);
    if (fixtures.length === 0) {
      onRigChange(null);
    } else {
      commitRig({ ...current, fixtures });
    }
  };

  const saveFile = () => {
    const slug = (current.name ?? 'venue-rig')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'venue-rig';
    downloadText(`${slug}${RIG_FILE_EXT}`, serializeRigFile({ ...current, ceiling, energy, flashLimit }));
  };

  const loadFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await fileText(file);
      const loaded = parseRigFile(text);
      setFileError(null);
      onRigChange(loaded);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Could not read venue rig file.');
    }
  };

  const chip = touch ? 'min-h-11 rounded-xl px-3 text-[13px]' : 'min-h-8 rounded-lg px-2.5 text-[11px]';

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-black/25 p-3" data-testid={`${testId}-rig-editor`}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={current.name ?? ''}
          placeholder="Venue name (e.g. Main Room)"
          onChange={(e) => commitRig({ ...current, name: e.target.value })}
          aria-label="Venue rig name"
          data-testid={`${testId}-rig-name`}
          className={`${touch ? 'h-11 rounded-xl text-[13px]' : 'h-8 rounded-lg text-[12px]'} min-w-0 flex-1 border border-white/10 bg-white/5 px-2.5 text-text outline-none focus:border-accent-border`}
        />
        <button
          type="button"
          onClick={saveFile}
          disabled={current.fixtures.length === 0}
          data-testid={`${testId}-rig-save`}
          title={`Save this venue patch as ${RIG_FILE_EXT}`}
          className={`${chip} inline-flex items-center gap-1.5 border border-white/10 bg-white/5 text-text-2 hover:bg-white/10 disabled:opacity-45`}
        >
          <Download size={12} /> Save rig
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          data-testid={`${testId}-rig-load`}
          title={`Load a ${RIG_FILE_EXT} venue patch`}
          className={`${chip} inline-flex items-center gap-1.5 border border-white/10 bg-white/5 text-text-2 hover:bg-white/10`}
        >
          <FolderOpen size={12} /> Load rig
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.chromaglass-rig.json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = '';
            void loadFile(f);
          }}
        />
      </div>

      {fileError && (
        <div className="text-[11px] text-red-300" role="alert" data-testid={`${testId}-rig-error`}>
          {fileError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-dim">Add group:</span>
        {RIG_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => addTemplate(tpl)}
            data-testid={`${testId}-tpl-${tpl.id}`}
            title={`Add ${tpl.label} at the next free DMX channel`}
            className={`${chip} border border-white/10 bg-white/5 text-text-2 hover:bg-white/10`}
          >
            + {tpl.shortLabel}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value=""
          onChange={(e) => {
            const preset = CLUB_FIXTURE_PRESETS.find((p) => p.id === e.target.value);
            if (preset) addGroupBlueprint(preset.id, preset.group);
          }}
          aria-label="Add club fixture preset"
          data-testid={`${testId}-club-preset`}
          className={`${chip} max-w-[230px] border border-white/10 bg-white/5 text-text-2 outline-none`}
        >
          <option value="" className="bg-gray-900">+ Club fixture preset…</option>
          {CLUB_FIXTURE_PRESETS.map((p) => (
            <option key={p.id} value={p.id} className="bg-gray-900">
              {p.manufacturer} {p.model} ({p.modeName})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => fixtureFileRef.current?.click()}
          data-testid={`${testId}-fixture-import`}
          title="Import a GDTF (.gdtf / description.xml) or Open Fixture Library (.json) fixture profile"
          className={`${chip} inline-flex items-center gap-1.5 border border-white/10 bg-white/5 text-text-2 hover:bg-white/10`}
        >
          <FileUp size={12} /> Import GDTF / OFL
        </button>
        <input
          ref={fixtureFileRef}
          type="file"
          accept={FIXTURE_FILE_ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = '';
            void loadFixtureFile(f);
          }}
        />
      </div>

      {importedProfile && (
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-lg border border-accent-border/40 bg-white/[0.04] p-2"
          data-testid={`${testId}-fixture-modes`}
        >
          <span className="text-[11px] text-text">
            {importedProfile.manufacturer} {importedProfile.name} — pick DMX mode:
          </span>
          {importedProfile.modes.map((m) => (
            <button
              key={m.name}
              type="button"
              onClick={() => addImportedMode(importedProfile, m)}
              className={`${chip} border border-white/15 bg-white/10 text-text hover:bg-white/15`}
            >
              {m.name} ({m.channelCount}ch)
            </button>
          ))}
          <button
            type="button"
            onClick={() => setImportedProfile(null)}
            className={`${chip} border border-white/10 bg-transparent text-dim hover:text-text`}
          >
            Cancel
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => commitRig(CAPTURE_CLUB_RIG)}
          data-testid={`${testId}-load-capture`}
          title="Load the Capture 2026 small-club reference rig (Universe 0, Ch 1–120)"
          className={`${chip} border border-white/10 bg-white/5 text-text-2 hover:bg-white/10`}
        >
          Capture 2026 Club Rig
        </button>
        <button
          type="button"
          onClick={() => onFlashLimitChange(!flashLimit)}
          aria-pressed={flashLimit}
          data-testid={`${testId}-flash-limit`}
          title="Cap accent/blinder flashes room-wide at ≤ 3 Hz"
          className={`${chip} border transition-all ${flashLimit ? LIT : 'border-white/10 bg-white/5 text-text-2'}`}
        >
          Flash Limit ≤ 3 Hz
        </button>
        {rig && (
          <button
            type="button"
            onClick={() => onRigChange(null)}
            data-testid={`${testId}-rig-clear`}
            title="Switch back to simple single-wash mode"
            className={`${chip} border border-white/10 bg-white/5 text-dim hover:text-text`}
          >
            Simple wash mode
          </button>
        )}
      </div>

      {current.fixtures.length === 0 ? (
        <p className="text-[11px] text-dim">
          Click a template above or load Capture 2026 Club Rig to patch multi-fixture groups.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {current.fixtures.map((g, i) => (
            <GroupRow
              key={g.id}
              group={g}
              overflow={overflowById.get(g.id)}
              locating={locating && locatingGroupId === g.id}
              canLocate={canLocate}
              touch={touch}
              testId={testId}
              onChange={(next) => updateGroup(i, next)}
              onRemove={() => removeGroup(i)}
              onLocate={() => onLocateGroup(g.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
