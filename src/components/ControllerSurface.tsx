import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useEscape } from '../hooks/useEscape';
import { X, Printer, Eraser, Search } from 'lucide-react';
import { ACTION_LABELS, LEARNABLE_SETTINGS, RIG_MIDI_LABELS, RIG_MIDI_PARAMS, type MidiAction, type MidiTarget } from '../lib/midi';
import { useMidiLastEvent, type MidiController } from '../hooks/useMidi';
import { PALETTE } from '../constants';
import { DEFAULT_LIQUID_TYPES } from '../types';
import { ACTIVE_AMOUNT_TOOLS, AMOUNT_TOOL_LABELS, PAD_TOOL_LABELS } from '../lib/padTarget';

const liquidName = (id: string): string => DEFAULT_LIQUID_TYPES.find(l => l.id === id)?.name ?? id;
import { controlKey, type ControllerSurface as Surface, type SurfaceControl } from '../lib/controllerSurface';
import { livePresetId } from '../presets';

/**
 * The controller, drawn.
 *
 * Two jobs in one picture. Making the map: touch a knob and the picture
 * selects it, pick what it should do from the list, done — no CC numbers, no
 * guessing which fader is which. Playing the show: the same picture with every
 * control labelled is the cheat sheet, and it lights up as you play, so a
 * glance tells you what your hands are on. Save it as a PNG for the phone or
 * to tape to the desk.
 */
interface Props {
  midi: MidiController;
  presets: { id: string; name: string }[];
  surface: Surface;
  onClose: () => void;
}

const KIND_COLOUR: Record<MidiTarget['kind'], string> = {
  setting: '#38bdf8',
  action: '#fbbf24',
  preset: '#a78bfa',
  setlist: '#34d399',
  dye: '#ffffff',
  voices: '#f472b6',
  pad: '#fb7185',
  hand: '#e2e8f0',
  toolAmount: '#38bdf8',
  padLayout: '#fbbf24',
  addon: '#c084fc',
  rig: '#f59e0b',
};

/**
 * A handful of names are longer than any button on a panel, and shrinking the
 * type until they fit makes a cheat sheet you have to lean into. These are the
 * short forms, used only when the full name will not fit at a readable size;
 * the list beside the picture always says the full thing.
 */
const SHORT: Partial<Record<string, string>> = {
  'automate-toggle': 'Evolve', 'overlays-toggle': 'Clean',
  'seq-play-pause': 'Seq Play', 'seq-prev': 'Seq Prev', 'seq-next': 'Seq Next', 'seq-stop': 'Seq Stop',
  backgroundLoop: 'Bg Loop', macroSync: 'Macro Sync',
};

function shortForm(t: MidiTarget): string | undefined {
  if (t.kind === 'action') return SHORT[t.action];
  if (t.kind === 'setting') return SHORT[String(t.key)];
  return undefined;
}

/** A label short enough to read inside a pad. */
function shortLabel(t: MidiTarget, presetName: (id: string) => string | undefined): string {
  switch (t.kind) {
    case 'setting': return LEARNABLE_SETTINGS.find(s => s.key === t.key)?.label ?? String(t.key);
    case 'action': return ACTION_LABELS[t.action];
    case 'preset': return presetName(t.presetId) ?? t.presetId;
    case 'setlist': return `Set #${t.index + 1}`;
    case 'dye': return PALETTE[t.paletteIndex]?.name ?? `Dye ${t.paletteIndex + 1}`;
    case 'voices': return 'Voices';
    // A pad is a tool (and a colour, which it is drawn in); its row says the liquid.
    case 'pad': return t.tool ? PAD_TOOL_LABELS[t.tool] : (t.liquid ? liquidName(t.liquid) : 'Hand');
    case 'hand': return t.tool ? PAD_TOOL_LABELS[t.tool] : liquidName(t.liquid ?? '');
    case 'toolAmount': return `${AMOUNT_TOOL_LABELS[t.tool]} Size`;
    case 'padLayout': return t.step > 0 ? 'Layout ▶' : '◀ Layout';
    case 'addon': return t.dial;
    case 'rig': return RIG_MIDI_LABELS[t.param];
  }
}

function colourOf(t: MidiTarget): string {
  if (t.kind === 'pad' && t.dye !== undefined) return PALETTE[t.dye]?.hex ?? KIND_COLOUR.pad;
  return t.kind === 'dye' ? (PALETTE[t.paletteIndex]?.hex ?? '#ffffff') : KIND_COLOUR[t.kind];
}

/**
 * Type is measured, not estimated: a canvas with the same font stack gives the
 * true width of a label, so "Cyberpunk" and "Bass Drop" are known to be wider
 * than nine characters of average type before either is drawn. Widths at one
 * unit of type scale exactly, so each string is measured once.
 */
const RULER: SVGTextElement | null = (() => {
  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none');
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('font-family', 'ui-sans-serif, system-ui, sans-serif');
    text.setAttribute('font-size', '100');
    svg.appendChild(text);
    document.body.appendChild(svg);
    return text;
  } catch { return null; }
})();
const widths = new Map<string, number>();
/**
 * Width of a label at one unit of type, in the weight and at the size it will
 * be drawn in. The size matters: a system font with optical sizes — SF on a Mac
 * — switches to a wider, more loosely spaced cut for small type, and measuring
 * at 100 units made every label on that machine 14–17 % narrower than it drew,
 * which ate the margin and put eight names on their outlines.
 */
function em(text: string, bold: boolean, size: number): number {
  const key = `${bold ? 'b' : 'r'}|${size}|${text}`;
  const hit = widths.get(key);
  if (hit !== undefined) return hit;
  let w = 0;
  if (RULER) {
    RULER.setAttribute('font-weight', bold ? '700' : '400');
    RULER.setAttribute('font-size', String(size));
    RULER.textContent = text;
    w = RULER.getComputedTextLength() / size;
  }
  if (!w) w = text.length * (bold ? 0.68 : 0.62);   // nothing laid out yet: a safe average
  widths.set(key, w);
  return w;
}

const SIZES = [8, 7.5, 7, 6.5, 6, 5.5, 5];

/**
 * Break one long word in two, as near the middle as both halves allow, with a
 * hyphen on the first. A cheat sheet wants the whole name at a size you can
 * read across a stage, and "Irides-/cence" is a better answer to a narrow knob
 * than either "Irid." or type two steps down.
 */
const VOWEL = /[aeiouy]/i;
/**
 * Where a compound wants to come apart. A break inside the word's own parts —
 * "Backg-round", "Micros-copic" — reads as a different word for a moment, which
 * on a dark stage is exactly the cost the whole picture is trying to avoid.
 * Nothing here is specific to this app's names; they are the ordinary English
 * pieces that turn up in preset names.
 */
const PREFIXES = [
  'background', 'back', 'under', 'over', 'out', 'up', 'down', 'cross', 'fore',
  'micro', 'macro', 'multi', 'inter', 'super', 'semi', 'anti', 'auto', 'photo',
  'hydro', 'poly', 'mono', 'counter', 'cyber', 'sub', 'trans', 'ultra',
];

/**
 * Break one long word in two, with a hyphen on the first half. A cheat sheet
 * wants the whole name at a size you can read across a stage, and
 * "Irides-cence" is a better answer to a narrow knob than either "Irid." or
 * type two steps down. The break comes apart at a prefix where the word has
 * one, otherwise between two consonants, otherwise after a vowel, and near the
 * middle of the word.
 */
function split(word: string, width: number, bold: boolean, size: number): [string, string] | null {
  // Only a word long enough to be worth breaking: "Evo-lve" and "Mac-ro" read
  // worse than the same words a size down.
  if (word.length < 9) return null;
  const lower = word.toLowerCase();
  const prefix = PREFIXES.find(p => lower.startsWith(p) && p.length < word.length - 2)?.length ?? -1;
  let best: [string, string] | null = null;
  let bestScore = -Infinity;
  for (let at = 3; at <= word.length - 3; at++) {
    const head = `${word.slice(0, at)}-`, tail = word.slice(at);
    if (em(head, bold, size) > width || em(tail, bold, size) > width) continue;
    const a = word[at - 1], b = word[at];
    const kind = at === prefix ? 4 : !VOWEL.test(a) && !VOWEL.test(b) ? 2 : VOWEL.test(a) && !VOWEL.test(b) ? 1 : 0;
    // A tie goes to the later break: "Labora-tory" over "Labo-ratory".
    const score = kind * 10 - Math.abs(at - word.length / 2);
    if (score >= bestScore) { bestScore = score; best = [head, tail]; }
  }
  return best;
}

/** Greedy wrap at a measured width, or null if the words will not fit. */
function layout(text: string, width: number, maxLines: number, bold: boolean, size: number, hyphen: boolean): string[] | null {
  const out: string[] = [];
  let cur = '';
  const push = (line: string) => { out.push(line); return out.length > maxLines; };
  for (const w of text.split(' ')) {
    if (em(w, bold, size) > width) {
      // One word is wider than the shape: break it, or give up on this size.
      const parts = hyphen ? split(w, width, bold, size) : null;
      if (!parts) return null;
      if (cur && push(cur)) return null;
      if (push(parts[0])) return null;
      cur = parts[1];
      continue;
    }
    const next = cur ? `${cur} ${w}` : w;
    if (em(next, bold, size) <= width) { cur = next; continue; }
    if (push(cur)) return null;
    cur = w;
  }
  if (cur) out.push(cur);
  return out.length <= maxLines ? out : null;
}

/**
 * The largest type that holds the whole label inside its shape. Shrinking and
 * wrapping come before clipping, because a cheat sheet that says "Sunsh…" twice
 * in a row is no use at all on a dark stage; only a label that will not fit even
 * at the smallest type gets an ellipsis.
 */
function fitLabel(text: string, w: number, h: number, along: boolean, round: boolean, bold: boolean): { lines: string[]; size: number; tight?: boolean } {
  const down = along ? w : h;           // across it, where the lines stack
  const room = along ? h : w;           // along the label's own reading direction
  // Readable type comes first: at each size, the label is tried with a
  // comfortable margin — 4.5 units a side on a rectangle, more on a circle,
  // which narrows away from the centre line — and then with a tight one. A long
  // name set a size larger and closer to the edge reads better on a dark stage
  // than the same name set smaller with air around it, and both beat a cut.
  const margins = [round ? room * 0.20 : 9, round ? room * 0.12 : 5];
  for (const size of SIZES) {
    const maxLines = Math.max(1, Math.min(3, Math.floor((down - 2) / (size + 1.5))));
    // Whole words first, then a hyphen, and only then smaller type: a broken
    // word at a readable size beats an unbroken one you have to lean in to.
    for (const hyphen of [false, true]) {
      for (const [tight, margin] of margins.entries()) {
        const lines = layout(text, (room - margin) / size, maxLines, bold, size, hyphen);
        if (lines) return { lines, size, tight: tight > 0 };
      }
    }
  }
  const across = room - (round ? room * 0.12 : 5);
  const size = SIZES[SIZES.length - 1];
  let cut = text;
  while (cut.length > 1 && em(`${cut}…`, bold, size) * size > across) cut = cut.slice(0, -1);
  return { lines: [`${cut}…`], size, tight: true };
}

/** Relative luminance, for deciding whether a colour will read on a ground. */
function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const parse = (hex: string): number[] => {
  const h = hex.replace('#', '');
  return h.length === 3 ? h.split('').map(c => parseInt(c + c, 16)) : [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
};
const hexOf = (rgb: number[]): string => `#${rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * A dye is drawn in its own colour, which is the point — but Crimson on a black
 * panel and Icy Blue on paper are the colour of the ground they sit on. Lift or
 * drop the ink, keeping the hue, until it separates from the panel it is on.
 */
function readable(hex: string, onPaper: boolean, tint = 0): string {
  const panel = onPaper ? [255, 255, 255] : [10, 10, 10];
  const self = parse(hex);
  // The label sits on the control's own fill, not on the bare panel: a dye pad
  // is its colour at a third over the panel, so that is the ground to read it
  // against. Measuring against the panel left Hot Pink and Cherry Red at 2.2
  // on their own pads.
  const ground = luminance(panel.map((v, i) => v + (self[i] - v) * tint));
  const towards = onPaper ? 0 : 255;
  let rgb = self;
  for (let i = 0; i < 24 && contrast(luminance(rgb), ground) < 3.6; i++) {
    rgb = rgb.map(v => v + (towards - v) * 0.1);
  }
  return hexOf(rgb);
}

export function ControllerSurface({ midi, presets, surface, onClose }: Props) {
  const [selected, setSelected] = useState<SurfaceControl | null>(null);
  const [filter, setFilter] = useState('');
  const [paper, setPaper] = useState(false);
  const [lit, setLit] = useState<Record<string, number>>({});
  const svgRef = useRef<SVGSVGElement>(null);
  const presetName = useCallback((id: string) => presets.find(p => p.id === livePresetId(id))?.name, [presets]);

  const byKey = useMemo(() => {
    const m = new Map<string, MidiTarget>();
    for (const b of midi.map.bindings) m.set(controlKey(b.source), b.target);
    return m;
  }, [midi.map.bindings]);

  // Touching a control on the hardware selects it here, which is the fast way
  // to make a map: hand on the knob, eyes on the list.
  const lastAt = useRef(0);
  const lastEvent = useMidiLastEvent(midi);
  useEffect(() => {
    const e = lastEvent;
    if (!e || e.at === lastAt.current) return;
    lastAt.current = e.at;
    const key = controlKey(e.source);
    const hit = surface.controls.find(c => controlKey(c) === key);
    if (hit) setSelected(hit);
    setLit(prev => ({ ...prev, [key]: performance.now() }));
  }, [lastEvent, surface.controls]);

  // Clear each touch highlight once its 600 ms window ends; idle while nothing is lit (PLAN 46i, 50g).
  useEffect(() => {
    const times = Object.values(lit);
    if (times.length === 0) return;
    const wait = Math.max(0, 600 - (performance.now() - Math.min(...times))) + 8;
    const id = setTimeout(() => {
      const now = performance.now();
      setLit(prev => {
        const next: Record<string, number> = {};
        for (const [k, at] of Object.entries(prev)) if (now - at < 600) next[k] = at;
        return Object.keys(next).length === Object.keys(prev).length ? prev : next;
      });
    }, wait);
    return () => clearTimeout(id);
  }, [lit]);

  useEscape(onClose);

  const assign = (target: MidiTarget) => {
    if (!selected) return;
    midi.addBinding({
      source: { kind: selected.kind, channel: selected.channel, number: selected.number },
      target,
      mode: selected.relative && target.kind === 'setting' ? 'relative' : 'absolute',
    });
  };

  const clearSelected = () => {
    if (!selected) return;
    const key = controlKey(selected);
    for (const b of midi.map.bindings) if (controlKey(b.source) === key) midi.removeBinding(b.id);
  };

  /** The picture as a PNG, for the phone or the desk. */
  const savePng = async () => {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
    await img.decode().catch(() => {});
    const scale = 2;
    // A band at the top saying which map this is: taped to a desk, a sheet with
    // no name on it is one of several.
    const band = 30;
    const canvas = document.createElement('canvas');
    canvas.width = surface.width * scale; canvas.height = (surface.height + band) * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = paper ? '#ffffff' : '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = paper ? '#111827' : '#ffffff';
    ctx.font = `700 ${13 * scale}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(`ChromaGlass · ${surface.name}`, 16 * scale, 20 * scale);
    ctx.font = `${10 * scale}px ui-sans-serif, system-ui, sans-serif`;
    ctx.globalAlpha = 0.55;
    const when = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    ctx.fillText(`${midi.map.bindings.length} assigned · ${when}`, (surface.width - 170) * scale, 20 * scale);
    ctx.globalAlpha = 1;
    ctx.drawImage(img, 0, band * scale, canvas.width, surface.height * scale);
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `chromaglass-${surface.id}-cheatsheet.png`;
    a.click();
  };

  const ink = paper ? '#111827' : '#ffffff';
  // Paper mode is for printing, so the chrome turns to paper too — the side
  // list is part of what a photograph of this screen has to be readable in.
  const card = paper ? 'border-black/10 bg-black/[0.03]' : 'border-white/10 bg-white/5';
  const btn = `px-2.5 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider ${paper ? 'border-black/15 bg-black/5 hover:bg-black/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`;
  // On screen an unusable chip fades to say so; on paper the list is reference
  // rather than buttons, and a photograph of a faded list is no use.
  const chip = `px-2 py-1 rounded-md border text-[10px] flex items-center gap-1.5 ${paper ? 'border-black/15 bg-black/5 hover:bg-black/15' : 'border-white/10 bg-white/5 hover:bg-white/15 disabled:opacity-30'}`;
  const faint = paper ? 'rgba(17,24,39,0.45)' : 'rgba(255,255,255,0.35)';
  const panel = paper ? '#ffffff' : '#0a0a0a';

  const matches = (label: string) => !filter || label.toLowerCase().includes(filter.toLowerCase());

  const drawControl = (c: SurfaceControl) => {
    const target = byKey.get(controlKey(c));
    const isSel = selected?.id === c.id;
    const touched = performance.now() - (lit[controlKey(c)] ?? -1e9) < 600;
    const raw = target ? colourOf(target) : null;
    const tint = target?.kind === 'dye' ? 0x55 / 255 : 0x33 / 255;
    const colour = raw ? readable(raw, paper, tint) : null;
    const round = c.shape === 'round' || c.shape === 'knob';
    const r = c.shape === 'knob' ? c.w / 2 : c.shape === 'round' ? c.h / 2 : c.shape === 'pad' ? 6 : 4;
    const label = target ? shortLabel(target, presetName) : c.label;
    // A tall fader is 22 units across and 96 down, so its label runs along it,
    // the way a mixer strip is labelled.
    const along = c.shape === 'fader' && c.h > c.w * 1.5;
    // The full name first; the short form only if the full one would have to be
    // set smaller than is comfortable to read on a dark stage.
    const short = target ? shortForm(target) : undefined;
    // The short form when the full name has to be set small *or* pushed against
    // its outline — both of those are the sheet failing at a glance.
    let fit = fitLabel(label, c.w, c.h, along, round, !!target);
    if (short && (fit.size < 8 || fit.tight || (round && fit.lines.length > 2))) {
      const alt = fitLabel(short, c.w, c.h, along, round, !!target);
      const better = alt.size > fit.size
        || (alt.size === fit.size && !alt.tight && fit.tight)
        || (alt.size === fit.size && round && alt.lines.length < fit.lines.length);
      if (better) fit = alt;
    }
    const { lines, size: fontSize } = fit;
    const fill = raw ? `${raw}${target?.kind === 'dye' ? '55' : '33'}` : (paper ? 'rgba(17,24,39,0.04)' : 'rgba(255,255,255,0.04)');
    const edge = touched ? (paper ? '#111827' : '#ffffff') : isSel ? '#22d3ee' : (colour ?? faint);
    // The track line runs the length of the fader, whichever way it lies — on
    // the horizontal crossfader a vertical one struck through its own label —
    // and it breaks around the label rather than scoring it through.
    const long = along ? c.h : c.w;
    const gap = Math.min(long - 16, Math.max(...lines.map(l => em(l, !!target, fontSize))) * fontSize + 10);
    const track: [number, number][] = c.shape !== 'fader' ? []
      : [[6, (long - gap) / 2], [(long + gap) / 2, long - 6]].filter(([a, b]) => b - a > 2) as [number, number][];
    return (
      <g
        key={c.id}
        onClick={() => setSelected(c)}
        style={{ cursor: 'pointer' }}
        role="button"
        aria-label={`${c.label}${target ? `, ${shortLabel(target, presetName)}` : ', unassigned'}`}
        data-testid={`surface-${c.id}`}
        data-bound={target ? 'true' : 'false'}
      >
        {round
          ? <ellipse cx={c.x + c.w / 2} cy={c.y + c.h / 2} rx={c.w / 2} ry={c.h / 2} fill={fill} stroke={edge} strokeWidth={isSel || touched ? 2.4 : 1} />
          : <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={r} fill={fill} stroke={edge} strokeWidth={isSel || touched ? 2.4 : 1} />}
        {c.shape === 'fader' && track.map(([a, b], i) => (along
          ? <line key={i} x1={c.x + c.w / 2} y1={c.y + a} x2={c.x + c.w / 2} y2={c.y + b} stroke={faint} strokeWidth={1} />
          : <line key={i} x1={c.x + a} y1={c.y + c.h / 2} x2={c.x + b} y2={c.y + c.h / 2} stroke={faint} strokeWidth={1} />))}
        {lines.map((l, i) => {
          const cx = c.x + c.w / 2;
          const cy = c.y + c.h / 2;
          return (
            <text
              key={i}
              x={cx}
              y={cy + (i - (lines.length - 1) / 2) * (fontSize + 1.5) + fontSize / 3}
              transform={along ? `rotate(-90 ${cx} ${cy})` : undefined}
              textAnchor="middle"
              fontSize={fontSize}
              fontFamily="ui-sans-serif, system-ui, sans-serif"
              fontWeight={target ? 700 : 400}
              fill={target ? (colour ?? ink) : faint}
            >{l}</text>
          );
        })}
      </g>
    );
  };

  const section = (title: string, rows: { key: string; label: string; target: MidiTarget; swatch?: string }[]) => {
    const shown = rows.filter(r => matches(r.label));
    if (shown.length === 0) return null;
    return (
      <div className="mb-4">
        <div className="text-[9px] uppercase tracking-[0.25em] opacity-40 mb-1.5">{title}</div>
        <div className="flex flex-wrap gap-1">
          {shown.map(r => (
            <button
              key={r.key}
              onClick={() => assign(r.target)}
              disabled={!selected}
              className={chip}
              data-testid={`assign-${r.key}`}
            >
              {r.swatch && <span className="w-2 h-2 rounded-full" style={{ background: r.swatch, boxShadow: `inset 0 0 0 1px ${paper ? 'rgba(17,24,39,0.35)' : 'rgba(255,255,255,0.35)'}` }} />}
              {r.label}
            </button>
          ))}
        </div>
      </div>
    );
  };

  // Through a portal: the panel that opens this is animated with a transform,
  // and a transformed ancestor makes `fixed` position against it rather than
  // against the window, which pins a full-screen overlay inside a drawer.
  return createPortal((
    <div
      className={`fixed inset-0 z-[60] backdrop-blur-xl overflow-auto ${paper ? 'bg-white text-neutral-900' : 'bg-black/95 text-white'}`}
      data-testid="controller-surface"
      data-paper={paper ? 'true' : 'false'}
    >
      <div className="flex items-start justify-between p-5 pb-2">
        <div>
          <h2 className="text-lg font-bold tracking-tight">{surface.name}</h2>
          <p className="text-[11px] opacity-50 max-w-2xl">
            Touch a control on the controller, or click one here, then pick what it should do.
            The picture is the cheat sheet: save it for the phone or the desk.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setPaper(p => !p)} className={btn} data-testid="surface-paper">
            {paper ? 'On screen' : 'On paper'}
          </button>
          <button onClick={savePng} className={`${btn} flex items-center gap-1.5`} data-testid="surface-png">
            <Printer size={12} /> Save PNG
          </button>
          <button onClick={onClose} className={`p-2 rounded-full ${paper ? 'hover:bg-black/10' : 'hover:bg-white/10'}`} aria-label="Close the controller picture"><X size={18} /></button>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-4 px-5 pb-6">
        <div className="flex-1 min-w-0">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${surface.width} ${surface.height}`}
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-auto rounded-2xl border"
            style={{ background: panel, borderColor: paper ? '#d1d5db' : 'rgba(255,255,255,0.1)' }}
          >
            <rect x={0} y={0} width={surface.width} height={surface.height} fill={panel} />
            {surface.controls.map(drawControl)}
          </svg>
          <div className="flex flex-wrap gap-3 mt-2 text-[10px] opacity-60">
            {(['preset', 'dye', 'action', 'setting'] as MidiTarget['kind'][]).map(k => (
              <span key={k} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: KIND_COLOUR[k], boxShadow: `inset 0 0 0 1px ${paper ? 'rgba(17,24,39,0.35)' : 'rgba(255,255,255,0.35)'}` }} />
                {k === 'dye' ? 'Dye (in its own colour)' : k[0].toUpperCase() + k.slice(1)}
              </span>
            ))}
            <span className="opacity-70">{midi.map.bindings.length} assigned</span>
          </div>
          <ul className="mt-2 text-[10px] opacity-40 list-disc pl-4 space-y-0.5">
            {surface.notes.map(n => <li key={n}>{n}</li>)}
          </ul>
        </div>

        <div className="xl:w-80 shrink-0">
          <div className={`rounded-2xl border p-3 ${card}`}>
            {selected ? (
              <div className="mb-3">
                <div className="text-[9px] uppercase tracking-[0.25em] opacity-40">Selected</div>
                <div className="text-sm font-bold">{selected.label}</div>
                <div className="text-[10px] font-mono opacity-50">
                  {(() => {
                    const kind = selected.kind as string;
                    // A DAW slot counts from 1 and has no channel, as sourceLabel names it.
                    if (kind === 'slot') return `Slot ${selected.number + 1}`;
                    return `${kind === 'cc' ? 'CC' : kind === 'program' ? 'Program' : 'Note'} ${selected.number} · ch ${selected.channel + 1}`;
                  })()}
                  {selected.relative ? ' · endless' : ''}
                </div>
                <button onClick={clearSelected} className={`mt-2 ${chip}`} data-testid="surface-clear">
                  <Eraser size={11} /> Unassign
                </button>
              </div>
            ) : (
              <p className="text-[11px] opacity-50 mb-3">Touch a control on the controller, or click one in the picture.</p>
            )}

            <div className="relative mb-3">
              <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 opacity-40" />
              <input
                value={filter}
                onChange={e => setFilter(e.target.value)}
                placeholder="Find a look, dye, action or control"
                aria-label="Filter what to assign"
                className={`w-full rounded-lg pl-7 pr-2 py-1.5 text-xs border focus:outline-none ${paper ? 'bg-black/[0.03] border-black/15 focus:border-black/40' : 'bg-white/5 border-white/10 focus:border-white/40'}`}
                data-testid="surface-filter"
              />
            </div>

            <div className="max-h-[52vh] overflow-y-auto pr-1 scrollbar-hide">
              {section('Looks', presets.map(p => ({ key: `preset-${p.id}`, label: p.name, target: { kind: 'preset', presetId: p.id } as MidiTarget })))}
              {section('Dyes', PALETTE.map((p, i) => ({ key: `dye-${i}`, label: p.name, swatch: p.hex, target: { kind: 'dye', paletteIndex: i } as MidiTarget })))}
              {section('Actions', (Object.keys(ACTION_LABELS) as MidiAction[]).map(a => ({ key: `action-${a}`, label: ACTION_LABELS[a], target: { kind: 'action', action: a } as MidiTarget })))}
              {section('Controls', LEARNABLE_SETTINGS.map(s => ({ key: `setting-${s.key}`, label: s.label, target: { kind: 'setting', key: s.key, min: s.min, max: s.max } as MidiTarget })))}
              {section('Tool Amounts', ACTIVE_AMOUNT_TOOLS.map(t => ({ key: `toolAmount-${t}`, label: `${AMOUNT_TOOL_LABELS[t]} Amount`, target: { kind: 'toolAmount', tool: t } as MidiTarget })))}
              {section('Look Fade', [{ key: 'rig-fade', label: RIG_MIDI_LABELS.fade, target: { kind: 'rig', param: 'fade' } as MidiTarget }])}
              {section('Stage Lights', RIG_MIDI_PARAMS.filter(p => p !== 'fade').map(p => ({ key: `rig-${p}`, label: RIG_MIDI_LABELS[p], target: { kind: 'rig', param: p } as MidiTarget })))}
            </div>
          </div>
        </div>
      </div>
    </div>
  ), document.body);
}
