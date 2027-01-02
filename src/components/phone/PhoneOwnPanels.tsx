import { useState, type ReactNode } from 'react';
import { ImagePlus, Palette, SlidersHorizontal, Video } from 'lucide-react';
import type { GoOn, LiquidType, VisualizerSettings } from '../../types';
import { GoOnPicker, GoStatus, useGoLabel, useHold } from '../GoOnMusic';
import { useGoWaiting } from '../../lib/goWait';
import { HandFade } from '../HandFade';
import { useHandFadeOn } from '../../lib/handFadeStore';
import type { MixTakes } from '../../lib/mixFade';
import { PIN_RANGE } from '../../lib/deskPins';
import { PANEL_BY_ID } from '../../lib/deskLayout';
import { readSetting } from '../../lib/readout';
import { settingDisabledReason } from '../../lib/settingGate';
import { FADE_CHOICES } from '../../lib/lookFade';
import { TOOL_AMOUNT, TOOL_AMOUNT_MEANS } from '../../lib/toolAmount';
import { bottleSwatch, isClearLiquid, isNatural } from '../../lib/liquidColour';
import { DESK_TOOLS } from '../desk/tools';
import { PickList } from '../desk/PickList';
import type { Cue, SetAction, SetItemAction } from '../desk/deskProps';
import { MixerPanel } from '../MixerPanel';
import { SongScore, type SongScoreProps } from '../SongScore';
import { VideoShelf, type VideoShelfProps } from '../VideoShelf';
import { PicturePaletteButton } from '../PicturePaletteButton';
import { LIT, Segmented, Slider, Toggle } from '../ui';
import { Bottle, LiveBottle } from '../ui/Playful';
import { LookChip } from '../ui/LookChip';
import { TipPad } from '../ui/TipPad';
import { ToolGlyph } from '../ui/ToolGlyph';
import { SectionLabel } from './PhoneUi';

/**
 * Touch-sized in-place bodies for the desk's own panels inside More › Tabs (PLAN 8-tabs-b).
 *
 * Until now each desk-own panel (bottles, dyes, tools, cues, rides, recipe, score, mixer)
 * drew only a button that opened the phone's own sheet for it. Drawing them directly in the
 * tab card lets a synced desk tab read and play as a whole tab on a phone, while sharing the
 * same libs and components as the desk (PickList, MixerPanel, SongScore, LookChip, TipPad,
 * VideoShelf, Bottle/LiveBottle). All numeric controls on the phone are sliders.
 */

export interface PhoneOwnDeskData {
  // Cues
  cues: Cue[];
  setName: string;
  savedSets: string[];
  onAddToSet: () => void;
  onSetAction: (a: SetAction, name?: string) => void;
  onItemAction: (id: string, a: SetItemAction) => void;
  songNow: string | null;
  liveId: string | null;
  nextId: string | null;
  onCue: (id: string) => void;
  onCueNow: (id: string) => void;
  onGo: () => void;
  goOn: GoOn;
  onGoOn: (m: GoOn) => void;
  onGoBar: () => void;
  onBack?: () => void;
  canBack?: boolean;
  fade: number;
  onFade: (s: number) => void;
  cuedLook: { id: string; name: string } | null;
  liveLookId: string | null;
  savedLooks: { id: string; name: string; swatch: string; description?: string }[];
  onCueSaved: (id: string) => void;
  onSendSaved: (id: string) => void;
  onAddSavedToSet: (id: string) => void;

  // Rides & Recipe
  rideKeys: (keyof VisualizerSettings)[];
  onRideKeys: (keys: (keyof VisualizerSettings)[]) => void;
  recipeKeys: (keyof VisualizerSettings)[];
  onRecipeKeys: (keys: (keyof VisualizerSettings)[]) => void;
  ccFor: (key: keyof VisualizerSettings) => number | null;
  lookValueOf?: (key: keyof VisualizerSettings) => number | undefined;
  blackout: boolean;
  midiName: string | null;
}

/** Live props PhoneStage already receives, handed through so PhoneTabs never re-creates on fader ticks. */
export interface PhoneOwnHost {
  liquids: LiquidType[];
  selectedLiquidId: string;
  dyeRoom?: () => number;
  onLiquid: (id: string) => void;
  dyeColors: readonly string[];
  onDyeColor: (hex: string) => void;
  palettes: { name: string; colours: string[] }[];
  paletteLock: number | null;
  onPalette: (index: number | null) => void;
  onPicturePalette?: (file: File) => Promise<string | null>;
  onImageDye: () => void;
  onVideoDye: () => void;
  video?: VideoShelfProps;
  tool: string;
  onTool: (t: string) => void;
  amount: number;
  onAmount: (v: number) => void;
  evolving: boolean;
  onEvolve: (on: boolean) => void;
  onDrain: () => void;
  onLucky: () => void;
  score?: SongScoreProps;
  mixer: {
    settings: VisualizerSettings;
    onSetting: (patch: Partial<VisualizerSettings>) => void;
    hasFilm: boolean;
    hasMark: boolean;
    takes?: MixTakes;
    backLook?: string | null;
  };
}

const FADE_OPTIONS = FADE_CHOICES.map(s => [String(s), s === 0 ? 'Cut' : `${s}s`] as const);

function setStripControl(
  onSetting: (patch: Partial<VisualizerSettings>) => void,
  onEvolve: (on: boolean) => void,
  evolving: boolean,
  key: keyof VisualizerSettings,
  v: number,
) {
  onSetting({ [key]: v } as Partial<VisualizerSettings>);
  if (key === 'automateRate') {
    if (v > 0.005 && !evolving) onEvolve(true);
    else if (v <= 0.005 && evolving) onEvolve(false);
  }
}

function MenuRow({ onClick, testId, children }: { onClick: () => void; testId?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="flex min-h-[44px] w-full items-center rounded-md px-3 text-left text-[14px] text-text-2 active:bg-active"
    >
      {children}
    </button>
  );
}

function PhoneBottlesPanel({ host }: { host: PhoneOwnHost }) {
  const liquid = host.liquids.find(l => l.id === host.selectedLiquidId);
  return (
    <div className="flex flex-col gap-1" data-testid="phone-tab-bottles">
      {([
        ['Dye', host.liquids.filter(l => !l.behaviour)],
        ['Changes the plate', host.liquids.filter(l => l.behaviour)],
      ] as const).map(([label, group]) => group.length === 0 ? null : (
        <div key={label}>
          <SectionLabel>{label}</SectionLabel>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={label}>
            {group.map(l => {
              const on = l.id === host.selectedLiquidId;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => host.onLiquid(l.id)}
                  role="radio"
                  aria-checked={on}
                  data-testid={`phone-tab-bottle-${l.id}`}
                  className={`flex h-12 items-center gap-2.5 rounded-lg border px-3 text-left text-[14px] ${on ? LIT : 'border-border bg-bg text-text-2 active:bg-active'}`}
                >
                  {on
                    ? <LiveBottle colour={bottleSwatch(l).backgroundColor} read={host.dyeRoom} height={24} />
                    : <Bottle colour={bottleSwatch(l).backgroundColor} level={1} height={24} />}
                  <span className="line-clamp-2 text-left leading-tight">{l.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {liquid?.description && <p className="mt-2 text-[13px] leading-snug text-muted">{liquid.description}</p>}
    </div>
  );
}

function PhoneDyesPanel({ host }: { host: PhoneOwnHost }) {
  const liquid = host.liquids.find(l => l.id === host.selectedLiquidId);
  const natural = isNatural(liquid);
  return (
    <div className="flex flex-col gap-2" data-testid="phone-tab-dyes">
      {liquid?.own && (
        <button
          type="button"
          onClick={() => host.onDyeColor(liquid.own!)}
          role="radio"
          aria-checked={natural}
          data-testid="phone-tab-dye-natural"
          className={`flex h-12 w-full items-center gap-2.5 rounded-lg border px-3 text-left text-[14px] ${natural ? 'border-white text-text' : 'border-border bg-bg text-text-2 active:bg-active'}`}
        >
          <span
            className="h-5 w-5 shrink-0 rounded-full border-2 border-dashed border-white/40"
            style={isClearLiquid(liquid) ? { backgroundColor: 'transparent' } : { backgroundColor: liquid.own }}
          />
          Natural · {isClearLiquid(liquid) ? 'clear, no dye' : 'its own colour, no dye'}
        </button>
      )}
      <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Dye colour">
        {host.dyeColors.map(hex => {
          const on = !natural && liquid?.color.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => host.onDyeColor(hex)}
              aria-label={`Colour ${hex}`}
              role="radio"
              aria-checked={on}
              className={`aspect-square min-h-[44px] rounded-full border-2 ${on ? 'border-white' : 'border-white/15'}`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
      <SectionLabel>Palette</SectionLabel>
      <div className="-mx-3 flex gap-1.5 overflow-x-auto cg-scroll px-3 pb-1" role="radiogroup" aria-label="Palette">
        <button
          type="button"
          onClick={() => host.onPalette(null)}
          role="radio"
          aria-checked={host.paletteLock == null}
          className={`h-12 shrink-0 rounded-lg border px-4 text-[13px] ${host.paletteLock == null ? LIT : 'border-border bg-bg text-text-2 active:bg-active'}`}
        >
          Auto
        </button>
        {host.palettes.map((pal, i) => (
          <button
            key={pal.name}
            type="button"
            onClick={() => host.onPalette(i)}
            role="radio"
            aria-checked={host.paletteLock === i}
            className={`flex h-12 shrink-0 items-center gap-2 rounded-lg border px-3 text-[13px] ${host.paletteLock === i ? LIT : 'border-border bg-bg text-text-2 active:bg-active'}`}
          >
            <span className="flex">
              {pal.colours.slice(0, 4).map((c, j) => <span key={j} className="-ml-1 h-4 w-4 rounded-full border border-black/40 first:ml-0" style={{ backgroundColor: c }} />)}
            </span>
            <span className="whitespace-nowrap">{pal.name}</span>
          </button>
        ))}
      </div>
      {host.onPicturePalette && (
        <PicturePaletteButton
          onFile={host.onPicturePalette}
          className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-bg text-[14px] text-text-2 active:bg-active disabled:opacity-60"
          testId="phone-tab-picture-palette"
        >
          <Palette size={18} /> Palette from a picture or video
        </PicturePaletteButton>
      )}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={host.onImageDye}
          className="flex h-12 items-center justify-center gap-2 rounded-lg border border-border bg-bg text-[14px] text-text-2 active:bg-active"
          data-testid="phone-tab-image-dye"
        >
          <ImagePlus size={18} /> Photo
        </button>
        <button
          type="button"
          onClick={host.onVideoDye}
          className="flex h-12 items-center justify-center gap-2 rounded-lg border border-border bg-bg text-[14px] text-text-2 active:bg-active"
          data-testid="phone-tab-video-dye"
        >
          <Video size={18} /> Video
        </button>
      </div>
      {host.video?.name && (
        <div className="mt-1">
          <div className="mb-1.5 text-[12px] uppercase tracking-wider text-dim">Video in</div>
          <VideoShelf
            {...host.video}
            size="phone"
            prefix="phone-tab-"
            mixOrder={host.mixer.settings.mixOrder}
            filmRing={host.mixer.settings.filmRing}
            onPlace={host.mixer.onSetting}
          />
        </div>
      )}
    </div>
  );
}

function PhoneToolsPanel({ host }: { host: PhoneOwnHost }) {
  const means = TOOL_AMOUNT_MEANS[host.tool as keyof typeof TOOL_AMOUNT_MEANS];
  return (
    <div className="flex flex-col gap-3" data-testid="phone-tab-tools">
      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Tools">
        {DESK_TOOLS.map(([id, label]) => {
          const on = host.tool === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => host.onTool(id)}
              role="radio"
              aria-checked={on}
              data-testid={`phone-tab-tool-${id}`}
              className={`flex h-12 items-center justify-center gap-1.5 rounded-lg border px-2 text-[13px] font-medium ${
                on ? LIT : 'border-border bg-bg text-text-2 active:bg-active'
              }`}
            >
              <ToolGlyph id={id} size={18} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
      <div>
        <Slider
          label="Amount"
          value={host.amount}
          min={TOOL_AMOUNT.min}
          max={TOOL_AMOUNT.max}
          step={TOOL_AMOUNT.step}
          display={`${host.amount.toFixed(1)}×`}
          onChange={host.onAmount}
          touch
          testId="phone-tab-tool-amount"
        />
        {means && <p className="-mt-3 text-[12px] leading-snug text-dim">{means}</p>}
      </div>
      <div className="flex items-center gap-3">
        <TipPad settings={host.mixer.settings} onSetting={host.mixer.onSetting} size={96} testId="phone-tab-tip-pad" />
        <p className="min-w-0 text-[13px] leading-snug text-muted">
          Drag the dot to tip the dish; let go and it sloshes back.
        </p>
      </div>
    </div>
  );
}

function PhoneCuesPanel({ own }: { own: PhoneOwnDeskData }) {
  // Back stays live while a look waits for the music: it is what calls the wait off (lib/goWait.ts).
  const inHand = useHandFadeOn();
  const goWaiting = useGoWaiting() || inHand;
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [setMenu, setSetMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const itemAct = (a: SetItemAction) => { if (menuFor) own.onItemAction(menuFor, a); setMenuFor(null); };
  const setAct = (a: SetAction, name?: string) => { own.onSetAction(a, name); setSetMenu(false); };
  const next = own.cues.find(c => c.id === own.nextId)
    ?? (own.cuedLook ? { id: own.cuedLook.id, name: own.cuedLook.name } : null);

  return (
    <div className="flex flex-col gap-2" data-testid="phone-tab-cues">
      <div className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-text">{own.setName}</span>
        <span className="shrink-0 font-mono text-[12px] text-faint">{own.cues.length} {own.cues.length === 1 ? 'item' : 'items'}</span>
        {own.cues.length > 0 && (
          <button
            type="button"
            onClick={() => setEditing(v => !v)}
            aria-pressed={editing}
            data-testid="phone-tab-set-edit"
            className={`inline-flex h-11 shrink-0 items-center rounded-lg border px-3 text-[13px] font-medium ${editing ? LIT : 'border-border-strong bg-bg text-text-2 active:bg-active'}`}
          >
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={own.onAddToSet}
          data-testid="phone-tab-set-add"
          className="h-12 flex-1 rounded-lg border border-border-strong bg-bg text-[14px] text-text-2 active:bg-active"
        >
          + Add
        </button>
        <button
          type="button"
          onClick={() => { setAct('save'); setSavedFlash(true); window.setTimeout(() => setSavedFlash(false), 1400); }}
          data-testid="phone-tab-set-save"
          className="h-12 flex-1 rounded-lg border border-border-strong bg-bg text-[14px] text-text-2 active:bg-active"
        >
          {savedFlash ? 'Saved' : 'Save set'}
        </button>
        <button
          type="button"
          onClick={() => setSetMenu(v => !v)}
          aria-expanded={setMenu}
          aria-label="Set list options"
          data-testid="phone-tab-set-menu"
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border text-[16px] ${setMenu ? LIT : 'border-border-strong bg-bg text-text-2 active:bg-active'}`}
        >
          ⋯
        </button>
      </div>

      {setMenu && (
        <div className="rounded-lg border border-border-strong bg-bg p-1" data-testid="phone-tab-set-menu-list">
          {own.savedSets.length > 0 && (
            <>
              <p className="px-3 pb-1 pt-1.5 text-[12px] uppercase tracking-wide text-faint">Open a saved set</p>
              {own.savedSets.map(n => (
                <div key={n} className="flex items-center">
                  <MenuRow onClick={() => setAct('open', n)}>{n}</MenuRow>
                  <button
                    type="button"
                    onClick={() => own.onSetAction('delete', n)}
                    aria-label={`Forget saved set ${n}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[16px] text-faint active:bg-active"
                  >
                    ×
                  </button>
                </div>
              ))}
              <div className="my-1 h-px bg-border" />
            </>
          )}
          <MenuRow onClick={() => setAct('new')}>New empty set</MenuRow>
          <MenuRow onClick={() => setAct('clear')}>Start from all looks</MenuRow>
          <MenuRow onClick={() => setAct('import')}>Import a set list…</MenuRow>
          <MenuRow onClick={() => setAct('export')}>Export this set</MenuRow>
          <MenuRow onClick={() => setAct('import-show')}>Restore from backup…</MenuRow>
          <MenuRow onClick={() => setAct('export-show')}>Back up everything</MenuRow>
          <MenuRow onClick={() => setAct('song-shows')}>Song shows…</MenuRow>
        </div>
      )}

      {own.cues.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] justify-items-center gap-x-1 gap-y-3 py-1" data-testid="phone-tab-cue-chips">
          {own.cues.map(c => {
            const state = c.id === own.liveId ? 'live' : c.id === own.nextId ? 'next' : 'idle';
            return (
              <div key={c.id} className="flex w-full min-w-0 flex-col items-center">
                <LookChip
                  lookId={c.lookId}
                  name={c.name}
                  swatch={c.swatch}
                  fadeItemId={c.id}
                  size={64}
                  labelled
                  state={state}
                  dim={c.missing}
                  onClick={() => own.onCue(c.id)}
                  onLongPress={() => setMenuFor(c.id)}
                  testId={`phone-tab-cue-${c.id}`}
                >
                  {c.kind === 'sequence' && <span aria-hidden className="pointer-events-none absolute -inset-[3px] rounded-full border border-dashed border-text-2" />}
                  {c.song && <span className="pointer-events-none absolute -bottom-1 -left-1 rounded-full bg-elevated px-1 text-[11px] leading-4 text-muted">♪</span>}
                  {editing && (
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); own.onItemAction(c.id, 'remove'); }}
                      aria-label={`Remove ${c.name} from the set`}
                      className="absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center rounded-full border border-border-strong bg-elevated text-[16px] text-text-2 active:bg-active"
                    >
                      ×
                    </button>
                  )}
                </LookChip>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="py-4 text-center text-[13px] text-muted">This set is empty. Tap + Add or start from all looks in ⋯.</p>
      )}

      {menuFor && (() => {
        const c = own.cues.find(x => x.id === menuFor);
        return (
          <div className="rounded-lg border border-border-strong bg-bg p-1" data-testid="phone-tab-cue-menu">
            <p className="truncate px-3 py-1 text-[12px] text-muted">{c?.name}</p>
            {own.songNow && <MenuRow onClick={() => itemAct('link-song')}>Goes up when “{own.songNow}” plays</MenuRow>}
            {c?.song && <MenuRow onClick={() => itemAct('unlink-song')}>Unlink from {c.song}</MenuRow>}
            <MenuRow onClick={() => itemAct('capture')}>Keep the controls as they are now</MenuRow>
            <MenuRow onClick={() => itemAct('keep-addons')} testId="phone-tab-cue-menu-addons">Keep the add-ons that are on now</MenuRow>
            <MenuRow onClick={() => itemAct('up')}>Move up</MenuRow>
            <MenuRow onClick={() => itemAct('down')}>Move down</MenuRow>
            <MenuRow onClick={() => itemAct('remove')}>Remove from the set</MenuRow>
            <MenuRow onClick={() => setMenuFor(null)}>Close</MenuRow>
          </div>
        );
      })()}

      {own.cues.length > 0 && <p className="text-[12px] text-faint">Long-press a look for its song, controls and order; Edit removes.</p>}

      {own.savedLooks.length > 0 && (
        <div className="border-t border-border pt-1.5">
          <button
            type="button"
            onClick={() => setSavedOpen(v => !v)}
            aria-expanded={savedOpen}
            className="flex min-h-[44px] w-full items-center justify-between rounded-md px-1 text-[13px] text-muted active:bg-active"
            data-testid="phone-tab-saved-toggle"
          >
            <span>Your saved looks</span>
            <span className="font-mono text-[12px] text-faint">{own.savedLooks.length} {savedOpen ? '▾' : '▸'}</span>
          </button>
          {savedOpen && (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] justify-items-center gap-x-1 gap-y-3 py-1">
              {own.savedLooks.map(l => {
                const state = l.id === own.liveLookId ? 'live' : l.id === own.cuedLook?.id ? 'next' : 'idle';
                return (
                  <div key={l.id} className="flex w-full min-w-0 flex-col items-center gap-1">
                    <LookChip
                      lookId={l.id}
                      name={l.name}
                      swatch={l.swatch}
                      fadeLookId={l.id}
                      size={64}
                      labelled
                      state={state}
                      onClick={() => own.onCueSaved(l.id)}
                      onLongPress={() => own.onSendSaved(l.id)}
                    />
                    <button
                      type="button"
                      onClick={() => own.onAddSavedToSet(l.id)}
                      aria-label={`Add ${l.name} to the set`}
                      className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-bg text-[16px] text-text-2 active:bg-active"
                    >
                      +
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-border pt-2">
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[12px] text-muted">Fade</span>
          <Segmented
            value={String(own.fade)}
            options={FADE_OPTIONS}
            onChange={v => own.onFade(Number(v))}
            height={48}
            fill
            testId="phone-tab-fade-segmented"
          />
        </div>
        <GoOnPicker value={own.goOn} onChange={own.onGoOn} height={48} testId="phone-tab-go-on-segmented" />
        <GoStatus testId="phone-tab-go-status" />
        <HandFade height={48} testId="phone-tab-hand-fade" />
        <div className="flex items-center gap-1.5">
          {own.onBack && (
            <button
              type="button"
              onClick={own.onBack}
              disabled={!own.canBack && !goWaiting}
              data-testid="phone-tab-back-button"
              className="h-12 shrink-0 rounded-lg border border-border-strong bg-bg px-4 text-[14px] text-text-2 active:bg-active disabled:opacity-60"
            >
              Back
            </button>
          )}
          <PhoneGo next={next} onGo={own.onGo} onGoBar={own.onGoBar} />
        </div>
      </div>
    </div>
  );
}

function PhoneStripPanel({
  id, host, own, keys, onKeys, tabPanels, testPrefix, actionLabel, onAction,
}: {
  id: 'rides' | 'recipe';
  host: PhoneOwnHost;
  own: PhoneOwnDeskData;
  keys: (keyof VisualizerSettings)[];
  onKeys: (keys: (keyof VisualizerSettings)[]) => void;
  tabPanels: readonly string[];
  testPrefix: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const ridesOut = id === 'recipe' && tabPanels.includes('rides');
  const held = id === 'recipe' && ridesOut
    ? new Set(own.rideKeys.map(String))
    : new Set<string>();
  const shownKeys = keys.filter(k => !held.has(String(k)));
  const heldLabels = keys.filter(k => held.has(String(k))).map(k => PIN_RANGE.get(String(k))?.label ?? String(k));
  const settings = host.mixer.settings;

  const toggleEvolve = (on: boolean) => {
    host.onEvolve(on);
    if (on && (settings.automateRate ?? 0) < 0.02) host.mixer.onSetting({ automateRate: 0.15 });
  };

  return (
    <div className="flex flex-col gap-2" data-testid={`phone-tab-${id}`}>
      {picking ? (
        <div className="max-h-[42dvh] overflow-y-auto">
          <PickList chosen={keys} onChange={onKeys} testId={`phone-tab-${id}-picker`} touch />
        </div>
      ) : (
        <div className="flex flex-col">
          {keys.length === 0 && (
            <p className="py-2 text-[13px] text-dim">Nothing on this strip. Choose picks what sits here.</p>
          )}
          {shownKeys.map(key => {
            const spec = PIN_RANGE.get(String(key));
            if (!spec) return null;
            const raw = settings[spec.key];
            const val = typeof raw === 'number' ? raw : spec.min;
            const disabled = !!settingDisabledReason(spec.key, settings, { backLook: !!host.mixer.backLook });
            return (
              <Slider
                key={String(key)}
                label={spec.label}
                value={val}
                min={spec.min}
                max={spec.max}
                step={spec.step}
                display={readSetting(spec.key, val, spec.min, spec.max)}
                cc={own.ccFor(spec.key)}
                resetTo={own.lookValueOf?.(spec.key)}
                disabled={disabled}
                muted={spec.key === 'dimmer' && own.blackout ? 'Blackout is on' : false}
                midiKey={`setting:${String(spec.key)}`}
                onChange={v => setStripControl(host.mixer.onSetting, host.onEvolve, host.evolving, spec.key, v)}
                touch
                testId={`${testPrefix}-${String(spec.key)}`}
              />
            );
          })}
          {heldLabels.length > 0 && (
            <p className="pt-1 text-[12px] leading-snug text-faint">
              {heldLabels.join(', ')} on {PANEL_BY_ID.get('rides')?.name ?? 'Rides'}
            </p>
          )}
          {!ridesOut && (
            <div className="mt-1 border-t border-border pt-1">
              <Toggle
                label="Evolve"
                on={host.evolving}
                onChange={toggleEvolve}
                testId={`phone-tab-${id}-evolve`}
              />
              <Toggle
                label="Keep it full"
                on={!!settings.keepFull}
                onChange={on => host.mixer.onSetting({ keepFull: on })}
                testId={`phone-tab-${id}-keepfull`}
              />
            </div>
          )}
          {id === 'rides' && own.midiName && (
            <p className="mt-1 text-[12px] text-faint">{own.midiName} · a CC on a fader moves it here too</p>
          )}
        </div>
      )}
      <div className="flex items-center gap-1.5 border-t border-border pt-2">
        <button
          type="button"
          aria-pressed={picking}
          onClick={() => setPicking(v => !v)}
          data-testid={`phone-tab-${id}-pick`}
          className={`inline-flex h-12 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[14px] ${picking ? LIT : 'border-border-strong bg-bg text-text-2 active:bg-active'}`}
        >
          <SlidersHorizontal size={16} /> {picking ? 'Done' : 'Choose'}
        </button>
        <button
          type="button"
          onClick={onAction}
          data-testid={`phone-tab-${id}-action`}
          className="h-12 flex-1 rounded-lg border border-border-strong bg-bg px-3 text-[14px] text-text-2 active:bg-active"
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}

export function renderPhoneOwnPanel(
  id: string,
  host: PhoneOwnHost,
  own: PhoneOwnDeskData | undefined,
  tabPanels: readonly string[],
): ReactNode | null {
  switch (id) {
    case 'bottles': return <PhoneBottlesPanel host={host} />;
    case 'dyes': return <PhoneDyesPanel host={host} />;
    case 'tools': return <PhoneToolsPanel host={host} />;
    case 'cues': return own ? <PhoneCuesPanel own={own} /> : null;
    case 'rides': return own ? (
      <PhoneStripPanel
        id="rides"
        host={host}
        own={own}
        keys={own.rideKeys}
        onKeys={own.onRideKeys}
        tabPanels={tabPanels}
        testPrefix="phone-tab-ride"
        actionLabel="Drain"
        onAction={host.onDrain}
      />
    ) : null;
    case 'recipe': return own ? (
      <PhoneStripPanel
        id="recipe"
        host={host}
        own={own}
        keys={own.recipeKeys}
        onKeys={own.onRecipeKeys}
        tabPanels={tabPanels}
        testPrefix="phone-tab-recipe"
        actionLabel="Randomise"
        onAction={host.onLucky}
      />
    ) : null;
    case 'score': return host.score
      ? <div data-testid="phone-tab-score"><SongScore {...host.score} touch /></div>
      : <p className="text-[13px] text-dim" data-testid="phone-tab-score">Play a song to see its score.</p>;
    case 'mixer': return (
      <MixerPanel
        settings={host.mixer.settings}
        onSetting={host.mixer.onSetting}
        hasFilm={host.mixer.hasFilm}
        hasMark={host.mixer.hasMark}
        onFade={host.mixer.takes?.onFade}
        fading={host.mixer.takes?.fading}
        backLook={host.mixer.backLook}
        touch
        testId="phone-tab-mixer"
      />
    );
    default: return null;
  }
}

/**
 * The phone's Go (PLAN 10-go): a tap is Go, as the room's Go On says; held,
 * it lands on the next bar whatever the setting, which is the one choice a
 * thumb wants mid-song without opening anything. While a look waits the
 * button says "Go now", and a tap sends it.
 */
function PhoneGo({ next, onGo, onGoBar }: { next: { name: string } | null | undefined; onGo: () => void; onGoBar: () => void }) {
  const label = useGoLabel(next);
  const inHand = useHandFadeOn();
  const goWaiting = useGoWaiting() || inHand;
  const hold = useHold(onGo, onGoBar);
  return (
    <button
      type="button"
      {...hold}
      disabled={!next && !goWaiting}
      title="Hold to land on the next bar"
      data-testid="phone-tab-go-button"
      className="h-12 min-w-0 flex-1 touch-manipulation select-none truncate rounded-lg bg-primary px-4 text-[14px] font-medium text-on-primary active:opacity-90 disabled:opacity-60"
    >
      {label}
    </button>
  );
}
