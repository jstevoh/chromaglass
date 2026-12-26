/**
 * The logo melted at the start of a film or a stream (PLAN 37x-11).
 *
 * What was asked (the owner, 2026-11-10): "dump a big chromaglass logo at the
 * beginning of our videos and let it melt away before the beginning of the
 * show". The obvious build is the mark (`markMix`) drawn big over the frame
 * and faded out with a ripple shader on it. That is a fade dressed as a melt,
 * and the plate's rule is that physics writes and rendering reads: nothing
 * over the picture may fake what the liquid should do. So the logo is not
 * drawn at all. It is laid into the solver's dye at its own grid, the same
 * way a song's title is (`inkTitleRun.ts`, PLAN 37x-10), and what takes it
 * away is liquid moving: on the thin gap every look opens on, the logo is
 * made up as thick ink on a clear pad of gum-thickened plate liquid (37x-10g),
 * so the look's own flow has to go round it and it holds still to be read;
 * then clear liquid is squirted into the pad and drives through it in
 * Saffman-Taylor fingers, which is what reads as the letters running and
 * melting, and the wash's eddies mix what the fingers split. The dye is never
 * faded: what was the logo stays on the plate as the show's first colour.
 *
 * The picture is the intro's own wordmark (`public/intro-name.svg`, the
 * ChromaGlass the page shows while the show loads), so the film opens on the
 * same mark the app does. It is poured in one ink, the hub's teal: a dye is
 * an absorbance, and the wordmark's white "Glass" as a dye is no dye at all.
 *
 * Importable in node: nothing here touches a canvas until `logoMeltMask` is
 * called, in the browser, once a film.
 */
import { inkBox, inkCanvas } from './inkTitle';
import { at } from './basePath';

/** The wordmark the page's intro shows, served from `public/`. */
export const LOGO_MELT_SRC = at('/intro-name.svg');
/** Its width over its height, from the file's viewBox (885.8 × 195): an SVG with only a viewBox has no natural size to read. */
export const LOGO_MELT_ASPECT = 885.8 / 195;
/**
 * Big: the logo is the whole picture for its first seconds, three fifths of
 * the plate across. Not more: the frame shows the square inside the dish's
 * circle, about 0.15 to 0.85 of the grid, and the first picture of the melt at
 * four fifths (the lab's render, 2026-11-10) had the C and the last s off its
 * edges.
 */
export const LOGO_MELT_WIDTH = 0.6;
/** The brand's teal (the intro hub's), as the pour's ink. */
export const LOGO_MELT_COLOUR = '#1de0c0';
/**
 * The wash's dial for the logo (the title's `inkTitleSweep`, fixed here): the
 * default, read for about three seconds and melted by four and a half on a
 * busy look's thin gap (`npm run logomelt`: 0.835 at 2 s, 0.787 at 3 s, under
 * 0.3 at 4.5 s), the few seconds before a show starts that the owner asked for.
 */
export const LOGO_MELT_SWEEP = 0.5;

/**
 * A picture's own pixels: RGBA rows, top row first, colour not multiplied by
 * its alpha (what a canvas's `getImageData` gives).
 */
export interface LogoPixels { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

/**
 * A picture to melt: anything a canvas draws, and its width over its height.
 *
 * Or its pixels (PLAN 37x-12e). The Mac app's plate is drawn by a helper
 * process that has no canvas and no picture type a canvas draws, so the logo
 * reaches it as the bytes themselves and `source` is null there; the Logo
 * Reveal reads them without a canvas (`logoRaster` below), and the watermark
 * is drawn from them (`logoPicture`).
 * Where there is a source it is the one read, as before.
 */
export interface LogoArt { source: CanvasImageSource | null; aspect: number; pixels?: LogoPixels }

/**
 * What a texture is filled from for this logo: the picture where there is one,
 * its pixels where there is not (PLAN 13-native-6c-4; `gpu/pixels.ts` copies
 * either), null with neither. Until then a mark that came as pixels poured the
 * reveal and the melt and was never drawn as the watermark.
 */
export const logoPicture = (art: LogoArt): CanvasImageSource | LogoPixels | null => art.source ?? art.pixels ?? null;

/**
 * The mark as the plate can draw it, or null. One with neither a picture nor
 * pixels is null: drawn from nothing it would be a clear rectangle the
 * uniforms still made room for. It is the box itself that is handed on and not
 * a copy, because the draw clears `dirty` on it.
 */
export const drawnLogo = <T extends LogoArt>(art: T | null): T | null => (art && logoPicture(art) ? art : null);

/**
 * The logo laid on an n × n square the way a canvas hands it back: RGBA
 * bytes, row 0 at the top, colour not multiplied by its alpha, the logo
 * `w` by `h` cells, centred, turned by `angle`. Both the melt's mask and
 * the reveal's inks are read from this one picture.
 *
 * Two ways to make it. With a picture and a canvas (every page) the canvas
 * draws it, as it always has. With pixels and no canvas (the Mac app's
 * helper is Node: no 2D canvas, so `inkCanvas` is null there and the reveal
 * poured nothing, the owner, 2026-12-23) `rasterPixels` below samples them.
 * Null when there is neither, and the callers pour nothing.
 */
export function logoRaster(art: LogoArt, w: number, h: number, n: number, angle = 0): Uint8ClampedArray | null {
  if (!(w > 0) || !(h > 0)) return null;
  const g = art.source ? inkCanvas(n) : null;
  if (g && art.source) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, n, n);
    g.translate(n / 2, n / 2);
    if (angle) g.rotate(angle);
    g.drawImage(art.source, -w / 2, -h / 2, w, h);
    return g.getImageData(0, 0, n, n).data;
  }
  return art.pixels ? rasterPixels(art.pixels, w, h, n, angle) : null;
}

/**
 * The same placement without a canvas. Each cell of the square is read at
 * k × k points inside it; a point is carried back through the turn into the
 * logo's own rectangle, and one that lands inside takes the picture there,
 * blended from the four pixels around it. The blend and the sum are done
 * on colour multiplied by its alpha, and divided back at the end, so a
 * clear pixel beside a red one thins the red without greying it (a clear
 * pixel's own colour is usually black). A cell's alpha is the share of its
 * points that landed in the logo times what they found: the logo's edge is
 * as soft as a canvas draws it. k follows how much the picture is shrunk,
 * so a picture finer than the grid is averaged and not picked at; two a
 * side at least, for the edge, and eight at most, which a 256-pixel picture
 * on a 32-cell grid would ask for and nothing we pour does.
 *
 * It agrees with the canvas to within what two resampling filters differ by
 * (`scripts/logoreveal.mjs` holds them together on the same logo: the same
 * inks, their shares and where they lie).
 */
function rasterPixels(p: LogoPixels, w: number, h: number, n: number, angle: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(n * n * 4);
  const W = Math.floor(p.width), H = Math.floor(p.height), d = p.data;
  if (!(W > 0) || !(H > 0) || d.length < W * H * 4) return out;
  const k = Math.min(8, Math.max(2, Math.ceil(Math.max(W / w, H / h))));
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const cx = i + 0.5 - n / 2, cy = j + 0.5 - n / 2;
      // A cell whose middle is more than a cell outside the logo has no point inside it.
      if (Math.abs(cx * c + cy * s) > w / 2 + 1 || Math.abs(cy * c - cx * s) > h / 2 + 1) continue;
      let r = 0, g = 0, b = 0, a = 0;
      for (let q = 0; q < k; q++) {
        for (let m = 0; m < k; m++) {
          const x = cx + (m + 0.5) / k - 0.5, y = cy + (q + 0.5) / k - 0.5;
          const u = x * c + y * s, v = y * c - x * s;
          if (Math.abs(u) > w / 2 || Math.abs(v) > h / 2) continue;
          const fx = Math.min(W - 1, Math.max(0, (u / w + 0.5) * W - 0.5)), fy = Math.min(H - 1, Math.max(0, (v / h + 0.5) * H - 0.5));
          const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
          const tx = fx - x0, ty = fy - y0;
          for (let t = 0; t < 4; t++) {
            const o = ((t & 2 ? y1 : y0) * W + (t & 1 ? x1 : x0)) * 4;
            const al = d[o + 3] * (t & 1 ? tx : 1 - tx) * (t & 2 ? ty : 1 - ty);
            r += d[o] * al; g += d[o + 1] * al; b += d[o + 2] * al; a += al;
          }
        }
      }
      if (!(a > 0)) continue;
      const o = (j * n + i) * 4;
      out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = a / (k * k);
    }
  }
  return out;
}

/**
 * The logo rasterised once into a mask: coverage 0..1 from the picture's
 * alpha, n × n, row 0 at the plate's bottom as the solver's grid has it,
 * `width` of the plate across, centred, turned by `angle` (radians) against
 * the plate's own turn so it reads level on the wall. `box` is its ink's
 * extent [x0, y0, x1, y1] in plate fractions, from the mask itself.
 */
export function logoMeltMask(art: LogoArt, width: number, n: number, angle = 0): { mask: Float32Array; box: [number, number, number, number] } {
  const mask = new Float32Array(n * n);
  const w = Math.min(0.88, Math.max(0.1, width)) * n, h = w / Math.max(0.05, art.aspect);
  const px = logoRaster(art, w, h, n, angle);
  if (!px) return { mask, box: [0, 0, 0, 0] };
  // A canvas counts its rows down and the plate up: turned over, so the logo reads upright on the wall.
  for (let j = 0; j < n; j++) {
    const src = (n - 1 - j) * n * 4, dst = j * n;
    for (let i = 0; i < n; i++) mask[dst + i] = px[src + i * 4 + 3] / 255;
  }
  const ink = inkBox(mask, n);
  return { mask, box: ink ? [ink[0] / n, ink[1] / n, (ink[2] + 1) / n, (ink[3] + 1) / n] : [0, 0, 0, 0] };
}

/** What starts a film: the Live Show going on air, and the Record button's take. */
export interface LogoMeltEdge { live: boolean; recording: boolean }

/**
 * Whether this moment starts a film the logo should open: the switch on, and
 * the stream just gone live or a recording just started, from what was true
 * the last time this was asked. A stream that drops and comes back is not a
 * new show (its phase stays on air through a reconnect), and starting to
 * record while already streaming opens a new film, so it pours again.
 */
export const logoMeltCue = (was: LogoMeltEdge, now: LogoMeltEdge, on: boolean): boolean =>
  on && ((now.live && !was.live) || (now.recording && !was.recording));
