import { useEffect, useRef, useState } from 'react';
import { Droplets, Laptop, ScanQrCode } from 'lucide-react';
import { LOCKUP_URL } from '../brand';
import { goPlay, isPhoneApp, parseLaptopAddress, parseScannedCode, remoteHref, saveLaptop, savedLaptop, scanLaptopCode, type LaptopLink as Link } from '../lib/appLink';
import { useAccountShows, joinAccountShow } from '../lib/accountShows';
import { findShows, isIosApp, type FoundShow, type FoundShows } from '../lib/iosShell';
import { useWakeLock } from '../hooks/useWakeLock';
import { SiteLink } from './SiteLink';
import { at } from '../lib/basePath';

/**
 * The iPhone app asking which laptop to be a remote for (`lib/appLink.ts`).
 *
 * One field, filled the way a person actually has the address: pasted from
 * what `npm run remote` printed on the laptop, key and all, or typed as the
 * laptop's address. The key has its own field because it is the part people
 * read off a screen across the room. The last laptop is filled in, so a
 * second show on the same rig is one tap.
 *
 * In the apps, Scan comes first (PLAN 12-ctl-2): the Phone · iPad panel on
 * the laptop draws a code that says the Phone line, key and all, so pointing
 * the camera at the laptop's screen fills nothing in and links at once. A code
 * that is not a laptop's address is refused in words and the form stays as it
 * was; so does a cancel, with nothing said, since backing out is a choice. The
 * website's copy of this form has no Scan: it has no camera plugin, and a
 * browser on a phone opens the code itself with the phone's own camera.
 *
 * On an iPhone or iPad the app also looks round the network while this form is
 * open and lists the shows it finds (PLAN 12-ctl-find). A show it has linked to
 * before is one tap, at whatever address the router has given it since. Any
 * other fills in the address and asks for the key, with the remembered key
 * taken out: that key is another show's, and is not handed to this one.
 */
export function LaptopLinkForm() {
  const saved = savedLaptop();
  const [address, setAddress] = useState(saved?.relay ?? '');
  const [key, setKey] = useState(saved?.key ?? '');
  const [error, setError] = useState<string | null>(null);
  const accountShows = useAccountShows();
  const [scanning, setScanning] = useState(false);
  const canScan = isPhoneApp();
  const found = useFoundShows();
  const keyField = useRef<HTMLInputElement>(null);
  // Nothing is running here, so the screen may sleep; said out loud because the
  // app goes on holding it for the remote that was open before (lib/iosShell.ts).
  useWakeLock(false);

  const go = (link: Link) => {
    saveLaptop(link);
    window.location.href = remoteHref(link);
  };

  const connect = () => {
    const link: Link | null = parseLaptopAddress(address, key);
    if (!link) {
      setError('That is not an address. Paste the Phone line the show server printed, or type the laptop\'s address.');
      return;
    }
    const id = found.shows.find((s) => parseLaptopAddress(s.address)?.relay === link.relay)?.id;
    go(id ? { ...link, id } : link);
  };

  const join = (show: FoundShow) => {
    const link = parseLaptopAddress(show.address);
    if (!link) return;
    setError(null);
    // The id says whose key is remembered. A laptop linked before the app could
    // find shows has none, and there the address is all there is to go by.
    const known = saved?.id ? saved.id === show.id : saved?.relay === link.relay;
    if (known && saved?.key) { go({ ...link, key: saved.key, id: show.id }); return; }
    setAddress(link.relay);
    setKey('');
    keyField.current?.focus();
  };

  const scan = async () => {
    setError(null);
    setScanning(true);
    const got = await scanLaptopCode();
    setScanning(false);
    if ('cancelled' in got) return;
    if ('error' in got) { setError(got.error); return; }
    const link = parseScannedCode(got.text);
    if (!link) {
      setError('That code is not a laptop\'s address. Scan the code on the Phone · iPad panel of the show on the laptop.');
      return;
    }
    go(link);
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); connect(); }}
      className="min-h-screen bg-[#0a0a0a] px-[max(1.25rem,calc(50vw-280px))] text-white"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.5rem)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)' }}
      data-testid="laptop-link"
    >
      <img src={LOCKUP_URL} alt="ChromaGlass" className="block h-8 w-auto" draggable={false} />
      <h1 className="mt-6 flex items-center gap-2 text-[15px] font-semibold"><Laptop size={18} /> Be the laptop's remote</h1>
      {accountShows.length > 0 && (
        <div className="mt-4 flex flex-col gap-2" data-testid="account-shows">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">Running shows on your account</span>
          {accountShows.map((show) => (
            <button
              key={show.id}
              type="button"
              onClick={() => joinAccountShow(show)}
              data-testid="account-show-join"
              data-cg-account-show={show.id}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-left text-[14px] font-medium text-white active:bg-white/15"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                <span className="truncate">{show.name}</span>
              </span>
              <span className="shrink-0 text-[12px] font-bold uppercase tracking-wider text-accent-text">Join</span>
            </button>
          ))}
        </div>
      )}
      {found.shows.length > 0 && (
        <div className="mt-4 flex flex-col gap-2" data-testid="found-shows">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">Shows on this network</span>
          {found.shows.map((show) => (
            <button
              key={show.address}
              type="button"
              onClick={() => join(show)}
              data-testid="found-show"
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-left text-[14px] font-medium text-white active:bg-white/15"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                <span className="truncate">{show.name}</span>
              </span>
              <span className="shrink-0 text-[12px] font-bold uppercase tracking-wider text-accent-text">Connect</span>
            </button>
          ))}
        </div>
      )}
      {found.denied && (
        <p className="mt-4 text-[13px] leading-relaxed text-white/65" data-testid="found-denied">
          To find the show by itself, ChromaGlass needs Local Network turned on in Settings, under Apps, ChromaGlass.
        </p>
      )}
      <p className="mt-2 text-[13px] leading-relaxed text-white/65">
        Open the show in the ChromaGlass Mac app on the laptop, then scan its Phone · iPad code or paste the address
        shown there. This device and the laptop must be on the same network.
      </p>

      {canScan && (
        <button
          type="button"
          onClick={scan}
          disabled={scanning}
          className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-[13px] font-bold uppercase tracking-widest text-black disabled:opacity-60"
          data-testid="laptop-scan"
        >
          <ScanQrCode size={16} /> Scan the laptop's code
        </button>
      )}

      <label className="mt-5 block text-[11px] font-bold uppercase tracking-[0.2em] text-white/60" htmlFor="laptop-address">Laptop address</label>
      <input
        id="laptop-address"
        value={address}
        onChange={(e) => {
          // A pasted Phone line carries the key the server printed this time;
          // it replaces the remembered one, which the server has since
          // changed unless SHOW_KEY pins it (server/remote-server.js).
          const text = e.target.value;
          setAddress(text);
          const pasted = parseLaptopAddress(text);
          if (pasted?.key) setKey(pasted.key);
          setError(null);
        }}
        placeholder="http://192.168.1.20:3000/?remote=1&key=1234"
        inputMode="url"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-3 font-mono text-[16px] text-white placeholder:text-white/25"
        data-testid="laptop-address"
      />
      <label className="mt-4 block text-[11px] font-bold uppercase tracking-[0.2em] text-white/60" htmlFor="laptop-key">Show key</label>
      <input
        id="laptop-key"
        ref={keyField}
        value={key}
        onChange={(e) => { setKey(e.target.value); setError(null); }}
        placeholder="1234"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-3 font-mono text-[16px] text-white placeholder:text-white/25"
        data-testid="laptop-key"
      />
      {error && <p className="mt-3 text-[13px] text-red-300" data-testid="laptop-error">{error}</p>}

      <div className="mt-6 flex gap-3">
        <button type="submit" className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-white px-4 py-3 text-[13px] font-bold uppercase tracking-widest text-black" data-testid="laptop-connect">
          Connect
        </button>
        <button type="button" onClick={goPlay} className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 px-4 py-3 text-[13px] font-bold uppercase tracking-widest text-white/80" data-testid="app-play-here">
          <Droplets size={15} /> Play here
        </button>
      </div>
      <div className="mt-8"><SiteLink look="dark" /></div>
    </form>
  );
}

/**
 * The shows answering on this network, looked for again and again while the
 * form is open: the laptop is often started after the iPad is picked up, and
 * the first look is spent on iOS asking whether the app may look at all. Each
 * look waits for the last, with a rest between, so there is only ever one.
 */
function useFoundShows(): FoundShows {
  const [found, setFound] = useState<FoundShows>({ shows: [], denied: false });
  useEffect(() => {
    if (!isIosApp()) return;
    let alive = true;
    let timer = 0;
    const look = async () => {
      const got = await findShows();
      if (!alive) return;
      setFound(got);
      timer = window.setTimeout(look, 2000);
    };
    void look();
    return () => { alive = false; window.clearTimeout(timer); };
  }, []);
  return found;
}

/**
 * The app's two modes, from inside the remote: back to playing the show on
 * the phone, or pointed at a different laptop. Shown only in the app; the
 * remote the laptop serves to a browser has nowhere else to go.
 */
export function AppModeBar() {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-b border-white/10 px-5 py-2" data-testid="app-mode-bar">
      {/* The website, on a line of its own under the two buttons, on every remote screen the
          app shows (SiteLink.tsx). Beside them, on a 390 phone it had 153 px and showed
          "Try more free visua…" (`npm run applink` measures the box). */}
      <div className="order-last flex basis-full justify-end"><SiteLink look="bar" /></div>
      <a href={at('/?remote=1')} className="inline-flex min-h-11 min-w-11 items-center rounded-full border border-white/15 px-3.5 text-[11px] font-bold uppercase tracking-widest text-white/60" data-testid="app-change-laptop">
        Change laptop
      </a>
      <button onClick={goPlay} className="flex min-h-11 min-w-11 items-center gap-1.5 rounded-full border border-white/25 px-3.5 text-[11px] font-bold uppercase tracking-widest text-white/90" data-testid="app-play-here">
        <Droplets size={12} /> Play here
      </button>
    </div>
  );
}
