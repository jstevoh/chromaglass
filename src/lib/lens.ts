/**
 * One lens model for both the projector path and the camera pass (PLAN 31f-1).
 *
 * Before this, the projector path computed its focus blur box in
 * `lib/projectorFocus.ts`, the lens pass read `lensStop` directly in
 * `gpu/plateUniforms.ts`, and the camera pass (`gpu/camera.ts` and
 * `gpu/wgsl/camera.ts`) ran its own painted lens over the dye's opacity `h`,
 * with a dial for lateral colour and a fixed 0.6 vignette. Nothing held a
 * single description of a lens so that both paths and every downstream pass
 * agreed on focal length, f-number, angle mapping, distortion, relative
 * illumination and glass dispersion.
 *
 * This module turns a Lens Type (defaulting to `'classic'`, which keeps
 * today's picture bit for bit) and its dials into uniforms for both passes:
 *
 *   - Focus / depth of field: 31a's thin-lens disc blur per dish (`focusBoxPx`)
 *     is the projector's focus term; in the camera pass, blur is driven by
 *     real liquid height in millimetres (at 38r's 2 mm rest gap, up to
 *     `AUX_HEIGHT_MAX_MM` = 4 mm) via the thin-lens equation:
 *       c_plate = |z - z_f| * m / (N * (1 + m)),
 *     with magnification `m = sensorWidth / fieldWidth` (matching `lib/glint.ts`).
 *   - Angle mapping & distortion: rectilinear (`r = f tan θ`) or equidistant
 *     fisheye (`r = f θ`), plus Brown–Conrady radial distortion (`k1`, `k2`).
 *   - Dispersion: the `chromatic` dial scales the glass's Abbe number `V`
 *     (dial 0.5 = 1x real glass dispersion; dial 0 = achromatic; dial > 0.5
 *     ramps past real dispersion), setting lateral colour proportionally to 1/V.
 *   - Relative illumination: `cos^4(θ)` times cat's-eye mechanical pupil
 *     vignetting `P(θ)` in linear light, replacing the fixed 0.6 vignette.
 */

import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, DISH_GAP_RANGE, DISH_METRES } from './turntable';
import { IRIS_BLADES, SENSOR_METRES } from './glint';
import {
  type FocusSettings,
  LENS_HEIGHT_M,
  PUPIL_LONG_M,
  PUPIL_SHORT_M,
  STAGE_M,
  focusBoxPx,
} from './projectorFocus';

export type CameraLensTypeId =
  | 'classic'
  | 'standard'
  | 'macro_1_1'
  | 'petzval_swirl'
  | 'anamorphic_2x'
  | 'tilt_shift';
export type LensTypeId = CameraLensTypeId;
export type LensMapping = 'rectilinear' | 'equidistant';

/** Maximum physical height encoded in `aux.z` when the physical camera path runs, mm (4 mm max squeeze gap). */
export const AUX_HEIGHT_MAX_MM = DISH_GAP_RANGE[1] * DISH_GAP_FIELD_METRES * 1000;

/** Default Lens Type: keeps today's projector and camera picture bit for bit. */
export const DEFAULT_LENS_TYPE: LensTypeId = 'classic';

/** Physical optical specification of one lens type (real lens quantities, never filter hacks). */
export interface LensSpec {
  id: string;
  label: string;
  /** True only for `'classic'` so default renders match legacy shader arithmetic bit for bit. */
  legacy: boolean;
  /** Published datasheet or lens-design reference cited for these optical numbers. */
  source?: string;
  /** Focal length, millimetres (camera: 50 mm; overhead head: 320 mm). */
  focalLengthMm: number;
  /** Sensor or stage width across the frame's long side, millimetres (36 mm full-frame sensor). */
  sensorWidthMm: number;
  /** Nominal f-number N (e.g. 2.8, 4.0). */
  fNumber: number;
  /** Projection law from field angle θ to image height r: `r = f tan θ` or `r = f θ`. */
  mapping: LensMapping;
  /** Brown–Conrady radial distortion coefficients k1, k2 in normalized tangent-plane units. */
  k1: number;
  k2: number;
  /** Mechanical pupil cat's-eye vignetting at the frame corner (0 = cos⁴θ only, >0 = barrel clipping). */
  pupilVignette: number;
  /** Relative illumination cosine exponent (4 for real cos⁴θ, 0 for none). */
  cos4Power: number;
  /** Glass Abbe number V_d (crown ~64, flint ~26; higher = less dispersion). */
  abbeV: number;
  /** Lateral chromatic aberration scale at 1x real glass dispersion (Δr/r = dispersionScale / V). */
  dispersionScale: number;
  /** Iris blade count (6 = hexagonal bokeh, 0 = circular). */
  bladeCount: number;
  /** Anamorphic horizontal pupil squeeze (1.0 = round, 2.0 = 2x anamorphic). */
  anamorphicSqueeze: number;
  /** Petzval field curvature radius, millimetres (0 = flat field). */
  petzvalRadiusMm: number;
  /** Overhead projector pupil dimensions [long, short] in millimetres (for 31a focus blur). */
  pupilMm: readonly [number, number];
  /** Minimum optical reproduction ratio m (e.g. 1.0 for a 1:1 macro lens). */
  minMagnification?: number;
  /** Lens-plane tilt angle for Scheimpflug focus plane, degrees (0 = parallel to sensor). */
  tiltDeg?: number;
  /** Azimuth in degrees of the tilt direction vector in screen space (90 = horizontal sharp band). */
  tiltAxisDeg?: number;
}

const SENSOR_MM = SENSOR_METRES * 1000;
const PROJECTOR_CLASSIC_PUPIL_MM: readonly [number, number] = [PUPIL_LONG_M * 1000, PUPIL_SHORT_M * 1000];

/** Camera lens specifications (PLAN 31f-3), each from a cited datasheet or lens-design reference. */
export const CAMERA_LENS_SPECS: Record<Exclude<CameraLensTypeId, 'classic' | 'standard'>, LensSpec> = {
  macro_1_1: {
    id: 'macro_1_1',
    label: 'Macro 1:1',
    legacy: false,
    source: 'Canon EF 100mm f/2.8L Macro IS USM / Nikon 105mm f/2.8G class (f = 100 mm, f/2.8, 1:1 magnification m = 1.0, DoF = 2*N*c*(1+m)/m^2)',
    focalLengthMm: 100,
    sensorWidthMm: SENSOR_MM,
    fNumber: 2.8,
    mapping: 'rectilinear',
    k1: 0,
    k2: 0,
    pupilVignette: 0.15,
    cos4Power: 4,
    abbeV: 64.17,
    dispersionScale: 0.2,
    bladeCount: 9,
    anamorphicSqueeze: 1,
    petzvalRadiusMm: 0,
    pupilMm: PROJECTOR_CLASSIC_PUPIL_MM,
    minMagnification: 1.0,
    tiltDeg: 0,
    tiltAxisDeg: 90,
  },
  petzval_swirl: {
    id: 'petzval_swirl',
    label: 'Petzval swirl',
    legacy: false,
    source: 'Joseph Petzval 1840 portrait doublet / Lomography Petzval 85mm f/2.2 class (f = 85 mm, f/2.2, inward Petzval |R_P| = 110 mm, barrel cat-eye s = 0.68)',
    focalLengthMm: 85,
    sensorWidthMm: SENSOR_MM,
    fNumber: 2.2,
    mapping: 'rectilinear',
    k1: -0.02,
    k2: 0,
    pupilVignette: 0.68,
    cos4Power: 4,
    abbeV: 52,
    dispersionScale: 0.45,
    bladeCount: 0,
    anamorphicSqueeze: 1,
    petzvalRadiusMm: 110,
    pupilMm: PROJECTOR_CLASSIC_PUPIL_MM,
    minMagnification: 0,
    tiltDeg: 0,
    tiltAxisDeg: 90,
  },
  anamorphic_2x: {
    id: 'anamorphic_2x',
    label: 'Anamorphic 2×',
    legacy: false,
    source: 'Cooke Anamorphic/i 50mm T2.3 / Panavision C-Series 50mm 2x class (f = 50 mm, f/2.3, 2.0x horizontal squeeze & desqueeze, 2:1 oval pupil)',
    focalLengthMm: 50,
    sensorWidthMm: SENSOR_MM,
    fNumber: 2.3,
    mapping: 'rectilinear',
    k1: -0.06,
    k2: 0,
    pupilVignette: 0.08,
    cos4Power: 4,
    abbeV: 50,
    dispersionScale: 0.35,
    bladeCount: 0,
    anamorphicSqueeze: 2.0,
    petzvalRadiusMm: 0,
    pupilMm: PROJECTOR_CLASSIC_PUPIL_MM,
    minMagnification: 0,
    tiltDeg: 0,
    tiltAxisDeg: 90,
  },
  tilt_shift: {
    id: 'tilt_shift',
    label: 'Tilt-shift',
    legacy: false,
    source: 'Canon TS-E 45mm f/2.8 / Nikon PC-E 45mm f/2.8D class (f = 45 mm, f/2.8, Scheimpflug lens tilt alpha = 6 deg along 90 deg vertical axis)',
    focalLengthMm: 45,
    sensorWidthMm: SENSOR_MM,
    fNumber: 2.8,
    mapping: 'rectilinear',
    k1: 0,
    k2: 0,
    pupilVignette: 0.2,
    cos4Power: 4,
    abbeV: 56,
    dispersionScale: 0.25,
    bladeCount: 8,
    anamorphicSqueeze: 1,
    petzvalRadiusMm: 0,
    pupilMm: PROJECTOR_CLASSIC_PUPIL_MM,
    minMagnification: 0,
    tiltDeg: 6,
    tiltAxisDeg: 90,
  },
};

/** Built-in lens specifications. `'classic'` preserves legacy pixels; `'standard'` is a 50 mm f/2.8 lens; camera lens types follow PLAN 31f-3. */
export const LENS_SPECS: Record<LensTypeId, LensSpec> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    legacy: true,
    focalLengthMm: 50,
    sensorWidthMm: SENSOR_MM,
    fNumber: 4,
    mapping: 'rectilinear',
    k1: 0,
    k2: 0,
    pupilVignette: 0,
    cos4Power: 0,
    abbeV: 58,
    dispersionScale: 0,
    bladeCount: IRIS_BLADES,
    anamorphicSqueeze: 1,
    petzvalRadiusMm: 0,
    pupilMm: PROJECTOR_CLASSIC_PUPIL_MM,
  },
  standard: {
    id: 'standard',
    label: 'Standard 50 mm',
    legacy: false,
    focalLengthMm: 50,
    sensorWidthMm: SENSOR_MM,
    fNumber: 2.8,
    mapping: 'rectilinear',
    k1: 0,
    k2: 0,
    pupilVignette: 0.25,
    cos4Power: 4,
    abbeV: 50,
    dispersionScale: 0.35,
    bladeCount: IRIS_BLADES,
    anamorphicSqueeze: 1,
    petzvalRadiusMm: 0,
    pupilMm: PROJECTOR_CLASSIC_PUPIL_MM,
  },
  macro_1_1: CAMERA_LENS_SPECS.macro_1_1,
  petzval_swirl: CAMERA_LENS_SPECS.petzval_swirl,
  anamorphic_2x: CAMERA_LENS_SPECS.anamorphic_2x,
  tilt_shift: CAMERA_LENS_SPECS.tilt_shift,
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const fin = (v: number | undefined, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Resolve a LensTypeId or partial LensSpec into a complete LensSpec. */
export function resolveLensSpec(lens?: LensTypeId | Partial<LensSpec>): LensSpec {
  if (!lens || lens === 'classic') return LENS_SPECS.classic;
  if (typeof lens === 'string') return LENS_SPECS[lens] ?? LENS_SPECS.classic;
  const base = lens.legacy ? LENS_SPECS.classic : LENS_SPECS.standard;
  return {
    ...base,
    ...lens,
    legacy: lens.legacy ?? false,
    pupilMm: lens.pupilMm ?? base.pupilMm,
  };
}

/**
 * Effective Abbe number V for the `chromatic` dial (0 = achromatic/Infinity,
 * 0.5 = 1x the glass's real V, >0.5 = ramped past real dispersion).
 */
export function effectiveAbbeV(chromaticDial: number, abbeV: number): number {
  const c = Math.max(0, fin(chromaticDial, 0));
  if (c <= 0) return Infinity;
  return Math.max(1, fin(abbeV, 50)) / (2 * c);
}

/**
 * Dimensionless lateral chromatic magnification ratio `Δr / r` between red and
 * blue from glass Abbe number V and the `chromatic` dial.
 */
export function abbeLateralShift(chromaticDial: number, abbeV: number, dispersionScale = 0.35): number {
  const vEff = effectiveAbbeV(chromaticDial, abbeV);
  if (!Number.isFinite(vEff)) return 0;
  return Math.max(0, fin(dispersionScale, 0.35)) / vEff;
}

/** Forward Brown–Conrady radial distortion in tangent-plane units `(x_u, y_u) -> (x_d, y_d)`. */
export function brownConradyMap(xu: number, yu: number, k1: number, k2 = 0): [number, number] {
  const r2 = xu * xu + yu * yu;
  const s = 1 + k1 * r2 + k2 * r2 * r2;
  return [xu * s, yu * s];
}

/** Inverse Brown–Conrady radial distortion via Newton–Raphson `(x_d, y_d) -> (x_u, y_u)`. */
export function brownConradyInvert(xd: number, yd: number, k1: number, k2 = 0): [number, number] {
  const rd = Math.hypot(xd, yd);
  if (rd < 1e-6 || (k1 === 0 && k2 === 0)) return [xd, yd];
  let ru = rd;
  for (let i = 0; i < 6; i++) {
    const r2 = ru * ru;
    const r4 = r2 * r2;
    const g = ru * (1 + k1 * r2 + k2 * r4) - rd;
    const gp = Math.max(0.1, 1 + 3 * k1 * r2 + 5 * k2 * r4);
    ru = Math.max(0, ru - g / gp);
  }
  const scale = ru / rd;
  return [xd * scale, yd * scale];
}

/**
 * Forward Brown–Conrady UV mapping of an undistorted plate coordinate `(u, v)`
 * to where it lands on the distorted sensor in normalized `[0, 1]` UV space.
 */
export function brownConradyUv(
  u: number,
  v: number,
  width: number,
  height: number,
  lens: LensTypeId | Partial<LensSpec>,
  distortionScale = 1,
): [number, number] {
  const spec = resolveLensSpec(lens);
  const aspect = width / Math.max(1, height);
  const sensorMmPerRad = spec.sensorWidthMm / Math.max(aspect, 1);
  const f = Math.max(1, spec.focalLengthMm);
  const sq = Math.max(0.5, fin(spec.anamorphicSqueeze, 1));
  const radU = [(u - 0.5) * aspect, v - 0.5];
  const xu = (radU[0] * sensorMmPerRad) / (f * sq);
  const yu = (radU[1] * sensorMmPerRad) / f;
  const ru = Math.hypot(xu, yu);
  let px = xu;
  let py = yu;
  if (spec.mapping === 'equidistant' && ru > 1e-6) {
    const theta = Math.atan(ru);
    const s = theta / ru;
    px *= s;
    py *= s;
  }
  const [xd, yd] = brownConradyMap(px, py, spec.k1 * distortionScale, spec.k2 * distortionScale);
  const radD = [(xd * sq * f) / sensorMmPerRad, (yd * f) / sensorMmPerRad];
  return [radD[0] / aspect + 0.5, radD[1] + 0.5];
}

/**
 * Mechanical cat's-eye pupil overlap fraction for two circular stops offset by `2 * s`
 * radii (`s = 0` at centre -> 1, `s >= 1` -> 0).
 */
export function pupilOverlap(s: number): number {
  if (s <= 0) return 1;
  if (s >= 1) return 0;
  return (2 / Math.PI) * (Math.acos(s) - s * Math.sqrt(1 - s * s));
}

/**
 * Bounding radial and tangential half-axes `[aRadial, aTangential]` of the cat's-eye
 * pupil lune `(abs(u_r) + s)^2 + u_t^2 <= 1` at normalized pupil offset `s`.
 */
export function catseyePupilBounds(s: number): [number, number] {
  const sc = clamp01(fin(s, 0));
  return [1 - sc, Math.sqrt(Math.max(0, 1 - sc * sc))];
}

/**
 * Linear-light relative illumination at output pixel `(u, v)`: `cos^cos4Power(θ)`
 * times mechanical cat's-eye pupil overlap `P(θ)`.
 */
export function relativeIllumination(
  u: number,
  v: number,
  width: number,
  height: number,
  lens: LensTypeId | Partial<LensSpec>,
  vignetteScale = 1,
  distortionScale = 1,
): number {
  const spec = resolveLensSpec(lens);
  const aspect = width / Math.max(1, height);
  const sensorMmPerRad = spec.sensorWidthMm / Math.max(aspect, 1);
  const f = Math.max(1, spec.focalLengthMm);
  const sq = Math.max(0.5, fin(spec.anamorphicSqueeze, 1));
  const rad = [(u - 0.5) * aspect, v - 0.5];
  const xd = (rad[0] * sensorMmPerRad) / (f * sq);
  const yd = (rad[1] * sensorMmPerRad) / f;
  const [xu, yu] = brownConradyInvert(xd, yd, spec.k1 * distortionScale, spec.k2 * distortionScale);
  const rUndist = Math.hypot(xu, yu);
  const theta = spec.mapping === 'equidistant' ? Math.min(rUndist, 1.56) : Math.atan(rUndist);
  const cosTerm = spec.cos4Power > 0 ? Math.pow(Math.max(0, Math.cos(theta)), spec.cos4Power) : 1;
  const rEdge = (Math.hypot((0.5 * aspect) / sq, 0.5) * sensorMmPerRad) / f;
  const sPupil = spec.pupilVignette * vignetteScale * (rUndist / Math.max(1e-5, rEdge));
  return cosTerm * pupilOverlap(sPupil);
}

/** Effective optical magnification `m` for a lens spec and closeup `zoom` (respecting `minMagnification`). */
export function effectiveMagnification(
  spec: Pick<LensSpec, 'sensorWidthMm' | 'minMagnification'>,
  zoom = 1,
): number {
  const z = Math.max(1, fin(zoom, 1));
  const frameM = ((spec.sensorWidthMm * 1e-3) * 1.5 * z) / DISH_METRES;
  return Math.max(Math.max(0, fin(spec.minMagnification, 0)), frameM);
}

/** Macro depth-of-field law: total sharp band in millimetres `2 * N * c * (1 + m) / m^2`. */
export function macroTotalDofMm(fNumber: number, magnification: number, cocMm = 0.03): number {
  const m = Math.max(1e-4, fin(magnification, 1));
  return (2 * Math.max(0.5, fin(fNumber, 2.8)) * Math.max(0, cocMm) * (1 + m)) / (m * m);
}

/**
 * Thin-lens circle-of-confusion radius in screen pixels for a point at real height
 * `zMm` when focused at `focusMm`, at f-number `fNumber` and closeup zoom `zoom`.
 * Matches `lib/glint.ts` `defocusRadiusPx` when `minMagnification = 0`.
 */
export function thinLensCocRadiusPx(
  zMm: number,
  focusMm: number,
  fNumber: number,
  zoom: number,
  maxRes: number,
  sensorWidthMm = SENSOR_MM,
  minMagnification = 0,
): number {
  const m = effectiveMagnification({ sensorWidthMm, minMagnification }, zoom);
  const dzMm = Math.abs(zMm - focusMm);
  const cocSensorMm = (dzMm * m * m) / (Math.max(0.5, fNumber) * (1 + m));
  return 0.5 * cocSensorMm * (maxRes / Math.max(1, sensorWidthMm));
}

/**
 * Petzval field curvature circle-of-confusion radius in screen pixels at image
 * radius `rImgMm` on the sensor (inward focal sag `r^2 / (2 * R_P)`).
 */
export function petzvalCocRadiusPx(
  rImgMm: number,
  fNumber: number,
  magnification: number,
  petzvalRadiusMm: number,
  maxRes: number,
  sensorWidthMm = SENSOR_MM,
): number {
  if (!(petzvalRadiusMm > 0)) return 0;
  const m = Math.max(1e-4, magnification);
  const cocSensorMm = (rImgMm * rImgMm) / (2 * Math.max(0.5, fNumber) * (1 + m) * petzvalRadiusMm);
  return 0.5 * cocSensorMm * (maxRes / Math.max(1, sensorWidthMm));
}

/**
 * Scheimpflug focal height `zMm` (mm above the bottom glass) as a function of
 * sensor coordinate `xImgMm` along the tilt direction, where `1/d_i + 1/d_o = 1/f`.
 */
export function scheimpflugFocusZMm(
  xImgMm: number,
  focusMm: number,
  focalLengthMm: number,
  magnification: number,
  tiltDeg: number,
): number {
  const f = Math.max(1, focalLengthMm);
  const m = Math.max(1e-4, magnification);
  const alpha = (fin(tiltDeg, 0) * Math.PI) / 180;
  if (Math.abs(alpha) < 1e-6) return focusMm;
  const cosT = Math.cos(alpha);
  const sinT = Math.sin(alpha);
  const si = f * (1 + m);
  const so = f * (1 + 1 / m);
  const di = Math.max(f * 1.001, si + xImgMm * sinT);
  const doSharp = (f * di) / (di - f);
  return focusMm + so - (doSharp - (xImgMm / m) * sinT);
}

/**
 * Thin-lens Scheimpflug circle-of-confusion radius in screen pixels at sensor
 * coordinate `xImgMm` and surface height `zMm`.
 */
export function scheimpflugCocRadiusPx(
  xImgMm: number,
  zMm: number,
  focusMm: number,
  focalLengthMm: number,
  fNumber: number,
  magnification: number,
  tiltDeg: number,
  maxRes: number,
  sensorWidthMm = SENSOR_MM,
): number {
  const f = Math.max(1, focalLengthMm);
  const m = Math.max(1e-4, magnification);
  const alpha = (fin(tiltDeg, 0) * Math.PI) / 180;
  const sinT = Math.sin(alpha);
  const si = f * (1 + m);
  const so = f * (1 + 1 / m);
  const di = Math.max(f * 1.001, si + xImgMm * sinT);
  const doDist = Math.max(1, (xImgMm / m) * sinT + (so - (zMm - focusMm)));
  const cocSensorMm = 0.5 * (f / Math.max(0.5, fNumber)) * di * Math.abs(1 / di + 1 / doDist - 1 / f);
  return cocSensorMm * (maxRes / Math.max(1, sensorWidthMm));
}

/**
 * Theoretical 10–90% step-edge blur width in pixels for a uniform bokeh disc of
 * radius `radiusPx`: analytically `F(t) = (acos(-t) + t sqrt(1 - t^2)) / pi` crosses
 * 0.1 and 0.9 at `t = +-0.6860`, giving `1.3720 * radiusPx`.
 */
export function thinLensEdgeWidth1090Px(radiusPx: number): number {
  return 1.372 * Math.max(0, radiusPx);
}

/** Input settings for `lensToCameraUniforms`. */
export interface CameraLensInput {
  time: number;
  amount: number;
  refraction: number;
  chromatic: number;
  focus: number;
  aperture: number;
  dither: number;
  bloom: number;
  light?: number;
  lensType?: LensTypeId;
  lensSpec?: Partial<LensSpec>;
  fNumber?: number;
  distortion?: number;
  vignette?: number;
  zoom?: number;
  tiltDeg?: number;
  tiltAxisDeg?: number;
}

/** Resolved uniforms written into `CAMERA_LAYOUT` by `gpu/camera.ts`. */
export interface CameraLensUniforms {
  resolution: [number, number];
  time: number;
  amount: number;
  refraction: number;
  chromatic: number;
  focus: number;
  aperture: number;
  bloom: number;
  filmic: number;
  vignette: number;
  grain: number;
  dither: number;
  lightModel: number;
  lensMode: number;
  mapping: number;
  focalLengthMm: number;
  sensorWidthMm: number;
  cocScale: number;
  k1: number;
  k2: number;
  abbeV: number;
  caScale: number;
  pupilVignette: number;
  cos4Power: number;
  sensorEdgeTan: number;
  anamorphicSqueeze: number;
  petzvalScale: number;
  tiltRad: number;
  tiltDir: [number, number];
  scheimpflugSi: number;
  scheimpflugSo: number;
  scheimpflugM: number;
  scheimpflugStop: number;
  /** Effective optical magnification `m` (informational for checks and readouts). */
  magnification: number;
  /** Effective f-number used (informational for checks and readouts). */
  fNumber: number;
}

/** Turn a Lens Type and camera dials into the full uniform pack for `WebGPUCamera`. */
export function lensToCameraUniforms(view: CameraLensInput, width: number, height: number): CameraLensUniforms {
  const spec = resolveLensSpec(view.lensSpec ?? view.lensType);
  const amount = clamp01(view.amount);
  const refraction = clamp01(view.refraction);
  const chromatic = Math.max(0, fin(view.chromatic, 0));
  const aperture = clamp01(view.aperture);
  const bloom = clamp01(view.bloom);
  const lightModel = view.light ?? 0;

  if (spec.legacy) {
    return {
      resolution: [width, height],
      time: view.time,
      amount,
      refraction,
      chromatic: clamp01(chromatic),
      focus: clamp01(view.focus),
      aperture,
      bloom,
      filmic: 1,
      vignette: 0.6,
      grain: 0.6,
      dither: view.dither,
      lightModel,
      lensMode: 0,
      mapping: 0,
      focalLengthMm: spec.focalLengthMm,
      sensorWidthMm: spec.sensorWidthMm,
      cocScale: 0,
      k1: 0,
      k2: 0,
      abbeV: spec.abbeV,
      caScale: 0,
      pupilVignette: 0,
      cos4Power: 0,
      sensorEdgeTan: 1,
      anamorphicSqueeze: 1,
      petzvalScale: 0,
      tiltRad: 0,
      tiltDir: [0, 1],
      scheimpflugSi: spec.focalLengthMm,
      scheimpflugSo: spec.focalLengthMm,
      scheimpflugM: 1,
      scheimpflugStop: 0,
      magnification: 1,
      fNumber: spec.fNumber,
    };
  }

  const maxRes = Math.max(1, width, height);
  const aspect = width / Math.max(1, height);
  const zoom = Math.max(1, fin(view.zoom, 1));
  const focusMm = clamp01(view.focus) * AUX_HEIGHT_MAX_MM;
  const magnification = effectiveMagnification(spec, zoom);

  // Explicit `fNumber` sets the aperture stop directly; otherwise `aperture` dial scales the spec's f-number
  // (`aperture = 0` closes DoF to 0, `aperture = 0.5` is the spec's nominal fNumber, `1.0` opens 1 stop brighter).
  const explicitStop = typeof view.fNumber === 'number' && Number.isFinite(view.fNumber) && view.fNumber > 0;
  const fNumber = explicitStop
    ? Math.max(0.5, view.fNumber!)
    : spec.fNumber / Math.max(0.1, 2 * Math.max(0.05, aperture));
  const dofActive = explicitStop || aperture > 0.001;
  const cocScale = dofActive
    ? thinLensCocRadiusPx(1, 0, fNumber, zoom, maxRes, spec.sensorWidthMm, spec.minMagnification ?? 0)
    : 0;

  const distScale = Math.max(0, fin(view.distortion, 1));
  const vigScale = Math.max(0, fin(view.vignette, 1));
  const sensorMmPerRad = spec.sensorWidthMm / Math.max(aspect, 1);
  const f = Math.max(1, spec.focalLengthMm);
  const sq = Math.max(0.5, fin(spec.anamorphicSqueeze, 1));
  const sensorEdgeTan = (Math.hypot((0.5 * aspect) / sq, 0.5) * sensorMmPerRad) / f;
  const petzvalScale = dofActive && spec.petzvalRadiusMm > 0
    ? petzvalCocRadiusPx(1, fNumber, magnification, spec.petzvalRadiusMm, maxRes, spec.sensorWidthMm)
    : 0;
  const tiltDeg = fin(view.tiltDeg, spec.tiltDeg ?? 0);
  const tiltRad = (tiltDeg * Math.PI) / 180;
  const tiltAxisRad = (fin(view.tiltAxisDeg, spec.tiltAxisDeg ?? 90) * Math.PI) / 180;

  return {
    resolution: [width, height],
    time: view.time,
    amount,
    refraction,
    chromatic,
    focus: focusMm,
    aperture,
    bloom,
    filmic: 1,
    vignette: vigScale,
    grain: 0.6,
    dither: view.dither,
    lightModel,
    lensMode: 1,
    mapping: spec.mapping === 'equidistant' ? 1 : 0,
    focalLengthMm: f,
    sensorWidthMm: spec.sensorWidthMm,
    cocScale,
    k1: spec.k1 * distScale,
    k2: spec.k2 * distScale,
    abbeV: Math.min(1e6, effectiveAbbeV(chromatic, spec.abbeV)),
    caScale: abbeLateralShift(chromatic, spec.abbeV, spec.dispersionScale),
    pupilVignette: spec.pupilVignette,
    cos4Power: spec.cos4Power,
    sensorEdgeTan,
    anamorphicSqueeze: sq,
    petzvalScale,
    tiltRad,
    tiltDir: [Math.cos(tiltAxisRad), Math.sin(tiltAxisRad)],
    scheimpflugSi: f * (1 + magnification),
    scheimpflugSo: f * (1 + 1 / Math.max(1e-4, magnification)),
    scheimpflugM: magnification,
    scheimpflugStop: dofActive ? fNumber : 0,
    magnification,
    fNumber,
  };
}

/** Input settings for `lensToPlateUniforms`. */
export interface PlateLensInput {
  lens?: LensTypeId | Partial<LensSpec>;
  focusSettings: FocusSettings;
  twoProjectors: boolean;
  longPx: number;
  zoom: number;
  rack?: ArrayLike<number>;
  lensStop?: number;
  cameraOn?: boolean;
}

/** Uniform values shared from the one lens model into `fillPlateUniforms`. */
export interface PlateLensUniforms {
  /** Defocus box half-widths [ax, ay, bx, by] in pixels (31a / 51b thin-lens disc). */
  projFocus: Float32Array;
  /** Effective lens stop (f-number) for the lens pass and specks. */
  lensStop: number;
  /** `cameraOn` integer flag: 0 off, 1 classic legacy aux, 2 physical surface height in mm. */
  cameraOn: number;
}

/**
 * Compute the plate projector path's lens uniforms from the same lens model so
 * nothing downstream is told two things about one lens.
 */
export function lensToPlateUniforms(
  outFocusBox: Float32Array,
  input: PlateLensInput,
): PlateLensUniforms {
  const spec = resolveLensSpec(input.lens);
  focusBoxPx(outFocusBox, input.focusSettings, input.twoProjectors, input.longPx, input.zoom, input.rack);
  if (!spec.legacy) {
    // Scale 31a's focus blur by the lens pupil ratio relative to Classic overhead's pupil
    // (32x16 mm at 360 mm object distance, 320 mm focal length), or by f-number ratio.
    const sx = spec.pupilMm[0] / PROJECTOR_CLASSIC_PUPIL_MM[0];
    const sy = spec.pupilMm[1] / PROJECTOR_CLASSIC_PUPIL_MM[1];
    outFocusBox[0] *= sx;
    outFocusBox[1] *= sy;
    outFocusBox[2] *= sx;
    outFocusBox[3] *= sy;
  }
  const rawStop = typeof input.lensStop === 'number' && Number.isFinite(input.lensStop)
    ? input.lensStop
    : spec.fNumber;
  const lensStop = spec.legacy
    ? Math.max(1.4, Math.min(22, rawStop))
    : Math.max(0.7, Math.min(32, rawStop));
  const cameraOn = !input.cameraOn ? 0 : spec.legacy ? 1 : 2;
  return { projFocus: outFocusBox, lensStop, cameraOn };
}

export { DISH_METRES, DISH_GAP_METRES, LENS_HEIGHT_M, STAGE_M };
