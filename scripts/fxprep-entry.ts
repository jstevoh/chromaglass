/**
 * The page `npm run fxprep` asks its questions in (scripts/fxprep.mjs): the
 * lab's page, with the prepare lists the check reads and the two passes it
 * makes by hand. They are here and not in lab-entry.ts because that file is
 * near its size limit and no other check wants them.
 */
import './lab-entry';
import { PipelineCache } from '../src/gpu/kit';
import { WebGPUPostChain, PICTURE_FORMAT } from '../src/gpu/post';
import { WebGPULivingMatterPass } from '../src/gpu/livingMatterPass';
import { WebGPUOpticsPass } from '../src/gpu/opticsPass';
import { WebGPUPourMapPass } from '../src/gpu/pourMapPass';
import { WebGPUFluid } from '../src/gpu/fluid';
import { WebGPUPlate } from '../src/gpu/plate';
import { openingOf } from '../src/gpu/opening';

(window as unknown as { fxPrep: unknown }).fxPrep = { PipelineCache, WebGPUPostChain, PICTURE_FORMAT, WebGPULivingMatterPass, WebGPUOpticsPass, WebGPUPourMapPass, WebGPUFluid, WebGPUPlate, openingOf };
