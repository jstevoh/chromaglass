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
            className="relative shrink-0 overflow-hidden rounded-[9px] bg-[#0d0e12]"
            style={{
              width: 'clamp(112px, 13vw, 220px)',
              height: 'clamp(112px, 13vw, 220px)',
              boxShadow: `0 20px 52px rgba(0,0,0,0.88), 0 0 42px ${accent}58, inset 0 0 0 1.5px rgba(255,255,255,0.28)`,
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
            className="mb-1.5 flex flex-wrap items-center gap-2.5 font-mono font-medium uppercase tracking-[0.13em] text-white/90"
            style={{ fontSize: 'clamp(14px, 1.3vw, 24px)', textShadow: '0 2px 8px rgba(0,0,0,0.98)' }}
          >
            <span
              className="inline-block h-[10px] w-[10px] shrink-0 rounded-full"
              style={{ background: accent, boxShadow: `0 0 12px ${accent}` }}
            />
            <span className="font-semibold" style={{ color: '#fde68a' }}>{nowPlaying.source}</span>
            {pressingLine && <span className="text-white/85">· {pressingLine}</span>}
            {activeSpinLabel && (
              <span data-testid="tv-spin-label" className="text-white">· {activeSpinLabel}</span>
            )}
          </div>

          <div
            className="truncate font-bold leading-[0.98] tracking-[-0.02em] text-white"
            style={{
              fontSize: 'clamp(34px, 4.4vw, 82px)',
              textShadow: '0 3px 6px rgba(0,0,0,0.96), 0 6px 28px rgba(0,0,0,0.88)',
            }}
          >
            {nowPlaying.title}
          </div>

          {(nowPlaying.artist || nowPlaying.album) && (
            <div
              className="mt-1 truncate text-white/95"
              style={{
                fontSize: 'clamp(20px, 2.15vw, 40px)',
                textShadow: '0 2px 6px rgba(0,0,0,0.96), 0 4px 18px rgba(0,0,0,0.88)',
              }}
            >
              <span>{nowPlaying.artist}</span>
              {nowPlaying.artist && nowPlaying.album && <span className="opacity-50"> — </span>}
              {nowPlaying.album && <span className="italic text-white/80">{nowPlaying.album}</span>}
            </div>
          )}

          {activeHook && (
            <div
              data-testid="tv-discovery-snippet"
              className="mt-3 max-w-[min(78vw,1120px)] pl-4 font-medium leading-[1.32] text-[#fffaf0]"
              style={{
                borderLeft: `3.5px solid ${accent}`,
                fontSize: 'clamp(18px, 1.75vw, 32px)',
                textShadow: '0 2px 6px rgba(0,0,0,0.98), 0 3px 18px rgba(0,0,0,0.92)',
              }}
            >
              {activeHook}
            </div>
          )}

          {(nowPlaying.craftCredits.length > 0 || hasDossierDetails) && (
            <div
              className="mt-2.5 flex items-center justify-between gap-5 font-mono font-medium tracking-[0.03em] text-slate-100/90"
              style={{ fontSize: 'clamp(14px, 1.25vw, 22px)', textShadow: '0 2px 6px rgba(0,0,0,0.98)' }}
            >
              <div className="truncate">{nowPlaying.craftCredits.join(' · ')}</div>
              {hasDossierDetails && (
                <div className="shrink-0 rounded-full border border-white/30 bg-[#0a0c12]/60 px-3.5 py-1 uppercase tracking-[0.12em] text-white">
                  OK · Full Dossier
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Click-In / Press-I Full Audiophile Dossier Slide-Over — 10-Foot Living-Room Reading Scale */}
      {dossierOpen && (
        <div
          data-testid="tv-dossier"
          className="fixed inset-0 z-20 flex items-stretch justify-end bg-black/50 backdrop-blur-sm"
          onClick={(e) => { e.stopPropagation(); setDossierOpen(false); }}
        >
          <div
            className="flex h-full w-[min(94vw,max(780px,62vw))] flex-col gap-6 overflow-y-auto border-l-2 border-white/20 bg-[#0a0c13]/96 px-12 py-[5vh] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-6">
              {artSrc && (
                <img
                  src={artSrc}
                  alt=""
                  className="shrink-0 rounded-[9px] object-cover shadow-2xl"
                  style={{ width: 'clamp(104px, 9.5vw, 156px)', height: 'clamp(104px, 9.5vw, 156px)' }}
                />
              )}
              <div className="min-w-0 flex-1">
                <div
                  className="font-mono uppercase tracking-[0.14em] text-amber-300"
                  style={{ fontSize: 'clamp(14px, 1.25vw, 22px)' }}
                >
                  {activeSpinLabel || `SPIN ${spinCount}`}
                  {nowPlaying.snippets.length > 1 ? ` · ${nowPlaying.snippets.length} ANGLES` : ''}
                </div>
                <div
                  className="truncate font-bold leading-[1.04]"
                  style={{ fontSize: 'clamp(30px, 3.3vw, 58px)' }}
                >
                  {nowPlaying.title}
                </div>
                <div
                  className="truncate text-white/85"
                  style={{ fontSize: 'clamp(18px, 1.8vw, 32px)' }}
                >
                  {[nowPlaying.artist, nowPlaying.album].filter(Boolean).join(' — ')}
                </div>
                {pressing && (
                  <div
                    className="mt-1.5 font-mono text-amber-200/90"
                    style={{ fontSize: 'clamp(14px, 1.2vw, 21px)' }}
                  >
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

            <div className="flex flex-wrap gap-3.5">
              {nowPlaying.snippets.length > 1 && (
                <button
                  type="button"
                  data-testid="tv-dossier-next"
                  onClick={() => setStepOffset((s) => s + 1)}
                  className="rounded-full border-2 border-amber-300/75 bg-amber-300/20 px-6 py-2.5 font-semibold text-amber-200 hover:bg-amber-300/30"
                  style={{ fontSize: 'clamp(16px, 1.4vw, 24px)' }}
                >
                  ↻ Fresh Note (R)
                </button>
              )}
              <button
                type="button"
                data-testid="tv-dossier-close"
                onClick={() => setDossierOpen(false)}
                className="rounded-full border-2 border-white/30 bg-white/10 px-6 py-2.5 font-semibold text-white hover:bg-white/20"
                style={{ fontSize: 'clamp(16px, 1.4vw, 24px)' }}
              >
                Close (Esc)
              </button>
            </div>

            {nowPlaying.snippets.length > 0 && (
              <div data-testid="tv-dossier-snippets">
                <div
                  className="mb-2.5 font-mono uppercase tracking-[0.16em] text-white/65"
                  style={{ fontSize: 'clamp(14px, 1.2vw, 21px)' }}
                >
                  Rotating Listening Notes
                </div>
                <div className="flex flex-col gap-3">
                  {nowPlaying.snippets.map((sn, i) => {
                    const active = rotated ? i === rotated.index : i === 0;
                    return (
                      <div
                        key={`${sn.angle}-${i}`}
                        className={`rounded-r-xl border-l-4 px-5 py-4 ${active ? 'border-amber-300 bg-amber-300/15' : 'border-white/30 bg-white/5'}`}
                      >
                        <div
                          className="font-mono uppercase tracking-[0.14em] text-amber-300"
                          style={{ fontSize: 'clamp(13px, 1.15vw, 19px)' }}
                        >
                          {sn.angle}{active ? ' · SHOWN THIS SPIN' : ''}
                        </div>
                        <div
                          className="mt-1.5 leading-[1.38] text-slate-50"
                          style={{ fontSize: 'clamp(18px, 1.65vw, 28px)' }}
                        >
                          {sn.text}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(dossier?.artistNote || dossier?.albumStory || dossier?.linerNote || (dossier && dossier.members.length > 0)) && (
              <div>
                <div
                  className="mb-2.5 font-mono uppercase tracking-[0.16em] text-white/65"
                  style={{ fontSize: 'clamp(14px, 1.2vw, 21px)' }}
                >
                  The Band &amp; People
                </div>
                <div
                  className="rounded-xl border border-white/15 bg-white/5 p-5 leading-[1.42] text-slate-50"
                  style={{ fontSize: 'clamp(18px, 1.65vw, 28px)' }}
                >
                  {[dossier?.artistNote, dossier?.albumStory, dossier?.linerNote].filter(Boolean).join(' ')}
                  {dossier && dossier.members.length > 0 && (
                    <div
                      className="mt-3.5 border-t border-white/15 pt-3 text-white/90"
                      style={{ fontSize: 'clamp(16px, 1.45vw, 24px)' }}
                    >
                      <span className="font-mono uppercase text-amber-300">Lineup: </span>
                      {dossier.members.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {dossier && (dossier.recordingNotes || dossier.craftPeople.length > 0 || dossier.gear.length > 0) && (
              <div>
                <div
                  className="mb-2.5 font-mono uppercase tracking-[0.16em] text-white/65"
                  style={{ fontSize: 'clamp(14px, 1.2vw, 21px)' }}
                >
                  Recording &amp; Sound Craft (Add-On)
                </div>
                <div className="flex flex-col gap-3">
                  {dossier.recordingNotes && (
                    <div
                      className="rounded-xl border border-white/15 bg-white/5 p-4 leading-[1.4] text-white/90"
                      style={{ fontSize: 'clamp(16px, 1.5vw, 25px)' }}
                    >
                      {dossier.recordingNotes}
                    </div>
                  )}
                  {dossier.craftPeople.map((cp) => (
                    <div key={cp.name} className="rounded-xl border border-white/15 bg-white/5 p-4">
                      <div
                        className="font-semibold text-amber-200"
                        style={{ fontSize: 'clamp(18px, 1.6vw, 26px)' }}
                      >
                        {cp.name}{' '}
                        {cp.roles.length > 0 && (
                          <span className="font-normal text-white/70">({cp.roles.join(', ')})</span>
                        )}
                      </div>
                      {cp.bio && (
                        <div
                          className="mt-1.5 leading-[1.4] text-white/90"
                          style={{ fontSize: 'clamp(16px, 1.45vw, 24px)' }}
                        >
                          {cp.bio}
                        </div>
                      )}
                    </div>
                  ))}
                  {dossier.gear.length > 0 && (
                    <div
                      className="rounded-xl border border-white/15 bg-white/5 p-4 text-white/85"
                      style={{ fontSize: 'clamp(16px, 1.4vw, 23px)' }}
                    >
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
