import { useEffect, useMemo, useState } from 'react';
import {
  resolveTvSleeveUrl,
  rotateTvSnippet,
  type TvNowPlaying,
} from '../lib/tvNowPlaying';

interface Props {
  nowPlaying: TvNowPlaying | null;
}

const sessionSpins = new Map<string, number>();

function trackSpinKey(np: TvNowPlaying): string {
  return `${np.artist.toLowerCase()}::${np.title.toLowerCase()}`;
}

/**
 * Borderless Google TV / 1980s MTV × Criterion Broadcast Lower-Third and
 * Click-In Full Audiophile Dossier for `/tv` (`TvDisplay.tsx`).
 *
 * - Zero heavy dark box: floating typography over a feather-soft bottom scrim
 *   with an analog broadcast key-shadow so the liquid-light plate stays hero.
 * - Matches album sleeve art to the specific recording/pressing when available
 *   (`resolveTvSleeveUrl`), falling back cleanly to the release-group cover.
 * - Rotates through fresh Discovery Snippets across repeat listens and lets the
 *   viewer click the placard or press `I` (`Info`) to open the Full Dossier.
 */
export default function TvNowPlayingOverlay({ nowPlaying }: Props) {
  const [dossierOpen, setDossierOpen] = useState(false);
  const [stepOffset, setStepOffset] = useState(0);
  const [spinCount, setSpinCount] = useState(1);
  const [artSrc, setArtSrc] = useState('');

  const key = nowPlaying?.playing ? trackSpinKey(nowPlaying) : '';
  const primaryArt = useMemo(() => resolveTvSleeveUrl(nowPlaying), [nowPlaying]);
  const fallbackArt = nowPlaying?.pressing?.fallbackArtworkUrl || nowPlaying?.artworkUrl || '';

  // Increment per-track session spin count whenever a track starts playing so repeat listens rotate fresh angles.
  useEffect(() => {
    if (!nowPlaying || !nowPlaying.playing || !key) {
      setDossierOpen(false);
      return;
    }
    const prev = sessionSpins.get(key) ?? 0;
    const next = Math.max(nowPlaying.playCount || 1, prev + 1);
    sessionSpins.set(key, next);
    setSpinCount(next);
    setStepOffset(0);
  }, [key, nowPlaying?.playCount, nowPlaying?.playing]);

  useEffect(() => {
    setArtSrc(primaryArt);
  }, [primaryArt]);

  // Tell Android TV shell when dossier drawer is open so Back closes it instead of exiting.
  useEffect(() => {
    try { window.ChromaglassTv?.menu?.(dossierOpen); } catch { /* not in Android TV shell */ }
  }, [dossierOpen]);

  // Remote & keyboard shortcuts: I / Info opens or closes Full Dossier; Esc/Back closes; Right/R cycles Fresh Note.
  useEffect(() => {
    if (!nowPlaying?.playing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key;
      if (dossierOpen) {
        if (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack' || k === 'i' || k === 'I' || k === 'Info') {
          e.preventDefault();
          e.stopPropagation();
          setDossierOpen(false);
        } else if (k === 'r' || k === 'R') {
          e.preventDefault();
          e.stopPropagation();
          setStepOffset((s) => s + 1);
        }
        return;
      }
      if (k === 'i' || k === 'I' || k === 'Info') {
        e.preventDefault();
        e.stopPropagation();
        setDossierOpen(true);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [dossierOpen, nowPlaying?.playing]);

  if (!nowPlaying || !nowPlaying.playing) return null;

  const accent = nowPlaying.palette[1] || nowPlaying.palette[0] || '#f5c162';
  const rotated = rotateTvSnippet(nowPlaying, spinCount, stepOffset);
  const activeHook = rotated?.text || nowPlaying.tvHook;
  const activeSpinLabel = rotated?.spinLabel || nowPlaying.spinLabel;
  const pressing = nowPlaying.pressing;
  const pressingLine = [nowPlaying.year || pressing?.year, pressing?.pressingTag].filter(Boolean).join(' · ');
  const dossier = nowPlaying.dossier;
  const hasDossierDetails = Boolean(
    activeHook
    || nowPlaying.snippets.length > 0
    || dossier
    || nowPlaying.craftCredits.length > 0
    || pressing
  );

  return (
    <>
      {/* Feather-soft bottom broadcast scrim (zero opaque rectangle box) */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[46vh]"
        style={{
          background:
            'linear-gradient(to top, rgba(2,3,7,0.92) 0%, rgba(2,3,7,0.68) 42%, rgba(2,3,7,0.22) 74%, rgba(2,3,7,0) 100%)',
        }}
      />

      {/* Borderless Google TV / 1980s MTV × Criterion Lower-Third */}
      <div
        data-testid="tv-now-playing"
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          if (hasDossierDetails) setDossierOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            if (hasDossierDetails) setDossierOpen(true);
          }
        }}
        className="fixed left-[5vw] right-[5vw] bottom-[6vh] z-10 flex cursor-pointer items-end gap-[clamp(14px,2vw,28px)] text-white outline-none"
      >
        {artSrc && (
          <div
            className="relative shrink-0 overflow-hidden rounded-[7px] bg-[#0d0e12]"
            style={{
              width: 'clamp(82px, 10vw, 136px)',
              height: 'clamp(82px, 10vw, 136px)',
              boxShadow: `0 18px 46px rgba(0,0,0,0.82), 0 0 42px ${accent}58, inset 0 0 0 1px rgba(255,255,255,0.24)`,
            }}
          >
            <img
              src={artSrc}
              alt=""
              className="block h-full w-full object-cover"
              onError={() => {
                if (fallbackArt && fallbackArt !== artSrc) setArtSrc(fallbackArt);
                else setArtSrc('');
              }}
            />
          </div>
        )}

        <div className="min-w-0 flex-1 pb-0.5">
          <div
            className="mb-1 flex flex-wrap items-center gap-2 font-mono font-medium uppercase tracking-[0.15em] text-white/80"
            style={{ fontSize: 'clamp(10px, 0.9vw, 13px)', textShadow: '0 1px 6px rgba(0,0,0,0.96)' }}
          >
            <span
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full"
              style={{ background: accent, boxShadow: `0 0 10px ${accent}` }}
            />
            <span className="font-semibold" style={{ color: '#fde68a' }}>{nowPlaying.source}</span>
            {pressingLine && <span className="text-white/75">· {pressingLine}</span>}
            {activeSpinLabel && (
              <span data-testid="tv-spin-label" className="text-white/95">· {activeSpinLabel}</span>
            )}
          </div>

          <div
            className="truncate font-bold leading-[1.05] tracking-[-0.015em] text-white"
            style={{
              fontSize: 'clamp(22px, 3.2vw, 46px)',
              textShadow: '0 2px 4px rgba(0,0,0,0.94), 0 4px 24px rgba(0,0,0,0.80)',
            }}
          >
            {nowPlaying.title}
          </div>

          {(nowPlaying.artist || nowPlaying.album) && (
            <div
              className="mt-0.5 truncate text-white/90"
              style={{
                fontSize: 'clamp(14px, 1.55vw, 22px)',
                textShadow: '0 2px 4px rgba(0,0,0,0.94), 0 2px 16px rgba(0,0,0,0.80)',
              }}
            >
              <span>{nowPlaying.artist}</span>
              {nowPlaying.artist && nowPlaying.album && <span className="opacity-45"> — </span>}
              {nowPlaying.album && <span className="italic text-white/70">{nowPlaying.album}</span>}
            </div>
          )}

          {activeHook && (
            <div
              data-testid="tv-discovery-snippet"
              className="mt-2.5 max-w-[min(74vw,860px)] pl-3.5 leading-[1.4] text-[#fff9ed]/95"
              style={{
                borderLeft: `2.5px solid ${accent}`,
                fontSize: 'clamp(12px, 1.2vw, 17px)',
                textShadow: '0 1px 4px rgba(0,0,0,0.96), 0 2px 14px rgba(0,0,0,0.86)',
              }}
            >
              {activeHook}
            </div>
          )}

          {(nowPlaying.craftCredits.length > 0 || hasDossierDetails) && (
            <div
              className="mt-2 flex items-center justify-between gap-4 font-mono tracking-[0.04em] text-slate-200/80"
              style={{ fontSize: 'clamp(10px, 0.88vw, 12.5px)', textShadow: '0 1px 5px rgba(0,0,0,0.96)' }}
            >
              <div className="truncate">{nowPlaying.craftCredits.join(' · ')}</div>
              {hasDossierDetails && (
                <div className="shrink-0 uppercase tracking-[0.12em] text-white/60">I · Full Dossier</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Click-In / Press-I Full Audiophile Dossier Slide-Over */}
      {dossierOpen && (
        <div
          data-testid="tv-dossier"
          className="fixed inset-0 z-20 flex items-stretch justify-end bg-black/55 backdrop-blur-sm"
          onClick={(e) => { e.stopPropagation(); setDossierOpen(false); }}
        >
          <div
            className="flex h-full w-[min(92vw,660px)] flex-col gap-5 overflow-y-auto border-l border-white/15 bg-[#0a0c13]/95 px-9 py-[5vh] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-5">
              {artSrc && (
                <img src={artSrc} alt="" className="h-24 w-24 shrink-0 rounded-lg object-cover shadow-xl" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-amber-300">
                  {activeSpinLabel || `SPIN ${spinCount}`}
                  {nowPlaying.snippets.length > 1 ? ` · ${nowPlaying.snippets.length} ANGLES` : ''}
                </div>
                <div className="truncate text-2xl font-bold leading-tight">{nowPlaying.title}</div>
                <div className="truncate text-sm text-white/75">
                  {[nowPlaying.artist, nowPlaying.album].filter(Boolean).join(' — ')}
                </div>
                {pressing && (
                  <div className="mt-1.5 font-mono text-[11px] text-amber-200/85">
                    {[
                      pressing.year,
                      pressing.country,
                      pressing.label,
                      pressing.catalogNumber ? `Cat. ${pressing.catalogNumber}` : '',
                      pressing.matchKind === 'specific-release' ? 'Matched to Specific Pressing' : '',
                    ].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {nowPlaying.snippets.length > 1 && (
                <button
                  type="button"
                  data-testid="tv-dossier-next"
                  onClick={() => setStepOffset((s) => s + 1)}
                  className="rounded-full border border-amber-300/50 bg-amber-300/15 px-4 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-300/25"
                >
                  ↻ Fresh Note (R)
                </button>
              )}
              <button
                type="button"
                data-testid="tv-dossier-close"
                onClick={() => setDossierOpen(false)}
                className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                Close (Esc)
              </button>
            </div>

            {nowPlaying.snippets.length > 0 && (
              <div data-testid="tv-dossier-snippets">
                <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-white/50">
                  Rotating Listening Notes
                </div>
                <div className="flex flex-col gap-2">
                  {nowPlaying.snippets.map((sn, i) => {
                    const active = rotated ? i === rotated.index : i === 0;
                    return (
                      <div
                        key={`${sn.angle}-${i}`}
                        className={`rounded-r-lg border-l-2 px-3 py-2.5 ${active ? 'border-amber-300 bg-amber-300/10' : 'border-white/25 bg-white/5'}`}
                      >
                        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-amber-300">
                          {sn.angle}{active ? ' · SHOWN THIS SPIN' : ''}
                        </div>
                        <div className="mt-1 text-sm leading-relaxed text-white/95">{sn.text}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(dossier?.artistNote || dossier?.albumStory || dossier?.linerNote || (dossier && dossier.members.length > 0)) && (
              <div>
                <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-white/50">
                  The Band &amp; People
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-sm leading-relaxed text-white/90">
                  {[dossier?.artistNote, dossier?.albumStory, dossier?.linerNote].filter(Boolean).join(' ')}
                  {dossier && dossier.members.length > 0 && (
                    <div className="mt-2.5 border-t border-white/10 pt-2 text-xs text-white/80">
                      <span className="font-mono uppercase text-amber-300">Lineup: </span>
                      {dossier.members.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {dossier && (dossier.recordingNotes || dossier.craftPeople.length > 0 || dossier.gear.length > 0) && (
              <div>
                <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-white/50">
                  Recording &amp; Sound Craft
                </div>
                <div className="flex flex-col gap-2">
                  {dossier.recordingNotes && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-white/80">
                      {dossier.recordingNotes}
                    </div>
                  )}
                  {dossier.craftPeople.map((cp) => (
                    <div key={cp.name} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="text-sm font-semibold text-amber-200">
                        {cp.name}{' '}
                        {cp.roles.length > 0 && (
                          <span className="font-normal text-xs text-white/60">({cp.roles.join(', ')})</span>
                        )}
                      </div>
                      {cp.bio && <div className="mt-1 text-xs leading-relaxed text-white/80">{cp.bio}</div>}
                    </div>
                  ))}
                  {dossier.gear.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/75">
                      <span className="font-mono uppercase text-amber-300">Gear: </span>{dossier.gear.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
