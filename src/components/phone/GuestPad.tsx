import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { PALETTE } from '../../constants';
import { useRemoteLink } from '../../hooks/useRemoteLink';
import { useWakeLock } from '../../hooks/useWakeLock';
import type { RemoteMessage } from '../../lib/remoteProtocol';
import { LIT } from '../ui';
import { ToolGlyph } from '../ui/ToolGlyph';

/*
  The guest's pad (PLAN 14m-guest): what a singer's tablet, a second
  projectionist or a party's phones open from the card.

  The pad is the wall: a touch at its left edge lands at the wall's left edge,
  as the show's own phone draws. It has three hands and the dyes, and nothing
  that says there is a desk behind it, because a guest's socket could not reach
  one (server/guests.js drops every other word). It draws no plate. The guest
  is standing in front of the real one, and a small copy half a second late
  would only pull their eyes down to their hand.

  Paced a little under what the relay lets through, 20 strokes and 4 drops a
  second to a hand. Past six hands at once the relay shares out what the plate
  takes and passes on fewer strokes, but a stroke held back, here or there,
  adds its travel to the next one, so the path stays whole.
*/
const STROKE_MS = 55;
const DROP_MS = 270;

type Hand = 'drop' | 'blow' | 'finger';
const HANDS: { id: Hand; glyph: string; name: string }[] = [
  { id: 'drop', glyph: 'dropper', name: 'Drop' },
  { id: 'blow', glyph: 'blow', name: 'Blow' },
  { id: 'finger', glyph: 'finger', name: 'Stir' },
];

/** What a refusal means to somebody holding a phone at a party, and whether asking again can help. */
function refusalText(reason: string | null): string {
  switch (reason) {
    case 'guests-closed': return 'The show has put its guests out. Scan the card again if they open it.';
    case 'guests-full': return 'The plate is full of hands right now. Try again in a minute.';
    case 'busy': return 'Too many phones are joining from here. Try again in a minute.';
    default: return 'This code has ended. Scan the one on the card now.';
  }
}

interface Stroke { id: number; x: number; y: number; dx: number; dy: number; sent: number; amount: number }

export default function GuestPad() {
  const [you, setYou] = useState<{ n: number; plate: number; level: number } | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [hand, setHand] = useState<Hand>('drop');
  /** The dye they picked, or none yet. Until they pick, their number in the queue picks for them:
      seven along the palette per guest, which shares no factor with its 24 dyes, so a room of
      people who never touch the row still hold different colours. It was a random draw, and what
      a guest drops reaches the plate, where nothing may be drawn outside the show's seed. */
  const [pickedDye, setPickedDye] = useState<number | null>(null);
  const dye = pickedDye ?? ((you?.n ?? 0) * 7) % PALETTE.length;
  const [dot, setDot] = useState<{ x: number; y: number } | null>(null);
  const pad = useRef<HTMLDivElement>(null);
  const stroke = useRef<Stroke | null>(null);

  const onMessage = useCallback((message: RemoteMessage) => {
    if (message.type === 'guest-you') { setRefused(null); setYou({ n: message.n, plate: message.plate, level: message.level }); }
    else if (message.type === 'denied') { setRefused(message.reason); setYou(null); stroke.current = null; setDot(null); }
  }, []);
  const { status, send, retry } = useRemoteLink({ role: 'guest', onMessage });
  const connected = status === 'connected' && you !== null;
  useWakeLock(connected);
  useEffect(() => { if (status !== 'connected') setYou(null); }, [status]);

  const at = (e: { clientX: number; clientY: number }) => {
    const box = pad.current!.getBoundingClientRect();
    const in01 = (v: number) => Math.max(0, Math.min(1, v));
    // The wall's v counts up from its bottom edge, as the show's own pad sends it.
    return { x: in01((e.clientX - box.left) / box.width), y: in01(1 - (e.clientY - box.top) / box.height) };
  };
  // A pen says how hard it is pressed; a finger reads 0.5 or 0 and means neither.
  const amountOf = (e: ReactPointerEvent) => (e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.6);

  /** Sends what the hand has done since it last did, if anything. */
  const say = (s: Stroke, now: number) => {
    const { x, y, amount } = s;
    if (hand === 'drop') send({ type: 'drop', x, y, layer: 0, amount, dye });
    // A breath is straight down on the plate, held or moved; a finger only does something by moving.
    else if (hand === 'blow') send({ type: 'blow', x, y, layer: 0, amount });
    else if (s.dx || s.dy) send({ type: 'finger', x, y, layer: 0, amount, dx: s.dx, dy: s.dy });
    s.dx = 0; s.dy = 0; s.sent = now;
  };

  const down = (e: ReactPointerEvent) => {
    if (!connected || stroke.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    stroke.current = { id: e.pointerId, ...p, dx: 0, dy: 0, sent: -Infinity, amount: amountOf(e) };
    setDot(p);
    say(stroke.current, performance.now());
  };
  const move = (e: ReactPointerEvent) => {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    const p = at(e);
    s.dx += p.x - s.x; s.dy += p.y - s.y;
    s.x = p.x; s.y = p.y; s.amount = amountOf(e);
    setDot(p);
    const now = performance.now();
    if (now - s.sent >= (hand === 'drop' ? DROP_MS : STROKE_MS)) say(s, now);
  };
  const up = (e: ReactPointerEvent) => {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    // The end of a quick flick is often inside the pace: its travel still lands.
    if (hand === 'finger') say(s, performance.now());
    stroke.current = null;
    setDot(null);
  };
  // A breath held still sends no moves, so it is carried on here.
  const holding = dot !== null && hand === 'blow';
  useEffect(() => {
    if (!holding) return;
    const timer = setInterval(() => {
      const s = stroke.current;
      const now = performance.now();
      if (s && now - s.sent >= STROKE_MS) { send({ type: 'blow', x: s.x, y: s.y, layer: 0, amount: s.amount }); s.sent = now; }
    }, STROKE_MS);
    return () => clearInterval(timer);
  }, [holding, send]);

  const colour = PALETTE[dye]?.hex ?? '#fff';
  const note = connected ? (you.level === 0 ? 'The show has your hands off the plate for now.' : null)
    : status === 'denied' ? refusalText(refused)
    : status === 'locked' ? 'The show is not taking new phones for a few minutes. This page will try again by itself.'
    : 'Finding the show…';

  return (
    <div
      className="flex h-[100dvh] w-full select-none flex-col gap-3 overflow-hidden bg-bg p-3 text-text"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        WebkitTouchCallout: 'none',
      }}
      data-testid="guest-pad"
      data-status={status}
    >
      <header className="flex items-baseline justify-between gap-3 px-1">
        <h1 className="text-[15px] font-semibold">Touch the light</h1>
        <span className="text-[12px] text-dim" data-testid="guest-you">
          {connected ? `Guest ${you.n} · Plate ${you.plate + 1}` : ''}
        </span>
      </header>

      <div
        ref={pad}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        className="relative min-h-0 flex-1 overflow-hidden rounded-3xl border border-white/10 bg-white/5"
        style={{ touchAction: 'none' }}
        data-testid="guest-surface"
      >
        {note ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center text-[15px] leading-relaxed text-text-2" role="status">
            <p data-testid="guest-note">{note}</p>
            {status === 'denied' && (
              <button
                onClick={() => { setRefused(null); retry(); }}
                onPointerDown={(e) => e.stopPropagation()}
                className="min-h-12 rounded-full border border-white/10 bg-white/5 px-6 text-[14px] font-semibold active:scale-95"
                data-testid="guest-retry"
              >
                Try again
              </button>
            )}
          </div>
        ) : !dot && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-8 text-center text-[14px] text-dim">
            This is the wall. Touch it and look up.
          </p>
        )}
        {dot && (
          <span
            aria-hidden
            className="pointer-events-none absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
            style={{ left: `${dot.x * 100}%`, top: `${(1 - dot.y) * 100}%`, borderColor: hand === 'drop' ? colour : 'rgba(255,255,255,0.6)', background: hand === 'drop' ? `${colour}55` : 'transparent' }}
          />
        )}
      </div>

      {/* The dyes, in one row that scrolls: only for the hand that carries one, its place kept so the pad does not jump. */}
      <div className={`flex gap-2 overflow-x-auto px-1 py-1 scrollbar-hide ${hand === 'drop' ? '' : 'invisible'}`} role="group" aria-label="Dye" data-testid="guest-dyes">
        {PALETTE.map((c, i) => (
          <button
            key={c.name}
            onClick={() => setPickedDye(i)}
            aria-label={c.name}
            aria-pressed={i === dye}
            data-testid={`guest-dye-${i}`}
            className={`h-11 w-11 shrink-0 rounded-full border-2 ${i === dye ? 'border-white' : 'border-white/10'}`}
            style={{ background: c.hex }}
          />
        ))}
      </div>

      <div className="flex gap-2" role="group" aria-label="Your hand">
        {HANDS.map((h) => (
          <button
            key={h.id}
            onClick={() => setHand(h.id)}
            aria-pressed={hand === h.id}
            data-testid={`guest-hand-${h.id}`}
            className={`flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl border text-[14px] font-semibold active:scale-95 ${hand === h.id ? LIT : 'border-white/10 bg-white/5 text-text-2'}`}
          >
            <ToolGlyph id={h.glyph} size={22} /> {h.name}
          </button>
        ))}
      </div>
    </div>
  );
}
