import { useEffect, useState } from 'react';
import { isPhoneApp, relayFromUrl } from '../lib/appLink';
import { guestHref, setGuestPlate, setGuests, useGuests } from '../lib/guests';
import { QrCodeImage } from './desk/QrCodeImage';
import { LIT } from './ui';

/*
  Guests, on the desk and on the phone (PLAN 14m-guest).

  One body for both, larger under a thumb than under a pointer, because the
  person who lets a guest in and the one who has to put them out may be at
  either: a switch, the level, the plate, who is playing, and the card. All of
  it is the relay's copy (lib/guests.ts), so the two always say the same.

  The switch is the kill. It takes one press with no "are you sure", unlike
  ending a stream: what a guest is doing to the wall is being watched while
  somebody hunts for the second press, and the price of a mistake is asking
  the guests to scan again. They do have to scan again. Closing throws the key
  away, since a card left on a table that still opened the plate at the next
  opening would make the kill a pause.

  The level at the bottom of its travel is the gentler way: the guests stay
  linked with their hands off the plate, for a quiet song.
*/

/** How many the show says are playing, in words. */
const playing = (n: number) => (n === 0 ? 'nobody has joined yet' : n === 1 ? '1 guest playing' : `${n} guests playing`);

function PlateButtons({ value, plates, onPick, testId, label, touch }: {
  value: number; plates: number; onPick: (plate: number) => void; testId: string; label: string; touch: boolean;
}) {
  return (
    <span className="flex gap-1" role="group" aria-label={label}>
      {Array.from({ length: plates }, (_, i) => (
        <button
          key={i}
          onClick={() => onPick(i)}
          // A plate taken off leaves its guests on the topmost there is, as the display lands them.
          aria-pressed={Math.min(value, plates - 1) === i}
          aria-label={`Plate ${i + 1}`}
          data-testid={`${testId}-${i}`}
          className={`${touch ? 'h-11 min-w-11' : 'h-7 min-w-7'} rounded-md border text-[12px] font-semibold tabular-nums active:scale-95 ${Math.min(value, plates - 1) === i ? LIT : 'border-white/10 bg-white/5 text-text-2'}`}
        >
          {i + 1}
        </button>
      ))}
    </span>
  );
}

function GuestsLevel({ level, touch }: { level: number; touch: boolean }) {
  /*
    The relay answers every change with its own copy, a round trip later. Drawn
    from that alone the handle lags the finger and steps back under it, so the
    hand's own value is shown until the relay agrees with it.
  */
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => { setHeld((h) => (h === level ? null : h)); }, [level]);
  const at = held ?? level;
  return (
    <label className="flex items-center gap-3">
      <span className="whitespace-nowrap text-[12px] text-muted">Level</span>
      <input
        type="range" min={0} max={1} step={0.05} value={at}
        aria-label="Guests level: how hard a guest's hand lands"
        aria-valuetext={at === 0 ? 'Off the plate' : `${Math.round(at * 100)}%`}
        onChange={(e) => { const v = Number(e.target.value); setHeld(v); setGuests({ level: v }); }}
        onBlur={() => setHeld(null)}
        className={`${touch ? 'h-11' : 'h-6'} w-0 min-w-0 flex-1`}
        data-testid="guests-level"
      />
      <span className="w-12 text-right font-mono text-[12px] tabular-nums text-text-2" data-testid="guests-level-value">
        {at === 0 ? 'Off' : `${Math.round(at * 100)}%`}
      </span>
    </label>
  );
}

/**
 * The whole of it. Draws nothing until the relay has spoken: a page with no
 * show server behind it, or an older one, has no guests to let in.
 * `origin` is where a guest's phone finds the show, `plates` how many it has.
 */
export function GuestsControls({ origin, plates = 1, touch = false, className = '' }: {
  origin: string; plates?: number; touch?: boolean; className?: string;
}) {
  const guests = useGuests();
  if (!guests) return null;
  const { open, key, level, plate, list } = guests;
  const count = Math.max(1, plates);
  const url = key ? guestHref(origin, key) : null;
  return (
    <div className={`flex flex-col gap-2.5 ${className}`} data-testid="guests" data-open={open ? 'true' : 'false'}>
      <div className="flex items-center gap-3">
        <button
          onClick={() => setGuests({ open: !open })}
          aria-pressed={open}
          data-testid="guests-open"
          className={`${touch ? 'min-h-12 px-5 text-[13px]' : 'min-h-8 px-3 text-[12px]'} flex-none rounded-full border font-semibold active:scale-95 ${open ? LIT : 'border-white/10 bg-white/5 text-text'}`}
        >
          {open ? 'Put guests out' : 'Let guests play'}
        </button>
        <span className="min-w-0 flex-1 text-[12px] leading-snug text-dim" data-testid="guests-says">
          {open ? `Open: ${playing(list.length)}` : 'A guest can drop, blow and stir. Nothing else.'}
        </span>
      </div>
      {open && url && (
        <>
          <GuestsLevel level={level} touch={touch} />
          {count > 1 && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Plate for guests</span>
              <PlateButtons value={plate} plates={count} onPick={(v) => setGuests({ plate: v })} testId="guests-plate" label="The plate guests play" touch={touch} />
            </div>
          )}
          {count > 1 && list.map((g) => (
            <div key={g.id} className="flex items-center justify-between gap-3" data-testid={`guest-row-${g.id}`}>
              <span className="text-[12px] text-text-2">Guest {g.id}</span>
              <PlateButtons value={g.plate} plates={count} onPick={(v) => setGuestPlate(g.id, v)} testId={`guest-${g.id}-plate`} label={`Guest ${g.id}'s plate`} touch={touch} />
            </div>
          ))}
          <div className="flex items-start gap-3">
            <QrCodeImage text={url} maxPx={touch ? 168 : 120} testId="guests-qr" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="text-[12px] leading-snug text-dim">A guest points their phone at this, on the same Wi-Fi. Putting guests out ends this code.</p>
              <code className="break-all rounded-md bg-elevated px-2 py-1 font-mono text-[12px] text-text-2" data-testid="guests-url">{url}</code>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** The phone's card, in More. The guests' address is wherever this remote reached the show. */
export function GuestsRemoteCard({ plates }: { plates?: number }) {
  const guests = useGuests();
  if (!guests) return null;
  const origin = (isPhoneApp() ? relayFromUrl() : null) ?? window.location.origin;
  return (
    <div className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="remote-guests">
      <h3 className="mb-3 text-[12px] uppercase tracking-[0.25em] text-dim">Guests</h3>
      <GuestsControls origin={origin} plates={plates} touch />
    </div>
  );
}

/**
 * The kill where the eye already is, only while guests are in: the desk's top
 * bar, the phone's transport and its Draw screen. The panel it lives in may be on another tab
 * and the phone's card a long scroll down, and a hand ruining the wall is not
 * something to go looking for a button over.
 */
export function GuestsKill({ touch = false, className = '' }: { touch?: boolean; className?: string }) {
  const guests = useGuests();
  if (!guests?.open) return null;
  const n = guests.list.length;
  return (
    <button
      onClick={() => setGuests({ open: false })}
      title="Put every guest out and end their code"
      aria-label={`${playing(n)}: put guests out`}
      data-testid="guests-kill"
      className={`flex flex-none items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/20 bg-white/5 font-semibold text-text active:scale-95 ${touch ? 'min-h-12 px-4 text-[13px]' : 'h-7 px-2.5 text-[12px]'} ${className}`}
    >
      <span className="tabular-nums text-text-2">{n === 1 ? '1 guest' : `${n} guests`}</span> Put out
    </button>
  );
}
