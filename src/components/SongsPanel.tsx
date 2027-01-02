import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ListMusic, Play, Square, Plus, Trash2, Download, FolderOpen, Save, ChevronUp, ChevronDown, Ear, RotateCcw } from 'lucide-react';
import { Sheet, Toggle, LIT } from './ui';
import type { SongRef } from '../lib/songRef';
import { songLabel } from '../lib/songRef';
import type { UserPreset } from '../lib/userPresets';
import { fileText, madeHasVisible } from '../lib/strangerFile.ts';
import { applyMadeToMany, askMadeExport } from '../lib/madeExport';
import { askItemMadeExport } from '../lib/makerMemory';
import { MadeCredit, MadeCredits, type MadeCreditEntry } from './MadeFields';
import { hasSongMemory } from '../lib/musicDb';
import { hearSongAgain, useSongMemoryRev } from '../app/songShowNow';
import {
  type ActionSet, type ActionWhat, type ActionWhen, type SectionKind, type SongAction, type SongLook, type SongShow,
  COMMON_ACTIONS, actionFrom, describeWhat, describeWhen, newId, parseFile, setFile,
} from '../lib/songShows';
import type { SongShowStatus } from '../hooks/useSongShows';
import type { ListenControl } from '../lib/songDesign';
import { KALEIDO_FOLD_OPTIONS } from '../lib/kaleido';

/**
 * Songs: a look for each song, and what happens while it plays.
 *
 * On the left the songs; on the right the one being set up: its look (a
 * built-in or one of your saved looks), and its actions, each a "when" and a
 * "what", added from a menu of common ones and then edited. A list that works
 * can be kept as an action set and laid on the next song. Songs and sets both
 * save to files.
 */

export interface LookChoice { kind: 'preset' | 'saved'; id: string; name: string }

interface SongsPanelProps {
  shows: SongShow[];
  onShows: (shows: SongShow[]) => void;
  /** Built-in sets first, then yours. */
  sets: ActionSet[];
  onSaveSet: (set: ActionSet) => void;
  onDeleteSet: (id: string) => void;
  looks: LookChoice[];
  /** The song playing now, when the track has been identified. */
  currentSong: SongRef | null;
  follow: boolean;
  onFollow: (on: boolean) => void;
  /** Listen: name the song playing, add it, design its show once heard through (PLAN 28h-8). */
  listen?: ListenControl;
  status: SongShowStatus;
  onRun: (showId: string) => void;
  onStop: () => void;
  onOpenSequences: () => void;
  /** The songs as a file, with the saved looks they use. */
  exportShows: (shows?: SongShow[]) => string;
  /** Saved looks that arrived in a songs file. */
  onImportLooks: (looks: UserPreset[]) => void;
  onClose: () => void;
  /** Drawn in a desk panel rather than as a sheet (`Sheet embed`). */
  embed?: boolean;
  /** Override for tests; defaults to `hearSongAgain` / `hasSongMemory`. */
  onHearAgain?: (song: SongRef) => Promise<unknown> | unknown;
  hasMap?: (song: SongRef) => Promise<boolean>;
}

const inputCls = 'bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white outline-none focus:border-white/40';
const smallBtn = 'flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-[12px] font-medium disabled:opacity-65';

const SECTIONS: SectionKind[] = ['any', 'intro', 'verse', 'chorus', 'bridge', 'drop', 'outro'];
const WHEN_KINDS: [ActionWhen['at'], string][] = [
  ['start', 'On the first note'], ['time', 'At a time'], ['section', 'At a section'], ['kick', 'On kicks'], ['before-end', 'Before the end'],
];
const WHAT_KINDS: [ActionWhat['do'], string][] = [
  ['title', 'Pour the title'], ['pour', 'Pour dye'], ['burst', 'Burst'], ['zoom', 'Zoom'], ['kaleidoscope', 'Kaleidoscope'], ['dyes', 'Next dyes'],
  ['look', 'Switch look'], ['drain', 'Drain'], ['clear', 'Clear'], ['seed', 'Lay the look again'],
  ['blackout', 'Fade to black'], ['lights-up', 'Lights up'], ['signoff', 'Show the name'],
  ['logo', 'Reveal the logo'],
];

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const parseTime = (v: string): number | null => {
  const m = /^\s*(\d+)(?::(\d{1,2}))?\s*$/.exec(v);
  if (!m) return null;
  return m[2] !== undefined ? Number(m[1]) * 60 + Number(m[2]) : Number(m[1]);
};

function defaultWhen(at: ActionWhen['at']): ActionWhen {
  switch (at) {
    case 'start': return { at: 'start' };
    case 'time': return { at: 'time', sec: 30 };
    case 'section': return { at: 'section', section: 'chorus' };
    case 'kick': return { at: 'kick', every: 4 };
    case 'before-end': return { at: 'before-end', sec: 8 };
    case 'last-beat': return { at: 'last-beat' };
  }
}

function defaultWhat(d: ActionWhat['do'], looks: LookChoice[]): ActionWhat {
  switch (d) {
    case 'look': { const l = looks[0]; return { do: 'look', look: { kind: l?.kind ?? 'preset', id: l?.id ?? 'classic', name: l?.name }, fade: 4 }; }
    case 'zoom': return { do: 'zoom', zoom: 4, over: 3 };
    case 'kaleidoscope': return { do: 'kaleidoscope', folds: 6 };
    case 'blackout': return { do: 'blackout', over: 4 };
    case 'logo': return { do: 'logo', beats: 8 };
    case 'lights-up': return { do: 'lights-up', over: 2 };
    case 'pour': return { do: 'pour', color: '#4da3ff', amount: 0.6 };
    case 'set': return { do: 'set', key: 'globalSpeed', value: 0.018, over: 2 };
    default: return { do: d } as ActionWhat;
  }
}

const lookKey = (l: { kind: string; id: string }) => `${l.kind}:${l.id}`;

export const SongsPanel: React.FC<SongsPanelProps> = ({
  shows, onShows, sets, onSaveSet, onDeleteSet, looks, currentSong, follow, onFollow, listen, status, onRun, onStop, onOpenSequences, exportShows, onImportLooks, onClose, embed = false, onHearAgain, hasMap,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(shows[0]?.id ?? null);
  const selected = useMemo(() => shows.find((s) => s.id === selectedId) ?? null, [shows, selectedId]);
  const [setName, setSetName] = useState('');
  const [chosenSet, setChosenSet] = useState<string>(sets[0]?.id ?? '');
  const [fileError, setFileError] = useState<string | null>(null);
  /** What an opened file asked for and was not given (the room's own settings), so nobody wonders where a step went. */
  const [fileNote, setFileNote] = useState<string[]>([]);
  const [fileCredits, setFileCredits] = useState<MadeCreditEntry[]>([]);
  const songsFile = useRef<HTMLInputElement>(null);
  const setsFileRef = useRef<HTMLInputElement>(null);
  const lookName = (l: SongLook) => looks.find((c) => c.kind === l.kind && c.id === l.id)?.name ?? l.name ?? l.id;

  const update = (id: string, mutate: (s: SongShow) => SongShow) => onShows(shows.map((s) => (s.id === id ? mutate(s) : s)));
  const updateAction = (i: number, patch: Partial<SongAction>) =>
    selected && update(selected.id, (s) => ({ ...s, actions: s.actions.map((a, j) => (j === i ? { ...a, ...patch } : a)) }));

  const addSong = (song: SongRef) => {
    const look = looks[0];
    const show: SongShow = { id: newId('song'), song, look: { kind: look?.kind ?? 'preset', id: look?.id ?? 'classic', name: look?.name }, actions: [] };
    onShows([...shows, show]);
    setSelectedId(show.id);
  };
  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  // The song Listen named opens, so what it filled in is what the panel shows.
  const listenShow = listen?.showId ?? null;
  useEffect(() => { if (listenShow) setSelectedId(listenShow); }, [listenShow]);
  const listenPhase = listen?.state.phase ?? 'idle';
  const listenBusy = listenPhase === 'listening' || listenPhase === 'learning';

  // Whether the selected song has a stored map or fingerprint in IndexedDB
  // (PLAN 28h-11), refreshed when a new map lands or "Hear it again" clears one.
  const memoryRev = useSongMemoryRev();
  const [hasStoredMap, setHasStoredMap] = useState<boolean | null>(null);
  const [forgotSongId, setForgotSongId] = useState<string | null>(null);
  const selectedSongKey = selected ? `${selected.id}|${selected.song.isrc ?? ''}|${selected.song.title}|${selected.song.artist}` : '';
  useEffect(() => {
    if (!selected) { setHasStoredMap(null); return; }
    let cancelled = false;
    setHasStoredMap(null);
    void (hasMap ?? hasSongMemory)(selected.song).then((has) => {
      if (!cancelled) setHasStoredMap(has);
    });
    return () => { cancelled = true; };
  }, [selectedSongKey, memoryRev, hasMap]);

  const handleHearAgain = async () => {
    if (!selected) return;
    await (onHearAgain ?? hearSongAgain)(selected.song);
    setHasStoredMap(false);
    setForgotSongId(selected.id);
  };

  const download = (name: string, text: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const readFile = async (file: File) => {
    setFileError(null);
    setFileNote([]);
    setFileCredits([]);
    try {
      const parsed = parseFile(await fileText(file));
      const credits: MadeCreditEntry[] = [];
      for (const s of parsed.shows ?? []) if (s.made && madeHasVisible(s.made)) credits.push({ label: songLabel(s.song), made: s.made });
      for (const l of parsed.looks ?? []) if (l.made && madeHasVisible(l.made)) credits.push({ label: l.name, made: l.made });
      setFileCredits(credits);
      if (parsed.looks?.length) onImportLooks(parsed.looks);
      if (parsed.shows) {
        // A song already here keeps its place; a new one joins the list.
        const byLabel = new Map<string, SongShow>(shows.map((s) => [`${s.song.title}|${s.song.artist}`.toLowerCase(), s] as [string, SongShow]));
        const merged = [...shows];
        for (const s of parsed.shows) {
          const k = `${s.song.title}|${s.song.artist}`.toLowerCase();
          const at = merged.findIndex((m) => m.id === byLabel.get(k)?.id);
          if (at >= 0) merged[at] = { ...s, id: merged[at].id }; else merged.push({ ...s, id: newId('song') });
        }
        onShows(merged);
      }
      if (parsed.set) onSaveSet(parsed.set);
      setFileNote(parsed.leftOut);
    } catch (e) {
      setFileError(e instanceof Error ? e.message : String(e));
    }
  };

  const running = status.showId !== null;
  const set = sets.find((s) => s.id === chosenSet) ?? null;

  return (
    <Sheet embed={embed} title={<><ListMusic size={16} /> Songs</>} onClose={onClose} width={960} height={680} testId="songs-panel">
      {/*
        Two columns at a sheet's width; one above the other in a panel a
        third as wide (a tab's side column), the list kept short so the
        song's editor is in reach under it.
      */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-hide @[640px]:flex-row @[640px]:overflow-hidden">
        {/* ── The songs ─────────────────────────────────────────── */}
        <div className="flex w-full shrink-0 flex-col border-b border-white/10 p-4 @[640px]:w-[300px] @[640px]:border-b-0 @[640px]:border-r">
          <p className="mb-3 text-[12px] leading-relaxed text-dim">
            A look for each song and what happens while it plays. With Follow on, a song's show starts when the song is named.
          </p>
          {/*
            Listen (PLAN 28h-8): the song playing named here (the Title and
            Artist below, then Name it; the song ID that named it by ear was
            retired on 2026-11-27, archive/song-id/), and the show it hears
            designed into stages and cues. First in the column, because naming
            the song is where setting one up starts.
          */}
          {listen && (
            <div className="mb-3 rounded-lg border border-white/10 p-2.5" data-testid="songs-listen-box">
              <div className="flex gap-1.5">
                <button onClick={listenBusy ? listen.cancel : listen.start} aria-pressed={listenBusy}
                  // Lit while it listens, as the list's chosen song is: smallBtn's own
                  // grey fill and border would win over LIT's if both were given.
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium ${listenBusy ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`} data-testid="songs-listen"
                  title="Name the song playing (Title and Artist below), add it here, and design its show once the show has heard it through">
                  <Ear size={12} className={listenPhase === 'listening' ? 'animate-pulse' : ''} /> {listenBusy ? 'Stop listening' : 'Listen'}
                </button>
                {listenPhase === 'listening' && (
                  <button disabled={!newTitle.trim() || !newArtist.trim()} onClick={() => listen.tag(newTitle, newArtist)}
                    className={smallBtn} data-testid="songs-listen-tag" title="Name the song playing with the Title and Artist typed below">Name it</button>
                )}
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted" role="status" data-testid="songs-listen-status" data-phase={listenPhase}>{listen.line}</p>
            </div>
          )}
          <div className="mb-3">
            <Toggle label="Follow songs" on={follow} onChange={onFollow} testId="songs-follow" />
            <p className="mt-1.5 text-[12px] leading-relaxed text-dim" data-testid="songs-sure-note">
              Section cues wait until the song&apos;s place is sure.
            </p>
          </div>
          <div className="max-h-[220px] min-h-0 flex-1 overflow-y-auto scrollbar-hide @[640px]:max-h-none" role="radiogroup" aria-label="Songs" data-testid="songs-list">
            {shows.length === 0 && (
              <p className="text-[12px] leading-relaxed text-dim" data-testid="songs-list-empty">
                No songs yet. Press Listen while a track plays, or enter Title and Artist below.
              </p>
            )}
            {shows.map((s) => {
              const live = status.showId === s.id;
              return (
                <button
                  role="radio"
                  aria-checked={selectedId === s.id}
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`mb-1.5 w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                    selectedId === s.id ? LIT : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                  data-testid={`songs-item-${s.id}`}
                >
                  <span className="block truncate text-xs font-semibold">{live ? '▶ ' : ''}{s.song.title}</span>
                  <span className="block truncate text-[12px] text-dim">{s.song.artist} · {lookName(s.look)} · {s.actions.length} action{s.actions.length === 1 ? '' : 's'}</span>
                </button>
              );
            })}
          </div>
          {currentSong && !shows.some((s) => s.song.title.toLowerCase() === currentSong.title.toLowerCase() && s.song.artist.toLowerCase() === currentSong.artist.toLowerCase()) && (
            <button onClick={() => addSong(currentSong)} className={`${smallBtn} mt-2 w-full`} data-testid="songs-add-current">
              <Plus size={12} /> {currentSong.title}, playing now
            </button>
          )}
          <div className="mt-2 flex gap-1.5">
            <input className={`${inputCls} min-w-0 flex-1`} placeholder="Title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} data-testid="songs-new-title" />
            <input className={`${inputCls} min-w-0 flex-1`} placeholder="Artist" value={newArtist} onChange={(e) => setNewArtist(e.target.value)} data-testid="songs-new-artist" />
          </div>
          {(newTitle.trim() || newArtist.trim()) && (
            <button
              disabled={!newTitle.trim() || !newArtist.trim()}
              onClick={() => { addSong({ title: newTitle.trim(), artist: newArtist.trim() }); setNewTitle(''); setNewArtist(''); }}
              className={`${smallBtn} mt-1.5 w-full`} data-testid="songs-add"
            ><Plus size={12} /> Add a song</button>
          )}
          <div className="mt-3 flex gap-1.5">
            {shows.length > 0 && (
              <button onClick={() => {
                if (shows.length === 1) {
                  const show = shows[0];
                  askItemMadeExport({
                    title: 'Export song show',
                    item: show,
                    name: show.song.title,
                    write: (next) => exportShows([next]),
                    download: (_next, text) => download('chromaglass-songs.json', text),
                    keep: (next) => onShows([next]),
                  });
                  return;
                }
                askMadeExport({
                  title: 'Export song shows',
                  multi: true,
                  note: 'What you type goes on each song show that doesn’t say who made it. One that does keeps its own.',
                  onExport: (draft) => download('chromaglass-songs.json', exportShows(applyMadeToMany(shows, draft))),
                });
              }} className={`${smallBtn} flex-1`} data-testid="songs-export"><Download size={12} /> Save file</button>
            )}
            <button onClick={() => songsFile.current?.click()} className={`${smallBtn} flex-1`} data-testid="songs-import"><FolderOpen size={12} /> Load file</button>
            <input ref={songsFile} type="file" accept=".json,application/json" className="hidden" data-testid="songs-file-input"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ''; }} />
          </div>
          {fileError && <p className="mt-2 text-[12px] text-red-300" data-testid="songs-file-error">{fileError}</p>}
          {fileNote.length > 0 && (
            <ul className="mt-2 list-disc pl-4 text-[12px] leading-relaxed text-dim" data-testid="songs-file-note">
              {fileNote.slice(0, 8).map((line, i) => <li key={i}>{line}</li>)}
              {fileNote.length > 8 && <li>and {fileNote.length - 8} more</li>}
            </ul>
          )}
          {fileCredits.length > 0 && <MadeCredits entries={fileCredits} className="mt-2" testId="songs-file-credits" />}
          {/* A button like its neighbours, not a 10 px link at 40% opacity: the
              sequencer is the other way to cue a set (a timeline of actions
              against the clock rather than a show per song), and one that
              cannot be seen cannot be chosen. */}
          <button onClick={onOpenSequences} className={`${smallBtn} mt-3 w-full`} data-testid="songs-open-sequences"
            title="Cue a set by the clock instead of by song: a timeline of actions">
            <ListMusic size={12} /> Stage sequences…
          </button>
        </div>

        {/* ── The song being set up ─────────────────────────────── */}
        <div className="shrink-0 p-5 @[640px]:min-h-0 @[640px]:flex-1 @[640px]:shrink @[640px]:overflow-y-auto @[640px]:scrollbar-hide">
          {!selected ? (
            shows.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4" data-testid="songs-empty">
                <p className="text-[13px] font-medium text-white">Add your first song</p>
                <p className="mt-1 text-[12px] leading-relaxed text-white/75">
                  {currentSong
                    ? `“${currentSong.title}” by ${currentSong.artist} is playing now.`
                    : listen
                      ? 'Play a track in Sound, then press Listen to name it automatically — or type a Title and Artist on the left.'
                      : 'Type a Title and Artist on the left to add a song, or load a songs file.'}
                </p>
                <div className="mt-3">
                  {currentSong ? (
                    <button
                      type="button"
                      onClick={() => addSong(currentSong)}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[12px] font-semibold text-black hover:opacity-90"
                      data-testid="songs-empty-action"
                    >
                      <Plus size={13} /> Add “{currentSong.title}”
                    </button>
                  ) : listen ? (
                    <button
                      type="button"
                      onClick={listenBusy ? listen.cancel : listen.start}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[12px] font-semibold text-black hover:opacity-90"
                      data-testid="songs-empty-action"
                    >
                      <Ear size={13} /> {listenBusy ? 'Stop listening' : 'Listen for a song'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => songsFile.current?.click()}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[12px] font-semibold text-black hover:opacity-90"
                      data-testid="songs-empty-action"
                    >
                      <FolderOpen size={13} /> Load songs file
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-dim">Pick a song from the list to edit its look and actions.</p>
            )
          ) : (
            <>
              <div className="mb-4 flex items-end gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[12px] font-medium text-muted">Title</span>
                  <input className={inputCls} value={selected.song.title} data-testid="songs-title"
                    onChange={(e) => update(selected.id, (s) => ({ ...s, song: { ...s.song, title: e.target.value } }))} />
                </label>
                <label className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[12px] font-medium text-muted">Artist</span>
                  <input className={inputCls} value={selected.song.artist} data-testid="songs-artist"
                    onChange={(e) => update(selected.id, (s) => ({ ...s, song: { ...s.song, artist: e.target.value } }))} />
                </label>
                <label className="flex w-20 flex-col gap-1">
                  <span className="text-[12px] font-medium text-muted">Length</span>
                  <input className={inputCls} placeholder="m:ss" defaultValue={selected.song.durationSec ? mmss(selected.song.durationSec) : ''} key={`${selected.id}-len`} data-testid="songs-length"
                    onBlur={(e) => { const t = parseTime(e.target.value); update(selected.id, (s) => ({ ...s, song: { ...s.song, durationSec: t ?? undefined } })); }} />
                </label>
                <button onClick={() => { onShows(shows.filter((s) => s.id !== selected.id)); setSelectedId(null); }} className={smallBtn} title="Remove this song" data-testid="songs-remove"><Trash2 size={12} /></button>
              </div>
              {selected.made && madeHasVisible(selected.made) && (
                <MadeCredit made={selected.made} className="mb-4" testId="songs-selected-made" />
              )}

              <label className="mb-4 flex flex-col gap-1">
                <span className="text-[12px] font-medium text-muted">Look</span>
                <select className={inputCls} value={lookKey(selected.look)} data-testid="songs-look"
                  onChange={(e) => { const c = looks.find((l) => lookKey(l) === e.target.value); if (c) update(selected.id, (s) => ({ ...s, look: { kind: c.kind, id: c.id, name: c.name } })); }}>
                  <optgroup label="Built-in looks">
                    {looks.filter((l) => l.kind === 'preset').map((l) => <option key={lookKey(l)} value={lookKey(l)}>{l.name}</option>)}
                  </optgroup>
                  {looks.some((l) => l.kind === 'saved') && (
                    <optgroup label="Your saved looks">
                      {looks.filter((l) => l.kind === 'saved').map((l) => <option key={lookKey(l)} value={lookKey(l)}>{l.name}</option>)}
                    </optgroup>
                  )}
                  {!looks.some((l) => lookKey(l) === lookKey(selected.look)) && <option value={lookKey(selected.look)}>{selected.look.name ?? selected.look.id} (missing)</option>}
                </select>
              </label>

              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium">What happens</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={hasStoredMap === false}
                    onClick={() => { void handleHearAgain(); }}
                    className={smallBtn}
                    title={hasStoredMap === false
                      ? 'No stored map or fingerprint for this song yet'
                      : 'Forget this song\'s stored map and fingerprint so the next play maps it afresh'}
                    data-testid="songs-hear-again"
                  >
                    <RotateCcw size={12} /> Hear it again
                  </button>
                  {running && status.showId === selected.id ? (
                    <button onClick={onStop} className={smallBtn} data-testid="songs-stop"><Square size={12} /> Stop</button>
                  ) : (
                    <button onClick={() => onRun(selected.id)} className={smallBtn} title="Start this song's show now, with its own clock" data-testid="songs-run"><Play size={12} /> Run now</button>
                  )}
                </div>
              </div>
              {forgotSongId === selected.id && (
                <p className="mb-2 text-[12px] text-muted" role="status" data-testid="songs-hear-again-status">
                  Map and fingerprint forgotten. The next play maps this song afresh.
                </p>
              )}
              {running && (
                <p className="mb-3 text-[12px] text-muted" data-testid="songs-status">
                  ▶ {status.song} · {mmss(status.t)}{status.manual ? ' (by hand)' : ''}{status.last ? ` · last: ${status.last}` : ''}
                </p>
              )}

              <div className="mb-3 flex flex-col gap-1.5" data-testid="songs-actions">
                {selected.actions.length === 0 && <p className="text-[12px] text-dim">Nothing yet: the look plays on its own. Add actions below, or load a set.</p>}
                {selected.actions.map((a, i) => (
                  <ActionRow
                    key={a.id} action={a} looks={looks} index={i} count={selected.actions.length}
                    onChange={(patch) => updateAction(i, patch)}
                    onRemove={() => update(selected.id, (s) => ({ ...s, actions: s.actions.filter((_, j) => j !== i) }))}
                    onMove={(d) => update(selected.id, (s) => {
                      const j = i + d; if (j < 0 || j >= s.actions.length) return s;
                      const next = [...s.actions]; [next[i], next[j]] = [next[j], next[i]]; return { ...s, actions: next };
                    })}
                    lookName={lookName}
                  />
                ))}
              </div>

              <select className={`${inputCls} mb-5 w-full`} value="" data-testid="songs-add-action"
                onChange={(e) => {
                  const c = COMMON_ACTIONS[Number(e.target.value)];
                  if (c) update(selected.id, (s) => ({ ...s, actions: [...s.actions, actionFrom(c)] }));
                }}>
                <option value="">+ Add an action…</option>
                {COMMON_ACTIONS.map((c, i) => <option key={c.label} value={i}>{c.label}</option>)}
              </select>

              {/* ── Action sets ─────────────────────────────────── */}
              <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <span className="mb-2 block text-[12px] font-medium">Action sets</span>
                <div className="mb-2 flex gap-1.5">
                  <select className={`${inputCls} min-w-0 flex-1`} value={chosenSet} onChange={(e) => setChosenSet(e.target.value)} data-testid="songs-set-select">
                    {sets.map((s) => <option key={s.id} value={s.id}>{s.name}{s.builtIn ? '' : ' ✎'}</option>)}
                  </select>
                  <button disabled={!set} className={smallBtn} data-testid="songs-set-replace" title="Use this set's actions instead of the song's"
                    onClick={() => set && update(selected.id, (s) => ({ ...s, actions: set.actions.map(actionFrom) }))}>Use</button>
                  <button disabled={!set} className={smallBtn} data-testid="songs-set-append" title="Add this set's actions to the song's"
                    onClick={() => set && update(selected.id, (s) => ({ ...s, actions: [...s.actions, ...set.actions.map(actionFrom)] }))}>Add</button>
                  <button disabled={!set || set.builtIn} className={smallBtn} title="Save this set as a file" data-testid="songs-set-export"
                    onClick={() => set && download(`${set.name.replace(/[^\w-]+/g, '-').toLowerCase()}.json`, setFile(set))}><Download size={12} /></button>
                  <button disabled={!set || set.builtIn} className={smallBtn} title="Delete this set" data-testid="songs-set-delete"
                    onClick={() => { if (set && !set.builtIn) { onDeleteSet(set.id); setChosenSet(sets[0]?.id ?? ''); } }}><Trash2 size={12} /></button>
                </div>
                {set?.description && <p className="mb-2 text-[12px] text-dim">{set.description}</p>}
                <div className="flex gap-1.5">
                  <input className={`${inputCls} min-w-0 flex-1`} placeholder="Name, to keep this song's actions as a set" value={setName} onChange={(e) => setSetName(e.target.value)} data-testid="songs-set-name" />
                  <button disabled={!setName.trim() || selected.actions.length === 0} className={smallBtn} data-testid="songs-set-save"
                    onClick={() => { const s: ActionSet = { id: newId('set'), name: setName.trim(), actions: selected.actions.map(actionFrom) }; onSaveSet(s); setChosenSet(s.id); setSetName(''); }}>
                    <Save size={12} /> Save set</button>
                  <button onClick={() => setsFileRef.current?.click()} className={smallBtn} title="Load an action set file" data-testid="songs-set-import"><FolderOpen size={12} /></button>
                  <input ref={setsFileRef} type="file" accept=".json,application/json" className="hidden" data-testid="songs-set-file-input"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ''; }} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Sheet>
  );
};

/** One action: when, what, and their numbers, edited in place. */
function ActionRow({ action, looks, index, count, onChange, onRemove, onMove, lookName }: {
  key?: string | number;
  action: SongAction; looks: LookChoice[]; index: number; count: number;
  onChange: (patch: Partial<SongAction>) => void; onRemove: () => void; onMove: (d: -1 | 1) => void;
  lookName: (l: SongLook) => string;
}) {
  const w = action.when, a = action.what;
  const num = (v: string, lo: number, hi: number, dflt: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5" data-testid={`songs-action-${index}`}
      title={`${describeWhen(w)}: ${describeWhat(a, lookName)}`}>
      <select className={inputCls} value={w.at} onChange={(e) => onChange({ when: defaultWhen(e.target.value as ActionWhen['at']) })} data-testid={`songs-action-${index}-when`}>
        {WHEN_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {w.at === 'time' && (
        <input className={`${inputCls} w-16`} defaultValue={mmss(w.sec)} key={`${action.id}-t`}
          onBlur={(e) => { const t = parseTime(e.target.value); if (t !== null) onChange({ when: { at: 'time', sec: t } }); }} />
      )}
      {w.at === 'before-end' && (
        <input className={`${inputCls} w-14`} type="number" min={0} max={600} value={w.sec}
          onChange={(e) => onChange({ when: { at: 'before-end', sec: num(e.target.value, 0, 600, 8) } })} />
      )}
      {w.at === 'section' && (
        <>
          <select className={inputCls} value={w.nth ?? 0} onChange={(e) => onChange({ when: { ...w, nth: Number(e.target.value) || undefined } })}>
            <option value={0}>every</option><option value={1}>the 1st</option><option value={2}>the 2nd</option><option value={3}>the 3rd</option><option value={4}>the 4th</option>
          </select>
          <select className={inputCls} value={w.section} onChange={(e) => onChange({ when: { ...w, section: e.target.value as SectionKind } })}>
            {SECTIONS.map((s) => <option key={s} value={s}>{s === 'any' ? 'section' : s}</option>)}
          </select>
        </>
      )}
      {w.at === 'kick' && (
        <>
          <span className="text-[12px] text-dim">every</span>
          <input className={`${inputCls} w-12`} type="number" min={1} max={64} value={w.every}
            onChange={(e) => onChange({ when: { at: 'kick', every: Math.round(num(e.target.value, 1, 64, 4)) } })} />
        </>
      )}
      <span className="text-[12px] text-dim">→</span>
      <select className={inputCls} value={a.do} onChange={(e) => onChange({ what: defaultWhat(e.target.value as ActionWhat['do'], looks) })} data-testid={`songs-action-${index}-what`}>
        {WHAT_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        {a.do === 'set' && <option value="set">{describeWhat(a)}</option>}
      </select>
      {a.do === 'pour' && (
        <>
          <input
            type="color"
            aria-label="Pour colour"
            title={`Pour colour (${a.color})`}
            value={a.color}
            onChange={(e) => onChange({ what: { ...a, color: e.target.value.toLowerCase() } })}
            className="h-8 w-8 cursor-pointer rounded border border-white/10 bg-transparent p-0"
            data-testid={`songs-action-${index}-pour-color`}
          />
          <span className="text-[12px] text-dim">amount</span>
          <input
            className={`${inputCls} w-14`}
            type="number"
            aria-label="Pour amount"
            min={0.05}
            max={1}
            step={0.05}
            value={a.amount}
            onChange={(e) => onChange({ what: { ...a, amount: num(e.target.value, 0.05, 1, 0.6) } })}
            data-testid={`songs-action-${index}-pour-amount`}
          />
          {a.x !== undefined && a.y !== undefined && (
            <span className="text-[12px] text-dim" data-testid={`songs-action-${index}-pour-at`}>
              at {Math.round(a.x * 100)}%, {Math.round(a.y * 100)}%
            </span>
          )}
        </>
      )}
      {a.do === 'look' && (
        <>
          <select className={`${inputCls} max-w-[160px]`} value={lookKey(a.look)}
            onChange={(e) => { const c = looks.find((l) => lookKey(l) === e.target.value); if (c) onChange({ what: { ...a, look: { kind: c.kind, id: c.id, name: c.name } } }); }}>
            {looks.map((l) => <option key={lookKey(l)} value={lookKey(l)}>{l.name}</option>)}
          </select>
          <span className="text-[12px] text-dim">over</span>
          <input className={`${inputCls} w-12`} type="number" min={0} max={60} value={a.fade} onChange={(e) => onChange({ what: { ...a, fade: num(e.target.value, 0, 60, 4) } })} />
          <span className="text-[12px] text-dim">s</span>
        </>
      )}
      {a.do === 'zoom' && (
        <>
          <span className="text-[12px] text-dim">to</span>
          <input className={`${inputCls} w-12`} type="number" min={1} max={16} step={0.5} value={a.zoom} onChange={(e) => onChange({ what: { ...a, zoom: num(e.target.value, 1, 16, 4) } })} />
          <span className="text-[12px] text-dim">× over</span>
          <input className={`${inputCls} w-12`} type="number" min={0} max={30} value={a.over} onChange={(e) => onChange({ what: { ...a, over: num(e.target.value, 0, 30, 3) } })} />
          <span className="text-[12px] text-dim">s</span>
        </>
      )}
      {a.do === 'kaleidoscope' && (
        <select className={inputCls} value={a.folds} onChange={(e) => onChange({ what: { ...a, folds: Number(e.target.value) } })}>
          {KALEIDO_FOLD_OPTIONS.map((k) => <option key={k} value={k}>{k === 0 ? 'off' : `${k} folds`}</option>)}
        </select>
      )}
      {a.do === 'logo' && (
        <>
          <span className="text-[12px] text-dim">held</span>
          <input className={`${inputCls} w-12`} type="number" min={1} max={32} value={a.beats} onChange={(e) => onChange({ what: { ...a, beats: Math.round(num(e.target.value, 1, 32, 8)) } })} />
          <span className="text-[12px] text-dim">beats</span>
        </>
      )}
      {(a.do === 'blackout' || a.do === 'lights-up') && (
        <>
          <span className="text-[12px] text-dim">over</span>
          <input className={`${inputCls} w-12`} type="number" min={0} max={30} value={a.over} onChange={(e) => onChange({ what: { ...a, over: num(e.target.value, 0, 30, 4) } })} />
          <span className="text-[12px] text-dim">s</span>
        </>
      )}
      <span className="ml-auto flex gap-1">
        <button disabled={index === 0} onClick={() => onMove(-1)} className="rounded p-1 text-muted hover:text-text disabled:opacity-65" title="Earlier in the list"><ChevronUp size={12} /></button>
        <button disabled={index === count - 1} onClick={() => onMove(1)} className="rounded p-1 text-muted hover:text-text disabled:opacity-65" title="Later in the list"><ChevronDown size={12} /></button>
        <button onClick={onRemove} className="rounded p-1 text-muted hover:text-text" title="Remove" data-testid={`songs-action-${index}-remove`}><Trash2 size={12} /></button>
      </span>
    </div>
  );
}
