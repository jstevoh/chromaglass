/**
 * Lens Types anyone on Pro can make: the file they are kept in, how one is
 * read and held to range, and the lens the plate draws through (PLAN 31f-5).
 *
 * A lens here is the same set of optical numbers the built-in Lens Types are
 * made of (`lib/lens.ts`, PLAN 31f-1): a focal length, an f-number, how the
 * field angle maps to image height, Brown–Conrady distortion, how the light
 * falls off to the corners, the glass's Abbe number, the iris, an anamorphic
 * squeeze, Petzval field curvature and, on the projector, a multi-facet prism.
 * Nothing about an own lens is painted: the plate and the camera run exactly
 * the arithmetic they run for Vintage singlet or Petzval swirl, with these
 * numbers in place of the datasheet's. So a lens is designed by its glass and
 * its geometry, and the look follows from them.
 *
 * The file, `*.lenses.json`:
 *
 *   {
 *     "format": "chromaglass.lenses",
 *     "version": 1,
 *     "lenses": [
 *       {
 *         "name": "Soft crown singlet",
 *         "actsOn": "projector",
 *         "focalLengthMm": 280,
 *         "fNumber": 3.2,
 *         "k1": -0.08,
 *         "pupilVignette": 0.5,
 *         "cos4Power": 4,
 *         "abbeV": 64.17,
 *         "dispersionScale": 0.9,
 *         "petzvalRadiusMm": 425
 *       }
 *     ]
 *   }
 *
 * Every field but `name` may be left out: a field left out reads as Classic
 * overhead's value (the 320 mm f/4 head of a 3M 1700-class overhead), and a
 * field Classic overhead does not have reads as the value that leaves it
 * inert (no prism facets, no tilt, no close-focus magnification). A number
 * out of range is held to range with a warning, never refused; the ranges
 * run past what real glass does (an f/0.7 stop, an Abbe number of 15, three
 * times a real lens's lateral colour), so a lens can be pushed past nature
 * on purpose, but stop where the shaders would stop drawing a lens at all.
 *
 * Two quantities are derived rather than stored, because they are not free:
 *  - the frame width is the stage (285 mm) for a projector lens and the
 *    36 mm sensor for a camera lens, set by `actsOn`;
 *  - the projector's pupil, which sets how soft the focus blur is, is what
 *    real optics makes it: the entrance pupil D = f/N, unless the lamp's
 *    image in the pupil is smaller (an overhead's condenser images a 32 x 16
 *    mm filament there, which is why Classic overhead's blur is a flat oval
 *    and not a disc). `lampImageMm` is that image, [long, short]; 0 means the
 *    lamp fills the aperture and D alone sets it. D is held to 300 mm (twice
 *    the Fast type's 150 mm), or a long, fast lens asks the blur for more
 *    pixels than a frame has.
 *
 * "Glass index" in the plan has no field of its own: a lens's index reaches
 * the picture only through the Petzval radius (a single element curves its
 * field at |R_P| = n·f), and through the prism's wedges, which do have one
 * (`prismIndex`). The designer offers n·f as the starting radius.
 *
 * Making, editing and importing an own lens is Pro (`tierGates`, like own
 * liquids); the shelf itself is read on every tier, so a lens saved in a
 * preset still draws for whoever opens it. This module never reads the
 * licence: the tier is passed in, so the harness (`npm run lensfile`) can
 * hold each tier to its gate without a browser.
 */
import {
  CAMERA_LENS_SPECS,
  LENS_SPECS,
  PROJECTOR_LENS_SPECS,
  PROJECTOR_STAGE_MM,
  type LensMapping,
  type LensSpec,
  type LensTypeId,
} from './lens';
import { lensTypeIndex, nextLensTypeIndex } from './lensUi';
import { Warnings, idIn, openFile, prose, said, words } from './strangerFile';

export const LENS_FORMAT = 'chromaglass.lenses';
export const LENS_FORMAT_VERSION = 1;
/** Prefix of every own lens's id, so no own lens can ever take a built-in's id. */
export const OWN_LENS_PREFIX = 'own-';
/** A shelf holds this many lenses, and a file may carry this many. */
export const OWN_LENS_MAX = 64;
/** Matches the file door in `LensDesigner.tsx` (512 KB), enforced inside `readLensFile` too. */
const LENS_FILE_MOST = 512 * 1024;

export type OwnLensActsOn = 'projector' | 'camera';

/** The numeric fields of a lens, as `OwnLens` holds them. */
export type OwnLensNumberKey =
  | 'focalLengthMm' | 'fNumber' | 'k1' | 'k2' | 'pupilVignette' | 'cos4Power'
  | 'abbeV' | 'dispersionScale' | 'bladeCount' | 'anamorphicSqueeze' | 'petzvalRadiusMm'
  | 'prismFacets' | 'prismApexDeg' | 'prismIndex' | 'prismAbbeV' | 'prismCenterWeight' | 'prismBlurNorm'
  | 'minMagnification' | 'tiltDeg' | 'tiltAxisDeg';

export interface OwnLens {
  id: string;
  name: string;
  description: string;
  actsOn: OwnLensActsOn;
  /** The built-in it was started from, for the designer's "started from" line only. */
  from: string;
  mapping: LensMapping;
  /** The lamp's image in the pupil, [long, short] mm; 0 = the lamp fills the aperture. */
  lampImageMm: [number, number];
  focalLengthMm: number;
  fNumber: number;
  k1: number;
  k2: number;
  pupilVignette: number;
  cos4Power: number;
  abbeV: number;
  dispersionScale: number;
  bladeCount: number;
  anamorphicSqueeze: number;
  petzvalRadiusMm: number;
  prismFacets: number;
  prismApexDeg: number;
  prismIndex: number;
  prismAbbeV: number;
  prismCenterWeight: number;
  prismBlurNorm: number;
  minMagnification: number;
  tiltDeg: number;
  tiltAxisDeg: number;
}

export interface LensProperty {
  key: OwnLensNumberKey;
  label: string;
  min: number;
  max: number;
  step: number;
  /** Whole numbers only (blades, facets). */
  whole?: boolean;
  /** Which lenses it acts on: both, or only the projector's (prism) or the camera's. */
  on: 'both' | OwnLensActsOn;
  hint: string;
}

/**
 * Every number a lens file may carry, with its range. Ranges reach past real
 * lenses where the physics still means something (see the header), and the
 * hints say what each does in the words of the optics, for the designer.
 */
export const LENS_PROPERTIES: readonly LensProperty[] = [
  { key: 'focalLengthMm', label: 'Focal length', min: 20, max: 1000, step: 1, on: 'both', hint: 'mm. Shorter sees wider and bends the edges more; the overhead head is 320' },
  { key: 'fNumber', label: 'f-number', min: 0.7, max: 32, step: 0.1, on: 'both', hint: 'the stop, N = f/D. Lower opens the pupil: softer out of focus, brighter' },
  { key: 'k1', label: 'Distortion k1', min: -0.3, max: 0.3, step: 0.005, on: 'both', hint: 'Brown–Conrady radial term. Negative is barrel, positive pincushion' },
  { key: 'k2', label: 'Distortion k2', min: -0.3, max: 0.3, step: 0.005, on: 'both', hint: 'the next radial term, felt only toward the corners' },
  { key: 'cos4Power', label: 'Falloff', min: 0, max: 8, step: 0.5, on: 'both', hint: 'the cosine power of the light falling off to the corners: 4 is real cos⁴, 1 a fisheye, 0 none' },
  { key: 'pupilVignette', label: "Cat's-eye vignette", min: 0, max: 1, step: 0.01, on: 'both', hint: 'how much the barrel clips the pupil off axis, darkening corners and pinching bokeh' },
  { key: 'abbeV', label: 'Abbe number', min: 15, max: 100, step: 0.1, on: 'both', hint: 'the glass: crown about 64, flint about 26. Lower spreads colours further apart' },
  { key: 'dispersionScale', label: 'Lateral colour', min: 0, max: 3, step: 0.01, on: 'both', hint: 'how far red and blue split at the edge, as Δr/r = this / Abbe. 0 is an achromat' },
  { key: 'bladeCount', label: 'Iris blades', min: 0, max: 12, step: 1, whole: true, on: 'both', hint: '0 is a round stop; 5 or more makes polygon bokeh' },
  { key: 'anamorphicSqueeze', label: 'Anamorphic squeeze', min: 0.5, max: 3, step: 0.05, on: 'both', hint: '1 is round; 2 squeezes the pupil into the oval of a 2x anamorphic' },
  { key: 'petzvalRadiusMm', label: 'Petzval radius', min: 0, max: 5000, step: 1, on: 'both', hint: 'mm, the field\'s curvature. 0 is flat; a single element curves at n × f (crown 1.52 × f), and smaller swirls more' },
  { key: 'prismFacets', label: 'Prism facets', min: 0, max: 8, step: 1, whole: true, on: 'projector', hint: 'outer wedge facets on the prism attachment; 0 is no prism' },
  { key: 'prismApexDeg', label: 'Prism apex', min: 0, max: 45, step: 0.5, on: 'projector', hint: 'degrees. The wedge angle: each copy deviates by 2·asin(n·sin(A/2)) − A' },
  { key: 'prismIndex', label: 'Prism glass index', min: 1.3, max: 2.2, step: 0.005, on: 'projector', hint: 'n at 587.56 nm: crown 1.52, flint 1.62, dense flint past 1.7' },
  { key: 'prismAbbeV', label: 'Prism Abbe number', min: 15, max: 100, step: 0.1, on: 'projector', hint: 'the prism glass\'s dispersion: lower fans each copy into a wider rainbow' },
  { key: 'prismCenterWeight', label: 'Prism centre facet', min: 0, max: 1, step: 0.01, on: 'projector', hint: 'how much of the light the flat centre facet passes straight through' },
  { key: 'prismBlurNorm', label: 'Prism copy blur', min: 0, max: 0.02, step: 0.0005, on: 'projector', hint: 'each copy\'s softness as a share of the frame\'s height (its sub-aperture)' },
  { key: 'minMagnification', label: 'Close focus', min: 0, max: 4, step: 0.05, on: 'camera', hint: 'the closest reproduction ratio: 1 is a 1:1 macro, 0 an ordinary lens' },
  { key: 'tiltDeg', label: 'Tilt', min: -15, max: 15, step: 0.1, on: 'camera', hint: 'degrees of lens tilt: the plane of focus swings by Scheimpflug, into a sharp band' },
  { key: 'tiltAxisDeg', label: 'Tilt direction', min: 0, max: 180, step: 1, on: 'camera', hint: 'degrees; 90 lays the sharp band across the frame' },
];

/** `lampImageMm`'s range, each axis. */
export const LAMP_IMAGE_RANGE = { min: 0, max: 300, step: 1 } as const;
/** The physical pupil D = f/N is held to this, see the header. */
export const PUPIL_MAX_MM = 300;
/** A Petzval radius above 0 but below this is held to it: a field curved tighter than 20 mm is not a lens. */
export const PETZVAL_MIN_MM = 20;

const CLASSIC = PROJECTOR_LENS_SPECS.classic;
const PRISM = PROJECTOR_LENS_SPECS.prism;

/**
 * What a field left out of a file reads as: Classic overhead's numbers, and
 * for the fields Classic overhead does not have, the inert ones. The prism's
 * glass numbers are the Prism attachment's, so turning facets up on a lens
 * that never named them gives the attachment's F2 wedges, not glass of 0.
 */
export const OWN_LENS_DEFAULTS: Readonly<Omit<OwnLens, 'id' | 'name' | 'description' | 'from'>> = {
  actsOn: 'projector',
  mapping: CLASSIC.mapping,
  lampImageMm: [CLASSIC.pupilMm[0], CLASSIC.pupilMm[1]],
  focalLengthMm: CLASSIC.focalLengthMm,
  fNumber: CLASSIC.fNumber,
  k1: CLASSIC.k1,
  k2: CLASSIC.k2,
  pupilVignette: CLASSIC.pupilVignette,
  cos4Power: CLASSIC.cos4Power,
  abbeV: CLASSIC.abbeV,
  dispersionScale: CLASSIC.dispersionScale,
  bladeCount: CLASSIC.bladeCount,
  anamorphicSqueeze: CLASSIC.anamorphicSqueeze,
  petzvalRadiusMm: CLASSIC.petzvalRadiusMm,
  prismFacets: 0,
  prismApexDeg: PRISM.prismApexDeg ?? 10,
  prismIndex: PRISM.prismIndex ?? 1.62,
  prismAbbeV: PRISM.prismAbbeV ?? 36.37,
  prismCenterWeight: PRISM.prismCenterWeight ?? 0,
  prismBlurNorm: PRISM.prismBlurNorm ?? 0.0025,
  minMagnification: 0,
  tiltDeg: 0,
  tiltAxisDeg: 90,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
/** Rounded to the property's step so a dial and a file agree on what was kept. */
const onStep = (v: number, step: number) => Number((Math.round(v / step) * step).toFixed(6));

export function lensSlug(name: string): string {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'lens';
}

/** An id for `name` that none of `taken` has. */
export function freshLensId(name: string, taken: Set<string>): string {
  const base = OWN_LENS_PREFIX + lensSlug(name);
  let id = base;
  for (let k = 2; taken.has(id); k++) id = `${base}-${k}`;
  return id;
}

export const isOwnLensId = (id: unknown): id is string => typeof id === 'string' && id.startsWith(OWN_LENS_PREFIX);

/**
 * Parse one lens entry into `OwnLens`, sending every warning through the
 * shared capped `Warnings` collector so a hostile entry cannot flood the
 * designer with thousands of lines or quote a hundred-thousand-letter value.
 */
function parseLensSpec(raw: unknown, where: string, taken: Set<string>, warnings: Warnings): OwnLens {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`${where} is not a lens (an object with a "name")`);
  const r = raw as Record<string, unknown>;
  const name = words(r.name, 40) ?? '';
  if (!name) throw new Error(`${where} has no "name"`);
  const lens: OwnLens = {
    ...OWN_LENS_DEFAULTS,
    lampImageMm: [OWN_LENS_DEFAULTS.lampImageMm[0], OWN_LENS_DEFAULTS.lampImageMm[1]],
    id: '',
    name,
    description: prose(r.description, 200)?.trim() ?? '',
    from: words(r.from, 40) ?? '',
  };
  const known = new Set<string>(['id', 'name', 'description', 'from', 'actsOn', 'mapping', 'lampImageMm', ...LENS_PROPERTIES.map((p) => p.key)]);
  for (const k of Object.keys(r)) {
    if (!known.has(k)) warnings.add(`${name}: "${said(k)}" is not something a lens has, ignored`);
  }
  if (r.actsOn !== undefined) {
    if (r.actsOn === 'projector' || r.actsOn === 'camera') lens.actsOn = r.actsOn;
    else warnings.add(`${name}: actsOn "${said(r.actsOn)}" is not "projector" or "camera", read as projector`);
  }
  if (r.mapping !== undefined) {
    if (r.mapping === 'rectilinear' || r.mapping === 'equidistant') lens.mapping = r.mapping;
    else warnings.add(`${name}: mapping "${said(r.mapping)}" is not "rectilinear" or "equidistant", read as rectilinear`);
  }
  for (const p of LENS_PROPERTIES) {
    if (r[p.key] === undefined) continue;
    const n = num(r[p.key]);
    if (n === undefined) { warnings.add(`${name}: ${p.label} is not a number, ignored`); continue; }
    let c = clamp(n, p.min, p.max);
    if (p.whole) c = Math.round(c);
    if (p.key === 'petzvalRadiusMm' && c > 0 && c < PETZVAL_MIN_MM) c = PETZVAL_MIN_MM;
    if (c !== n) warnings.add(`${name}: ${p.label} ${n} is outside ${p.min} to ${p.max}${p.whole ? ' or not whole' : ''}, held to ${c}`);
    lens[p.key] = c;
  }
  if (r.lampImageMm !== undefined) {
    const a = r.lampImageMm;
    if (!Array.isArray(a) || a.length !== 2 || num(a[0]) === undefined || num(a[1]) === undefined) {
      warnings.add(`${name}: lampImageMm is not [long, short] in mm, read as Classic overhead's`);
    } else {
      const held = [clamp(a[0] as number, LAMP_IMAGE_RANGE.min, LAMP_IMAGE_RANGE.max), clamp(a[1] as number, LAMP_IMAGE_RANGE.min, LAMP_IMAGE_RANGE.max)] as [number, number];
      if (held[0] !== a[0] || held[1] !== a[1]) warnings.add(`${name}: lampImageMm [${said(a[0])}, ${said(a[1])}] is outside ${LAMP_IMAGE_RANGE.min} to ${LAMP_IMAGE_RANGE.max}, held to [${held[0]}, ${held[1]}]`);
      lens.lampImageMm = held;
    }
  }
  // An id the entry asks for is kept when it is an own lens's and free, so
  // the same file imported twice replaces rather than duplicates (the caller
  // decides that); any other gets a fresh one. Never a built-in's id.
  const asked = isOwnLensId(r.id) && idIn(r.id) !== undefined ? r.id.slice(0, 64) : null;
  lens.id = asked && !taken.has(asked) ? asked : freshLensId(name, taken);
  taken.add(lens.id);
  return lens;
}

/**
 * A spec (one entry of a file, or of the shelf) as an own lens, every number
 * held to range. `taken` is every id already in use; the new id is added to
 * it. Throws with a message a person can act on when the entry is not a lens
 * at all or has no name; anything else it can mend, it mends and says so in
 * `warnings`.
 */
export function specToLens(raw: unknown, where: string, taken: Set<string>, warnings: string[]): OwnLens {
  const capped = new Warnings();
  const lens = parseLensSpec(raw, where, taken, capped);
  warnings.push(...capped.all());
  return lens;
}

export interface LensReadResult { lenses: OwnLens[]; warnings: string[]; replaces: string[] }

/**
 * Read a `*.lenses.json` file against the shelf it will join. Accepts the
 * wrapped file, a bare array of lenses, or one lens on its own. A lens that
 * names an own-lens id already on the shelf replaces that lens; any other
 * gets an id nothing on the shelf has.
 */
export function readLensFile(text: string, shelf: readonly OwnLens[]): LensReadResult {
  const data = openFile(text, (why) => `not JSON: ${why}`, LENS_FILE_MOST);
  const warnings = new Warnings();
  let list: unknown[];
  if (Array.isArray(data)) list = data;
  else if (data && typeof data === 'object' && Array.isArray((data as { lenses?: unknown }).lenses)) {
    const f = data as { format?: unknown; version?: unknown; lenses: unknown[] };
    if (f.format !== undefined && f.format !== LENS_FORMAT) warnings.add(`format "${said(f.format)}" is not "${LENS_FORMAT}", read anyway`);
    if (typeof f.version === 'number' && Number.isFinite(f.version) && f.version > LENS_FORMAT_VERSION) warnings.add(`written for version ${f.version} of the format; this app reads ${LENS_FORMAT_VERSION}, and anything newer is left out`);
    list = f.lenses;
  } else if (data && typeof data === 'object' && Object.hasOwn(data, 'name')) list = [data];
  else throw new Error(`no lenses in it: expected {"format": "${LENS_FORMAT}", "lenses": [...]}`);
  if (list.length === 0) throw new Error('the file has no lenses in it');
  if (list.length > OWN_LENS_MAX) throw new Error(`${list.length} lenses is more than a shelf holds (${OWN_LENS_MAX})`);

  const onShelf = new Set(shelf.map((l) => l.id));
  const taken = new Set<string>();
  const replaces: string[] = [];
  const lenses = list.map((raw, i) => {
    const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
    const asked = r && isOwnLensId(r.id) && onShelf.has(r.id) && !taken.has(r.id) ? r.id : null;
    const avoid = asked ? new Set(taken) : new Set([...taken, ...onShelf]);
    const l = parseLensSpec(raw, `lens ${i + 1}`, avoid, warnings);
    taken.add(l.id);
    if (asked && l.id === asked) replaces.push(asked);
    return l;
  });
  return { lenses, warnings: warnings.all(), replaces };
}

/**
 * A lens as its file entry. Every number is written, so a file says exactly
 * what it draws; the prism's numbers only for a projector lens and the
 * camera's only for a camera lens, since the other path never reads them.
 */
export function lensToSpec(l: OwnLens): Record<string, unknown> {
  const out: Record<string, unknown> = { id: l.id, name: l.name };
  if (l.description) out.description = l.description;
  if (l.from) out.from = l.from;
  out.actsOn = l.actsOn;
  out.mapping = l.mapping;
  for (const p of LENS_PROPERTIES) {
    if (p.on !== 'both' && p.on !== l.actsOn) continue;
    out[p.key] = l[p.key];
  }
  if (l.actsOn === 'projector') out.lampImageMm = [l.lampImageMm[0], l.lampImageMm[1]];
  return out;
}

export function writeLensFile(lenses: readonly OwnLens[]): string {
  return JSON.stringify({ format: LENS_FORMAT, version: LENS_FORMAT_VERSION, lenses: lenses.map(lensToSpec) }, null, 2) + '\n';
}

/** Which family a built-in Lens Type belongs to: the projector's head or the camera's. */
function builtInSpec(id: LensTypeId): { spec: LensSpec; actsOn: OwnLensActsOn } {
  if (id in PROJECTOR_LENS_SPECS) return { spec: PROJECTOR_LENS_SPECS[id as keyof typeof PROJECTOR_LENS_SPECS], actsOn: 'projector' };
  if (id in CAMERA_LENS_SPECS) return { spec: CAMERA_LENS_SPECS[id as keyof typeof CAMERA_LENS_SPECS], actsOn: 'camera' };
  return { spec: LENS_SPECS[id] ?? CLASSIC, actsOn: id === 'standard' ? 'camera' : 'projector' };
}

/**
 * A new own lens with a built-in's numbers, for the designer to start from
 * (PLAN 31f-5: "starts from any built-in type"). Its lamp image is the
 * built-in's pupil where that is smaller than D = f/N (Classic overhead's
 * 32 x 16 mm filament), and 0 where the aperture alone set it (Fast, Dome
 * fisheye, Vintage singlet), so the own lens's blur is the built-in's.
 */
export function lensFromBuiltIn(id: LensTypeId, name?: string, taken: Set<string> = new Set()): OwnLens {
  const { spec, actsOn } = builtInSpec(id);
  const d = spec.focalLengthMm / spec.fNumber;
  const lamp = (p: number) => (p >= d - 1e-6 ? 0 : p);
  const raw: Record<string, unknown> = {
    name: name ?? `My ${spec.label}`.slice(0, 40),
    from: spec.label,
    actsOn,
    mapping: spec.mapping,
    lampImageMm: [lamp(spec.pupilMm[0]), lamp(spec.pupilMm[1])],
  };
  for (const p of LENS_PROPERTIES) {
    const v = spec[p.key];
    if (typeof v === 'number') raw[p.key] = v;
  }
  return specToLens(raw, spec.label, taken, []);
}

/** The pupil the projector's focus blur scales by: D = f/N, or the lamp's image where it is smaller. */
export function ownLensPupilMm(l: OwnLens): [number, number] {
  const d = Math.min(PUPIL_MAX_MM, l.focalLengthMm / Math.max(0.7, l.fNumber));
  const axis = (lamp: number) => (lamp > 0 ? Math.min(lamp, d) : d);
  return [axis(l.lampImageMm[0]), axis(l.lampImageMm[1])];
}

/**
 * The full `LensSpec` the plate and the camera draw an own lens through.
 * Every field is given, so `resolveLensSpec` / `resolveProjectorLensSpec`,
 * which lay a partial spec over a built-in, have nothing of the built-in left
 * to show through.
 */
export function toLensSpec(l: OwnLens): LensSpec {
  const camera = l.actsOn === 'camera';
  return {
    id: l.id,
    label: l.name,
    legacy: false,
    source: 'own lens',
    focalLengthMm: l.focalLengthMm,
    sensorWidthMm: camera ? LENS_SPECS.standard.sensorWidthMm : PROJECTOR_STAGE_MM,
    fNumber: l.fNumber,
    mapping: l.mapping,
    k1: l.k1,
    k2: l.k2,
    pupilVignette: l.pupilVignette,
    cos4Power: l.cos4Power,
    abbeV: l.abbeV,
    dispersionScale: l.dispersionScale,
    bladeCount: l.bladeCount,
    anamorphicSqueeze: l.anamorphicSqueeze,
    petzvalRadiusMm: l.petzvalRadiusMm,
    pupilMm: ownLensPupilMm(l),
    prismFacets: camera ? 0 : l.prismFacets,
    prismApexDeg: l.prismApexDeg,
    prismIndex: l.prismIndex,
    prismAbbeV: l.prismAbbeV,
    prismCenterWeight: l.prismCenterWeight,
    prismBlurNorm: l.prismBlurNorm,
    minMagnification: camera ? l.minMagnification : 0,
    tiltDeg: camera ? l.tiltDeg : 0,
    tiltAxisDeg: l.tiltAxisDeg,
  };
}

// ---- The gate -----------------------------------------------------------

/** The tiers `lib/tierGates.ts` hands out; repeated here so this module stays node-safe. */
export type LensTier = 'free' | 'home' | 'pro';

/** Making, editing and importing own lenses is Pro, as own liquids are (PLAN 31f-5). */
export const mayMakeOwnLens = (tier: LensTier): boolean => tier === 'pro';

/**
 * Put a lens on the shelf (new, or replacing the one with its id). Refuses
 * below Pro with the reason, which the designer shows; the shelf is not
 * touched.
 */
export function shelveLens(shelf: readonly OwnLens[], lens: OwnLens, tier: LensTier): OwnLens[] {
  if (!mayMakeOwnLens(tier)) throw new Error('making your own lenses is part of Pro');
  const i = shelf.findIndex((l) => l.id === lens.id);
  if (i >= 0) return shelf.map((l, k) => (k === i ? lens : l));
  if (shelf.length >= OWN_LENS_MAX) throw new Error(`the shelf holds ${OWN_LENS_MAX} lenses; remove one first`);
  return [...shelf, lens];
}

/** Read a file and put its lenses on the shelf; Pro only, like `shelveLens`. */
export function importLensFile(text: string, shelf: readonly OwnLens[], tier: LensTier): LensReadResult & { shelf: OwnLens[] } {
  if (!mayMakeOwnLens(tier)) throw new Error('loading lens files is part of Pro');
  const read = readLensFile(text, shelf);
  let next = [...shelf];
  for (const l of read.lenses) {
    const i = next.findIndex((s) => s.id === l.id);
    if (i >= 0) next[i] = l;
    else next.push(l);
  }
  if (next.length > OWN_LENS_MAX) next = next.slice(0, OWN_LENS_MAX);
  return { ...read, shelf: next };
}

// ---- The shelf in this browser ------------------------------------------

export const CUSTOM_LENSES_KEY = 'chromaglass-custom-lenses';

export function loadCustomLenses(): OwnLens[] {
  try {
    const text = localStorage.getItem(CUSTOM_LENSES_KEY);
    if (!text) return [];
    const list = JSON.parse(text) as unknown;
    if (!Array.isArray(list)) return [];
    const taken = new Set<string>();
    const out: OwnLens[] = [];
    for (const [i, raw] of list.entries()) {
      try { out.push(specToLens(raw, `stored lens ${i + 1}`, taken, [])); } catch { /* one bad entry loses only itself */ }
    }
    return out.slice(0, OWN_LENS_MAX);
  } catch {
    return [];
  }
}

export function saveCustomLenses(lenses: readonly OwnLens[]): void {
  try { localStorage.setItem(CUSTOM_LENSES_KEY, JSON.stringify(lenses.map(lensToSpec))); } catch { /* storage unavailable: kept for this session */ }
}

// ---- The lens a show is drawing through ---------------------------------

/**
 * The `lensOwn` setting carries the chosen own lens itself, as its file entry
 * in compact JSON, not just its id: so a preset, a set list or a show kit
 * that chose it draws the same glass on another machine, whose shelf may not
 * have the lens (PLAN 31f-5, "own lenses travel in presets"). '' is no own
 * lens, and the Lens Type picker's built-in stands.
 */
export const OWN_LENS_SETTING_MAX = 2048;

export function encodeOwnLens(l: OwnLens): string {
  return JSON.stringify(lensToSpec(l));
}

let decodedText = '';
let decodedLens: OwnLens | null = null;
let decodedSpec: LensSpec | null = null;

/**
 * The lens a `lensOwn` string names, read through the same holds as a file,
 * or null for '' or anything unreadable. The frame calls this every frame:
 * the last string's lens and spec are kept, so a steady show reads no JSON
 * and makes no objects.
 */
export function decodeOwnLens(text: string | undefined): OwnLens | null {
  if (!text) return null;
  if (text === decodedText) return decodedLens;
  decodedText = text;
  decodedLens = null;
  decodedSpec = null;
  if (text.length <= OWN_LENS_SETTING_MAX) {
    try {
      decodedLens = specToLens(JSON.parse(text), 'lens', new Set(), []);
      decodedSpec = toLensSpec(decodedLens);
    } catch { /* unreadable: the built-in stands */ }
  }
  return decodedLens;
}

/** `decodeOwnLens`, as the `LensSpec` the shaders take (the same object each frame for the same string). */
export function ownLensSpecFor(text: string | undefined): LensSpec | null {
  return decodeOwnLens(text) ? decodedSpec : null;
}

// ---- The pickers ----------------------------------------------------------

/** A picker's value for an own lens; built-ins keep their index as the value. */
export const OWN_PICK = 'own:';

export interface OwnLensOption { value: string; label: string; actsOn: OwnLensActsOn; isPrism: boolean }

/**
 * The own lenses a picker lists: the shelf, then the lens the show is drawing
 * through when the shelf does not have it (it came in a preset), so the
 * picker can always show what is on.
 */
export function ownLensOptions(shelf: readonly OwnLens[], lensOwn: string | undefined): OwnLensOption[] {
  const out: OwnLensOption[] = shelf.map((l) => ({ value: OWN_PICK + l.id, label: l.name, actsOn: l.actsOn, isPrism: l.actsOn === 'projector' && l.prismFacets > 0 }));
  const on = decodeOwnLens(lensOwn);
  if (on && !shelf.some((l) => l.id === on.id)) out.push({ value: OWN_PICK + on.id, label: `${on.name} (from the show)`, actsOn: on.actsOn, isPrism: on.actsOn === 'projector' && on.prismFacets > 0 });
  return out;
}

/** What a picker shows as chosen: the own lens's value, or the built-in's index as a string. */
export function lensPickValue(s: { lensType?: number; lensOwn?: string }): string {
  const on = decodeOwnLens(s.lensOwn);
  return on ? OWN_PICK + on.id : String(lensTypeIndex(s.lensType));
}

/**
 * The settings patch for a pick. A built-in clears `lensOwn`, so the picker
 * never leaves an own lens drawing under a built-in's name; an own lens
 * keeps `lensType` as it was, which is what comes back when it is cleared.
 */
export function lensPickPatch(
  value: string,
  shelf: readonly OwnLens[],
  lensOwn?: string,
): { lensType: number; lensOwn: string } | { lensOwn: string } | null {
  if (value.startsWith(OWN_PICK)) {
    const id = value.slice(OWN_PICK.length);
    const l = shelf.find((x) => x.id === id);
    if (l) return { lensOwn: encodeOwnLens(l) };
    const on = decodeOwnLens(lensOwn);
    return on && on.id === id ? { lensOwn: lensOwn! } : null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? { lensType: n, lensOwn: '' } : null;
}

/** Whether the dials (f-number, distortion, dispersion) act now: any lens but Classic. */
export function lensDialsActive(s: { lensType?: number; lensOwn?: string }, isClassic: (v: number | undefined) => boolean): boolean {
  return !!decodeOwnLens(s.lensOwn) || !isClassic(s.lensType);
}

/** Whether the prism's turn acts now. */
export function lensPrismActive(s: { lensType?: number; lensOwn?: string }, isPrism: (v: number | undefined) => boolean): boolean {
  const on = decodeOwnLens(s.lensOwn);
  return on ? on.actsOn === 'projector' && on.prismFacets > 0 : isPrism(s.lensType);
}

/**
 * The Lens Type button's next step (the `lens-type` action a MIDI pad or a
 * key can be learned to). With an own lens on, one press puts it away and
 * the built-in it was mounted over comes back; with a built-in on, the next
 * built-in. Before own lenses the action only stepped `lensType`, which with
 * an own lens on would change a setting the plate is not drawing: the press
 * would look dead.
 */
export function nextLensPick(s: { lensType?: number; lensOwn?: string }): { lensType: number; lensOwn: '' } {
  if (decodeOwnLens(s.lensOwn)) return { lensType: lensTypeIndex(s.lensType), lensOwn: '' };
  return { lensType: nextLensTypeIndex(s.lensType), lensOwn: '' };
}
