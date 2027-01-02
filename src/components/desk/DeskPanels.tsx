import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePortalBody } from '../portalBody';
import { ImagePlus, Palette, SlidersHorizontal, Video } from 'lucide-react';
import { PicturePaletteButton } from '../PicturePaletteButton';
import { Button, Knob, Segmented, Sheet, Slider, Swatch, Tag, Toggle, LIT } from '../ui';
import {
  SECTION_SETTING_KEYS, bottlesEqual, cuesEqual, dyesEqual, knobsEqual,
  mixerBodyEqual, recipeEqual, ridesEqual, sectionBodyEqual, toolsEqual,
} from './deskEqual';
import { GuestsControls } from '../GuestsControls';
import { GadgetsPanel } from '../GadgetsList';
import { useDeskNow } from '../../app/deskNow';
import { QrCodeImage } from './QrCodeImage';
import { MixerPanel } from '../MixerPanel';
import { LiveShowPanel } from '../LiveShowPanel';
import { ReadyPanel } from '../ReadyPanel';
import { AddonsPanel } from '../AddonsPanel';
import { CartridgesPanel } from '../CartridgesPanel';
import { PanelGuard } from '../PanelGuard';
import { VideoShelf } from '../VideoShelf';
import { ToolAmountChip, ToolAmountLearn, ToolOptions, toolUnder } from '../ToolAmount';
import { TOOL_AMOUNT } from '../../lib/toolAmount';
import { readSetting } from '../../lib/readout';
import { settingDisabledReason } from '../../lib/settingGate';
import { FADE_CHOICES } from '../../lib/lookFade';
import { GoOnPicker, GoStatus, useGoLabel } from '../GoOnMusic';
import { useGoWaiting } from '../../lib/goWait';
import { HandFade } from '../HandFade';
import { useHandFadeOn } from '../../lib/handFadeStore';
import { PIN_RANGE, type DeskSpec } from '../../lib/deskPins';
import { PANEL_BY_ID, drawnElsewhere, whereIs } from '../../lib/deskLayout';
import { relayInfo, type RelayInfo } from '../../lib/remoteProtocol';
import { guestAddress, phoneAddresses } from '../../lib/phoneAddress';
import { useAccountShows, joinAccountShow } from '../../lib/accountShows';
import { bottleSwatch, isClearLiquid, isNatural } from '../../lib/liquidColour';
import type { PlateScale, VisualizerSettings } from '../../types';
import { plateScaleOf, scaleZoomOf, withPlateScale, withScaleZoom } from '../../lib/plateScale';
import { PickList } from './PickList';
import { SongScore } from '../SongScore';
import { DESK_TOOLS } from './tools';
import { ToolGlyph } from '../ui/ToolGlyph';
import { TipPad } from '../ui/TipPad';
import { Bottle, LiveBottle } from '../ui/Playful';
import { LookChip } from '../ui/LookChip';
import { PartRolls } from './PartRolls';
import type { DeskProps, SetAction, SetItemAction } from './deskProps';
import { SHOW_PATH } from '../../lib/showPath';
import { at } from '../../lib/basePath';
import { clearFilmGroundNote } from '../../lib/controlHelp';
import { LensTypeSelect } from '../LensTypeSelect';

/**
 * The bodies of the desk's panels (Desk v2).
 *
 * Each was a column of one of the two old desks: the cue list and the rides
 * were Perform's, the bottles, the dyes and the recipe were Design's. They
 * keep their test ids (`cue-list`, `rides`, `recipe`, `bottle-…`), because a
 * panel is the same controls in a different place, and the checks that drive
 * them (`npm run saves`, `npm run layout`, the Mac's `qa`) are asking about
 * the controls, not about which column they were in.
 */

const RANGE = PIN_RANGE;

/** The Dimmer's handle is white because it is the one that can black the room out. */
const WHITE = new Set<string>(['dimmer']);

/** The same tools wherever the Tools panel is (`tools.ts`). */
const TOOLS = DESK_TOOLS;

/**
 * Evolve Speed does nothing with Random Evolve off, so the control is the
 * switch as well: up from zero turns it on, down to zero turns it off. Shared
 * by every surface that draws it, so a knob and a ride agree.
 */
function setControl(
  onSetting: (patch: Partial<VisualizerSettings>) => void,
  onAutomate: (on: boolean) => void,
  automated: boolean,
  key: keyof VisualizerSettings,
  n: number,
) {
  onSetting({ [key]: n } as Partial<VisualizerSettings>);
  if (key === 'automateRate') {
    if (n > 0.005 && !automated) onAutomate(true);
    else if (n <= 0.005 && automated) onAutomate(false);
  }
}

/**
 * One control, as a knob or as a slider: which is the panel's, never the
 * control's (`ControlGrid`, the Rides strip).
 *
 * The value is the settings' own, so a fader, the mouse and the phone are
 * three ways to move one number. Memoised on primitive props so a setting
 * ride or look fade renders only the controls whose value actually moved.
 */
const DeskControl = memo(function DeskControl({
  spec, value: v, cc, resetTo, disabled, muted, automated, onSetting, onAutomate, testId, asKnob, dense, plateScale,
}: {
  spec: DeskSpec;
  value: number;
  cc: number | null;
  resetTo: number | undefined;
  disabled: string | false;
  muted?: string | false;
  automated: boolean;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  onAutomate: (on: boolean) => void;
  testId: string;
  asKnob: boolean;
  dense?: boolean;
  plateScale?: PlateScale;
  key?: string | number;
}) {
  const key = spec.key;
  const liveRef = useRef({ onSetting, onAutomate, automated, key, plateScale });
  liveRef.current = { onSetting, onAutomate, automated, key, plateScale };
  const onChange = useCallback((n: number) => {
    const c = liveRef.current;
    if (c.key === 'macroZoom') {
      c.onSetting(withScaleZoom({ plateScale: c.plateScale ?? 'regular' }, n));
      return;
    }
    setControl(c.onSetting, c.onAutomate, c.automated, c.key, n);
  }, []);
  const display = readSetting(String(key), v, spec.min, spec.max);
  if (asKnob) {
    return (
      <Knob
        label={spec.label}
        value={v}
        min={spec.min}
        max={spec.max}
        step={spec.step}
        display={display}
        mapping={cc != null ? `CC${cc}` : null}
        resetTo={resetTo}
        disabled={disabled}
        onChange={onChange}
        midiKey={`setting:${String(key)}`}
        testId={testId}
      />
    );
  }
  return (
    <Slider
      label={spec.label}
      value={v}
      min={spec.min}
      max={spec.max}
      // A stepped control (folds, octaves, layers) lands on a step, as it
      // does on the sheet; the rest keep the fine travel.
      step={spec.step}
      display={display}
      cc={cc}
      white={WHITE.has(String(key))}
      resetTo={resetTo}
      disabled={disabled}
      muted={muted}
      onChange={onChange}
      midiKey={`setting:${String(key)}`}
      testId={testId}
      dense={dense}
    />
  );
});

/**
 * A panel of knobs, four to a row: the Recipe and every section's knobs panel.
 *
 * One panel, one kind of control (PLAN 8d-3). This grid used to ask, control
 * by control, what each was learned to on the MIDI controller and draw a
 * fader's control as a full-width slider above the knob row, so the desk
 * looked like the hardware. The owner reported that as a fault twice: on
 * 2026-11-14 Iridescence, learned to a CC on a board with no profile, sat as
 * a slider above the Recipe's knobs (8d-1 then made an unknown board's CCs
 * knobs, which only narrowed it); on 2026-11-22 Bubbles and Saturation, which
 * the APC mini mk2's factory map rides on two of its faders, were sliders in
 * the Recipe beside Fluid Physics' and Squish Plate's knobs. Every way a
 * learn could land made a different panel, and a panel that changes shape
 * when someone moves a binding is one nobody can read across. So the kind is
 * the panel's: Rides are faders, these are knobs, whatever each is learned
 * to. `npm run panelkinds` renders every panel and fails one that draws both.
 */
function ControlGrid({ keys, p, prefix, seven }: { keys: (keyof VisualizerSettings)[]; p: DeskProps; prefix: string; seven?: boolean }) {
  const specs = keys.map(k => RANGE.get(String(k))).filter((s): s is DeskSpec => !!s);
  if (specs.length === 0) return null;
  /*
    Three to a row when narrow (under 280 px inside, e.g. a side column),
    four in a 352 px knobs panel (`326 px` inside, ~78 px per knob so long
    single-word names like Iridescence, Evaporation and Birefringence fit
    without breaking mid-word), and six when 370 px wide inside. A container
    query follows the panel's own width wherever it is docked (PLAN 55-13).

    Macro takes seven there. The deck is two rows of knobs tall, and one
    click on Macro's name must show every one of its dials (PLAN 35c-6b,
    `npm run deskreach`'s macro); six to a row held twelve, so Fine Edges,
    the thirteenth (47a-3), fell to a third row under "All of Macro
    Closeup". It is seven for Macro alone because a cell is then 50 px:
    room for the longest word in Macro's names (Length, Across), and not for
    Iridescence or Birefringence on the other panels. The panel is not made
    wider instead because 400 px is the most a deck panel may be (`npm run
    desklayout`). Fourteen dials fit; a fifteenth needs another answer.
  */
  const wide = seven ? '@min-[370px]:grid-cols-7' : '@min-[370px]:grid-cols-6';
  return (
    <div className="@container">
      <div className={`grid grid-cols-3 justify-items-center gap-x-1 gap-y-1 pt-0.5 @min-[280px]:grid-cols-4 ${wide}`}>
        {specs.map(s => {
          const isZoom = s.key === 'macroZoom';
          const scale = isZoom ? plateScaleOf(p.settings) : undefined;
          const rawVal = typeof p.settings[s.key] === 'number' ? p.settings[s.key] as number : s.min;
          const rawReset = p.lookValueOf?.(s.key);
          const val = isZoom ? scaleZoomOf(p.settings) : rawVal;
          const rst = isZoom && typeof rawReset === 'number' ? scaleZoomOf({ plateScale: scale, macroZoom: rawReset }) : rawReset;
          return <DeskControl key={String(s.key)} spec={s} value={val} plateScale={scale} cc={p.ccFor(s.key)} resetTo={rst} disabled={settingDisabledReason(s.key, p.settings, { backLook: !!p.backLook })} automated={s.key === 'automateRate' ? p.automated : false} onSetting={p.onSetting} onAutomate={p.onAutomate} testId={`${prefix}-${String(s.key)}`} asKnob />;
        })}
      </div>
    </div>
  );
}

const scroller = 'min-h-0 flex-1 overflow-y-auto overflow-x-hidden cg-scroll';
const FADE_OPTIONS = FADE_CHOICES.map(s => [String(s), s === 0 ? 'cut' : `${s}s`] as const);
/** Go's words, on their own so the wait redraws these and not the cue panel (GoOnMusic.tsx). */
function GoLabel({ next }: { next: { name: string } | null | undefined }) { return <>{useGoLabel(next)}</>; }

// ── Cues ─────────────────────────────────────────────────────────────

const SAVED_OPEN_KEY = 'chromaglass-cues-saved-open';

function readSavedOpen(inSideColumn: boolean): boolean {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVED_OPEN_KEY) : null;
    if (raw === '1') return true;
    if (raw === '0') return false;
  } catch { /* private window: fall back to the layout default */ }
  return !inSideColumn;
}

const CuesBody = memo(function CuesBody({ p }: { p: DeskProps }) {
  // Back and Go stay live while a look waits for the music, whatever else would grey them (lib/goWait.ts).
  // Back and Go have something to do while a look waits for the music, and while one is part way in by hand.
  const inHand = useHandFadeOn();
  const goWaiting = useGoWaiting() || inHand;
  /** The row whose menu is open, and the set's own menu. */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [setMenu, setSetMenu] = useState(false);
  const itemAct = (a: SetItemAction) => { if (menuFor) p.onItemAction(menuFor, a); setMenuFor(null); };
  const setAct = (a: SetAction, name?: string) => { p.onSetAction(a, name); setSetMenu(false); };
  const [renaming, setRenaming] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(false);
  const whereCues = whereIs(p.layout, 'cues');
  const inSideColumn = whereCues === 'left' || whereCues === 'right';
  // Saved looks fold by default where Cues sits in a side column so the running order keeps the height (PLAN 55-38).
  const [savedOpen, setSavedOpen] = useState(() => readSavedOpen(inSideColumn));
  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem(SAVED_OPEN_KEY) !== null) return;
    } catch { /* private window */ }
    setSavedOpen(!inSideColumn);
  }, [inSideColumn]);
  const toggleSavedOpen = () => {
    setSavedOpen(v => {
      const next = !v;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(SAVED_OPEN_KEY, next ? '1' : '0'); } catch { /* private window */ }
      return next;
    });
  };
  /*
    What Go sends: the cued set item, or else a look cued from outside the set.
    Go always sent the cued look (goLook in App), but the button read its name
    from the set alone, so a look cued from ⌘K, or from Your presets, showed
    "Nothing cued" with Go greyed out while Space would have sent it.
  */
  const next = p.cues.find(c => c.id === p.nextId)
    ?? (p.cuedLook ? { id: p.cuedLook.id, name: p.cuedLook.name } : null);
  return (
    <div className="-mx-2.5 -mb-2 flex min-h-0 flex-1 flex-col" data-testid="cue-list">
      {/*
        All but Back and Go, in a box that scrolls when the panel is too short
        for it. Docked in the deck this panel has 189px, and its fixed rows
        (the set's name and buttons 66, Fade, Go on and Go 121) left the looks
        8px, the list's own bottom padding, once Go on came in (PLAN 10-go):
        none of a set's 48 looks could be reached there. It had been 38px
        before that, half a chip, so a shorter row would only have put the
        half chip back, and the next row in the footer would have taken it
        again. Now the looks keep the height of a chip with its name whatever
        the footer holds, the rest moves up under a scroll, and Go stays
        where the hand expects it. In a panel with the room nothing here
        overflows and it is laid out as it was.
      */}
      <div className={`${scroller} flex flex-col`} data-testid="cue-body">
      <div className="relative flex shrink-0 flex-col gap-1 px-2.5 pb-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          {renaming ? (
            <input
              autoFocus
              defaultValue={p.setName}
              onBlur={e => { p.onSetAction('rename', e.currentTarget.value); setRenaming(false); }}
              onKeyDown={e => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') { e.currentTarget.value = p.setName; e.currentTarget.blur(); }
              }}
              className="h-7 min-w-0 flex-1 rounded-md border border-border-strong bg-elevated px-2 text-[13px] font-medium text-text outline-none focus:border-accent"
              data-testid="set-name-input"
            />
          ) : (
            <button
              onClick={() => setRenaming(true)}
              title="Rename the set"
              className="-mx-1 min-h-7 min-w-0 truncate rounded-md px-1 text-left text-[13px] font-medium text-text hover:text-accent"
              data-testid="set-name"
            >
              {p.setName}
            </button>
          )}
          <span className="ml-auto shrink-0 whitespace-nowrap pl-2 font-mono text-[12px] text-faint" data-testid="set-count">{p.cues.length}</span>
          {p.cues.length > 0 && (
            <button
              type="button"
              onClick={() => setEditing(v => !v)}
              aria-pressed={editing}
              title={editing ? 'Leave edit mode' : 'Show × on each cue chip to remove it from the set'}
              className={`inline-flex h-7 shrink-0 items-center rounded-md px-2 text-[12px] font-medium transition-colors duration-[120ms] ${editing ? LIT : 'border border-border-strong text-text-2 hover:bg-hover'}`}
              data-testid="set-edit"
            >
              {editing ? 'Done' : 'Edit'}
            </button>
          )}
        </div>
        <span className="flex items-center gap-1 whitespace-nowrap [&>*]:flex-1">
          <Button height={28} onClick={p.onAddToSet} testId="set-add" title="Add a look, a saved look, a sequence or a file to the set">+ Add</Button>
          <Button
            height={28}
            onClick={() => { setAct('save'); setSaved(true); window.setTimeout(() => setSaved(false), 1400); }}
            testId="set-save"
            title={`Keep this set as “${p.setName}”, to open again from the menu`}
          >
            {/* "Save set", not "Save": the plate bar's Save keeps the look, and one name meant two things (PLAN 35c-5). */}
            {saved ? 'Saved' : 'Save set'}
          </Button>
          <Button height={28} onClick={() => setSetMenu(v => !v)} testId="set-menu" title="Sets: open, new, import, export, song shows">⋯</Button>
        </span>
        {setMenu && (
          <div className="absolute right-3 top-full z-30 w-56 rounded-md border border-border-strong bg-elevated p-1 shadow-lg" data-testid="set-menu-list">
            {p.savedSets.length > 0 && (
              <>
                <p className="px-2 pb-1 pt-1.5 text-[12px] uppercase tracking-wide text-faint">Open a saved set</p>
                {p.savedSets.map(n => (
                  <div key={n} className="flex items-center">
                    <MenuItem onClick={() => setAct('open', n)} testId={`set-open-${n}`}>{n}</MenuItem>
                    <button
                      onClick={() => p.onSetAction('delete', n)}
                      title={`Forget the saved set “${n}”`}
                      className="shrink-0 rounded px-2 py-1 text-[13px] text-faint hover:bg-hover hover:text-text"
                      data-testid={`set-delete-${n}`}
                    >×</button>
                  </div>
                ))}
                <div className="my-1 h-px bg-border" />
              </>
            )}
            <MenuItem onClick={() => setAct('new')} testId="set-new">New empty set</MenuItem>
            <MenuItem onClick={() => setAct('clear')} testId="set-clear">Start from all looks</MenuItem>
            <div className="my-1 h-px bg-border" />
            <MenuItem onClick={() => setAct('import')} testId="set-import">Import a set list…</MenuItem>
            <MenuItem onClick={() => setAct('export')} testId="set-export">Export this set</MenuItem>
            <div className="my-1 h-px bg-border" />
            <MenuItem onClick={() => setAct('import-show')} testId="set-import-show">Restore from backup…</MenuItem>
            <MenuItem onClick={() => setAct('export-show')} testId="set-export-show">Back up everything</MenuItem>
            <MenuItem onClick={() => setAct('song-shows')} testId="set-song-shows">Song shows…</MenuItem>
          </div>
        )}
      </div>
      <div className={`${scroller} min-h-[104px] px-2 pb-2`}>
        {/*
          The set as round chips (PLAN 34b-6, the owner 2026-11-27: the rows
          took a ton of room). Each chip is a picture of its look, in the
          set's order, read left to right; the name, number, fade and song on
          hover (or a long press, which opens the item's menu as a right-click
          does). A click cues and a double-click sends, as the rows did; a
          learned controller still touches the item through its midiKey. A
          song is a note on the chip's foot, a sequence a dashed ring, a look
          that is gone a faded chip.

          Bigger, centred and named (PLAN 34b-6c, the owner 2026-12-14, from a
          screenshot of 48 nameless 40 px chips four to a row with a fifth of
          the panel empty on the right). A grid of equal cells, each at least
          68 px, as many as the panel's width holds (four in the deck's 304 px
          Cues panel, three in a narrower column, more undocked wide), the
          cells sharing out the width so the rows sit centred with no ragged right edge. In each
          cell a 56 px chip (twice the 40 px chip's area) and the look's name
          under it, two lines at most. A 48-look set is 12 to 16 rows, longer
          than the 9 or 10 of bare chips and still well under the 44 rows of
          48 px the names had before 34b-6: the scroller holds it, and a name
          read at a glance is worth the scroll.
        */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] justify-items-center gap-x-1 gap-y-2.5 px-1 pb-1 pt-2" data-testid="cue-chips">
          {p.cues.map((c, i) => {
            const state = c.id === p.liveId ? 'live' : c.id === p.nextId ? 'next' : 'idle';
            const fade = c.fade === 0 ? 'cut' : `${c.fade}s fade`;
            const tip = `${String(i + 1).padStart(2, '0')} · ${c.name}${c.note ? ` (${c.note})` : ''} · ${fade}${c.song ? ` · goes up when ${c.song} plays` : ''}${c.kind === 'sequence' ? ' · a stage sequence' : ''}${c.missing ? ' · not here any more' : ''}`;
            return (
              <LookChip
                key={c.id}
                lookId={c.lookId}
                name={c.name}
                swatch={c.swatch}
                fadeItemId={c.id}
                size={56}
                labelled
                state={state}
                title={`${tip}. Click cues, double-click sends now, right-click for its song, controls and order.`}
                dim={c.missing}
                onClick={() => p.onCue(c.id)}
                onDoubleClick={() => p.onCueNow(c.id)}
                onContextMenu={(e) => { e.preventDefault(); setMenuFor(c.id); }}
                onLongPress={() => setMenuFor(c.id)}
                midiKey={`preset:${c.id}`}
                testId={`cue-${c.id}`}
              >
                {c.kind === 'sequence' && <span aria-hidden className="pointer-events-none absolute -inset-[3px] rounded-full border border-dashed border-text-2" />}
                {c.song && <span className="pointer-events-none absolute -bottom-1 -left-1 rounded-full bg-elevated px-1 text-[11px] leading-4 text-muted" title={`Goes up on its own when ${c.song} plays`} data-testid={`cue-song-${c.id}`}>♪</span>}
                {/* 24 px, not the 16 it shipped at (34b-6): the smallest target `npm run qa`
                    lets a desk draw ("nothing is smaller than 24px"), and only shown in edit
                    mode so a corner × never sits inside a normal click's travel (PLAN 55-11). */}
                {editing && (
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); p.onItemAction(c.id, 'remove'); }}
                    title="Remove from the set"
                    aria-label={`Remove ${c.name} from the set`}
                    className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border-strong bg-elevated text-[13px] leading-none text-text-2 hover:bg-hover hover:text-text"
                    data-testid={`cue-remove-${c.id}`}
                  >×</button>
                )}
              </LookChip>
            );
          })}
        </div>
        {menuFor && (() => {
          const c = p.cues.find(x => x.id === menuFor);
          return (
            <div className="mx-1 mb-2 rounded-md border border-border-strong bg-elevated p-1" data-testid="cue-menu">
              <p className="truncate px-2 py-1 text-[12px] text-muted">{c?.name}</p>
              {p.songNow && <MenuItem onClick={() => itemAct('link-song')} testId="cue-menu-link-song">Goes up when “{p.songNow}” plays</MenuItem>}
              {c?.song && <MenuItem onClick={() => itemAct('unlink-song')} testId="cue-menu-unlink-song">Unlink from {c.song}</MenuItem>}
              <MenuItem onClick={() => itemAct('capture')} testId="cue-menu-capture">Keep the controls as they are now</MenuItem>
              <MenuItem onClick={() => itemAct('keep-addons')} testId="cue-menu-addons">Keep the add-ons that are on now</MenuItem>
              <MenuItem onClick={() => itemAct('up')} testId="cue-menu-up">Move up</MenuItem>
              <MenuItem onClick={() => itemAct('down')} testId="cue-menu-down">Move down</MenuItem>
              <MenuItem onClick={() => itemAct('remove')} testId="cue-menu-remove">Remove from the set</MenuItem>
              <MenuItem onClick={() => setMenuFor(null)} testId="cue-menu-close">Close</MenuItem>
            </div>
          );
        })()}
        {p.cues.length === 0 && (
          <div className="px-3 py-8 text-center text-[13px] text-muted" data-testid="set-empty">
            <p>This set is empty.</p>
            <p className="mt-1 text-[12px] text-faint">+ Add looks to it, or start from all of them in the ⋯ menu.</p>
          </div>
        )}
      </div>
      {/*
        Your presets, on the panel you play from (PLAN QA-18a). Beside the set
        rather than in it, because the set is the show's running order and the
        library is everything you have kept; + puts one in the set. A click
        cues, as a cue row does, so a look picked mid-show waits for Go rather
        than cutting the wall. Folds away to a line when the set wants the room.
      */}
      {p.savedLooks.length > 0 && (
        <div className="shrink-0 border-t border-border px-2 pb-1 pt-1.5" data-testid="perform-saved">
          <button
            onClick={toggleSavedOpen}
            aria-expanded={savedOpen}
            className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[12px] text-muted hover:text-text"
            data-testid="perform-saved-toggle"
          >
            <span>Your saved looks</span>
            <span className="font-mono text-[12px] text-faint">{p.savedLooks.length} {savedOpen ? '▾' : '▸'}</span>
          </button>
          {savedOpen && (
            <div className="grid max-h-[22vh] grid-cols-[repeat(auto-fill,minmax(68px,1fr))] justify-items-center gap-x-1 gap-y-2.5 overflow-y-auto px-1 pb-1 pt-2 scrollbar-hide" data-testid="perform-saved-list">
              {p.savedLooks.map(l => {
                const state = l.id === p.liveLookId ? 'live' : l.id === p.cuedLook?.id ? 'next' : 'idle';
                return (
                  <LookChip
                    key={l.id}
                    lookId={l.id}
                    name={l.name}
                    swatch={l.swatch}
                    fadeLookId={l.id}
                    size={56}
                    labelled
                    state={state}
                    title={`${l.name}${l.description ? ` (${l.description})` : ''}${state === 'live' ? ' (live)' : state === 'next' ? ' (next)' : ''}. Click cues it, Go sends it; double-click sends it now.`}
                    onClick={() => p.onCueSaved(l.id)}
                    onDoubleClick={() => p.onSendSaved(l.id)}
                    testId={`perform-saved-${l.id}`}
                  >
                    <button
                      type="button"
                      onClick={() => p.onAddSavedToSet(l.id)}
                      title={`Add ${l.name} to the set`}
                      aria-label={`Add ${l.name} to the set`}
                      className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border-strong bg-elevated text-[13px] leading-none text-muted opacity-0 hover:text-text focus:opacity-100 group-hover:opacity-100"
                      data-testid={`perform-saved-add-${l.id}`}
                    >+</button>
                  </LookChip>
                );
              })}
            </div>
          )}
        </div>
      )}
      {/*
        Fade, Back and Go in the cue footer (PLAN 49a / H3-07): Back returns
        as a visible control beside Go so returning from an accidental fade or
        look change never depends on remembering ⌫ during a set.
      */}
      <div className="flex shrink-0 flex-col gap-1.5 border-t border-border px-2.5 pt-1.5">
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[12px] text-muted">Fade</span>
          <Segmented
            value={String(p.fade)}
            options={FADE_OPTIONS}
            onChange={v => p.onFade(Number(v))}
            height={28}
            fill
            testId="fade-segmented"
          />
        </div>
        {/* When the Go lands (PLAN 10-go): Now is the Go it always was. */}
        <GoOnPicker value={p.goOn} onChange={p.onGoOn} height={28} testId="go-on-segmented" />
        <GoStatus testId="go-status" />
        <HandFade height={28} testId="hand-fade" />
      </div>
      </div>
      <div className="shrink-0 px-2.5 py-1.5" data-testid="cue-go">
        <div className="flex items-center gap-1.5">
          {p.onBack && (
            <Button
              height={36}
              kbd="⌫"
              onClick={p.onBack}
              disabled={!p.canBack && !goWaiting}
              midiKey="action:revert"
              testId="back-button"
              title="Back to the previous look"
            >
              Back
            </Button>
          )}
          <div className="min-w-0 flex-1">
            <Button
              variant="primary" full height={36} kbd="Space"
              onClick={p.onGo}
              disabled={!next && !goWaiting}
              midiKey="action:go"
              testId="go-button"
            >
              <span className="min-w-0 truncate"><GoLabel next={next} /></span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}, (a, b) => cuesEqual(a.p, b.p));

// ── Rides ────────────────────────────────────────────────────────────

/** The rides' column; the docked Mixer is its width, so it covers the rides and not the plate. */
export const RIDES_WIDTH = 312;
/** The left column's width (the cue list's, in Gig). */
export const LEFT_WIDTH = 272;

const RidesBody = memo(function RidesBody({ p, narrow = false }: { p: DeskProps; narrow?: boolean }) {
  const portalBody = usePortalBody();
  const [picking, setPicking] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);
  const liveRef = useRef(p);
  liveRef.current = p;
  const onToggleEvolve = useCallback((on: boolean) => {
    const cur = liveRef.current;
    cur.onAutomate(on);
    if (on && (cur.settings.automateRate ?? 0) < 0.02) cur.onSetting({ automateRate: 0.15 });
  }, []);
  const onToggleKeepFull = useCallback((on: boolean) => liveRef.current.onSetting({ keepFull: on }), []);
  const openMixer = useCallback(() => setMixerOpen(true), []);
  /*
    The Mixer sheet lies over the rides, on whichever side they are, at that
    column's width, so it covers none of the plate. With the Mixer out as a
    panel of its own the button goes: one Mixer on screen, not two.
    When the desk folds into one column below 1024 px, that column is on the
    right, so a Rides panel from `left` docks its Mixer on the right too.
  */
  const where = whereIs(p.layout, 'rides');
  const mixerOut = whereIs(p.layout, 'mixer') !== null;
  const side = !narrow && where === 'left' ? 'left' : 'right';
  return (
    <div className="-mx-2.5 -mb-2 flex min-h-0 flex-1 flex-col" data-testid="rides">
      {picking ? (
        <PickList chosen={p.rideKeys} onChange={p.onRideKeys} testId="ride-picker" />
      ) : (
        <div className={`${scroller} px-2.5`}>
          {p.rideKeys.length === 0 && (
            <p className="py-3 text-[13px] leading-relaxed text-dim">
              Nothing on the strip. <span className="text-text">Choose</span> picks what rides here.
            </p>
          )}
          {/*
            Rides are faders in every case: a ride is a hand on a strip. One
            line each (`Slider dense`): the owner (2026-11-07) could not find
            Macro Zoom, the seventh, because under the Bottles the column had
            room for three of the old two-line rows, and chose denser faders
            over moving it. `npm run layout` asks that all eight show whole on
            the Perform tab at 1440×900.
          */}
          {p.rideKeys.map(key => {
            const spec = RANGE.get(String(key));
            if (!spec) return null;          // a key saved by an older build
            const isZoom = spec.key === 'macroZoom';
            const scale = isZoom ? plateScaleOf(p.settings) : undefined;
            const rawVal = typeof p.settings[spec.key] === 'number' ? p.settings[spec.key] as number : spec.min;
            const rawReset = p.lookValueOf?.(spec.key);
            return (
              <DeskControl
                key={String(key)}
                spec={spec}
                value={isZoom ? scaleZoomOf(p.settings) : rawVal}
                plateScale={scale}
                cc={p.ccFor(spec.key)}
                resetTo={isZoom && typeof rawReset === 'number' ? scaleZoomOf({ plateScale: scale, macroZoom: rawReset }) : rawReset}
                disabled={settingDisabledReason(spec.key, p.settings, { backLook: !!p.backLook })}
                muted={spec.key === 'dimmer' && p.blackout ? 'Blackout is on (press B for lights up)' : false}
                automated={spec.key === 'automateRate' ? p.automated : false}
                onSetting={p.onSetting}
                onAutomate={p.onAutomate}
                testId={`ride-${String(key)}`}
                asKnob={false}
                dense
              />
            );
          })}
          <div className="mt-1.5 border-t border-border pt-1.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[12px] text-dim">Scale</span>
              <Segmented
                value={plateScaleOf(p.settings)}
                options={[['regular', 'Regular'], ['macro', 'Macro']]}
                onChange={(v) => p.onSetting(withPlateScale(p.settings, v as PlateScale))}
                testId="desk-plate-scale"
                settingKey="plateScale"
                compact
              />
            </div>
            <Toggle
              label="Evolve"
              // The real switch. This used to write automateRate between 0 and
              // 0.15, which only sets how often an evolving plate does something:
              // with evolving off (the default) it showed "on" and did nothing.
              on={p.automated}
              onChange={onToggleEvolve}
              testId="toggle-evolve"
            />
            {/*
              Keep full (PLAN 18a-22, sim/keepFull.ts), beside Evolve because
              both are what the plate does left alone; unlike Evolve it only
              tops the dish up with drops of its own bottles and changes
              nothing else. The room's switch, so a look change keeps it.
            */}
            <Toggle
              label="Keep it full"
              on={!!p.settings.keepFull}
              onChange={onToggleKeepFull}
              testId="toggle-keepfull"
            />
            {/*
              Follow beat stood here, a switch that wrote Beat Prediction as 0
              or 0.7: the same setting as the Sound section's slider, drawn
              twice, and the switch read "off" at 0.04 and set 0.7 over
              whatever the slider had (PLAN 35c-5). Beat Prediction is a
              pinnable control, so a performer who wants it on the strip
              chooses it and gets the real one.
            */}
          </div>
          {/*
            With a controller, the strip says its faders move these. Without
            one, nothing: "No controller yet — set one up" was a button here
            that did what the header's MIDI light does, on every tab, with the
            same words in its title (PLAN 35c-5).
          */}
          {p.midiName && (
            <p className="mt-3 pb-2 text-[12px] text-faint">{`${p.midiName} · a CC on a fader moves it here too`}</p>
          )}
        </div>
      )}
      {/*
        The Mixer beside the rides (lib/mixer.ts): a sheet docked over the
        rides' column rather than a panel in the deck by default, because a
        mixer is opened, set and closed far more often than it is watched, and
        a level is a ride. `npm run layout` asks that it covers none of the plate.
      */}
      {/* The way into every setting is the status bar's, on every tab; a copy stood here until PLAN 35c-5. */}
      {/*
        Choose, Mixer and Drain share one row under the strip, so the faders
        start at the panel's top and keep the column's height: Choose stood in
        a row of its own above them until 2026-11-07.
      */}
      <div className="flex shrink-0 items-center gap-2 border-t border-border px-2.5 py-1.5">
        <button
          aria-pressed={picking}
          onClick={() => setPicking(v => !v)}
          className={`inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] transition-colors ${
            picking ? LIT : 'text-dim hover:bg-hover hover:text-text'
          }`}
          title="Choose which controls ride here"
          data-testid="ride-pick"
        >
          <SlidersHorizontal size={13} /> {picking ? 'Done' : 'Choose'}
        </button>
        {!mixerOut && <Button full height={32} onClick={openMixer} testId="open-mixer">Mixer</Button>}
        <Button full height={32} onClick={p.onDrain} midiKey="action:drain" testId="drain-button">Drain</Button>
      </div>
      {mixerOpen && !mixerOut && createPortal(
        /*
          Into the body, not the desk: the plate's frame is a fixed layer above
          the desk's own, so a sheet inside the desk opened under the plate.
          The width of the rides' column, less the docked sheet's 8 px margin,
          so it lies over the rides and not over the plate (PLAN.md §11 step 5).
        */
        <Sheet title="Mixer" onClose={() => setMixerOpen(false)} width={(side === 'left' ? LEFT_WIDTH : RIDES_WIDTH) - 8} height={900} testId="mixer-sheet" docked dockSide={side}>
          <div className="min-h-0 w-full overflow-y-auto px-3 py-3">
            <PanelGuard name="The Mixer" inline onClose={() => setMixerOpen(false)}>
            <MixerPanel settings={p.settings} onSetting={p.onSetting} hasFilm={p.hasFilm} hasMark={p.hasMark} onFade={p.takes?.onFade} fading={p.takes?.fading} backLook={p.onGoBackPlate ? (p.backLook ?? null) : undefined} testId="desk-mixer" />
            </PanelGuard>
          </div>
        </Sheet>,
        portalBody,
      )}
    </div>
  );
}, (a, b) => ridesEqual(a.p, b.p, (a.narrow ?? false) === (b.narrow ?? false)));

// ── Recipe ───────────────────────────────────────────────────────────

/*
  The controls a look is built from, chosen by the owner (`DEFAULT_RECIPE`):
  the old bench's right-hand column, now a panel that leads Build's deck.
  Choose is the same picker the rides use, over the same list, so whatever
  can ride there can sit here. All knobs, whatever each is learned to on the
  controller: one panel, one kind of control (`ControlGrid`, PLAN 8d-3).
*/
const RecipeBody = memo(function RecipeBody({ p }: { p: DeskProps }) {
  const [picking, setPicking] = useState(false);
  const liveRef = useRef(p);
  liveRef.current = p;
  const onToggleEvolve = useCallback((on: boolean) => {
    const cur = liveRef.current;
    cur.onAutomate(on);
    if (on && (cur.settings.automateRate ?? 0) < 0.02) cur.onSetting({ automateRate: 0.15 });
  }, []);
  const onToggleKeepFull = useCallback((on: boolean) => liveRef.current.onSetting({ keepFull: on }), []);
  /*
    Random evolve is the rides' too. With both panels out (anyone can dock the
    recipe beside the rides now) it would be on the screen twice, and a control
    in two places is one nobody trusts mid-set: the recipe leaves it to the
    rides, which is where Gig keeps it. The way into every setting is the status bar's, on
    every tab, so neither panel draws it (PLAN 35c-5).
  */
  const ridesOut = whereIs(p.layout, 'rides') !== null;
  // And so are the controls themselves: one control, one place on a tab (`drawnElsewhere`).
  const elsewhere = drawnElsewhere(p.layout, 'recipe', p.recipeKeys.map(String), p.rideKeys.map(String), p.recipeKeys.map(String));
  return (
    <div className="-mx-2.5 -mb-2 flex min-h-0 flex-1 flex-col" data-testid="recipe">
      {picking ? (
        <PickList chosen={p.recipeKeys} onChange={p.onRecipeKeys} testId="recipe-picker" />
      ) : (
        <div className={`${scroller} px-2.5`}>
          {p.recipeKeys.length === 0 && (
            <p className="py-3 text-[13px] leading-relaxed text-dim">
              Nothing on the recipe. <span className="text-text">Choose</span> picks what is here.
            </p>
          )}
          <ControlGrid keys={p.recipeKeys.filter(k => !elsewhere.has(String(k)))} p={p} prefix="recipe" />
          <Elsewhere held={elsewhere} testId="recipe-elsewhere" />
          {!ridesOut && (
            <div className="mt-2 border-t border-border pt-1">
              <Toggle
                label="Evolve"
                on={p.automated}
                onChange={onToggleEvolve}
                testId="toggle-evolve"
              />
              <Toggle
                label="Keep it full"
                on={!!p.settings.keepFull}
                onChange={onToggleKeepFull}
                testId="toggle-keepfull"
              />
            </div>
          )}
        </div>
      )}
      {/* Pinned rather than at the end of a list that scrolls; Choose shares the row so knobs start at the top. */}
      <div className="flex shrink-0 items-center gap-2 border-t border-border px-3 py-1">
        <button
          aria-pressed={picking}
          onClick={() => setPicking(v => !v)}
          className={`inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] transition-colors ${
            picking ? LIT : 'text-dim hover:bg-hover hover:text-text'
          }`}
          title="Choose which controls are on the recipe"
          data-testid="recipe-pick"
        >
          <SlidersHorizontal size={13} /> {picking ? 'Done' : 'Choose'}
        </button>
        {/*
          A Close-up button sat here, beside Randomise: one press to 4x and
          one back to the plate. The owner asked for it gone (2026-11-14):
          the Macro Zoom is the one way in and out, so there is one control
          for the closeup and it always reads what the plate is doing
          (PLAN QA-32c).
        */}
        {/* Protected by the 8 s Undo toast rather than an inline "Sure?" prompt (PLAN 49a). */}
        <Button
          full height={32}
          variant="secondary"
          onClick={p.onRandomise}
          midiKey="action:lucky"
          testId="randomise-button"
        >
          Randomise
        </Button>
      </div>
      <PartRolls onRoll={p.onRandomise} />
    </div>
  );
}, (a, b) => recipeEqual(a.p, b.p));

// ── Bottles, dyes, tools ─────────────────────────────────────────────

const BottlesBody = memo(function BottlesBody({ p }: { p: DeskProps }) {
  /*
    Even 3×6 grid of tactile bottle tiles on standard & Mac app desks (>= 840 px
    tall): all eighteen bottles align into six crisp, equal-width rows with
    distinct borders, surfaces, and full-cell hit targets. On ultra-short laptop
    viewports (`compact-desk`, < 840 px tall, e.g. 1280×800), falls back to a
    compact four-row wrapped tile shelf (24 px tall, WCAG 2.5.8) so all eight
    Rides below remain above the fold (`npm run deskreach` rides1280 & hitLines).
  */
  return (
    <div
      className="grid grid-cols-3 gap-1 compact-desk:flex compact-desk:flex-wrap compact-desk:gap-0.5"
      role="radiogroup"
      aria-label="Bottles"
      data-testid="bench-left"
    >
      {[...p.dyeBottles, ...p.behaviourBottles].map(l => (
        <button
          role="radio"
          aria-checked={p.bottleId === l.id}
          key={l.id}
          onClick={() => p.onBottle(l.id)}
          title={l.behaviour ? `${l.name}: changes the plate where it lands` : l.name}
          aria-label={l.name}
          className={`flex min-h-[28px] min-w-0 items-center gap-[3px] rounded-md border px-1 py-0.5 text-left transition-colors short-desk:min-h-[24px] short-desk:py-0 compact-desk:flex-auto compact-desk:gap-px compact-desk:px-1 ${
            p.bottleId === l.id
              ? LIT
              : 'border-border bg-elevated/85 text-text-2 hover:border-border-strong hover:bg-hover hover:text-text'
          }`}
          data-testid={`bottle-${l.id}`}
        >
          {/*
            A bottle on a shelf (PLAN 35e). The Dye Budget is one tank for the
            whole plate, so the bottle in hand is the one wired to it: it leans
            forward, ready to pour, and stands filled to what is left of the
            budget; the others stand full.
          */}
          {p.bottleId === l.id
            ? <LiveBottle colour={bottleSwatch(l).backgroundColor} read={p.dyeRoom} height={15} testId="bottle-in-hand" />
            : <Bottle colour={bottleSwatch(l).backgroundColor} level={1} height={15} />}
          <span className="whitespace-nowrap text-xs font-medium leading-[1.15] tracking-[-0.025em]">{l.name}</span>
        </button>
      ))}
    </div>
  );
}, (a, b) => bottlesEqual(a.p, b.p));

const DyesBody = memo(function DyesBody({ p }: { p: DeskProps }) {
  const portalBody = usePortalBody();
  const bottle = [...p.dyeBottles, ...p.behaviourBottles].find(l => l.id === p.bottleId);
  const natural = isNatural(bottle);
  /*
    Where the palette list opens: under its button when there is room, over
    it when there is not, and never taller than the room it has. It opened
    under the button whatever was there, so with the Dyes panel low on the
    screen the list ran off the bottom of the window and most of the palettes
    could not be reached (the owner, 2026-10-10).
  */
  const [palettes, setPalettes] = useState<{ top?: number; bottom?: number; left: number; maxHeight: number } | null>(null);
  const paletteName = p.paletteLock === null ? 'Auto' : (p.palettes[p.paletteLock]?.name ?? 'Auto');
  const paletteColours = p.paletteLock === null ? [] : (p.palettes[p.paletteLock]?.colours ?? []);
  return (
    <div className="flex flex-col gap-1.5">
      {/*
        The bottle's own colour with no dye in it (lib/liquidColour.ts): what
        it pours until a dye is picked, and the way back after.
      */}
      {bottle?.own && (
        <button
          onClick={() => p.onDye(bottle.own!)}
          role="radio"
          aria-checked={natural}
          className={`flex h-7 w-full items-center gap-2 rounded-md border px-2 text-left text-[12px] transition-colors ${
            natural ? LIT : 'border-border text-muted hover:bg-hover hover:text-text'
          }`}
          data-testid="dye-natural"
          title={`${bottle.name} as it is, with no dye in it (${isClearLiquid(bottle) ? 'clear' : 'its own colour'})`}
        >
          <span
            className="h-3 w-3 shrink-0 rounded-full border border-dashed border-border-strong"
            style={isClearLiquid(bottle) ? { background: 'transparent' } : { background: bottle.own }}
          />
          Natural
        </button>
      )}
      {/*
        As many swatches a row as fit at 26px or more: dense yet above the 24px target bar.
      */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(26px,1fr))] gap-1" role="radiogroup" aria-label="Dye swatches">
        {p.swatches.map((c, i) => (
          <Swatch
            key={c.hex}
            hex={c.hex}
            selected={!natural && p.dye?.toLowerCase() === c.hex.toLowerCase()}
            onClick={() => p.onDye(c.hex)}
            // The grid is the palette in order, so the index *is* the palette
            // index a dye pad fires.
            midiKey={`dye:${i}`}
            className="aspect-square h-auto min-h-[26px] w-full"
            title={c.name}
            testId={`swatch-${c.hex.replace('#', '')}`}
          />
        ))}
      </div>
      <button
        onClick={(e) => {
          if (palettes) { setPalettes(null); return; }
          const r = e.currentTarget.getBoundingClientRect();
          const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
          const left = Math.max(8, Math.min(r.left, window.innerWidth - 256 - 8));
          setPalettes(below >= 320 || below >= above
            ? { top: r.bottom + 4, left, maxHeight: below }
            : { bottom: window.innerHeight - r.top + 4, left, maxHeight: above });
        }}
        className="flex h-7 w-full items-center gap-2 rounded-md bg-elevated px-2 text-left text-[12px] text-muted transition-colors hover:bg-hover hover:text-text"
        title="The colour harmony the music draws from. Auto: the music picks."
        data-testid="palette-button"
      >
        <span>Palette</span>
        <span className="ml-auto flex shrink-0 gap-0.5">
          {paletteColours.slice(0, 4).map((hex, j) => <span key={j} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: hex }} />)}
        </span>
        <span className="truncate font-medium text-text">{paletteName}</span>
        <span className="text-faint">⌄</span>
      </button>
      {palettes && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setPalettes(null)} />
          <div className="fixed z-[61] w-64 overflow-y-auto rounded-md border border-border-strong bg-surface py-1 shadow-2xl" role="radiogroup" aria-label="Palette" style={palettes} data-testid="palette-menu">
            <button
              role="radio"
              aria-checked={p.paletteLock === null}
              onClick={() => { p.onPalette(null); setPalettes(null); }}
              className={`flex h-9 w-full items-center gap-2.5 px-3 text-left text-[13px] ${p.paletteLock === null ? LIT : 'text-text-2 hover:bg-hover'}`}
              data-testid="palette-auto"
            >
              Auto <span className="ml-auto text-[12px] text-faint">the music picks</span>
            </button>
            {p.palettes.map((h, i) => (
              <button
                role="radio"
                aria-checked={p.paletteLock === i}
                key={h.name}
                onClick={() => { p.onPalette(i); setPalettes(null); }}
                className={`flex h-9 w-full items-center gap-2.5 px-3 text-left text-[13px] ${p.paletteLock === i ? LIT : 'text-text-2 hover:bg-hover'}`}
                data-testid={`palette-${i}`}
              >
                <span className="flex shrink-0 gap-0.5">
                  {h.colours.slice(0, 4).map((hex, j) => <span key={j} className="h-3.5 w-2 rounded-[1px]" style={{ background: hex }} />)}
                </span>
                <span className="truncate">{h.name}</span>
              </button>
            ))}
          </div>
        </>,
        portalBody,
      )}
      <div className="flex gap-1">
        {p.onPicturePalette && (
          <PicturePaletteButton
            onFile={p.onPicturePalette}
            className="h-7 flex-1 rounded-md border border-dashed border-border-strong px-1.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-text disabled:opacity-65"
            testId="picture-palette"
          >
            <Palette size={12} className="mr-1 inline" /> Media…
          </PicturePaletteButton>
        )}
        <button
          onClick={p.onImageDye}
          title="Pour an image as dye"
          className="h-7 flex-1 rounded-md border border-dashed border-border-strong px-1.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-text"
          data-testid="image-dye"
        >
          <ImagePlus size={12} className="mr-1 inline" /> Image…
        </button>
        <button
          onClick={p.onVideoDye}
          title="Pour a video as dye"
          className="h-7 flex-1 rounded-md border border-dashed border-border-strong px-1.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-text"
          data-testid="video-dye"
        >
          <Video size={12} className="mr-1 inline" /> Video…
        </button>
      </div>
      {/* The video loaded (PLAN 14ag), from Pour a video… here or Video file
          in the Video panel: one row, Play and Pour, either or both. */}
      {p.video?.name && (
        <div className="mt-1 flex flex-col gap-1">
          <span className="text-[12px] uppercase tracking-wider text-dim">Video in</span>
          <VideoShelf {...p.video} prefix="dyes-" mixOrder={p.settings.mixOrder} filmRing={p.settings.filmRing} onPlace={p.onSetting} />
        </div>
      )}
    </div>
  );
}, (a, b) => dyesEqual(a.p, b.p));

const ToolsBody = memo(function ToolsBody({ p }: { p: DeskProps }) {
  /** A tool's own options, open by a right-click on it or the Amount chip. */
  const [toolMenu, setToolMenu] = useState<{ tool: string; at: { x: number; y: number } } | null>(null);
  return (
    <div className="flex flex-col gap-1.5">
      {/*
        The tools as a grid of buttons, with their keys printed on them. The
        test ids are the segmented row's (`tool-segmented-…`) the desks drew
        before, so a right-click on one still finds its tool (`toolUnder`).
      */}
      <div
        className="grid grid-cols-4 gap-1"
        role="tablist"
        data-testid="tool-segmented"
        onContextMenu={(e) => {
          const t = toolUnder(e, 'tool-segmented');
          if (!t || !p.amountOf) return;
          e.preventDefault();
          setToolMenu({ tool: t, at: { x: e.clientX, y: e.clientY } });
        }}
      >
        {TOOLS.map(([id, label, k]) => {
          const held = p.tool === id;
          return (
            // A keycap: the tool's pictogram, its name, and the letter that picks it in the corner. The held one sits 2 px lower with its key's edge gone, and stays lit.
            <button
              key={id}
              role="tab"
              aria-selected={held}
              onClick={() => p.onTool(id)}
              title={`${label} (${k}). Right-click for its options.`}
              data-testid={`tool-segmented-${id}`}
              aria-keyshortcuts={k}
              className={`relative flex h-10 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border pt-0.5 text-[12px] font-medium transition-[transform,box-shadow,background-color] duration-[120ms] ${
                held
                  ? `${LIT} translate-y-[2px] shadow-none`
                  : 'border-border bg-elevated text-muted shadow-[0_2px_0_0_rgba(0,0,0,.6)] hover:bg-hover hover:text-text-2'
              }`}
            >
              <ToolGlyph id={id} size={16} />
              <span className="max-w-full truncate px-0.5 leading-none">{label}</span>
              <kbd className={`pointer-events-none absolute right-1 top-0.5 font-mono text-[11px] leading-none ${held ? 'text-on-lit' : 'text-faint'}`}>{k}</kbd>
            </button>
          );
        })}
        {/*
          Tip the dish (PLAN 18a-13j, lib/tipPad.ts): the hand on the rim, beside
          the hands on the liquid, in the two keycaps the last row leaves empty.
          The owner never found a way to slosh the plate (2026-10-31): it was
          three faders in a section no tab puts out. Here it is on every tab
          that has the tools, with nothing to open and nothing to scroll to
          (`npm run tippad`). It is not a tool: it needs no pointer on the
          plate, so a pour and a tip can go together.
        */}
        <div
          className="col-span-2 flex h-10 min-w-0 items-center gap-1.5 rounded-md border border-border bg-elevated px-1.5"
          data-testid="tool-tip"
          title="Tip the dish: drag the dot toward an edge and the liquid runs there; let go and it sloshes back. A first grab turns Slosh up to half if it was off."
        >
          <TipPad settings={p.settings} onSetting={p.onSetting} size={38} reach={72} testId="tip-pad" />
          <span className="min-w-0 truncate text-[12px] font-medium leading-tight text-muted">
            Tip
            <span className="block font-mono text-[11px] font-normal text-faint" data-testid="tip-slosh">slosh {Math.round((p.settings.slosh ?? 0) * 100)}%</span>
          </span>
        </div>
      </div>
      {p.onToolAmount && (
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[13px] text-muted">Amount</span>
          <input
            type="range"
            min={TOOL_AMOUNT.min}
            max={TOOL_AMOUNT.max}
            step={TOOL_AMOUNT.step}
            value={p.toolAmount ?? 1}
            onChange={e => p.onToolAmount?.(Number(e.target.value))}
            onDoubleClick={() => p.onToolAmount?.(1)}
            aria-label="Amount"
            className="ride-slider h-6 min-w-0 flex-1"
            style={{ '--fill': `${(((p.toolAmount ?? 1) - TOOL_AMOUNT.min) / (TOOL_AMOUNT.max - TOOL_AMOUNT.min)) * 100}%` } as CSSProperties}
            data-testid="tool-amount-range"
          />
          {/* The value, and the door to the tool's own options (Magnet Size, Press Fingering & Thin Gap). */}
          <ToolAmountChip tool={p.tool} value={p.toolAmount ?? 1} onOpen={(at) => setToolMenu({ tool: p.tool, at })} />
          {p.toolMidi && <ToolAmountLearn tool={p.tool} midi={p.toolMidi} testId="tool-amount-learn" />}
        </div>
      )}
      {toolMenu && p.amountOf && p.onAmountFor && (
        <ToolOptions
          tool={toolMenu.tool}
          value={p.amountOf(toolMenu.tool)}
          onChange={(v) => p.onAmountFor!(toolMenu.tool, v)}
          at={toolMenu.at}
          onClose={() => setToolMenu(null)}
          magnetSize={p.magnetSize}
          onMagnetSize={p.onMagnetSize}
          fingering={p.settings.fingering ?? 0}
          onFingering={(v) => p.onSetting({ fingering: v })}
          thinGap={p.settings.thinGap ?? 1}
          onThinGap={(v) => p.onSetting({ thinGap: v })}
          toolMidi={p.toolMidi}
        />
      )}
    </div>
  );
}, (a, b) => toolsEqual(a.p, b.p));

/**
 * The line under a panel that left some of its controls to another on the
 * tab: which, and where. Without it a control chosen for the Recipe and not
 * drawn there would look lost, and the panel that has it is the one to open.
 */
function Elsewhere({ held, testId }: { held: Map<string, string>; testId: string }) {
  if (held.size === 0) return null;
  const by = new Map<string, string[]>();
  for (const [key, panel] of held) by.set(panel, [...(by.get(panel) ?? []), RANGE.get(key)?.label ?? key]);
  return (
    <p className="pt-2 pb-1 text-[12px] leading-snug text-faint" data-testid={testId}>
      {[...by].map(([panel, labels]) => `${labels.join(', ')} on ${PANEL_BY_ID.get(panel)?.name ?? panel}`).join(' · ')}
    </p>
  );
}

// ── A section, as knobs or whole ─────────────────────────────────────

const SECTION_KEYS = SECTION_SETTING_KEYS;

const KnobsBody = memo(function KnobsBody({ id, p }: { id: string; p: DeskProps }) {
  const keys = SECTION_KEYS.get(id) ?? [];
  const name = PANEL_BY_ID.get(id)?.name ?? id;
  // A knob the Rides or the Recipe have out is drawn there, not here as well (`drawnElsewhere`).
  const elsewhere = drawnElsewhere(p.layout, id, keys.map(String), p.rideKeys.map(String), p.recipeKeys.map(String));
  const oilGroundNote = id === 'oil' ? clearFilmGroundNote(p.settings.lampGround, p.settings.clearFilmDye) : undefined;
  return (
    <div className="-mb-2.5 flex min-h-0 flex-1 flex-col pb-0.5" data-testid={`section-knobs-${id}`}>
      <div className={`${scroller} -mx-1 px-1`}>
        {id === 'camera' && (
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[12px] text-dim">
            <span className="shrink-0">Lens Type</span>
            <LensTypeSelect
              lensType={p.settings.lensType}
              lensOwn={p.settings.lensOwn}
              onPatch={p.onSetting}
              className="h-7 min-w-0 flex-1 rounded-md border border-border-strong bg-elevated px-1.5 text-[12px] text-text outline-none focus:border-accent"
              ariaLabel="Lens Type"
              testId="desk-lens-type"
            />
          </label>
        )}
        <ControlGrid keys={keys.filter(k => !elsewhere.has(String(k)))} p={p} prefix="knob" seven={id === 'macro'} />
        {oilGroundNote && (
          <p className="mt-2 text-[11px] leading-snug text-dim" data-testid="desk-clear-film-ground-note">
            {oilGroundNote}
          </p>
        )}
        <Elsewhere held={elsewhere} testId={`panel-${id}-elsewhere`} />
      </div>
      {/*
        The rest of the section: its switches and pickers are not numbers, so
        they are not knobs, and they are one click away rather than a second
        copy here.
      */}
      <button
        onClick={() => p.onOpenSection(id)}
        className="mt-0.5 h-6 shrink-0 self-start rounded-sm px-1 text-[12px] text-dim underline decoration-dotted underline-offset-2 hover:text-text-2"
        data-testid={`panel-${id}-more`}
      >
        All of {name}…
      </button>
    </div>
  );
}, (a, b) => a.id === b.id && knobsEqual(a.id, a.p, b.p));

const SectionBody = memo(function SectionBody({ id, p }: { id: string; p: DeskProps }) {
  if (p.sheetOpen) {
    return (
      <p className="py-3 text-[12px] leading-relaxed text-dim" data-testid={`panel-${id}-in-sheet`}>
        In the open sheet while it is up.
      </p>
    );
  }
  return <div className={scroller}>{p.renderSection(id)}</div>;
}, (a, b) => a.id === b.id && sectionBodyEqual(a.id, a.p, b.p));

const MixerBody = memo(function MixerBody({ p }: { p: DeskProps }) {
  return (
    <div className={scroller}>
      <MixerPanel settings={p.settings} onSetting={p.onSetting} hasFilm={p.hasFilm} hasMark={p.hasMark} onFade={p.takes?.onFade} fading={p.takes?.fading} backLook={p.onGoBackPlate ? (p.backLook ?? null) : undefined} testId="deck-mixer" />
    </div>
  );
}, (a, b) => mixerBodyEqual(a.p, b.p));

// ── Phone · iPad ─────────────────────────────────────────────────────

/*
  The address a phone or an iPad opens to link to this show.

  With a show server behind the page (the Mac app, or `npm run remote`), the
  address is the relay's on the local network (`http://<lan-host>:<port>/?remote=1&key=<key>`),
  which turns the device into a low-latency control surface for this show.
  On the hosted site or a static preview with no show server behind it, the
  address is the page's own origin (`/`), opening the standalone visualizer on
  the phone itself, and the text explains how to run a show server.

  Whether a phone is linked is counted by the relay itself (how many controller
  sockets have said hello with the show key), not by whether the display has a
  socket open to the relay: the display connects as soon as the relay starts,
  long before any phone is in the room. When no phone is linked (count 0), the
  QR code, address, and Copy button are up and ready to scan. When one or more
  phones are linked, they are tucked away so the panel stays clean, replaced
  by a "Link another" button to bring them back when another device joins.
  When the last phone disconnects and the count returns to 0, the toggle resets
  and the code is displayed again automatically.
*/
const PhoneBody = memo(function PhoneBody({ p }: { p: DeskProps }) {
  const [info, setInfo] = useState<RelayInfo | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const accountShows = useAccountShows();

  /*
    Asked again while the panel is up, because the answer changes under it: an
    iPad plugged in by USB-C is a new address on the laptop some seconds after
    the cable goes in (PLAN 54n-4b), and a code drawn before that would send it
    to the Wi-Fi. A page with no show server behind it asks once, as it did. A
    look that finds the server gone keeps the last answer: the code is right
    again when it is back, and a panel that blinks out is worse than one that
    waits.
  */
  useEffect(() => {
    let live = true;
    let timer: number | null = null;
    let last = '';
    const look = async () => {
      const r = await relayInfo();
      if (!live) return;
      const now = JSON.stringify(r);
      if ((r || !last) && now !== last) { last = now; setInfo(r); }
      if (last !== 'null') timer = window.setTimeout(() => { void look(); }, 3000);
    };
    void look();
    return () => { live = false; if (timer !== null) window.clearTimeout(timer); };
  }, []);
  /** The address picked by hand, kept only while the laptop still has it. */
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (p.status.phone === 0) setMoreOpen(false);
  }, [p.status.phone]);

  // A name with no number is a show server too: a Mac on a cable alone, before the link settles (lib/phoneAddress.ts).
  const hasRelay = Boolean(info && (info.hosts?.[0] || info.name));
  /*
    PLAN 14m-lan: a relay answered but handed this page no display key, which
    it gives only to the laptop at its own name (localhost). So this is the
    laptop's page opened at its Wi-Fi address (or another computer's), and it
    stays off the relay by design: phones would see no laptop. It used to draw
    a code anyway, of the remote with no key in it, which a phone could scan
    and never join with. Now it says where to open the page instead, and draws
    no code.
  */
  const notLaptop = hasRelay && !!info && !info.displayKey;
  const localUrl = info ? `http://localhost:${info.port}/` : '';
  // Which address, and why that one: lib/phoneAddress.ts.
  const addresses = hasRelay && info ? phoneAddresses(info) : [];
  const host = addresses.find((a) => a.host === picked)?.host ?? addresses[0]?.host;
  const url = hasRelay && info
    ? `http://${host}:${info.port}/?remote=1${info.key ? `&key=${info.key}` : ''}`
    : `${window.location.origin}${at(SHOW_PATH)}`;

  const showCode = p.status.phone === 0 || moreOpen;
  // The plates on the stage, not the look's: a look sent to the back plate stands over a one-plate front.
  const plates = useDeskNow().hand?.layers ?? p.settings.layerCount;

  return (
    <div className="flex flex-col gap-1.5 text-[13px]" data-testid="phone-link">
      <p className="flex items-center gap-2 text-text-2" data-testid="phone-link-status">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ background: p.status.phone > 0 ? 'var(--color-ok)' : 'var(--color-faint)' }}
        />
        {p.status.phone === 0 ? 'No phone linked.' : `${p.status.phone} phone${p.status.phone === 1 ? '' : 's'} linked.`}
      </p>
      {accountShows.length > 0 && (
        <div className="flex flex-col gap-1" data-testid="account-shows">
          <span className="text-[12px] uppercase tracking-wider text-dim">Running shows on your account</span>
          {accountShows.map((show) => (
            <button
              key={show.id}
              type="button"
              onClick={() => joinAccountShow(show)}
              data-testid="account-show-join"
              data-cg-account-show={show.id}
              className="flex min-h-[34px] w-full items-center justify-between gap-2 rounded-md border border-border-strong bg-elevated px-2.5 py-1.5 text-left text-[12px] font-medium text-text hover:bg-hover"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                <span className="truncate">{show.name}</span>
              </span>
              <span className="shrink-0 text-[12px] font-medium text-accent-text">Join</span>
            </button>
          ))}
        </div>
      )}
      {info === undefined ? (
        <p className="text-dim">Looking for the show server…</p>
      ) : notLaptop ? (
        <p className="leading-relaxed text-dim" data-testid="phone-link-local">
          The show server is running, but this page was opened at its Wi-Fi address, so it cannot link phones. On the laptop running the show, open <span className="font-mono text-[12px] text-text-2">{localUrl}</span> instead.
        </p>
      ) : (
        <>
          {p.status.phone > 0 && (
            <Button
              height={32}
              onClick={() => setMoreOpen(v => !v)}
              testId="phone-link-more"
            >
              {moreOpen ? 'Put the code away' : 'Link another'}
            </Button>
          )}
          {showCode && (
            <div className="flex items-start gap-3">
              <QrCodeImage text={url} maxPx={120} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {hasRelay ? (
                  <p className="text-[12px] leading-snug text-dim">Point a phone or an iPad on the same Wi-Fi, or plugged in by USB-C, at this, or open the address:</p>
                ) : (
                  <p className="text-[12px] leading-snug text-dim">
                    No show server behind this page, so the code opens the show on the phone itself. Open the show in the ChromaGlass Mac app to pair a phone remote.
                  </p>
                )}
                <code className="break-all rounded-md bg-elevated px-2 py-1 font-mono text-[12px] text-text-2" data-testid="phone-link-url">{url}</code>
                {addresses.length > 1 && (
                  <Segmented
                    value={host ?? ''}
                    options={addresses.map((a) => [a.host, a.label] as const)}
                    onChange={setPicked}
                    height={28}
                    fill
                    testId="phone-link-address"
                  />
                )}
                <Button
                  height={28}
                  onClick={() => { void navigator.clipboard?.writeText(url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1400); }); }}
                  testId="phone-link-copy"
                >
                  {copied ? 'Copied' : 'Copy the address'}
                </Button>
              </div>
            </div>
          )}
          {hasRelay && info && (
            <GuestsControls origin={`http://${guestAddress(info)}:${info.port}`} plates={plates} className="mt-2 border-t border-border pt-3" />
          )}
          <GadgetsPanel className="mt-2 border-t border-border pt-3" />
        </>
      )}
    </div>
  );
}, (a, b) => a.p.status.phone === b.p.status.phone && a.p.settings.layerCount === b.p.settings.layerCount);

// ── Which body ───────────────────────────────────────────────────────

export function PanelBody({ id, p, narrow = false }: { id: string; p: DeskProps; narrow?: boolean }): ReactNode {
  switch (id) {
    case 'cues': return <CuesBody p={p} />;
    case 'rides': return <RidesBody p={p} narrow={narrow} />;
    case 'recipe': return <RecipeBody p={p} />;
    case 'bottles': return <BottlesBody p={p} />;
    case 'dyes': return <DyesBody p={p} />;
    case 'tools': return <ToolsBody p={p} />;
    case 'phone': return <PhoneBody p={p} />;
    case 'live': return <LiveShowPanel />;
    case 'ready': return <ReadyPanel />;
    // Cartridges share the Add-ons panel for now: both are what other makers bring, and a panel of their own needs its line in the layout check (34a-10h).
    case 'addons': return (
      <div className="flex min-w-0 flex-col gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-dim">Cartridges</div>
        <CartridgesPanel />
        <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-dim">Add-ons</div>
        <AddonsPanel />
      </div>
    );
    case 'score': return p.score ? <SongScore {...p.score} onOpenSound={p.onSound} /> : null;
    case 'songs': return p.screens.songs;
    case 'sequences': return p.screens.sequences;
  }
  const spec = PANEL_BY_ID.get(id);
  if (!spec) return null;
  if (spec.kind === 'mixer') return <MixerBody p={p} />;
  if (spec.kind === 'knobs') return <KnobsBody id={id} p={p} />;
  return <SectionBody id={id} p={p} />;
}

/** The faint line in a panel's header: what it rides, or what it is on. */
export function panelMeta(id: string, p: DeskProps): string | null {
  const ccs = (keys: (keyof VisualizerSettings)[]) => {
    const n = keys.map(k => p.ccFor(k)).filter((c): c is number => c != null).sort((a, b) => a - b);
    if (n.length === 0) return null;
    return n.length === 1 ? `CC${n[0]}` : `CC${n[0]}–${n[n.length - 1]}`;
  };
  switch (id) {
    case 'cues': return `${p.cues.length}`;
    case 'rides': return ccs(p.rideKeys);
    case 'recipe': return ccs(p.recipeKeys);
    case 'bottles': return [...p.dyeBottles, ...p.behaviourBottles].find(l => l.id === p.bottleId)?.name.toLowerCase() ?? null;
    case 'dyes': return p.paletteLock === null ? 'auto' : null;
    case 'tools': return `layer ${p.layer + 1}`;
    case 'phone': return p.status.phone === 0 ? 'not linked' : `${p.status.phone} linked`;
    case 'score': return p.score?.songName ?? null;
  }
  const spec = PANEL_BY_ID.get(id);
  if (spec?.kind === 'knobs') return ccs(SECTION_KEYS.get(id) ?? []);
  if (spec?.category === 'stage') return 'stage';
  return null;
}

function MenuItem({ children, onClick, disabled, testId }: { children: ReactNode; onClick: () => void; disabled?: boolean; testId?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="block w-full truncate rounded-sm px-2 py-1.5 text-left text-[13px] text-text-2 hover:bg-hover disabled:opacity-65"
      data-testid={testId}
    >
      {children}
    </button>
  );
}
