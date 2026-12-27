import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sheet, LIT, SwitchPill, Toggle } from './ui';
import { SlideMount, presetSwatch } from './ui/Playful';
import { Play, Pause, Square, SkipBack, SkipForward, Plus, Trash2, Copy, ChevronUp, ChevronDown, Clapperboard, Download, FolderOpen } from 'lucide-react';
import { PRESETS, livePresetId, type Preset } from '../presets';
import type { VisualizerSettings } from '../types';
import { ShowSequence, ShowStage, SequencerStatus, StageAdvance, stageId, duplicateSequence, describeStageAdvance, isNamedSectionTarget, GLIDES } from '../lib/sequencer';
import type { SectionKind } from '../lib/songShows';
import { songLabel, type SongRef } from '../lib/songRef';
import { PIN_RANGE, onStep } from '../lib/deskPins';
import { madeHasVisible } from '../lib/strangerFile';
import type { UserPreset } from '../lib/userPresets';
import { MadeCredit, MadeCredits, type MadeCreditEntry } from './MadeFields';

/**
 * The show sequencer: a script for how the plate evolves over a song or a
 * set. Pick a sequence, press play, and the stages take the show from one
 * look to the next — or edit the stages and write your own.
 */

interface SequencerPanelProps {
  sequences: ShowSequence[];
  selectedId: string;
  onSelect: (id: string) => void;
  status: SequencerStatus;
  onPlay: (id?: string) => void;
  onPause: () => void;
  onStop: () => void;
  onNext: () => void;
  onPrev: () => void;
  onGoTo: (index: number) => void;
  onSave: (seq: ShowSequence) => void;
  onRemove: (id: string) => void;
  /** Whether the song's sections are known (section-advance stages need them). */
  hasSections: boolean;
  /** Every preset a stage may name — the built-ins and the user's own. */
  presets?: Preset[];
  /** Save a sequence as a file / load one from a file. */
  onExport?: (seq: ShowSequence) => void;
  onImportFile?: (file: File) => Promise<{ sequence: ShowSequence; presets: UserPreset[]; warnings?: string[] } | string[] | void>;
  /** The song playing now, and how to make a sequence for it. */
  currentSong?: SongRef | null;
  onBindSong?: (seq: ShowSequence, song: SongRef | null) => void;
  onClose: () => void;
  /** Drawn in a desk panel rather than as a sheet (`Sheet embed`). */
  embed?: boolean;
}

/**
 * The rows a stage's editor draws: the glides in `lib/sequencer`, named and
 * ranged by the registry every other surface reads, so a stage cannot set a
 * value the sheet could not.
 */
const OVERRIDE_FIELDS = GLIDES.flatMap(([key, fine]) => {
  const spec = PIN_RANGE.get(String(key));
  return spec ? [{ key, label: spec.label, min: spec.min, max: spec.max, step: spec.step ?? fine, spec }] : [];
});

const STAGE_SECTIONS: SectionKind[] = ['any', 'intro', 'verse', 'chorus', 'bridge', 'drop', 'outro'];

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="flex flex-col gap-1 mb-3">
    <span className="text-[13px] font-medium opacity-60">{label}</span>
    {children}
  </label>
);

const inputCls = 'bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 pointer-coarse:min-h-11 pointer-coarse:text-[16px] text-xs text-white outline-none focus:border-white/40';

export const SequencerPanel: React.FC<SequencerPanelProps> = ({
  sequences, selectedId, onSelect, status, onPlay, onPause, onStop, onNext, onPrev, onGoTo, onSave, onRemove, hasSections, onClose, embed = false,
  presets = PRESETS, onExport, onImportFile, currentSong = null, onBindSong,
}) => {
  const selected = useMemo(() => sequences.find(q => q.id === selectedId) ?? sequences[0], [sequences, selectedId]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileCredits, setFileCredits] = useState<MadeCreditEntry[]>([]);
  const [fileWarnings, setFileWarnings] = useState<string[]>([]);
  const fileNoteRef = useRef<HTMLUListElement>(null);
  /*
    The note stands under the list of stages, beside the button that was
    pressed, and the sequence just loaded has redrawn that list above it. With
    twelve stages the note was pushed off the bottom of the sheet, on the desk
    and the phone alike, so the file looked as if it had loaded whole. It is
    brought back into view once, as it appears, and by no more than it takes
    (PLAN 61b-7b).
  */
  useEffect(() => { if (fileWarnings.length) fileNoteRef.current?.scrollIntoView({ block: 'nearest' }); }, [fileWarnings]);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const isRunningThis = status.sequenceId === selected?.id;
  const editable = selected && !selected.builtIn;
  const stage = editable && editIndex !== null ? selected.stages[editIndex] : null;

  const handleImportFile = async (file: File) => {
    if (!onImportFile) return;
    try {
      setFileError(null);
      setFileCredits([]);
      setFileWarnings([]);
      const parsed = await onImportFile(file);
      if (Array.isArray(parsed)) {
        setFileWarnings(parsed);
      } else if (parsed) {
        setFileWarnings(parsed.warnings ?? []);
        const credits: MadeCreditEntry[] = [];
        if (parsed.sequence.made && madeHasVisible(parsed.sequence.made)) credits.push({ label: parsed.sequence.name, made: parsed.sequence.made });
        for (const p of parsed.presets) if (p.made && madeHasVisible(p.made)) credits.push({ label: p.name, made: p.made });
        setFileCredits(credits);
      }
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Could not read that file');
    }
  };
  const warningsNote = (space: string) => fileWarnings.length > 0 && (
    <ul ref={fileNoteRef} className={`${space} list-disc pl-4 text-[12px] leading-relaxed text-muted`} data-testid="seq-file-note">
      {fileWarnings.slice(0, 8).map((line, i) => <li key={i}>{line}</li>)}
      {fileWarnings.length > 8 && (
        <li>{fileWarnings.slice(8).some(l => l.startsWith('and ')) ? 'and more like these' : `and ${fileWarnings.length - 8} more`}</li>
      )}
    </ul>
  );

  const update = (mutate: (seq: ShowSequence) => ShowSequence) => {
    if (!selected || selected.builtIn) return;
    onSave(mutate(selected));
  };
  const updateStage = (index: number, patch: Partial<ShowStage>) =>
    update(seq => ({ ...seq, stages: seq.stages.map((st, i) => (i === index ? { ...st, ...patch } : st)) }));
  const updateOverride = (index: number, key: keyof VisualizerSettings, value: number | undefined) =>
    update(seq => ({
      ...seq,
      stages: seq.stages.map((st, i) => {
        if (i !== index) return st;
        const next = { ...(st.settings ?? {}) } as Record<string, unknown>;
        if (value === undefined) delete next[key]; else next[key] = value;
        return { ...st, settings: next as Partial<VisualizerSettings> };
      }),
    }));
  const addStage = () => update(seq => ({
    ...seq,
    stages: [...seq.stages, { id: stageId(), name: `Stage ${seq.stages.length + 1}`, seconds: 60, advance: 'time' as StageAdvance, transition: 8 }],
  }));
  const removeStage = (index: number) => { update(seq => ({ ...seq, stages: seq.stages.filter((_, i) => i !== index) })); setEditIndex(null); };
  const moveStage = (index: number, dir: -1 | 1) => update(seq => {
    const j = index + dir;
    if (j < 0 || j >= seq.stages.length) return seq;
    const stages = [...seq.stages];
    [stages[index], stages[j]] = [stages[j], stages[index]];
    return { ...seq, stages };
  });
  const makeCopy = () => {
    if (!selected) return;
    const copy = duplicateSequence(selected);
    onSave(copy);
    onSelect(copy.id);
    setEditIndex(null);
  };
  const makeNew = () => {
    const seq: ShowSequence = {
      id: `seq-${Date.now().toString(36)}`, name: 'New sequence', loop: true, builtIn: false,
      stages: [{ id: stageId(), name: 'Opening', seconds: 60, advance: 'time', transition: 8, paletteSize: 1, paletteLead: 0 }],
    };
    onSave(seq);
    onSelect(seq.id);
    setEditIndex(0);
  };

  // A sheet, like Settings and MIDI. Sequence is one of the desk's three
  // modes, so it opens in the middle of the screen rather than sliding in
  // over the cue list it is about to drive.
  return (
    <Sheet embed={embed} title={<><Clapperboard size={16} /> Sequence</>} onClose={onClose} testId="sequencer-panel">
      <div className={`min-h-0 flex-1 overflow-y-auto scrollbar-hide ${embed ? 'p-1' : 'p-6'}`}>
      <p className="text-[12px] leading-relaxed text-dim mb-5">
        A script for the show instead of dice: stages that change the plate over a song or a set, each gliding into the next on a clock or when the song moves to a new section.
      </p>

      {!selected ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4" data-testid="seq-empty">
          <p className="text-[13px] font-medium text-white">No sequences yet</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/75">
            Create your first sequence to script looks and settings across timed or song-section stages.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={makeNew}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[12px] font-semibold text-black hover:opacity-90"
              data-testid="seq-empty-new"
            >
              <Plus size={13} /> New sequence
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-[12px] font-medium text-white/85 hover:bg-white/10"
              data-testid="seq-import"
            >
              <FolderOpen size={12} /> Load file
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            data-testid="seq-file-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleImportFile(f);
            }}
          />
          {fileError && <p className="mt-2 text-[12px] text-red-300">{fileError}</p>}
          {warningsNote('mt-2')}
          {fileCredits.length > 0 && <MadeCredits entries={fileCredits} className="mt-2 text-left" testId="seq-file-credits" />}
        </div>
      ) : (
      <>
      {/* Sequence picker */}
      <Field label="Sequence">
        <select value={selected.id} onChange={(e) => { onSelect(e.target.value); setEditIndex(null); }} className={inputCls} data-testid="seq-select">
          {sequences.map(q => <option key={q.id} value={q.id}>{q.name}{q.builtIn ? '' : ' ✎'}</option>)}
        </select>
      </Field>
      {selected.description && <p className="text-[12px] leading-relaxed text-muted mb-4">{selected.description}</p>}
      {selected.made && madeHasVisible(selected.made) && (
        <MadeCredit made={selected.made} className="mb-4" testId="seq-made" />
      )}
      {selected.song && (
        <p className="text-[12px] leading-relaxed text-white/70 mb-4" data-testid="seq-song">
          ♪ Made for <span className="text-white/90">{songLabel(selected.song)}</span>: starts when that song is identified, at the right point in it, and stops when it ends.
        </p>
      )}

      {/* Transport: while idle, only the one Play button rather than greyed Prev/Next/Stop. */}
      <div className="flex items-center gap-2 mb-4" data-testid="seq-transport">
        {isRunningThis && (
          <button onClick={onPrev} className="flex items-center justify-center p-2 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10" title="Previous stage" data-testid="seq-prev"><SkipBack size={14} /></button>
        )}
        {isRunningThis && status.running ? (
          <button onClick={onPause} className="flex-1 flex items-center justify-center gap-2 py-2 pointer-coarse:min-h-11 rounded-lg bg-white text-black font-bold text-[12px]" data-testid="seq-pause"><Pause size={14} /> Pause</button>
        ) : (
          <button onClick={() => onPlay(selected.id)} className="flex-1 flex items-center justify-center gap-2 py-2 pointer-coarse:min-h-11 rounded-lg bg-white text-black font-bold text-[12px]" data-testid="seq-play"><Play size={14} /> {isRunningThis ? 'Resume' : 'Play'}</button>
        )}
        {isRunningThis && (
          <>
            <button onClick={onNext} className="flex items-center justify-center p-2 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10" title="Next stage" data-testid="seq-next"><SkipForward size={14} /></button>
            <button onClick={onStop} className="flex items-center justify-center p-2 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10" title="Stop the sequencer and hand the show back" data-testid="seq-stop"><Square size={14} /></button>
          </>
        )}
      </div>
      {status.sequenceId !== null && !isRunningThis && (
        <div className="mb-4 flex items-center justify-between gap-2 text-[12px] text-muted">
          <span>Running: {status.name} — stage {status.stageIndex + 1}, {status.stageName}</span>
          <button onClick={onStop} className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[12px] font-medium text-text hover:bg-white/10" data-testid="seq-stop">Stop</button>
        </div>
      )}

      {/* Stage strip */}
      <div className="flex flex-col gap-1.5 mb-5" role="radiogroup" aria-label="Sequence stages" data-testid="seq-stages">
        {selected.stages.length === 0 && (
          <p className="text-[12px] text-white/70" data-testid="seq-stages-empty">
            No stages yet. {editable ? 'Press Add stage below to add your first stage.' : 'Copy this sequence to add stages.'}
          </p>
        )}
        {selected.stages.map((st, i) => {
          const current = isRunningThis && status.stageIndex === i;
          const prog = current ? status.progress : 0;
          return (
            <button
              key={st.id}
              type="button"
              role="radio"
              aria-checked={current || (editable && editIndex === i)}
              onClick={() => (isRunningThis ? onGoTo(i) : editable ? setEditIndex(editIndex === i ? null : i) : undefined)}
              className={`relative overflow-hidden text-left rounded-lg border px-3 py-2 transition-colors ${
                current ? LIT : editIndex === i && editable ? 'border-lit bg-elevated' : 'border-white/10 bg-white/5 hover:bg-white/10'
              }`}
              data-testid={`seq-stage-${i}`}
            >
              <span className="absolute inset-y-0 left-0 bg-white/15" style={{ width: `${prog * 100}%` }} />
              <span className="relative flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  {st.presetId && <SlideMount swatch={presetSwatch(st.presetId)} size={18} />}
                  <span className="text-xs font-semibold truncate">{i + 1}. {st.name}</span>
                </span>
                <span className="text-[12px] font-mono text-muted shrink-0">
                  {describeStageAdvance(st)}
                  {st.presetId ? ` · ${presets.find(p => p.id === livePresetId(st.presetId!))?.name ?? st.presetId}` : ''}
                  {st.paletteSize ? ` · ${st.paletteSize} dye${st.paletteSize > 1 ? 's' : ''}` : ''}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {selected.stages.some(st => st.advance === 'section') && !hasSections && (
        <p className="text-[12px] leading-relaxed text-muted mb-4">
          Section stages wait for the song map from Track intelligence; until a track is identified, or while the show is not sure where in the song the band is, they advance on their own clock.
        </p>
      )}

      {/* Files: a sequence is a JSON file you can keep and share */}
      <div className="flex gap-2 mb-2">
        <button onClick={() => selected && onExport?.(selected)} disabled={!selected} className="flex-1 flex items-center justify-center gap-1.5 py-2 pointer-coarse:min-h-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-[13px] font-medium disabled:opacity-65" title="Save this sequence as a file (with any of your presets it uses)" data-testid="seq-export"><Download size={12} /> Save file</button>
        <button onClick={() => fileRef.current?.click()} className="flex-1 flex items-center justify-center gap-1.5 py-2 pointer-coarse:min-h-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-[13px] font-medium" title="Load a sequence file" data-testid="seq-import"><FolderOpen size={12} /> Load file</button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          data-testid="seq-file-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleImportFile(f);
          }}
        />
      </div>
      {fileError && <p className="text-[12px] text-red-300 mb-3">{fileError}</p>}
      {warningsNote('mb-3')}
      {fileCredits.length > 0 && <MadeCredits entries={fileCredits} className="mb-3" testId="seq-file-credits" />}

      {/* Sequence actions */}
      <div className="flex gap-2 mb-3">
        <button onClick={makeCopy} className="flex-1 flex items-center justify-center gap-1.5 py-2 pointer-coarse:min-h-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-[13px] font-medium" title="Copy this sequence so you can edit it"><Copy size={12} /> Copy</button>
        <button onClick={makeNew} className="flex-1 flex items-center justify-center gap-1.5 py-2 pointer-coarse:min-h-11 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-[13px] font-medium" title="Start a new sequence"><Plus size={12} /> New</button>
        {editable && (
          <button onClick={() => { onRemove(selected.id); setEditIndex(null); }} className="flex items-center justify-center p-2 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-lg bg-white/5 border border-white/10 hover:bg-red-500/20 hover:border-red-400/40" title="Delete this sequence"><Trash2 size={12} /></button>
        )}
      </div>
      {selected.builtIn && (
        <p className="mb-6 text-[12px] leading-relaxed text-white/65" data-testid="seq-builtin-hint">
          Built-in sequence — press Copy to edit its stages, or New to start your own.
        </p>
      )}

      {/* Editor */}
      {editable && (
        <section className="mb-8 mt-3">
          <h3 className="text-[12px] uppercase tracking-[0.3em] text-dim mb-4">Edit</h3>
          <Field label="Name">
            <input value={selected.name} onChange={(e) => update(seq => ({ ...seq, name: e.target.value }))} className={inputCls} />
          </Field>
          <div className="mb-4">
            <Toggle label="Loop" on={selected.loop} onChange={(v) => update(seq => ({ ...seq, loop: v }))} />
          </div>
          <div className="mb-4 rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-[13px] font-medium opacity-60 mb-1.5">Song</div>
            {selected.song ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] truncate">♪ {songLabel(selected.song)}</span>
                <button onClick={() => onBindSong?.(selected, null)} className="text-[12px] opacity-60 hover:opacity-100 shrink-0" data-testid="seq-unbind-song">Forget</button>
              </div>
            ) : currentSong ? (
              <button onClick={() => onBindSong?.(selected, currentSong)} className="w-full text-left text-[12px] hover:text-white/100 text-white/80" data-testid="seq-bind-song">
                Make this for <span className="text-white/100">{songLabel(currentSong)}</span>
              </button>
            ) : (
              <p className="text-[12px] text-dim">Identify a song (the Track panel) and you can make this sequence for it: it will start with the song and stop when it ends.</p>
            )}
          </div>
          <button onClick={addStage} className="w-full flex items-center justify-center gap-1.5 py-2 pointer-coarse:min-h-11 mb-4 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-[13px] font-medium"><Plus size={12} /> Add stage</button>
          {!stage && selected.stages.length > 0 && <p className="text-[12px] text-dim">Tap a stage above to edit it.</p>}
          {stage && editIndex !== null && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold">Stage {editIndex + 1}</span>
                <span className="flex gap-1">
                  <button onClick={() => moveStage(editIndex, -1)} className="flex items-center justify-center p-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded hover:bg-white/10" title="Move up"><ChevronUp size={12} /></button>
                  <button onClick={() => moveStage(editIndex, 1)} className="flex items-center justify-center p-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded hover:bg-white/10" title="Move down"><ChevronDown size={12} /></button>
                  <button onClick={() => removeStage(editIndex)} className="flex items-center justify-center p-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded hover:bg-red-500/20" title="Remove stage"><Trash2 size={12} /></button>
                </span>
              </div>
              <Field label="Name">
                <input value={stage.name} onChange={(e) => updateStage(editIndex, { name: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Advance">
                <select value={stage.advance} onChange={(e) => updateStage(editIndex, { advance: e.target.value as StageAdvance })} className={inputCls} data-testid="seq-stage-advance">
                  <option value="time">After a time</option>
                  <option value="section">When the song changes section</option>
                  <option value="hold">Hold until Next</option>
                </select>
              </Field>
              {stage.advance === 'section' && (
                <Field label="Which section">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={stage.advanceSection?.nth ?? 0}
                      onChange={(e) => {
                        const nth = Number(e.target.value) || undefined;
                        const section = stage.advanceSection?.section ?? 'any';
                        updateStage(editIndex, {
                          advanceSection: section === 'any' && nth === undefined ? undefined : { section, ...(nth ? { nth } : {}) },
                        });
                      }}
                      className={inputCls}
                      data-testid="seq-stage-section-nth"
                    >
                      <option value={0}>Any / next</option>
                      <option value={1}>The 1st</option>
                      <option value={2}>The 2nd</option>
                      <option value={3}>The 3rd</option>
                      <option value={4}>The 4th</option>
                    </select>
                    <select
                      value={stage.advanceSection?.section ?? 'any'}
                      onChange={(e) => {
                        const section = e.target.value as SectionKind;
                        const nth = stage.advanceSection?.nth;
                        updateStage(editIndex, {
                          advanceSection: section === 'any' && nth === undefined ? undefined : { section, ...(nth ? { nth } : {}) },
                        });
                      }}
                      className={inputCls}
                      data-testid="seq-stage-section-kind"
                    >
                      {STAGE_SECTIONS.map(sec => (
                        <option key={sec} value={sec}>{sec === 'any' ? 'section' : sec}</option>
                      ))}
                    </select>
                  </div>
                </Field>
              )}
              <Field label={stage.advance === 'section' ? (isNamedSectionTarget(stage.advanceSection) ? 'Fallback seconds (no map)' : 'Minimum seconds') : 'Seconds'}>
                <input type="number" min={1} max={3600} value={stage.seconds} onChange={(e) => updateStage(editIndex, { seconds: Math.max(1, Number(e.target.value) || 1) })} className={inputCls} />
              </Field>
              <Field label="Transition (seconds)">
                <input type="number" min={0} max={300} value={stage.transition} onChange={(e) => updateStage(editIndex, { transition: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} />
              </Field>
              <Field label="Look">
                <select value={stage.presetId ? livePresetId(stage.presetId) : ''} onChange={(e) => updateStage(editIndex, { presetId: e.target.value || undefined })} className={inputCls}>
                  <option value="">Keep the current one</option>
                  {presets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Dyes in play">
                  <select value={stage.paletteSize ?? ''} onChange={(e) => updateStage(editIndex, { paletteSize: e.target.value ? Number(e.target.value) : undefined })} className={inputCls}>
                    <option value="">All</option>
                    <option value="1">1 (mono)</option>
                    <option value="2">2</option>
                    <option value="3">3</option>
                  </select>
                </Field>
                <Field label="Lead dye">
                  <input type="number" min={0} max={7} value={stage.paletteLead ?? 0} onChange={(e) => updateStage(editIndex, { paletteLead: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} />
                </Field>
              </div>
              <Field label="Macro camera">
                <select value={stage.macro === undefined ? '' : stage.macro ? 'on' : 'off'} onChange={(e) => updateStage(editIndex, { macro: e.target.value === '' ? undefined : e.target.value === 'on' })} className={inputCls}>
                  <option value="">As the look says</option>
                  <option value="on">On</option>
                  <option value="off">Off</option>
                </select>
              </Field>
              {/*
                How the stage ends when Pacing is up (lib/scenePacing.ts). One
                choice rather than two switches, because a drain only happens
                in the dark: the dye swirling away is a scene change the room
                should not watch. A stage that does not advance on its own
                clock never ends dark, whatever this says, since nothing knows
                when its section will change.
              */}
              <Field label="Ending (with Pacing up)">
                <select
                  value={stage.pace?.endDark === undefined ? '' : !stage.pace.endDark ? 'lit' : stage.pace.moments?.includes('drain') ? 'drain' : 'dark'}
                  onChange={(e) => {
                    const v = e.target.value;
                    const moments = stage.pace?.moments?.filter(m => m !== 'drain');
                    const pace = v === '' ? { moments } : v === 'lit' ? { endDark: false, moments }
                      : { endDark: true, moments: v === 'drain' ? [...(moments ?? ['pour', 'burst', 'dyes'] as const), 'drain' as const] : moments };
                    updateStage(editIndex, { pace: pace.moments || pace.endDark !== undefined ? pace : undefined });
                  }}
                  className={inputCls}
                  data-testid="seq-stage-ending"
                >
                  <option value="">As Pacing says</option>
                  <option value="dark">Into the dark</option>
                  <option value="drain">Into the dark, draining the dish</option>
                  <option value="lit">Stay lit</option>
                </select>
              </Field>
              <div className="text-[13px] font-medium opacity-60 mb-2 mt-2">Overrides</div>
              {OVERRIDE_FIELDS.map(f => {
                const v = stage.settings?.[f.key];
                const on = typeof v === 'number';
                return (
                  <div key={f.key} className="flex items-center gap-2 mb-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`Glide ${f.label} in this stage`}
                      title={`Glide ${f.label} in this stage`}
                      onClick={() => updateOverride(editIndex, f.key, on ? undefined : onStep(f.spec, (f.min + f.max) / 2))}
                      className="flex shrink-0 items-center py-1"
                    >
                      <SwitchPill on={on} />
                    </button>
                    <span className="text-[12px] w-24 shrink-0 opacity-70">{f.label}</span>
                    <input type="range" min={f.min} max={f.max} step={f.step} value={on ? (v as number) : f.min} disabled={!on} onChange={(e) => updateOverride(editIndex, f.key, parseFloat(e.target.value))} className="flex-1 h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-white disabled:opacity-65" />
                    <span className="text-[12px] font-mono text-muted w-8 text-right">{on ? (v as number).toFixed(2) : '—'}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
      </>
      )}
      </div>
    </Sheet>
  );
};
