/**
 * The copies of the wall's canvas that are made inside the frame task.
 *
 * A presented WebGPU canvas read outside the task that drew it answers
 * black, not an error, so whatever wants the wall's picture on its own clock
 * takes a copy here, as the frame task draws it: the remote's Draw, a small
 * copy while a pad is asking (lib/padPicture.ts), and the Live Show, its
 * staging canvases while it is on air (lib/liveFrame.ts, 37x-4d-6, where a
 * stream read on its own clock was black on SwiftShader and on Metal), and a
 * TV at home, its stage while one is connected (lib/tvFeed.ts, PLAN 12-tv), and
 * NDI® Out in the Mac app, its stage while it is on (lib/ndiOut.ts, PLAN 13.3),
 * and the Record button's take, asked for a frame per image (lib/takeFrame.ts,
 * PLAN 47p-7c-2w-e-5). One
 * call from the frame loop, so a new copy is a line here and not in
 * LiquidVisualizer (19ai-10). Each tap is cheap when nobody is asking.
 *
 * With the engine in its worker (`?engine=worker`) the frame task runs there,
 * where nobody has ever asked for a copy, so the last line hands the frame on
 * to the page, which makes them (lib/copies/frameCopies.ts, PLAN 50d-5e-8).
 */
import { tapPadPicture } from './padPicture';
import { tapLiveFrame, liveFrameWanted } from './liveFrame';
import { tapTvFeed, tvFeedWanted } from './tvFeed';
import { tapNdiFrame, ndiWanted } from './ndiOut';
import { tapTakeFrame } from './takeFrame';
import { copyHeld, sayFrameDrawn } from './copies/frameCopies';

export function tapFrameCopies(canvas: HTMLCanvasElement, stackCanvas: HTMLCanvasElement | null = null): void {
  tapPadPicture(canvas);
  tapLiveFrame('plate', canvas);
  if (stackCanvas) tapLiveFrame('stack', stackCanvas);
  tapTvFeed(canvas);
  tapNdiFrame(canvas);
  tapTakeFrame();
  sayFrameDrawn(stackCanvas);
}

/**
 * Whether a copy that leaves the machine is being taken: the Live Show, a TV,
 * NDI Out. An HDR screen's frame is finished in standard range while one is
 * (PLAN 52-3, lib/screenRange.ts), because the copy is 8-bit and the browser
 * clamps an extended canvas at white on the way into it. The pad's small
 * picture is left out: it is a controller's thumbnail, and a pad left
 * connected for a show would otherwise keep the wall SDR all night.
 */
export function frameCopiesWanted(): boolean {
  if (copyHeld('tv') || copyHeld('ndi')) return true;
  return liveFrameWanted('plate') || tvFeedWanted() || ndiWanted();
}
