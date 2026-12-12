/**
 * Uniforms for the projector lens pass (`gpu/projectorLens.ts`, `wgsl/projectorLens.ts`,
 * PLAN 31f-2), derived once from `src/lib/lens.ts` (`lensToProjectorUniforms`).
 */

import { layOut, wgslStruct, type Field } from '../uniforms';

export const PROJECTOR_LENS_FIELDS: Field[] = [
  { name: 'resolution', type: 'vec2f' },
  { name: 'caScale', type: 'f32', note: 'lateral chromatic aberration ratio from 1/V_d' },
  { name: 'cos4Power', type: 'f32', note: 'relative illumination cosine exponent (4 for cos^4 theta, 1 for equidistant fisheye cos theta)' },
  { name: 'focalLengthMm', type: 'f32', note: 'projector head lens focal length, millimetres' },
  { name: 'k1', type: 'f32', note: 'Brown-Conrady radial distortion k1' },
  { name: 'k2', type: 'f32', note: 'Brown-Conrady radial distortion k2' },
  { name: 'mapping', type: 'f32', note: '0 = rectilinear r = f*tan(theta), 1 = equidistant r = f*theta' },
  { name: 'petzvalCoeffPx', type: 'f32', note: 'Petzval corner CoC radius coefficient in pixels per unit squared stage radius' },
  { name: 'prismAngleRad', type: 'f32', note: 'multi-facet prism rotation angle, radians (hand or cord)' },
  { name: 'prismBlurPx', type: 'f32', note: 'optical blur radius per prism facet copy, pixels' },
  { name: 'prismCenterWeight', type: 'f32', note: 'weight of unshifted central facet relative to each outer wedge facet' },
  { name: 'prismFacets', type: 'f32', note: 'number of symmetric outer wedge prism facets (0 = off)' },
  { name: 'prismTanB', type: 'f32', note: 'tan(delta_F) at Fraunhofer F-line (486.13 nm)' },
  { name: 'prismTanG', type: 'f32', note: 'tan(delta_d) at Fraunhofer d-line (587.56 nm)' },
  { name: 'prismTanR', type: 'f32', note: 'tan(delta_C) at Fraunhofer C-line (656.27 nm)' },
  { name: 'pupilVignette', type: 'f32', note: 'mechanical cat-eye barrel vignetting factor at corner' },
  { name: 'sensorEdgeTan', type: 'f32', note: 'corner radius on stage over focal length' },
  { name: 'sensorWidthMm', type: 'f32', note: 'stage width across frame long side, millimetres (285 mm)' },
  { name: 'vignette', type: 'f32', note: 'vignette dial multiplier (1.0 = real lens falloff)' },
  { name: 'finishMode', type: 'i32', note: 'pictureOut finish mode (0, 1, 2)' },
];

export const PROJECTOR_LENS_LAYOUT = layOut(PROJECTOR_LENS_FIELDS);

export const PROJECTOR_LENS_STRUCT = wgslStruct('ProjectorLens', PROJECTOR_LENS_LAYOUT);
