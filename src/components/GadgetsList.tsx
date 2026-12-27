import { memo, useEffect, useMemo, useState } from 'react';
import {
  allowedModesFor,
  devicesControl,
  sendDeviceMessage,
  useDevices,
  useDevicesTouch,
  type DevicesControl,
} from '../lib/devices';
import type { Gadget, GadgetAsk, GadgetMode } from '../lib/remoteProtocol';
import { useEffectiveTier } from './ProMaker';
import { TierLockBadge, TierLockBanner } from './TierLock';
import { LIT, LIVE } from './ui';

/**
 * Outside gadgets on the desk and on the laptop's phone layout (PLAN 61a-6,
 * docs/link.md "Inside the laptop").
 *
 * One component renders both the desk's list (inside Phone · iPad) and the
 * phone layout's More card, and shares the ask row with `GadgetAsks`, the card
 * raised at the top of the screen whenever a gadget asks to pair — whether or
 * not the list is open — matching `TvAsks` (PLAN 12-tv-2).
 *
 * Security and honesty notes:
 * - A gadget chooses its own `name` and `made` fields. React renders every one
 *   of them strictly as text (never HTML, never links) inside `min-w-0 truncate`
 *   so an adversarial or overly long name is cut with an ellipsis and cannot
 *   push the action buttons off screen.
 * - The pairing `code` is rendered verbatim as text so a leading zero such as
 *   `"0421"` stays `"0421"`.
 * - Two or more asks can stand at once and expire independently; rows are
 *   keyed by `ask.id` directly from the relay's snapshot with no local copy.
 * - A row that has only just come to where it is on the screen lets nobody in
 *   for `SETTLE_MS` (`useSettled` says why): a stranger's ask must not be able
 *   to arrive under a finger that was already coming down.
 * - What the gadget asked for is written, never lit. Lit means "this is on"
 *   everywhere else here, and a gadget that asks to play would be choosing
 *   which button stands out.
 * - The Free tier shows the list with the switch locked (`disabled` and
 *   guarded), using the same `TierLockBadge` and `TierLockBanner` as every
 *   other Home control, never a switch that looks live.
 * - The phone remote (`?remote`, `RemoteControl.tsx`) never mounts any of
 *   these components; only the laptop's own page may switch gadgets on or
 *   change keys.
 */

export const GADGETS_RESUME_NOTE = 'Turning gadgets on again brings back the ones already let in.';

const btnClass = (touch: boolean, active = false, danger = false) => {
  const size = touch ? 'min-h-11 min-w-11 px-3.5 text-[13px]' : 'min-h-7 px-2.5 text-[12px]';
  const tone = danger
    ? 'border-red-400/45 bg-red-500/15 text-red-100 hover:bg-red-500/25'
    : active
      ? LIT
      : 'border-white/10 bg-white/5 text-text-2 hover:bg-hover';
  return `inline-flex shrink-0 items-center justify-center rounded-full border font-semibold transition-colors active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${size} ${tone}`;
};

/** How long a row stands still before it can let a gadget in or do more to one. Longer than a double click (500 ms by default on a Mac and on Windows), shorter than reading four digits. */
export const SETTLE_MS = 600;

/**
 * Whether a row has been standing where it is long enough to be pressed on
 * purpose. `place` names the rows down to and including this one, so it changes
 * when this row is new or when one above it goes.
 *
 * Asks come from anyone on the network, whenever they like, and the rows close
 * up as they are answered. Two asks waiting, and a double click on the first
 * one's button let the second in as well, to play, without its digits ever
 * being read. The same double click on Forget forgot two gadgets. Refusing,
 * lowering to Listen and Stop all are never held up: a press that takes
 * something away is safe wherever it lands. Only the rows from the change down
 * wait, so an ask joining at the end cannot keep the others from being answered.
 */
function useSettled(place: string): boolean {
  const [settled, setSettled] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSettled(place), SETTLE_MS);
    return () => clearTimeout(t);
  }, [place]);
  return settled === place;
}

const placeOf = (rows: readonly { id: string }[], at: number) => rows.slice(0, at + 1).map((r) => r.id).join(' ');

const modeLabel = (mode: GadgetMode) => (mode === 'play' ? 'Play' : 'Listen');

function GadgetAskRow({ ask, place, control, locked, touch }: {
  ask: GadgetAsk;
  place: string;
  control: DevicesControl;
  locked: boolean;
  touch: boolean;
}) {
  const modes = allowedModesFor(ask.wants);
  const ready = useSettled(place) && !locked;
  const madeBy = ask.made?.by?.trim();
  return (
    <div
      className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2"
      data-testid="gadget-ask"
      data-ask-id={ask.id}
      data-code={String(ask.code)}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="block min-w-0 flex-1 truncate text-[13px] font-medium text-text"
              title={ask.name}
              data-testid="gadget-ask-name"
            >
              {ask.name}
            </span>
          </div>
          {madeBy && (
            <div
              className="block min-w-0 truncate text-[12px] text-dim"
              title={madeBy}
              data-testid="gadget-ask-made-by"
            >
              by {madeBy}
            </div>
          )}
          <div className="mt-0.5 text-[12px] text-muted" data-testid="gadget-ask-wants">
            {ask.wants === 'play' ? 'Wants to play' : 'Wants to listen'}
          </div>
        </div>
        <span
          className="shrink-0 rounded-md border border-white/15 bg-black/40 px-2 py-0.5 font-mono text-[14px] font-semibold tracking-widest tabular-nums text-text"
          data-testid="gadget-ask-code"
        >
          {String(ask.code)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {modes.map((mode) => (
          <button
            key={mode}
            type="button"
            disabled={!ready}
            className={btnClass(touch)}
            data-testid={`gadget-allow-${mode}`}
            aria-label={`Let ${ask.name} ${mode}`}
            onClick={() => { if (ready) control.allow(ask.id, mode); }}
          >
            Let it {mode}
          </button>
        ))}
        <button
          type="button"
          className={btnClass(touch)}
          data-testid="gadget-refuse"
          aria-label={`No to ${ask.name}`}
          onClick={() => control.refuse(ask.id)}
        >
          No
        </button>
      </div>
    </div>
  );
}

function GadgetRow({ device, place, control, locked, touch }: {
  device: Gadget;
  place: string;
  control: DevicesControl;
  locked: boolean;
  touch: boolean;
}) {
  const madeBy = device.made?.by?.trim();
  const settled = useSettled(place);
  return (
    <div
      className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2"
      data-testid="gadget-row"
      data-device-id={device.id}
      data-connected={device.connected ? 'true' : 'false'}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: device.connected ? 'var(--color-ok)' : 'var(--color-faint)' }}
              aria-hidden="true"
            />
            <span
              className="block min-w-0 flex-1 truncate text-[13px] font-medium text-text"
              title={device.name}
              data-testid="gadget-name"
            >
              {device.name}
            </span>
          </div>
          {madeBy && (
            <div
              className="ml-4 block min-w-0 truncate text-[12px] text-dim"
              title={madeBy}
              data-testid="gadget-made-by"
            >
              by {madeBy}
            </div>
          )}
        </div>
        <span className="shrink-0 text-[12px] text-muted" data-testid="gadget-status">
          {device.connected ? 'Connected' : 'Not connected'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1" role="group" aria-label={`Mode for ${device.name}`}>
          {(['listen', 'play'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={device.mode === mode}
              disabled={locked || (mode === 'play' && !settled)}
              className={btnClass(touch, device.mode === mode)}
              data-testid={`gadget-mode-${mode}`}
              onClick={() => { if (!locked && (mode === 'listen' || settled)) control.setMode(device.id, mode); }}
            >
              {modeLabel(mode)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`${btnClass(touch)} ml-auto`}
          data-testid="gadget-forget"
          aria-label={`Forget ${device.name}`}
          disabled={!settled}
          onClick={() => { if (settled) control.forget(device.id); }}
        >
          Forget
        </button>
      </div>
    </div>
  );
}

/**
 * Pure list view so harnesses can mount it directly with controlled state,
 * record every message sent, and test locked/free, XSS, leading-zero, long-name
 * and 44 px phone cases without starting a full show.
 */
export const GadgetsList = memo(function GadgetsList({
  control,
  locked = false,
  touch = false,
  className = '',
}: {
  control: DevicesControl;
  locked?: boolean;
  touch?: boolean;
  className?: string;
}) {
  const connectedCount = control.devices.filter((d) => d.connected).length;
  const switchDisabled = locked && !control.on;
  return (
    <div
      className={`flex flex-col gap-2.5 text-[13px] ${className}`}
      data-testid="gadgets-panel"
      data-on={control.on ? 'true' : 'false'}
      data-locked={locked ? 'true' : 'false'}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-semibold text-text">Gadgets</span>
        <span className="text-[12px] text-muted" data-testid="gadgets-summary">
          {locked && connectedCount === 0
            ? 'Locked'
            : control.on
            ? connectedCount > 0
              ? `On · ${connectedCount} connected`
              : 'On'
            : 'Off'}
        </span>
        {locked && <TierLockBadge label="Home · Pro" testId="gadgets-lock-badge" />}
        <button
          type="button"
          role="switch"
          aria-checked={control.on}
          aria-disabled={switchDisabled || undefined}
          disabled={switchDisabled}
          data-testid="gadgets-switch"
          className={`${btnClass(touch, control.on)} ml-auto`}
          onClick={() => {
            if (switchDisabled) return;
            control.setOn(!control.on);
          }}
        >
          {control.on ? 'Gadgets on' : 'Turn gadgets on'}
        </button>
      </div>

      {control.on && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={btnClass(touch, false, true)}
            data-testid="gadgets-stop-all"
            onClick={() => control.setOn(false)}
          >
            Stop all
          </button>
          <span className="min-w-0 flex-1 text-[12px] leading-snug text-dim" data-testid="gadgets-resume-note">
            {GADGETS_RESUME_NOTE}
          </span>
        </div>
      )}

      {!control.on && !locked && (
        <p className="text-[12px] leading-snug text-dim" data-testid="gadgets-resume-note">
          Off until you switch gadgets on. {GADGETS_RESUME_NOTE}
        </p>
      )}

      {locked && (
        <TierLockBanner
          feature="gadgets"
          touch={touch}
          dataAttrs={{ 'data-cg-tier-lock': 'gadgets' }}
        />
      )}

      {control.asks.length > 0 && (
        <div className="flex flex-col gap-1.5" data-testid="gadgets-asks">
          <div className="text-[12px] font-medium uppercase tracking-wider text-dim">Asking to join</div>
          {control.asks.map((ask, i) => (
            <GadgetAskRow key={ask.id} ask={ask} place={placeOf(control.asks, i)} control={control} locked={locked} touch={touch} />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1.5" data-testid="gadgets-devices">
        <div className="text-[12px] font-medium uppercase tracking-wider text-dim">Paired gadgets</div>
        {control.devices.length === 0 ? (
          <p className="text-[12px] text-dim" data-testid="gadgets-empty">
            No gadgets let in yet.
          </p>
        ) : (
          control.devices.map((device, i) => (
            <GadgetRow key={device.id} device={device} place={placeOf(control.devices, i)} control={control} locked={locked} touch={touch} />
          ))
        )}
      </div>
    </div>
  );
});

/** Connected wrapper for the desk's Phone · iPad panel and the phone's More card. */
export const GadgetsPanel = memo(function GadgetsPanel({
  touch = false,
  className = '',
}: {
  touch?: boolean;
  className?: string;
}) {
  const state = useDevices();
  const locked = useEffectiveTier() === 'free';
  const control = useMemo(() => (state ? devicesControl(state, sendDeviceMessage) : null), [state]);
  if (!control) return null;
  return <GadgetsList control={control} locked={locked} touch={touch} className={className} />;
});

/**
 * The floating card raised at the top of the laptop's screen whenever a gadget
 * asks to pair — whether or not the list is open (matching `TvAsks`, PLAN
 * 12-tv-2, whose column it stands in: two cards fixed to the same place hid the
 * TV's ask, digits and buttons, behind the gadget's). On the phone layout
 * (`touch`) it carries Stop all too, since it covers the pill that has it.
 * With nobody asking there is no card: one that stood for as long as gadgets
 * were on lay over the plate all show, through Clean screen as well.
 */
export const GadgetAsks = memo(function GadgetAsks({
  control: passedControl,
  locked: passedLocked,
  touch: passedTouch,
}: {
  control?: DevicesControl;
  locked?: boolean;
  touch?: boolean;
}) {
  const state = useDevices();
  const tierLocked = useEffectiveTier() === 'free';
  const phoneTouch = useDevicesTouch();
  const touch = passedTouch ?? phoneTouch;
  const control = useMemo(
    () => passedControl ?? (state ? devicesControl(state, sendDeviceMessage) : null),
    [passedControl, state],
  );
  const locked = passedLocked ?? tierLocked;
  if (!control) return null;
  if (control.asks.length === 0) return null;
  const showStop = touch && control.on;
  return (
    <div
      className="pointer-events-auto flex max-h-[70dvh] w-[min(92vw,420px)] flex-col gap-2 overflow-y-auto rounded-2xl border border-white/15 bg-black/85 px-3.5 py-3 text-white backdrop-blur-xl"
      data-testid="gadget-asks"
    >
      {showStop && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={btnClass(true, false, true)}
            data-testid="gadgets-stop-all"
            onClick={() => control.setOn(false)}
          >
            Stop all
          </button>
          <span className="min-w-0 flex-1 text-[12px] leading-snug text-white/75" data-testid="gadgets-resume-note">
            {GADGETS_RESUME_NOTE}
          </span>
        </div>
      )}
      <div className="text-[12px] font-medium text-white/80">
        {control.asks.length === 1 ? 'A gadget wants to join' : `${control.asks.length} gadgets want to join`}
      </div>
      {control.asks.map((ask, i) => (
        <GadgetAskRow key={ask.id} ask={ask} place={placeOf(control.asks, i)} control={control} locked={locked} touch={touch} />
      ))}
      <div className="text-[12px] leading-snug text-white/60">
        Check the four digits match the gadget before letting it in.
      </div>
    </div>
  );
});

/**
 * The one-press Stop all, shown only while gadgets are switched on: in the
 * desk's header beside `GuestsKill`, and (`touch`, a 48 px button round a 32 px
 * pill, as the phone's other chips) on both of the phone layout's screens, where
 * it goes with the rest of the controls on a clean screen.
 *
 * The switch is remembered, so a show whose licence has run out can still say
 * "on". The server has put every gadget out by then, and a lit "0 gadgets ·
 * Stop all" would look live, so it is left out. Not while one is connected,
 * whatever this page thinks the licence is: the way to stop it stays.
 */
export const GadgetsStopAll = memo(function GadgetsStopAll({
  control: passedControl,
  locked: passedLocked,
  touch = false,
  className = '',
}: {
  control?: DevicesControl;
  locked?: boolean;
  touch?: boolean;
  className?: string;
}) {
  const state = useDevices();
  const tierLocked = useEffectiveTier() === 'free';
  const control = useMemo(
    () => passedControl ?? (state ? devicesControl(state, sendDeviceMessage) : null),
    [passedControl, state],
  );
  if (!control?.on) return null;
  const connectedCount = control.devices.filter((d) => d.connected).length;
  if ((passedLocked ?? (!passedControl && tierLocked)) && connectedCount === 0) return null;
  const words = (
    <>
      <span className="tabular-nums">{connectedCount === 1 ? '1 gadget' : `${connectedCount} gadgets`}</span>
      <span>Stop all</span>
    </>
  );
  if (touch) return (
    <button
      type="button"
      onClick={() => control.setOn(false)}
      aria-label={`Stop all gadgets (${connectedCount} connected). ${GADGETS_RESUME_NOTE}`}
      data-testid="gadgets-phone-stop-all"
      className={`pointer-events-auto inline-flex h-12 flex-none items-center self-start active:scale-95 ${className}`}
    >
      <span className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold ${LIVE}`}>{words}</span>
    </button>
  );
  return (
    <button
      type="button"
      onClick={() => control.setOn(false)}
      title={`Stop all gadgets. ${GADGETS_RESUME_NOTE}`}
      aria-label={`Stop all gadgets (${connectedCount} connected). ${GADGETS_RESUME_NOTE}`}
      data-testid="gadgets-header-stop-all"
      className={`inline-flex h-7 flex-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold active:scale-95 ${LIVE} ${className}`}
    >
      {words}
    </button>
  );
});
