/**
 * A picture going into a texture, whichever way it reached this thread.
 *
 * On a page a picture is something a canvas draws: an image, a canvas, a
 * playing video, a bitmap. `copyExternalImageToTexture` takes those and
 * nothing else. The Mac app's plate is drawn by a helper process with no
 * canvas and no such picture in it, so the client's logo reached it as bytes
 * and was never drawn over the liquid (PLAN 13-native-6c-4, and 37x-12e
 * before it, which got as far as pouring those bytes). Bytes have a copy of
 * their own, `writeTexture`, and it needs no picture type at all, so what was
 * missing was one place that knows both. This is it: the plate's `setSource`
 * and the chain's `setMark` each hand their picture here.
 *
 * The two land the same texels. The bytes are RGBA rows, top row first, the
 * colour not multiplied by its alpha, and `copyExternalImageToTexture` with
 * its defaults writes exactly that order (no flip, nothing premultiplied in
 * the destination). `npm run enginehelper` draws the mark from bytes and
 * reads that it stands the right way up and in its own colours.
 */

/** A picture's own bytes: RGBA rows, top row first, straight alpha. */
export interface PicturePixels { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

/** Anything the plate or the chain can be given to draw. */
export type PictureSource = CanvasImageSource | PicturePixels;

/** Whether this picture is its bytes. No picture a canvas draws has a `data`. */
export const isPixels = (image: PictureSource): image is PicturePixels =>
  ArrayBuffer.isView((image as Partial<PicturePixels>).data);

/** Copies a picture into the corner of an rgba8unorm texture, `width` by `height` of it. */
export function copyPicture(queue: GPUQueue, image: PictureSource, texture: GPUTexture, width: number, height: number): void {
  if (isPixels(image)) {
    queue.writeTexture(
      { texture },
      image.data as Uint8Array<ArrayBuffer>,
      // The row is the picture's own width, which is not the copy's if a caller asks for less of it.
      { bytesPerRow: image.width * 4, rowsPerImage: image.height },
      [Math.min(width, image.width), Math.min(height, image.height)],
    );
    return;
  }
  queue.copyExternalImageToTexture({ source: image as GPUCopyExternalImageSource }, { texture }, [width, height]);
}
