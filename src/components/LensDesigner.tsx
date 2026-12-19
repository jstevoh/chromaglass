/**
 * Your Lens Types (PLAN 31f-5): make one from any built-in, change its numbers
 * and see each change on the plate as it is made, save it to the shelf, take
 * a `.lenses.json` file to another machine or load one in.
 *
 * Making, changing and loading are Pro, as own liquids are (ProMaker.tsx,
 * `lib/lensFile.ts` mayMakeOwnLens): on Free and Home the Design and Load
 * buttons and each lens's Edit give way to the Pro note. What is already on
 * the shelf stays usable on every tier, so a lens made before, or one that
 * came in a preset, keeps drawing after a key lapses, as a liquid keeps
 * pouring.
 *
 * Live: while a draft is open, every change is written to `lensOwn`, so the
 * plate draws through the draft as the numbers move, by the same path a saved
 * lens takes (engine/frame/draw.ts reads `lensOwn`). Cancel puts back the lens
 * that was on before. The numbers and their ranges are `LENS_PROPERTIES`, the
 * file's own; the designer clamps nothing itself, it hands each change to
 * `specToLens`, which holds it to range as a file is held.
 *
 * One component for the Look panel and the phone's Lens sheet (the phone
 * shares, never forks): its buttons and sliders take a finger's size on a
 * coarse pointer.
 */
import { useRef, useState } from 'react';
import { Aperture, Download, Plus, Trash2, Upload } from 'lucide-react';
import type { VisualizerSettings } from '../types';
import {
  LAMP_IMAGE_RANGE, LENS_PROPERTIES, decodeOwnLens, encodeOwnLens, freshLensId, importLensFile, lensFromBuiltIn,
  lensToSpec, shelveLens, specToLens, writeLensFile, type OwnLens, type OwnLensNumberKey,
} from '../lib/lensFile';
import { LENS_TYPE_OPTIONS } from '../lib/lensUi';
import type { LensTypeId } from '../lib/lens';
import { useOwnLenses } from '../hooks/useOwnLenses';
import { ProMakerUpsell, useEffectiveTier } from './ProMaker';

export interface LensDesignerProps {
  settings: VisualizerSettings;
  onUpdate: (patch: Partial<VisualizerSettings>) => void;
  /** The phone's sheet: one column, finger-sized rows. */
  compact?: boolean;
}

const FILE_LIMIT = 512 * 1024;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileName = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lenses'}.lenses.json`;

/** Enough places to show the step's precision, no more. */
const fmt = (v: number, step: number) => v.toFixed(Math.max(0, Math.min(4, Math.ceil(-Math.log10(step)))));

function Row({ label, hint, value, min, max, step, onChange, testId }: {
  label: string; hint: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; testId?: string;
}) {
  return (
    <label className="block mb-2" title={hint}>
      <div className="flex justify-between text-[12px] text-text-2">
        <span>{label}</span>
        <span className="tabular-nums text-muted">{fmt(value, step)}</span>
      </div>
      <input type="range" className="w-full pointer-coarse:h-11" min={min} max={max} step={step} value={value}
        aria-label={label} data-testid={testId} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="text-[12px] text-muted leading-snug">{hint}</div>
    </label>
  );
}

const BTN = 'px-3 py-1.5 pointer-coarse:min-h-11 rounded-md bg-white/10 hover:bg-white/15 text-[12px] flex items-center gap-1.5';

export function LensDesigner({ settings, onUpdate, compact }: LensDesignerProps) {
  const [shelf, setShelf] = useOwnLenses();
  const tier = useEffectiveTier();
  const canMake = tier === 'pro';
  const [draft, setDraft] = useState<OwnLens | null>(null);
  /** What `lensOwn` held when the draft opened, put back on Cancel. */
  const [before, setBefore] = useState<string>('');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn' | 'error'; lines: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const on = decodeOwnLens(settings.lensOwn);

  /** Show the draft on the plate, held to range by the file's own reader. */
  const live = (next: OwnLens) => {
    const kept = specToLens({ ...lensToSpec(next), id: next.id }, next.name || 'draft', new Set(), []);
    setDraft(kept);
    onUpdate({ lensOwn: encodeOwnLens(kept) });
  };

  const open = (lens: OwnLens) => {
    setNotice(null);
    if (!draft) setBefore(settings.lensOwn ?? '');
    live(lens);
  };

  const startFrom = (id: LensTypeId) => {
    const taken = new Set(shelf.map((l) => l.id));
    open(lensFromBuiltIn(id, undefined, taken));
  };

  const cancel = () => {
    setDraft(null);
    onUpdate({ lensOwn: before });
  };

  const save = () => {
    if (!draft) return;
    try {
      const name = draft.name.trim() || 'Untitled lens';
      const taken = new Set(shelf.filter((l) => l.id !== draft.id).map((l) => l.id));
      const id = shelf.some((l) => l.id === draft.id) ? draft.id : (taken.has(draft.id) || !draft.id ? freshLensId(name, taken) : draft.id);
      const lens = { ...draft, id, name };
      setShelf(shelveLens(shelf, lens, tier));
      onUpdate({ lensOwn: encodeOwnLens(lens) });
      setNotice({ tone: 'ok', lines: [`${name} is on the shelf and on the plate.`] });
      setDraft(null);
    } catch (e) {
      setNotice({ tone: 'error', lines: [(e as Error).message] });
    }
  };

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const lines: string[] = [];
    let tone: 'ok' | 'warn' | 'error' = 'ok';
    let running = shelf;
    let added = 0;
    for (const f of Array.from(files)) {
      try {
        if (f.size > FILE_LIMIT) throw new Error('larger than a lens file can be (512 KB)');
        const r = importLensFile(await f.text(), running, tier);
        running = r.shelf;
        added += r.lenses.length;
        lines.push(`${f.name}: ${r.lenses.map((l) => l.name).join(', ')}${r.replaces.length ? ` (${r.replaces.length} updated)` : ''}`);
        if (r.warnings.length) { tone = 'warn'; lines.push(...r.warnings.map((w) => `  ${w}`)); }
      } catch (e) {
        tone = 'error';
        lines.push(`${f.name}: ${(e as Error).message}`);
      }
    }
    if (added) setShelf(running);
    setNotice({ tone: added ? tone : 'error', lines });
    if (fileRef.current) fileRef.current.value = '';
  };

  const remove = (l: OwnLens) => {
    if (!window.confirm(`Take ${l.name} off the shelf?`)) return;
    setShelf(shelf.filter((x) => x.id !== l.id));
  };

  const setNum = (key: OwnLensNumberKey, v: number) => draft && live({ ...draft, [key]: v });

  return (
    <div data-testid="lens-designer" className="mb-4">
      <div className="text-[13px] font-medium text-text mb-1">Your Lens Types</div>
      <p className="text-[12px] text-muted mb-2 leading-snug">
        {canMake
          ? <>Start from any lens above and change its glass: focal length, stop, distortion, falloff, blades, squeeze, field curvature, dispersion, a prism&apos;s facets. The plate shows each change as you make it. A <code>.lenses.json</code> file takes them to another machine.</>
          : <>Lenses already on the shelf, and any that came in a preset, draw on every tier.</>}
      </p>

      <ProMakerUpsell id="lenses" what="Make your own lenses">
        Start from any built-in Lens Type and change its glass, number by number, with the plate showing each change.
        Every built-in lens stays yours to use.
      </ProMakerUpsell>

      {canMake && !draft && (
        <div className="flex flex-wrap gap-2 mb-2">
          <select className="bg-white/5 rounded px-2 py-1.5 pointer-coarse:min-h-11 text-[12px]" value="" aria-label="Design a lens, starting from"
            data-testid="lens-design" onChange={(e) => { if (e.target.value) startFrom(e.target.value as LensTypeId); }}>
            <option value="">Design a lens from…</option>
            {LENS_TYPE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          <button type="button" onClick={() => fileRef.current?.click()} data-testid="lens-load" className={BTN}>
            <Upload size={12} /> Load a file…
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" multiple hidden
            data-testid="lens-file" onChange={(e) => { void importFiles(e.target.files); }} />
          {shelf.length > 0 && (
            <button type="button" onClick={() => download('my.lenses.json', writeLensFile(shelf))} className={BTN}>
              <Download size={12} /> Save all to a file
            </button>
          )}
        </div>
      )}

      {notice && (
        <div role="status" className={`text-[12px] rounded-md px-3 py-2 mb-2 whitespace-pre-wrap ${
          notice.tone === 'error' ? 'bg-red-500/15 text-red-200' : notice.tone === 'warn' ? 'bg-amber-500/15 text-amber-100' : 'bg-emerald-500/15 text-emerald-100'}`}>
          {notice.lines.join('\n')}
        </div>
      )}

      {!draft && shelf.length > 0 && (
        <ul className="mb-2 divide-y divide-white/5" data-testid="lens-shelf">
          {shelf.map((l) => (
            <li key={l.id} className="flex items-center gap-2 py-1.5">
              <button type="button" className={`text-left flex-1 min-w-0 pointer-coarse:min-h-11 ${on?.id === l.id ? 'text-text' : 'text-text-2'}`}
                aria-pressed={on?.id === l.id} onClick={() => onUpdate({ lensOwn: encodeOwnLens(l) })} title="Draw through this lens">
                <div className="text-[13px] truncate">{l.name}{on?.id === l.id ? ' · on' : ''}</div>
                <div className="text-[12px] text-muted truncate">{l.actsOn === 'camera' ? 'Camera' : 'Projector'} · from {l.from || 'a file'}</div>
              </button>
              {canMake && <button type="button" data-testid="lens-edit" className="text-[12px] px-2 py-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded bg-white/5 hover:bg-white/10" onClick={() => open(l)}>Edit</button>}
              <button type="button" aria-label={`Save ${l.name} to a file`} className="flex items-center justify-center p-1.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded bg-white/5 hover:bg-white/10"
                onClick={() => download(fileName(l.name), writeLensFile([l]))}><Download size={12} /></button>
              <button type="button" aria-label={`Remove ${l.name}`} className="flex items-center justify-center p-1.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded bg-white/5 hover:bg-red-500/20"
                onClick={() => remove(l)}><Trash2 size={12} /></button>
            </li>
          ))}
        </ul>
      )}

      {draft && canMake && (
        <div className="rounded-lg border border-white/10 p-3 mb-2" data-testid="lens-draft">
          <div className="flex items-center gap-2 mb-3">
            <Aperture size={14} className="text-muted" />
            <span className="text-[12px] uppercase tracking-[0.2em] text-muted">
              {shelf.some((l) => l.id === draft.id) ? 'Edit lens' : 'New lens'}{draft.from ? ` · from ${draft.from}` : ''}
            </span>
          </div>
          <input type="text" value={draft.name} placeholder="Name" maxLength={40} aria-label="Name"
            className="w-full bg-white/5 rounded px-2 py-1.5 pointer-coarse:min-h-11 text-[13px] mb-2" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <input type="text" value={draft.description} placeholder="What it is, in a line" maxLength={200} aria-label="Description"
            className="w-full bg-white/5 rounded px-2 py-1.5 pointer-coarse:min-h-11 text-[12px] mb-3" onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <div className="flex flex-wrap gap-2 mb-3">
            <label className="flex items-center gap-1.5 text-[12px] text-text-2">
              Mounted on
              <select className="bg-white/5 rounded px-2 py-1 pointer-coarse:min-h-11" value={draft.actsOn} aria-label="Mounted on"
                onChange={(e) => live({ ...draft, actsOn: e.target.value as OwnLens['actsOn'] })}>
                <option value="projector">the projector</option>
                <option value="camera">the camera</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-[12px] text-text-2">
              Mapping
              <select className="bg-white/5 rounded px-2 py-1 pointer-coarse:min-h-11" value={draft.mapping} aria-label="Mapping"
                onChange={(e) => live({ ...draft, mapping: e.target.value as OwnLens['mapping'] })}>
                <option value="rectilinear">rectilinear (straight lines stay straight)</option>
                <option value="equidistant">equidistant (fisheye)</option>
              </select>
            </label>
          </div>
          <div className={compact ? '' : 'grid grid-cols-1 md:grid-cols-2 gap-x-6'}>
            {LENS_PROPERTIES.filter((p) => p.on === 'both' || p.on === draft.actsOn).map((p) => (
              <Row key={p.key} label={p.label} hint={p.hint} min={p.min} max={p.max} step={p.step}
                value={draft[p.key]} onChange={(v) => setNum(p.key, v)} testId={`lens-prop-${p.key}`} />
            ))}
            {draft.actsOn === 'projector' && (
              <>
                <Row label="Lamp image, long" hint="mm. The lamp's filament imaged in the pupil; 0 lets the aperture alone set the blur" {...LAMP_IMAGE_RANGE}
                  value={draft.lampImageMm[0]} onChange={(v) => live({ ...draft, lampImageMm: [v, draft.lampImageMm[1]] })} />
                <Row label="Lamp image, short" hint="mm. The filament's short side; Classic overhead's is 32 x 16" {...LAMP_IMAGE_RANGE}
                  value={draft.lampImageMm[1]} onChange={(v) => live({ ...draft, lampImageMm: [draft.lampImageMm[0], v] })} />
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            <button type="button" onClick={save} data-testid="lens-save" className={`${BTN} bg-emerald-500/20 hover:bg-emerald-500/30`}>
              <Plus size={12} /> Save to the shelf
            </button>
            <button type="button" onClick={cancel} className={BTN}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
