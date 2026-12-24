/**
  Where an output's picture comes from on the plate and where it lands in the output
  (PLAN 46b-2's cover and contain). Its own module so the native app's check
  (scripts/macshell-live.mjs, 13-native-9c) can hold the app's Swift port of it
  (mac/Sources/ChromaGlassShellCore/LiveVideo.swift, LiveCrop) to these same numbers:
  under the Metal plate the app crops the plate's own surface, and a crop that differed
  from the page's by a pixel would frame a portrait stream differently on the native app
  than on the web. `cover` takes the largest rectangle of the output's shape from the middle
  of the canvas (a 9:16 slice of a 16:9 plate: the middle third of the dish, filling a
  phone); `contain` draws all of the canvas inside the output, centred, with black around it.
*/
export function liveCrop(cw: number, ch: number, w: number, h: number, fit: 'cover' | 'contain'): { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number } {
  const ca = cw / ch, oa = w / h;
  if (fit === 'contain') {
    const dw = ca > oa ? w : h * ca, dh = ca > oa ? w / ca : h;
    return { sx: 0, sy: 0, sw: cw, sh: ch, dx: (w - dw) / 2, dy: (h - dh) / 2, dw, dh };
  }
  const sw = ca > oa ? ch * oa : cw, sh = ca > oa ? ch : cw / oa;
  return { sx: (cw - sw) / 2, sy: (ch - sh) / 2, sw, sh, dx: 0, dy: 0, dw: w, dh: h };
}
