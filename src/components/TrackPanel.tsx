import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Music, Disc3, History, Mic2, Play, Square, FileAudio, Hourglass, Circle } from 'lucide-react';
import { MusicIntelState, PerformanceState } from '../hooks/useMusicIntelligence';
import { MusicSettings } from '../lib/musicTypes';
import { followLine } from '../lib/followedPlace';
import { Toggle, LIT } from './ui';

interface TrackPanelProps {
  state: MusicIntelState;
  musicSettings: MusicSettings;
  onUpdateMusicSettings: (partial: Partial<MusicSettings>) => void;
  onManualTag: (artist: string, title: string) => void;
  onReplayListen: (listenNumber: number) => void;
  onStopReplay: () => void;
  /** Performances, started and stopped by hand (lib/performanceTake.ts). */
  performance: PerformanceState;
  /** The live one's clock, "1:23", or null. */
  performanceClock: string | null;
  /** Where takes are started, replayed and deleted: the Record panel. */
  onOpenRecord: () => void;
  onClose: () => void;
}

const SECTION_COLORS: Record<string, string> = {
  intro: '#5b8dee', verse: '#8a2be2', chorus: '#ff007f',
  bridge: '#ffb020', outro: '#4b6b8a', song: '#8a2be2',
};

function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}


export const TrackPanel: React.FC<TrackPanelProps> = ({
  state, musicSettings, onUpdateMusicSettings, onManualTag, onReplayListen, onStopReplay,
  performance, performanceClock, onOpenRecord, onClose,
}) => {
  const [tagArtist, setTagArtist] = useState('');
  const [tagTitle, setTagTitle] = useState('');
  const { track, songMap, lyrics, trackState, positionSec, section } = state;

  return (
    <motion.div
      initial={{ x: '-100%' }}
      animate={{ x: 0 }}
      exit={{ x: '-100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed top-0 left-0 w-80 h-full bg-black/80 backdrop-blur-xl border-r border-white/10 z-40 overflow-y-auto p-8 pt-28 scrollbar-hide"
    >
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-xl font-bold tracking-tighter italic">Track <span className="not-italic">Intelligence</span></h2>
        <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* ── Now Playing ──────────────────────────────────────────── */}
      <section className="mb-8">
        <h3 className="text-[12px] uppercase tracking-[0.2em] text-white/65 mb-4 flex items-center gap-2">
          <Disc3 size={13} /> Now Playing
        </h3>
        {track ? (
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <div className="text-sm font-bold">{track.title}</div>
            <div className="text-xs text-white/70 mt-0.5">{track.artist}{track.album ? ` — ${track.album}` : ''}</div>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[12px] uppercase tracking-wider text-white/75">
              <span data-testid="track-position">{fmtTime(positionSec)}</span>
              {section && (
                <span data-testid="track-section" className="px-1.5 py-0.5 rounded font-bold" style={{ backgroundColor: `${SECTION_COLORS[section.label] ?? '#888'}40`, color: SECTION_COLORS[section.label] ?? '#ccc' }}>
                  {section.label}
                </span>
              )}
              <span className="px-1.5 py-0.5 rounded bg-white/10">
                {track.source === 'manual' ? 'manual tag' : track.source === 'local' ? 'local match' : 'fingerprint'}
              </span>
              {trackState?.presetId && (
                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 font-bold">{trackState.presetId.replace(/-/g, ' ')}</span>
              )}
            </div>

            {/* Section timeline */}
            {songMap && songMap.sections.length > 0 && (
              <div className="mt-3">
                <div className="flex h-2 rounded-full overflow-hidden">
                  {songMap.sections.map((s, i) => (
                    <div
                      key={i}
                      title={`${s.label} ${fmtTime(s.start)}–${fmtTime(s.end)}`}
                      style={{
                        width: `${((s.end - s.start) / songMap.durationSec) * 100}%`,
                        backgroundColor: SECTION_COLORS[s.label] ?? '#888',
                        opacity: section === s ? 1 : 0.45,
                      }}
                    />
                  ))}
                </div>
                <div className="relative h-1 mt-0.5">
                  <div
                    className="absolute top-0 w-0.5 h-1 bg-white"
                    style={{ left: `${Math.min(100, (positionSec / songMap.durationSec) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/*
              Following the map by ear (PLAN.md 28g-2, lib/followedPlace.ts):
              whether the playhead above is where the band is heard to be, and
              how sure. Not shown for a map made before following (it has no
              harmony to follow): its playhead is the clock, as it always was.
            */}
            {state.follow && (
              <div className={`mt-2 text-[12px] leading-snug ${state.follow.sure ? 'text-emerald-300/90' : 'text-amber-300/90'}`} data-testid="track-follow" role="status">
                {followLine(state.follow)}
              </div>
            )}

            {lyrics && (
              <div className="mt-2 text-[12px] uppercase tracking-wider text-white/65">
                {lyrics.synced ? 'synced lyrics' : 'lyrics (aligned)'} · {lyrics.triggers.length} word triggers
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-white/70 leading-relaxed">
            {/* Automatic song identification was retired on 2026-11-27 (archive/song-id/): a song is named by hand. */}
            No song named yet. Tag the song playing below: its map, lyrics and look follow from the tag.
          </div>
        )}

        {/* Status row */}
        <div className="flex gap-2 mt-3 text-[12px] uppercase tracking-wider">
          {state.recording && <span className="flex items-center gap-1 text-blue-300"><Mic2 size={12} /> learning this song</span>}
          {state.analyzing && <span className="flex items-center gap-1 text-yellow-300"><FileAudio size={12} /> analyzing structure…</span>}
        </div>
      </section>

      {/* ── Manual tag ───────────────────────────────────────────── */}
      <section className="mb-8">
        <h3 className="text-[12px] uppercase tracking-[0.2em] text-white/65 mb-4 flex items-center gap-2">
          <Music size={13} /> Tag Track
        </h3>
        <div className="flex flex-col gap-2">
          <input
            value={tagArtist} onChange={e => setTagArtist(e.target.value)}
            placeholder="Artist"
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-white/30"
          />
          <input
            value={tagTitle} onChange={e => setTagTitle(e.target.value)}
            placeholder="Title"
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-white/30"
          />
          <button
            onClick={() => { onManualTag(tagArtist, tagTitle); setTagArtist(''); setTagTitle(''); }}
            disabled={!tagArtist.trim() || !tagTitle.trim()}
            className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-60 text-[13px] font-medium transition-all"
          >
            Identify as this track
          </button>
        </div>
      </section>

      {/* ── Evolution ────────────────────────────────────────────── */}
      {trackState && (
        <section className="mb-8">
          <h3 className="text-[12px] uppercase tracking-[0.2em] text-white/65 mb-4 flex items-center gap-2">
            <Hourglass size={13} /> Evolution
          </h3>
          <div className="text-xs text-white/75 mb-2">
            Listened <span className="font-bold text-white">{trackState.listenCount}</span> time{trackState.listenCount === 1 ? '' : 's'}
          </div>
          <div className="mb-2">
            <div className="flex justify-between text-[12px] uppercase tracking-wider text-white/70 mb-1">
              <span>Complexity</span><span>{Math.round(trackState.currentParams.complexity * 100)}%</span>
            </div>
            <div className="h-1 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-purple-400 rounded-full" style={{ width: `${trackState.currentParams.complexity * 100}%` }} />
            </div>
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            {trackState.currentParams.unlockedLayers.map(theme => (
              <span key={theme} className="text-[12px] px-1.5 py-0.5 rounded bg-white/10 uppercase tracking-wider text-white/75">{theme}</span>
            ))}
          </div>
        </section>
      )}

      {/* ── Takes ────────────────────────────────────────────────── */}
      {/*
        Not a second place to record and replay them. This panel had its own
        Start a take button and its own list with replay and delete, beside the
        Record panel's (PLAN 35c-2: record and replay were in two places, one
        keeping its own idea of what was running). The Record panel is the
        home; this is the way to it from the track.
      */}
      <section className="mb-8" data-testid="performances">
        <h3 className="text-[12px] uppercase tracking-[0.2em] text-white/65 mb-4 flex items-center gap-2">
          <Circle size={13} /> Takes
        </h3>
        <button
          onClick={onOpenRecord}
          data-testid="track-open-takes"
          className="flex items-center justify-center gap-2 w-full mb-2 px-3 py-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[12px] font-medium transition-colors"
        >
          {performance.live ? `Take running · ${performanceClock ?? '0:00'} — open Record` : `Takes: ${performance.saved.length} kept — open Record`}
        </button>
        <p className="text-[12px] text-white/65 mb-3 leading-relaxed">
          Start, replay and delete takes in the Record panel. A take keeps what you painted with the song that is playing, and replays at the same moments in it. T on the desks.
        </p>
      </section>

      {/* ── History / Replay ─────────────────────────────────────── */}
      {trackState && trackState.listens.length > 0 && (
        <section className="mb-8">
          <h3 className="text-[12px] uppercase tracking-[0.2em] text-white/65 mb-4 flex items-center gap-2">
            <History size={13} /> Listen History
          </h3>
          {state.replayListenNumber != null && (
            <button
              onClick={onStopReplay}
              className="flex items-center gap-2 w-full mb-3 px-3 py-2 rounded-lg bg-purple-500/20 border border-purple-400/40 text-[13px] font-medium text-purple-200"
            >
              <Square size={10} /> Replaying listen #{state.replayListenNumber} — tap to return to live evolution
            </button>
          )}
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
            {[...trackState.listens].reverse().map(listen => (
              <button
                aria-pressed={state.replayListenNumber === listen.listenNumber}
                key={listen.listenNumber}
                onClick={() => onReplayListen(listen.listenNumber)}
                className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-all text-left ${
                  state.replayListenNumber === listen.listenNumber
                    ? LIT
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div>
                  <div className="text-[12px] font-bold flex items-center gap-1.5">
                    Listen #{listen.listenNumber}
                    {listen.gestures && listen.gestures.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 text-[12px] font-bold" title={`${listen.gestures.length} recorded gestures replay with this listen`}>
                        🎨 {listen.gestures.length}
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-white/70">{new Date(listen.date).toLocaleString()}</div>
                </div>
                <Play size={12} className="text-white/70" />
              </button>
            ))}
          </div>
          <p className="text-[12px] text-white/65 mt-2 leading-relaxed">
            Replay renders the live audio with that listen's frozen visual parameters — and re-paints any saved 🎨 performance at the same moments in the song.
          </p>
        </section>
      )}

      {/* ── Music settings ───────────────────────────────────────── */}
      <section className="mb-8">
        <h3 className="text-[12px] uppercase tracking-[0.2em] text-white/65 mb-4">Music Intelligence</h3>
        <Toggle label="Enabled" on={musicSettings.enabled} onChange={v => onUpdateMusicSettings({ enabled: v })} testId="track-enabled" />
        <Toggle label="Lyric Triggers" on={musicSettings.lyricTriggers} onChange={v => onUpdateMusicSettings({ lyricTriggers: v })} testId="track-lyric-triggers" />
        <Toggle label="Sentiment Arc" on={musicSettings.sentimentArc} onChange={v => onUpdateMusicSettings({ sentimentArc: v })} testId="track-sentiment-arc" />
        <Toggle label="Lyrics Overlay" on={musicSettings.lyricsOverlay} onChange={v => onUpdateMusicSettings({ lyricsOverlay: v })} testId="track-lyrics-overlay" />
        <div className="flex flex-col gap-2 mt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-widest text-white/80">Evolution Speed</span>
            <span className="text-[12px] font-mono text-white/70">{musicSettings.evolutionSpeed.toFixed(2)}</span>
          </div>
          <input
            type="range" min={0} max={1} step={0.05}
            value={musicSettings.evolutionSpeed}
            onChange={e => onUpdateMusicSettings({ evolutionSpeed: parseFloat(e.target.value) })}
            className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-purple-400"
          />
        </div>
      </section>

      {/* ── Library ──────────────────────────────────────────────── */}
      {state.allTracks.length > 0 && (
        <section className="mb-8">
          <h3 className="text-[12px] uppercase tracking-[0.2em] text-white/65 mb-4">Library</h3>
          <div className="flex flex-col gap-1">
            {state.allTracks.slice(0, 12).map(t => (
              <div key={t.isrc} className="flex items-center justify-between text-[12px] px-2 py-1.5 rounded bg-white/5">
                <span className="truncate text-white/85">{t.title ?? t.isrc}{t.artist ? <span className="text-white/65"> — {t.artist}</span> : null}</span>
                <span className="text-white/65 shrink-0 ml-2">{t.listenCount}×</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </motion.div>
  );
};
