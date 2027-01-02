import { memo, useRef, type ChangeEvent } from 'react';
import {
  addCartridgeFile, playCartridge, removeCartridge, setCartridgeDial, setCartridgeFileError, setCartridgeLook, setCartridgeMix,
  stopCartridge, useCartridgeShelf, type CartridgeShelfRow,
} from '../app/cartridgeShelf';
import { fileText } from '../lib/strangerFile';
import { CARTRIDGE_CODE_MOST } from '../lib/cartridgeFile';
import { Slider, SwitchPill } from './ui';

/**
 * The performer's shelf of cartridges, on the desk and on the phone (PLAN 34a-10b).
 *
 * A cartridge is a picture drawn over the plate by a shader somebody wrote, with
 * its own dials and its own looks; Fractal Tunnel is the one the app carries, and
 * a file from the Cartridge Studio or from another maker is opened here. One
 * plays at a time. The switch asks; the row says "Starting" until the GPU has
 * compiled the shader and shows the GPU's own words when it will not.
 *
 * Every word that came out of a file (its name, its maker, its description, a
 * dial's label, a look's name) is put on the page as React text, never as markup.
 *
 * The panel owns no state and calls nothing in the engine: `app/cartridgeShelf.ts`
 * is the one owner, and it speaks to the plate through `lib/cartridgeBridge.ts`.
 * It sits inside the Add-ons panel on the desk and has its own card on the phone
 * (34a-10h asks for a desk panel of its own).
 */

function showValue(value: number, step?: number): string {
  if (step !== undefined && step >= 1) return String(Math.round(value));
  return value.toFixed(2);
}

/** A file may be a megabyte of JSON round 200,000 letters of shader; past that it is not a cartridge and is not read at all. */
const FILE_MOST = CARTRIDGE_CODE_MOST * 8;

const STATE_WORDS: Record<CartridgeShelfRow['state'], string> = { off: '', starting: 'Starting', playing: 'Playing', failed: 'Could not start' };

function CartridgeRow({ row, touch }: { row: CartridgeShelfRow; touch: boolean }) {
  const on = row.state === 'playing' || row.state === 'starting';
  const chip = `inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 font-medium text-text-2 transition-colors hover:bg-hover active:scale-95 ${
    touch ? 'min-h-11 px-3.5 text-[13px]' : 'min-h-8 px-2.5 text-[12px]'
  }`;
  return (
    <div
      className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5"
      data-testid="cartridge-row"
      data-cartridge={row.id}
      data-state={row.state}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="break-words text-[13px] font-medium leading-snug text-text">{row.name}</div>
          <div className="mt-0.5 break-words text-[12px] text-dim">
            {row.by ? `by ${row.by}` : 'Maker not named'}
            {STATE_WORDS[row.state] ? ` · ${STATE_WORDS[row.state]}` : ''}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={`${on ? 'Stop' : 'Play'} ${row.name}`}
          data-testid="cartridge-switch"
          onClick={() => (on ? stopCartridge() : playCartridge(row.id))}
          className={`inline-flex shrink-0 items-center justify-center rounded-full px-1 active:scale-95 ${touch ? 'min-h-11 min-w-11' : 'min-h-8 min-w-11'}`}
        >
          <SwitchPill on={on} />
        </button>
      </div>

      {row.description && <p className="break-words text-[12px] leading-snug text-muted">{row.description}</p>}

      {row.words && (
        <p role="status" data-testid="cartridge-words" className="break-words rounded-md border border-live-border bg-live-bg px-2.5 py-1.5 text-[12px] leading-snug text-live">
          {row.words}
        </p>
      )}

      {row.looks.length > 0 && (
        // The looks are a list, so each button is named by its place (data-look) and only
        // the list carries a test id: the desk layout check reads a test id seen twice on
        // the screen as one control drawn twice, and eight chips sharing one id read so.
        <div className="flex flex-wrap gap-1.5" data-testid="cartridge-looks">
          {row.looks.map((name, i) => (
            <button key={i} type="button" data-look={i} onClick={() => setCartridgeLook(row.id, i)} className={chip}>
              {name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col pt-1">
        <div data-dial="mix" className="-mb-2">
          <Slider label="Mix" value={row.mix} min={0} max={1} step={0.01} display={`${Math.round(row.mix * 100)}%`} touch={touch} onChange={(v) => setCartridgeMix(row.id, v)} />
        </div>
        {row.dials.map(({ dial, value }, i) => (
          <div key={dial.key} data-dial={dial.key} className="-mb-2 last:-mb-4">
            <Slider
              label={dial.name}
              value={value}
              min={dial.min}
              max={dial.max}
              step={dial.step}
              display={showValue(value, dial.step)}
              touch={touch}
              onChange={(v) => setCartridgeDial(row.id, i, v)}
            />
          </div>
        ))}
      </div>

      {!row.builtIn && (
        <div className="flex items-center justify-end pt-0.5">
          <button type="button" data-testid="cartridge-remove" aria-label={`Remove ${row.name}`} onClick={() => removeCartridge(row.id)} className={chip}>
            Remove
          </button>
        </div>
      )}
    </div>
  );
}

export const CartridgesPanel = memo(function CartridgesPanel({ touch = false, className = '' }: { touch?: boolean; className?: string }) {
  const { rows, error, warnings } = useCartridgeShelf();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      addCartridgeFile(await fileText(file, FILE_MOST));
    } catch (err) {
      setCartridgeFileError(err instanceof Error ? err.message : 'That file could not be read as a cartridge.');
    }
  };

  return (
    <div className={`flex min-w-0 flex-col gap-2.5 text-[13px] ${className}`} data-testid="cartridges-panel">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".json,.cartridge.json,application/json"
          data-testid="cartridge-file"
          aria-label="Open cartridge file"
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
          Open cartridge file…
        </button>
        <span className="min-w-0 flex-1 text-[12px] text-dim">One plays at a time. All start off.</span>
      </div>

      {error && (
        <p role="alert" data-testid="cartridge-error" className="break-words rounded-md border border-live-border bg-live-bg px-2.5 py-1.5 text-[12px] leading-snug text-live">
          {error}
        </p>
      )}
      {warnings.length > 0 && (
        <ul data-testid="cartridge-warnings" className="flex flex-col gap-0.5 break-words text-[12px] leading-snug text-dim">
          {warnings.map((line, i) => <li key={i}>{line}</li>)}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        {rows.map((row) => <CartridgeRow key={row.id} row={row} touch={touch} />)}
      </div>
    </div>
  );
});
