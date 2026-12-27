/**
 * A picture's bytes made smaller, with no canvas (PLAN 13-native-6c-4).
 *
 * A still poured in the Mac app goes to its helper as a line of text, so its
 * size is the line's: the desk pours an upload at its full size, and a phone's
 * photo is 48 MB of RGBA, 64 MB as base64. The pour reads one colour for each
 * cell of the liquid it lands on, about 320 by 200 of them, so all but a
 * sliver of that would be read by nobody. It is made smaller here first, on
 * the page.
 *
 * Each pixel of the small picture is the average of the box of pixels it
 * covers, the edge ones by the share of them inside it. That is light added
 * up, which is what a smaller print of a picture is. Colour is weighed by its
 * alpha: a clear pixel has a colour in its bytes and no dye on the plate, and
 * a plain average would pour a dark edge round every cut-out (its clear
 * pixels are black). A canvas does the same sum, but the still arrives as an
 * `ImageData`, whose rows the desk has already turned over for the grid, and
 * one more canvas is one more place to turn them back.
 */
export interface PixelBytes { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

/** A size of the same shape holding no more than `most` pixels, and never more than it has. */
export function sizeWithin(width: number, height: number, most: number): { width: number; height: number } {
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
  const k = Math.min(1, Math.sqrt(most / (w * h)));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

/** The picture at no more than `most` pixels: itself where it already is. */
export function shrinkPixels(px: PixelBytes, most: number): PixelBytes {
  const { width: w, height: h } = sizeWithin(px.width, px.height, most);
  if (w >= px.width && h >= px.height) return px;
  const from = px.data, W = px.width, H = px.height, sx = W / w, sy = H / h;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const y0 = y * sy, y1 = Math.min(H, (y + 1) * sy);
    for (let x = 0; x < w; x++) {
      const x0 = x * sx, x1 = Math.min(W, (x + 1) * sx);
      let r = 0, g = 0, b = 0, a = 0, area = 0;
      for (let j = Math.floor(y0); j < y1; j++) {
        const wy = Math.min(y1, j + 1) - Math.max(y0, j);
        for (let i = Math.floor(x0); i < x1; i++) {
          const share = wy * (Math.min(x1, i + 1) - Math.max(x0, i));
          const s = (j * W + i) * 4, wa = share * from[s + 3];
          r += from[s] * wa; g += from[s + 1] * wa; b += from[s + 2] * wa;
          a += wa; area += share;
        }
      }
      const d = (y * w + x) * 4;
      if (a > 0) { data[d] = r / a; data[d + 1] = g / a; data[d + 2] = b / a; }
      data[d + 3] = a / area;
    }
  }
  return { width: w, height: h, data };
}
