import { isValidElement, memo, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { StatusDot } from '../ui';
import { OnAirPill } from './OnAirPill';
import { GuestsKill } from '../GuestsControls';
import { TabStrip } from './TabStrip';
import type { TabEdit } from '../../hooks/useDeskLayout';
import { LOCKUP_URL, MARK_URL } from '../../brand';
import { AlphaBadge } from '../AlphaBadge';
import { CrashReportButton } from '../CrashReportButton';
import { PanelGuard } from '../PanelGuard';
import { useInputLost, inputLostWords } from '../../app/inputLostNow';
import { useEarViewStore } from '../../app/earNow';
import { useSoundNow, soundSourceShort, soundSourceWords } from '../../app/soundNow';
import { useEarView, type EarView } from '../../hooks/useEarView';
import type { AudioData } from '../../lib/audioData';
import { isDesktopApp } from '../../lib/platform';

/**
 * The bar across the top of both desks.
 *
 * One component rather than two copies because the status dots are the thing
 * you glance at when something has gone wrong — the projector dropped, the
 * controller was unplugged — and two copies drift. Design and Perform must
 * show the same truth in the same place.
 */


export interface DeskDots {
  sound?: boolean;
  video?: boolean;
  mic?: boolean;
  wall?: boolean;
  midi: boolean;
  phone?: boolean;
  /** The clock ("1:23") of whatever Record is making, or null. */
  rec?: string | null;
  /** What it is making, in the words the Record button uses ("Plate video + Take"). */
  recWhat?: string;
}

type DeskHeaderProps = {
  breadcrumb: ReactNode;
  /** The owner's tabs (lib/deskTabs.ts), the one up, and the editor's changes. */
  tabs: { id: string; name: string }[];
  tab: string;
  onTab: (id: string) => void;
  onTabEdit: (e: TabEdit) => void;
  onTabEditingChange?: (editing: boolean) => void;
  onAddPanel?: () => void;
  dots: DeskDots;
  midiName: string | null;
  /*
    Every dot opens the thing it reports on.

    A dot that says "Sound" and cannot be clicked is half a control. It is the
    one place on either desk where the state of an input is named, so it is
    where a hand goes when that input is the problem — and "which microphone
    is this?" has an answer the app already knows and a picker that was three
    clicks away through a menu that does not mention sound.
  */
  onSound?: () => void;
  onVideo?: () => void;
  onWall?: () => void;
  /**
   * Wall sends the preview: the plate is on Preview with a wall up, so the
   * desk is building on a copy the room does not see (PLAN.md 8b). Otherwise
   * it opens the projector, or brings it forward.
   */
  wallSends?: boolean;
  /** The controller panel. The dot is the only thing on either desk that names MIDI. */
  onMidi?: () => void;
  onPhone?: () => void;
  /** Open the Record panel (what Record makes, and what it made). */
  onRecord?: () => void;
  /** Open the Live Show panel when the "On air" pill is clicked. */
  onLiveShow?: () => void;
  onSearch: () => void;
  /** Before the dots: the desk's + Panel. */
  leading?: ReactNode;
  /** After the search chip: Blackout, the one action the header carries in every layout. */
  trailing?: ReactNode;
};

/** Quantize `AudioData.volume` (0..100) to 5% steps in 0..1 so a steady room skips re-renders. */
const soundLevelOf = (a: AudioData | null): number | undefined => {
  if (!a || !Number.isFinite(a.volume)) return undefined;
  return Math.round(Math.max(0, Math.min(100, a.volume)) / 5) * 0.05;
};

/** Leaf that subscribes to `earView` so audio ticks never re-render `DeskHeader`. */
function EarStatusDot({ view, ...props }: Omit<ComponentProps<typeof StatusDot>, 'level'> & { view: EarView }) {
  const level = useEarView(view, soundLevelOf);
  return <StatusDot {...props} level={level} />;
}

/** Sound pill that reads `earView` only while a source is active. */
function SoundStatusDot({ on, ...props }: Omit<ComponentProps<typeof StatusDot>, 'on' | 'level'> & { on: boolean }) {
  const view = useEarViewStore();
  if (!on || !view) return <StatusDot on={on} {...props} />;
  return <EarStatusDot view={view} on={on} {...props} />;
}

function deskHeaderEqual(a: DeskHeaderProps, b: DeskHeaderProps): boolean {
  for (const key of Object.keys(a) as (keyof DeskHeaderProps)[]) {
    if (key === 'trailing') continue;
    if (!Object.is(a[key], b[key])) return false;
  }
  for (const key of Object.keys(b) as (keyof DeskHeaderProps)[]) {
    if (key !== 'trailing' && !(key in a)) return false;
  }
  if (Object.is(a.trailing, b.trailing)) return true;
  if (!isValidElement(a.trailing) || !isValidElement(b.trailing)) return false;
  if (a.trailing.type !== b.trailing.type) return false;
  const ap = a.trailing.props as { pressed?: boolean; onClick?: unknown };
  const bp = b.trailing.props as { pressed?: boolean; onClick?: unknown };
  return ap.pressed === bp.pressed && ap.onClick === bp.onClick;
}

export const DeskHeader = memo(function DeskHeader({ breadcrumb, tabs, tab, onTab, onTabEdit, onTabEditingChange, onAddPanel, dots, midiName, onSound, onVideo, onWall, wallSends, onMidi, onPhone, onRecord, onLiveShow, onSearch, leading, trailing }: DeskHeaderProps) {
  /*
    Whether the status dots' words fit, measured rather than guessed.

    The mode switch is pinned to the header's centre, out of the flow, so it
    pushes nothing: the right-hand cluster runs underneath it once it is wider
    than the room to the right of the switch. How wide that is depends on the
    desk (Design adds Save and Send to wall), the controller's name and the
    window, so a breakpoint was always wrong somewhere: at 1400 the words came
    back and on Design, at about 1440, "Mic" was painted under "Songs"
    (reported, with a screenshot). The header measures instead: when the
    cluster would reach the switch, the words go and the dots stay; they come
    back when the cluster as it was with them fits again.
  */
  const headerRef = useRef<HTMLElement>(null);
  const inputLost = useInputLost();
  const soundNow = useSoundNow();
  const desktop = isDesktopApp();
  const soundShort = soundSourceShort(soundNow.source, desktop);
  const soundWords = soundSourceWords(soundNow, desktop);
  const leftRef = useRef<HTMLDivElement>(null);
  const switchRef = useRef<HTMLDivElement>(null);
  const clusterRef = useRef<HTMLDivElement>(null);
  /*
    And when even the words under the dots do not fit, the dots fold into one
    (PLAN.md 8h). At 1024 the cluster (+ Panel, six dots with their words
    under them, search and Blackout) measured 342 px against 337 of room
    right of the switch, so the Sound dot sat 5 px under it; any seventh thing
    (a controller with a long name, a phone linked while recording) ran it
    further under. Folded, one Status button stands for all of them: its dot
    is red while anything is recording, green while anything is connected,
    and it opens the dots as they were, each still opening what it reports on.

    Three levels, each measured rather than guessed: 0 the words beside the
    dots, 1 the words under them, 2 folded. The words go under at 12 px from
    the switch, as they always did; the dots fold only when the cluster
    actually reaches it, so a width where the words-under fit with a few
    pixels to spare (1280) keeps every dot in sight. A level comes back down
    only when the cluster as it was at the level below fits again, so it
    cannot flicker between two.
  */
  const [level, setLevel] = useState<0 | 1 | 2>(0);
  const [leftMax, setLeftMax] = useState<number | null>(null);
  /*
    What each level saves, measured at the moment it was taken: the width
    just before, less the width just after. Coming back down asks whether
    today's cluster plus that saving fits, not whether the cluster as it was
    then fits: what made it too wide (a Rec dot, a long controller name) may
    have gone since, and the header should unfold when it has.
  */
  const saved = useRef<[number, number, number]>([0, 0, 0]);
  const before = useRef<{ from: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const h = headerRef.current, lf = leftRef.current, sw = switchRef.current, c = clusterRef.current;
      if (!h || !sw || !c) return;
      const hr = h.getBoundingClientRect(), sr = sw.getBoundingClientRect(), cr = c.getBoundingClientRect();
      // Give the left group (brand + look crumb) all room up to the centred switch when pinned (>= 1024 px), instead of capping at 30%.
      const nextLeftMax = window.innerWidth < 1024 ? null : Math.max(220, Math.floor(sr.left - hr.left - 12));
      setLeftMax(prev => (prev === nextLeftMax ? prev : nextLeftMax));
      // How close the cluster may come to the switch at each level before the next.
      const margin = (l: number) => (l === 0 ? 12 : 0);
      if (before.current && before.current.from === level - 1) {
        saved.current[level] = Math.max(0, before.current.w - cr.width);
        before.current = null;
      }
      if (window.innerWidth < 1024) {
        // Below 1024 px the tab switch sits in the flex flow instead of pinned to
        // the middle, so measure whether all three groups fit across the header.
        const lw = lf?.getBoundingClientRect().width ?? 0;
        const swFull = Math.max(sr.width, sw.scrollWidth);
        const need = lw + swFull + cr.width + 48;
        if (level < 2 && need > hr.width) {
          before.current = { from: level, w: cr.width };
          setLevel((level + 1) as 1 | 2);
          return;
        }
        if (level > 0 && need + saved.current[level] + 4 < hr.width) setLevel((level - 1) as 0 | 1);
        return;
      }
      if (level < 2 && cr.left < sr.right + margin(level)) {
        before.current = { from: level, w: cr.width };
        setLevel((level + 1) as 1 | 2);
        return;
      }
      if (level > 0 && cr.width + saved.current[level] + 4 < hr.right - 16 - sr.right - margin(level - 1)) setLevel((level - 1) as 0 | 1);
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (headerRef.current) ro.observe(headerRef.current);
    if (switchRef.current) ro.observe(switchRef.current);
    if (clusterRef.current) ro.observe(clusterRef.current);
    return () => ro.disconnect();
  }, [level]);
  /*
    But folded, the dots are inside the Status button, so the cluster is the
    button's width whatever they are: a Rec dot going away when the take
    stops, or a long controller name giving way to a short one, changes
    nothing the observer sees, and the saving measured with them in it would
    hold the header folded until the window grew by a dot. So when the set of
    dots changes the header starts again from the words beside the dots and
    measures its way back up; this runs before paint, so where it still has to
    fold it folds without a frame shown unfolded. Recording is a dot or none,
    not its clock: the clock ticks every second and would re-measure with it.
  */
  const soundOn = !!(dots.sound ?? dots.mic);
  const soundKey = soundOn ? soundShort ?? '' : '';
  const dotSet = `${soundOn}|${soundKey}|${!!onWall}|${!!onPhone}|${!!dots.rec}|${midiName ?? ''}`;
  const lastSet = useRef(dotSet);
  const lastRec = useRef(!!dots.rec);
  const levelRef = useRef(level);
  levelRef.current = level;
  useLayoutEffect(() => {
    if (lastSet.current === dotSet) return;
    const onlyRecAdded = !lastRec.current && !!dots.rec
      && lastSet.current === `${soundOn}|${soundKey}|${!!onWall}|${!!onPhone}|false|${midiName ?? ''}`;
    lastSet.current = dotSet;
    lastRec.current = !!dots.rec;
    saved.current = [0, 0, 0];
    before.current = null;
    // Adding the Rec dot when already folded cannot unfold the header; keeping
    // the Status button mounted avoids a synthetic pointerover lifting its title.
    if (onlyRecAdded && levelRef.current === 2) return;
    setLevel(0);
  }, [dotSet]);
  const tight = level >= 1;
  const folded = level === 2;
  const [openDots, setOpenDots] = useState(false);
  const foldRef = useRef<HTMLDivElement>(null);
  // A list left open when the header unfolded must not come back by itself when it folds again.
  useEffect(() => { if (!folded) setOpenDots(false); }, [folded]);
  useEffect(() => {
    if (!folded || !openDots) return;
    const away = (e: PointerEvent) => { if (!foldRef.current?.contains(e.target as Node)) setOpenDots(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenDots(false); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', key); };
  }, [folded, openDots]);

  /** Every dot, beside one another in the bar or down the folded list. */
  const dotsAt = (t: boolean, inFold = false) => (
    <>
      {soundOn || inFold ? (
        <SoundStatusDot
          on={soundOn}
          label={soundOn ? (soundShort ? `Sound: ${soundShort}` : 'Sound') : inputLost ? 'Input lost' : 'No sound'} tight={t}
          onClick={onSound}
          title={soundOn
            ? (soundShort ? `Sound is coming in (${soundWords}) — click to choose the input` : 'Sound is coming in — click to choose the input')
            : inputLost ? inputLostWords(inputLost) : 'Nothing is listening. Click to pick a microphone, an interface or another source.'}
          testId="dot-sound"
        />
      ) : inputLost ? (
        <button
          type="button"
          onClick={onSound}
          disabled={!onSound}
          title={inputLostWords(inputLost)}
          data-testid="dot-sound"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-warn/60 bg-warn/15 px-2 text-[12px] font-semibold text-warn transition-colors hover:bg-warn/25"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
          <span data-testid="input-lost-chip">Input lost</span>
        </button>
      ) : (
        /*
          While the source is Silent, the labelled chip says sound is off and
          opens Sound on click (PLAN 55-4), drawn on StatusDot's warn attention
          pill so shape, glyph and tone match the folded list (PLAN 55-15b).
        */
        <StatusDot
          on={false}
          tone="attention"
          label="No sound · pick a source"
          labelTestId="no-sound-chip"
          tight={t}
          onClick={onSound}
          title="Nothing is listening. Click to pick a microphone, an interface or another source."
          testId="dot-sound"
        />
      )}
      <StatusDot
        on={!!dots.video}
        label="Video" tight={t}
        onClick={onVideo}
        title={dots.video ? 'A video is on the plate. Click for the Video panel.' : 'No video coming in. Click for the Video panel: a file, a camera or a window, shown on the plate, as the lamp, on the LED ring, or poured.'}
        testId="dot-video"
      />
      {onWall && (
        <StatusDot
          on={!!dots.wall}
          label="Wall" tight={t}
          onClick={onWall}
          title={wallSends
            ? 'The wall is showing its own look while you preview. Click (or ⌘⏎) to send the preview to the wall.'
            : dots.wall ? 'On a wall — click to bring the projector window forward' : 'Not on a wall. Click to open the projector window.'}
          testId="dot-wall"
        />
      )}
      <StatusDot
        on={dots.midi}
        label={midiName ?? 'MIDI'} short="MIDI" tight={t}
        onClick={onMidi}
        title={dots.midi ? `${midiName ?? 'MIDI'} — open the controller panel` : 'No controller. Click to set one up.'}
        testId="dot-midi"
      />
      {onPhone && (
        <StatusDot
          on={!!dots.phone}
          label="Phone" tight={t}
          onClick={onPhone}
          title={dots.phone ? 'A phone is driving the show — click to read what it can do' : 'No phone. Click to see how to connect one.'}
          testId="dot-phone"
        />
      )}
      {/*
        One dot for everything Record is making, with the clock. It used to be
        two: Rec for the video, and a Perf dot that was always there, off or on.
        It appears only while recording, so the header folds for it (npm run
        layout) as it did for the video's.
      */}
      {dots.rec && (
        <StatusDot
          on
          tone="live"
          label={dots.recWhat ? `Rec · ${dots.recWhat} ${dots.rec}` : `Rec ${dots.rec}`}
          short={dots.recWhat ? `${dots.recWhat} ${dots.rec}` : 'Rec'}
          tight={t}
          onClick={onRecord}
          title={`Recording ${dots.recWhat ?? 'Plate video'} (${dots.rec}). Click for the Record panel, or press R to stop.`}
          testId="dot-rec"
        />
      )}
    </>
  );
  const recording = !!dots.rec;
  const connected = [dots.sound ?? dots.mic, dots.video, dots.wall, dots.midi, dots.phone].filter(Boolean).length;

  return (
    /*
      Three columns, not `justify-between`.

      The mode switch has to sit in the same place in every mode, and with
      `justify-between` it did not: Design carries Save and Send to wall on the
      right and Perform carries nothing, so the middle group slid sideways by
      the width of two buttons the moment you switched — the one control whose
      whole job is to be in the same place every time was the one that moved
      when you used it.

      `minmax(0, 1fr)` on both sides rather than `1fr`: a plain fraction will
      not shrink below its content, so a long look name would have pushed the
      centre off true again. The sides can now give way, and the breadcrumb
      truncates instead.
    */
    <header ref={headerRef} className="relative col-[1/-1] flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-border px-3 py-1.5 md:h-12 md:flex-nowrap md:py-0 lg:gap-4 lg:px-4">
      <div
        ref={leftRef}
        className="flex min-w-0 flex-1 basis-full items-center gap-2 text-[13px] font-medium md:basis-auto md:max-w-[30%] md:flex-initial lg:max-w-[38%]"
        style={leftMax != null ? { maxWidth: leftMax } : undefined}
      >
        {/*
          The name where there is room for it, the mark alone where there is
          not. Below 1400 this side gives room to the breadcrumb so the active
          look name never truncates to a single letter at 1280.
        */}
        <img src={LOCKUP_URL} alt="ChromaGlass" className="hidden h-7 w-auto shrink-0 min-[1400px]:block" draggable={false} />
        <img src={MARK_URL} alt="ChromaGlass" className="h-7 w-7 shrink-0 min-[1400px]:hidden" draggable={false} />
        <AlphaBadge />
        <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
        {breadcrumb}
      </div>
      {/*
        Out of the flow, so it is centred on the *header* rather than on
        whatever happens to be either side of it. Three columns did pin it, but
        only by letting the sides give way — and at 1440 the right-hand cluster
        needs more room than half of what is left, so Design's status dots were
        clipped. Taking the switch out of the flow centres it exactly and leaves
        the sides their natural width.
      */}
      {/*
        Centred out of the flow only while there is room for it.

        Taking the switch out of the flow centres it exactly, and at 1440 that
        is right. But out of the flow it also stops pushing anything, so as the
        window narrows the right-hand cluster slides straight underneath it —
        measured at 1024, a laptop width: the switch was painted on top of the
        Mic, Wall and MIDI dots. Those dots became clickable recently, so
        reaching for Mic there did not merely miss, it switched the desk to
        Design.

        Putting it back into the flow below a width fixes the overlap and
        brings back the thing taking it out of the flow was for: in the flow
        its position depends on the two sides, so switching Perform to Design
        — which adds Save and Send to wall on the right — slides it sideways,
        and the one control whose job is to be in the same place every time
        moves when you use it. Measured at 1280 it was still overlapping
        anyway, because 1280 is not where it stops fitting.

        So it stays pinned, and the *labels* on the status dots make room
        instead: they move under their dots, small (see `StatusDot`). They
        used to go altogether, and a row of unlabelled dots was reported as
        impossible to read.
      */}
      <div className="min-w-0 max-w-full shrink lg:pointer-events-none lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2">
        <div ref={switchRef} className="lg:pointer-events-auto">
          {/*
            The owner's tabs, each a set of panels (lib/deskTabs.ts), and the
            pencil that edits them. Sequence and Sound were screens of their
            own here; they are panels now (Songs, Sequences; Music & Drone is the top of Sound),
            on Sequence and Setup as they ship.
          */}
          <TabStrip tabs={tabs} tab={tab} onTab={onTab} onEdit={onTabEdit} onAddPanel={onAddPanel} onEditingChange={onTabEditingChange} />
        </div>
      </div>
      <div ref={clusterRef} className={`ml-auto flex shrink-0 items-center whitespace-nowrap md:ml-0 ${tight ? (soundOn ? 'gap-1.5' : 'gap-1') : 'gap-3'}`} data-testid="header-cluster" data-fold={level}>
        {leading}
        {folded ? (
          <div ref={foldRef} className="relative">
            <button
              onClick={() => setOpenDots(v => !v)}
              className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-[12px] text-text-2 transition-colors hover:bg-hover"
              title={`${connected} connected${recording ? ', recording' : ''}. Click for each one.`}
              aria-expanded={openDots}
              data-testid="dot-fold"
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: recording ? 'var(--color-live)' : connected > 0 ? 'var(--color-ok)' : 'var(--color-knob-off)' }}
              />
              Status
            </button>
            {openDots && (
              <div
                className="absolute right-0 top-full z-40 mt-1 flex flex-col items-start gap-1 rounded-md border border-border-strong bg-elevated p-2 shadow-lg"
                data-testid="dot-fold-list"
              >
                {dotsAt(false, true)}
              </div>
            )}
          </div>
        ) : dotsAt(tight)}
        <GuestsKill />
        <OnAirPill onOpen={onLiveShow} />
        <button
          onClick={onSearch}
          title="Search every setting, look and action (⌘K)"
          aria-label="Search"
          aria-keyshortcuts="Meta+K"
          className={`${soundOn ? 'ml-1' : ''} inline-flex h-8 items-center gap-2 rounded-md border border-border-strong ${tight || !soundOn ? 'px-2' : 'px-3'} text-[13px] text-muted transition-colors hover:bg-hover hover:text-text`}
          data-testid="search-chip"
        >
          {/*
            The word goes before the dots do.

            At 1024 the right-hand cluster was still about twenty pixels too
            wide and the leftmost thing in it — the Mic dot — sat under the
            centred switch. "Search" is the most expendable word in the header:
            the magnifier says what the button is, and ⌘K, the one convention
            every app this sits beside already uses, is in its hover title
            with every other shortcut (PLAN 35a). While the No sound chip is
            up, the word waits until 2xl so the header keeps its dots unfolded
            at 1440.
          */}
          <SearchIcon size={13} aria-hidden />
          <span className={soundOn ? 'hidden xl:inline' : 'hidden 2xl:inline'}>Search</span>
        </button>
        <PanelGuard name="The crash report">
          <CrashReportButton />
        </PanelGuard>
        {trailing}
      </div>
    </header>
  );
}, deskHeaderEqual);
