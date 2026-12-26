/**
 * What the camera is told, declared once (docs/webgpu-plan.md, P3).
 *
 * These are the GLSL's `u_` uniforms in `lib/cameraPass.ts`, name for name
 * with the prefix dropped: `u_aperture` is `U.aperture`. As with the
 * composite's table, `gpu/uniforms.ts` works out the offsets and generates
 * both the struct and the writer, so the shader and the code that fills its
 * buffer cannot drift apart.
 *
 * The two textures — the plate as drawn, and the aux attachment carrying the
 * normal, the dye's height and the bubble mask — are bindings, not fields.
 */

import { layOut, wgslStruct, type Field } from '../uniforms';

export const CAMERA_FIELDS: Field[] = [
  { name: 'resolution', type: 'vec2f' },
  { name: 'abbeV', type: 'f32', note: 'effective glass Abbe number V (from chromatic dial and Lens Type)' },
  { name: 'amount', type: 'f32', note: 'the camera as a whole, 0..1 (0 = pass-through)' },
  { name: 'anamorphicSqueeze', type: 'f32', note: 'horizontal pupil squeeze factor (1.0 round, 2.0 anamorphic)' },
  { name: 'aperture', type: 'f32', note: 'how fast things go soft away from the focal plane' },
  { name: 'axialMm', type: 'vec2f', note: 'where red and blue focus over green, millimetres (axial colour, PLAN 52-9d); 0 0 is none' },
  { name: 'bladeCount', type: 'f32', note: 'iris blade count (0 = round, >= 3 = N-sided polygon bokeh)' },
  { name: 'bloom', type: 'f32', note: 'glow around the highlights' },
  { name: 'caScale', type: 'f32', note: 'lateral chromatic magnification ratio from 1/V (0 when achromatic)' },
  { name: 'chromatic', type: 'f32', note: 'colour fringing at refracting edges and the frame’s corners' },
  { name: 'cocScale', type: 'f32', note: 'thin-lens circle of confusion radius in pixels per mm of |z - focus|' },
  { name: 'cos4Power', type: 'f32', note: 'relative illumination cosine exponent (4.0 for cos^4 theta)' },
  { name: 'dither', type: 'f32', note: '1 onto the canvas, 0 into the post chain' },
  { name: 'filmic', type: 'f32', note: 'the sensor’s roll-off (ACES) against a straight clamp' },
  { name: 'focalLengthMm', type: 'f32', note: 'lens focal length, millimetres' },
  { name: 'focus', type: 'f32', note: 'the focal plane: 0..1 on classic, or millimetres above the glass on physical lens' },
  { name: 'glareCore', type: 'f32', note: 'share of the GSF inside the unresolved sub-mip core (glareCore + sum(glareW) = 1)' },
  { name: 'glareFar', type: 'vec4f', note: 'the far glare grid: its size in texels, then the frame’s size on it (PLAN 38q-1d)' },
  { name: 'glareLevels', type: 'f32', note: 'number of near glare mips; the far levels follow them (0 when inactive)' },
  { name: 'glareW0', type: 'vec4f', note: 'GSF weights for glare levels 0..3, near mips then far grids (PLAN 38q-1b, 38q-1d)' },
  { name: 'glareW1', type: 'vec4f', note: 'GSF weights for glare levels 4..7, near mips then far grids (PLAN 38q-1b, 38q-1d)' },
  { name: 'glareW2', type: 'vec4f', note: 'GSF weights for glare levels 8..11, near mips then far grids (PLAN 38q-1b, 38q-1d)' },
  { name: 'grain', type: 'f32' },
  { name: 'k1', type: 'f32', note: 'Brown-Conrady radial distortion k1' },
  { name: 'k2', type: 'f32', note: 'Brown-Conrady radial distortion k2' },
  { name: 'lensMode', type: 'f32', note: '0 = classic legacy camera, 1 = physical lens model (PLAN 31f-1)' },
  { name: 'lightModel', type: 'f32', note: 'Light: the dial, above 0 when the scene is unclipped light and so is what the camera hands on (Physical, PLAN 52-2)' },
  { name: 'mapping', type: 'f32', note: '0 = rectilinear r=f*tan(theta), 1 = equidistant fisheye r=f*theta' },
  { name: 'pupilVignette', type: 'f32', note: 'mechanical pupil cat-eye vignetting at the frame corner' },
  { name: 'petzvalScale', type: 'f32', note: 'Petzval field curvature CoC radius in px per mm^2 of r_img^2 (0 = flat field)' },
  { name: 'refraction', type: 'f32', note: 'how much the dye and the bubbles bend what is under them' },
  { name: 'scheimpflugM', type: 'f32', note: 'effective optical magnification m for Scheimpflug tilt-shift' },
  { name: 'scheimpflugSi', type: 'f32', note: 'nominal sensor-to-lens distance f*(1+m) in mm' },
  { name: 'scheimpflugSo', type: 'f32', note: 'nominal object-to-lens distance f*(1+1/m) in mm' },
  { name: 'scheimpflugStop', type: 'f32', note: 'effective f-number for Scheimpflug diopter CoC (0 when DoF inactive)' },
  { name: 'sensorEdgeTan', type: 'f32', note: 'corner radius on sensor over focal length (tan theta max)' },
  { name: 'sensorWidthMm', type: 'f32', note: 'sensor width across long side, millimetres (36 mm full frame)' },
  { name: 'tiltDir', type: 'vec2f', note: 'unit vector in screen space along lens tilt direction' },
  { name: 'tiltRad', type: 'f32', note: 'Scheimpflug lens plane tilt angle, radians (0 = untilted)' },
  { name: 'time', type: 'f32' },
  { name: 'vignette', type: 'f32' },
];

export const CAMERA_LAYOUT = layOut(CAMERA_FIELDS);

/** The struct the shader includes. */
export const CAMERA_STRUCT = wgslStruct('Camera', CAMERA_LAYOUT);
