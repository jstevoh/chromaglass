import { useEffect, useState } from 'react';
import { Trash2, Check } from 'lucide-react';
import {
  BUILTIN_LOGOS,
  deleteSavedLogo,
  getActiveLogoId,
  listSavedLogos,
  savedLogoToFile,
  subscribeLogoLibrary,
  type SavedLogo,
} from '../../lib/logoLibrary';

interface SavedLogoShelfProps {
  markLoaded: boolean;
  onSelectFile?: (file: File) => void;
}

/**
 * One-click shelf of saved logos inside Stage → Logo & Titles.
 * Clicking any logo immediately loads it onto the wall, Logo Stencil, and Logo Reveal
 * without opening a Finder dialog.
 */
export const SavedLogoShelf = ({ markLoaded, onSelectFile }: SavedLogoShelfProps) => {
  const [logos, setLogos] = useState<SavedLogo[]>([...BUILTIN_LOGOS]);
  const [activeId, setActiveId] = useState<string | null>(() => getActiveLogoId());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      setActiveId(getActiveLogoId());
      void listSavedLogos().then((items) => {
        if (alive) setLogos(items);
      });
    };
    refresh();
    const unsub = subscribeLogoLibrary(refresh);
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  const handlePick = async (logo: SavedLogo) => {
    if (!onSelectFile || busyId) return;
    setBusyId(logo.id);
    try {
      const file = await savedLogoToFile(logo);
      onSelectFile(file);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mb-5 flex flex-col gap-2" data-testid="saved-logo-shelf">
      <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-white/45">
        <span>Saved Logos ({logos.length})</span>
        <span className="normal-case tracking-normal text-white/35">One-click load</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {logos.map((logo) => {
          const isActive = markLoaded && activeId === logo.id;
          return (
            <div
              key={logo.id}
              className={`group relative flex flex-col rounded-lg border transition-all ${
                isActive
                  ? 'border-accent-border bg-accent-soft'
                  : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
              }`}
            >
              <button
                type="button"
                onClick={() => void handlePick(logo)}
                disabled={busyId === logo.id}
                data-testid={`saved-logo-${logo.id}`}
                title={`Load ${logo.name} onto the wall, Logo Stencil, and Logo Reveal`}
                className="flex w-full flex-col items-center gap-1.5 px-2 py-2 text-left"
              >
                <div className="flex h-10 w-full items-center justify-center rounded bg-black/55 p-1">
                  <img
                    src={logo.src}
                    alt={logo.name}
                    className="max-h-full max-w-full object-contain"
                    loading="lazy"
                  />
                </div>
                <div className="flex w-full items-center justify-between gap-1 text-[11.5px] font-medium text-white/85">
                  <span className="truncate">{logo.name}</span>
                  {isActive && <Check size={12} className="shrink-0 text-accent" />}
                </div>
              </button>
              {!logo.builtIn && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void deleteSavedLogo(logo.id);
                  }}
                  title={`Remove ${logo.name} from saved logos`}
                  data-testid={`saved-logo-remove-${logo.id}`}
                  className="absolute right-1.5 top-1.5 rounded bg-black/70 p-1 text-white/55 opacity-0 transition-opacity hover:text-rose-300 group-hover:opacity-100 focus:opacity-100"
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
