/**
 * The page `npm run lenspick` draws in (scripts/lenspick.mjs, PLAN 14r-13):
 * the lab's page, with the two things the check needs that the lab does not
 * hand out. The pipeline cache's own switches (`setBehind`, the state the app
 * is in while it builds the rest of its shaders behind the opening show, and
 * `failPipeline`, a build the browser refused), and the projector lens's
 * prepare list, so the check can build the lens's own pass by hand and leave
 * the display it reads from unbuilt, which is the one order of things the
 * check is about. They are here and not in lab-entry.ts because that file is
 * near its size limit and no other check wants them.
 */
import './lab-entry';
import { PipelineCache } from '../src/gpu/kit';
import { PlateProjectorLens } from '../src/gpu/projectorLens';

(window as unknown as { lensPick: unknown }).lensPick = { PipelineCache, PlateProjectorLens };
