import { memo, useRef, type ChangeEvent } from 'react';
import { addAddonFile, removeAddon, setAddonDial, setAddonFileError, setAddonOn, stopAllAddons, useAddonShelf, useAddonsRunning, type AddonShelfRow } from '../app/addonShelf';
import { fileText } from '../lib/strangerFile';
import { LIVE, Slider, SwitchPill } from './ui';

/**
 * The performer's Add-ons panel on the desk and on the phone layout (PLAN 61c-2,
 * docs/addons.md). Every string from an add-on file (its name, description, maker
 * and dial labels) is rendered strictly as React text, never as markup.
 *
 * The one-press Stop all lives in `AddonsStopAll` (the desk header and both phone
 * screens), never duplicated here, so it works with the panel shut and keeps a
 * single `addons-stop-all` control on screen.
 */

function formatDialValue(value: number, step?: number): string {
  if (step !== undefined && step > 0 && step < 1) {
    const digits = Math.min(4, Math.max(0, Math.ceil(-Math.log10(step))));
    return value.toFixed(digits);
  }
  return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(4)));
}

function AddonRow({ row, touch }: { row: AddonShelfRow; touch: boolean }) {
  return (
    <div
      className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5"
      data-testid="addon-row"
      data-addon={row.id}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="break-words text-[13px] font-medium leading-snug text-text">{row.name}</div>
          <div className="mt-0.5 break-words text-[12px] text-dim">
            by {row.by}{row.version ? ` · v${row.version}` : ''}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={row.running}
          aria-label={`${row.running ? 'Stop' : 'Start'} ${row.name}`}
          data-testid="addon-switch"
          onClick={() => setAddonOn(row.id, !row.running)}
          className={`inline-flex shrink-0 items-center justify-center rounded-full px-1 active:scale-95 ${
            touch ? 'min-h-11 min-w-11' : 'min-h-8 min-w-11'
          }`}
        >
          <SwitchPill on={row.running} />
        </button>
      </div>

      {row.description && (
        <p className="break-words text-[12px] leading-snug text-muted">{row.description}</p>
      )}

      {row.words && (
        <p
          role="status"
          data-testid="addon-words"
          className="break-words rounded-md border border-live-border bg-live-bg px-2.5 py-1.5 text-[12px] leading-snug text-live"
        >
          {row.words}
        </p>
      )}

      {row.waiting && (
        <p
          role="status"
          data-testid="addon-waiting"
          className="break-words rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[12px] leading-snug text-muted"
        >
          {row.waiting}
        </p>
      )}

      {row.dials.length > 0 && (
        <div className="flex flex-col pt-1">
          {row.dials.map(({ dial, value }) => (
            <div key={dial.key} data-dial={dial.key} className="-mb-2 last:-mb-4">
              <Slider
                label={dial.name}
                value={value}
                min={dial.min}
                max={dial.max}
                step={dial.step}
                display={formatDialValue(value, dial.step)}
                touch={touch}
                onChange={(v) => setAddonDial(row.id, dial.key, v)}
              />
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end pt-0.5">
        <button
          type="button"
          data-testid="addon-remove"
          aria-label={`Remove ${row.name}`}
          onClick={() => removeAddon(row.id)}
          className={`inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 font-medium text-text-2 transition-colors hover:bg-hover active:scale-95 ${
            touch ? 'min-h-11 px-3.5 text-[13px]' : 'min-h-8 px-2.5 text-[12px]'
          }`}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

export const AddonsPanel = memo(function AddonsPanel({
  touch = false,
  className = '',
}: {
  touch?: boolean;
  className?: string;
}) {
  const { rows, error, notice } = useAddonShelf();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await fileText(file);
      addAddonFile(text);
    } catch (err) {
      setAddonFileError(err instanceof Error ? err.message : 'That file could not be read as an add-on.');
    }
  };

  return (
    <div
      className={`flex min-w-0 flex-col gap-2.5 text-[13px] ${className}`}
      data-testid="addons-panel"
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".json,.chromaglass-addon.json,application/json"
          data-testid="addon-file"
          aria-label="Open add-on file"
          className="hidden"
          onChange={onPick}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`inline-flex items-center justify-center rounded-full border border-border-strong bg-white/5 font-semibold text-text transition-colors hover:bg-hover active:scale-95 ${
            touch ? 'min-h-11 px-4 text-[13px]' : 'min-h-8 px-3 text-[12px]'
          }`}
        >
          Add add-on file…
        </button>
        <span className="min-w-0 flex-1 text-[12px] text-dim">
          {rows.length === 0 ? 'All add-ons start off.' : `${rows.length} added`}
        </span>
      </div>

      {error && (
        <p
          role="alert"
          data-testid="addon-error"
          className="break-words rounded-md border border-live-border bg-live-bg px-2.5 py-1.5 text-[12px] leading-snug text-live"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          data-testid="addon-notice"
          className="break-words rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[12px] leading-snug text-muted"
        >
          {notice}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="text-[12px] leading-snug text-dim">
          No add-ons added yet. Add a .chromaglass-addon.json file to keep it here; none starts until you turn it on.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => <AddonRow key={row.id} row={row} touch={touch} />)}
        </div>
      )}
    </div>
  );
});

/**
 * The one-press Stop all, shown only while at least one add-on is running or starting:
 * in the desk's header and on both phone screens (`touch`, 48 px outer button round a
 * 32 px pill matching `GadgetsStopAll`).
 */
export const AddonsStopAll = memo(function AddonsStopAll({
  touch = false,
  className = '',
}: {
  touch?: boolean;
  className?: string;
}) {
  const running = useAddonsRunning();
  if (running === 0) return null;
  const words = (
    <>
      <span className="tabular-nums">{running === 1 ? '1 add-on' : `${running} add-ons`}</span>
      <span>Stop all</span>
    </>
  );
  if (touch) return (
    <button
      type="button"
      onClick={stopAllAddons}
      aria-label={`Stop all add-ons (${running} running)`}
      data-testid="addons-stop-all"
      className={`pointer-events-auto inline-flex h-12 flex-none items-center self-start active:scale-95 ${className}`}
    >
      <span className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold ${LIVE}`}>{words}</span>
    </button>
  );
  return (
    <button
      type="button"
      onClick={stopAllAddons}
      title="Stop all running add-ons"
      aria-label={`Stop all add-ons (${running} running)`}
      data-testid="addons-stop-all"
      className={`inline-flex h-7 flex-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold active:scale-95 ${LIVE} ${className}`}
    >
      {words}
    </button>
  );
});
