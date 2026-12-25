import Foundation

/// What the plate under the page shows, read from the plate itself and from the page over
/// it, for a check that has no eyes on the screen (PLAN.md 13-native-1h-13).
///
/// What was reported. The release check of a packed build photographed the laptop's window
/// and saw a black box where the plate is, while the owner, looking at the same screen, saw
/// the plate lit. Earlier the same day a capture of the plate in a window of its own read
/// lit (box mean 52.4 of 255), a capture under the page 42 seconds in held the opening
/// splash (33.7), and one with the show on the wall read black (11.3). A picture of the
/// window is a third party's account of it: it needs the Screen Recording permission of
/// whatever program takes it, it is taken through the window server's own compositing of a
/// half-float Metal layer under a see-through web view, and it cannot say which of those
/// three made a black box black. So a check that only has the picture cannot tell a dark
/// plate from a capture that did not see it.
///
/// What this reads instead. Two things the app holds itself, written into the report the
/// plate already writes every twenty seconds (`chromaglass-plate.json`):
///
/// - `lit`: the bytes of the surface the layer was last given, the very IOSurface the
///   screen shows, sampled on a grid. No capture, no permission, no compositor: if these
///   bytes are black the plate is black, and if they are lit the layer holds a lit picture.
/// - `coverScript`: asked of the page in the app's web view, which lies over the whole
///   layer. Anything the page paints at the plate's box hides the plate however lit it is,
///   and that was the one cause found in the code: the opening splash (`#cg-intro`, black,
///   fixed over the window) stood until its sixty-second cap whenever the helper drew the
///   plate, because the word that takes it down was only ever said where the page's own
///   engine draws. A lit surface under a black splash is a dark screen, so the surface's
///   bytes alone would have told the opposite lie.
///
/// Together: lit bytes, a layer in the window, and nothing of the page's over the box is a
/// plate a person sees. `npm run plateseen` reads the report and says which of the three
/// failed. `npm run macshell -- --core` holds `lit` to made buffers with known answers and
/// `npm run metalpage` runs `coverScript` in the real page against the splash.
///
/// Why luma of the encoded values and not light. The question is "is anything drawn", not
/// "how bright": a bar on the stored values (8-bit, or half-floats in extended sRGB or
/// Display P3, both gamma-encoded) needs no transfer curve and no gamut, and the Rec. 709
/// weights are near enough for either gamut to tell a picture from black. Values past 1
/// (the headroom of an extended-range plate) count as 1.
public enum PlateSeen {
    /// A sample at or under this luma (of 1) is dark: 10 of 255, above the noise of a
    /// dithered black and far under any dye the plate draws.
    public static let bar = 0.04

    /// How many samples each way. 48 × 48 is 2,304 reads of a surface of millions of
    /// pixels, once every twenty seconds: nothing the frame can feel, and fine enough that
    /// a blob a fiftieth of the plate wide is met.
    public static let grid = 48

    public struct Lit: Equatable {
        /// The mean luma of the samples, 0 to 1.
        public let mean: Double
        /// The share of the samples over `bar`, 0 to 1.
        public let share: Double
        /// The brightest sample's luma, 0 to 1.
        public let peak: Double
        /// How many samples were read: 0 when the buffer is too short for the size it is
        /// said to hold, which reads as "no reading", never as dark.
        public let samples: Int
    }

    /// One half-float, by its bits (IEEE 754 binary16). Written out because `Float16` is not
    /// there on every toolchain this core is built with. A value that is not a number is 0.
    public static func half(_ bits: UInt16) -> Double {
        let exponent = Int((bits >> 10) & 0x1f), fraction = Double(bits & 0x3ff) / 1024
        let size: Double
        if exponent == 0 {
            size = fraction * pow(2, -14)
        } else if exponent == 31 {
            size = fraction == 0 ? Double.infinity : 0
        } else {
            size = (1 + fraction) * pow(2, Double(exponent - 15))
        }
        return bits & 0x8000 != 0 ? -size : size
    }

    /// The surface's samples. `row` is the bytes from one row's start to the next's, which
    /// is not the width times the pixel's bytes (IOSurface rounds a row up, 13-native-6b-25);
    /// `half` says the pixels are RGBA half-floats (8 bytes), otherwise 8-bit BGRA (4).
    public static func lit(_ bytes: UnsafeRawBufferPointer, width: Int, height: Int, row: Int, half: Bool) -> Lit {
        let pixel = half ? 8 : 4
        guard width > 0, height > 0, row >= width * pixel, bytes.count >= row * (height - 1) + width * pixel else {
            return Lit(mean: 0, share: 0, peak: 0, samples: 0)
        }
        let across = min(grid, width), down = min(grid, height)
        var sum = 0.0, over = 0, peak = 0.0
        for j in 0..<down {
            let y = min(height - 1, Int((Double(j) + 0.5) * Double(height) / Double(down)))
            for i in 0..<across {
                let x = min(width - 1, Int((Double(i) + 0.5) * Double(width) / Double(across)))
                let at = y * row + x * pixel
                let r: Double, g: Double, b: Double
                if half {
                    let part = { (k: Int) -> Double in
                        let lo = UInt16(bytes[at + k * 2]), hi = UInt16(bytes[at + k * 2 + 1])
                        return min(1, max(0, PlateSeen.half(lo | hi << 8)))
                    }
                    r = part(0); g = part(1); b = part(2)
                } else {
                    b = Double(bytes[at]) / 255; g = Double(bytes[at + 1]) / 255; r = Double(bytes[at + 2]) / 255
                }
                let luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
                sum += luma
                peak = max(peak, luma)
                if luma > bar { over += 1 }
            }
        }
        let n = across * down
        return Lit(mean: sum / Double(n), share: Double(over) / Double(n), peak: peak, samples: n)
    }

    /// The JavaScript that says what the page paints over the plate's box. Its value is a
    /// JSON text:
    ///
    /// - `canvas`: whether the page has the plate's canvas (`#liquid-canvas`) at all.
    /// - `box`: that canvas's rectangle in the page, in points.
    /// - `view`: the page's own width and height, in points. A box with no size, or one whose
    ///   middle is outside the view, has nothing over it and no plate in it either, so the
    ///   reader of this answer holds the box to the view (`npm run plateseen` says `no box`).
    ///   The canvas's own `visibility` and `opacity` are not asked: the plate is the Metal
    ///   layer behind the page, the canvas only marks its hole, and hiding the marker does
    ///   not hide the layer.
    /// - `covered`: the share of five points in the box (its middle and the middles of its
    ///   quarters) that some element paints over, 0 to 1.
    /// - `by`: the names of up to eight elements that do (`#id`, or the tag and first class).
    /// - `unread`: other canvases over the box. What a canvas draws cannot be told from its
    ///   style, so they are named and not counted.
    /// - `ms`: how long the reading took.
    ///
    /// Why every element is asked and not `elementsFromPoint`. The layer lies behind the
    /// whole web view, so an element under the canvas in the page's own order hides the
    /// plate as surely as one over it; and `elementsFromPoint` leaves out anything with
    /// `pointer-events: none`, which the splash has. So each element whose box holds one of
    /// the points is asked for its own paint: a background colour or picture, or an image or
    /// video, times the opacity of itself and everything it is inside. More than half opaque
    /// counts as cover. Text and borders are not counted (a caption over the plate is not a
    /// dark plate), nor is clipping by a scrolled box, which this cannot see.
    ///
    /// A raw text with no interpolation and no escapes: `npm run metalpage` reads it from this file as it is
    /// written and runs it in the page, and `npm run macshell -- --core` holds what it read
    /// to what the core says.
    public static let coverScript = #"""
    (() => {
      const began = performance.now();
      const plate = document.getElementById('liquid-canvas');
      if (!plate) return JSON.stringify({ canvas: false, box: [], covered: 0, by: [], unread: [], ms: 0 });
      const box = plate.getBoundingClientRect();
      const points = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]
        .map(([fx, fy]) => [box.left + box.width * fx, box.top + box.height * fy]);
      const alpha = (colour) => {
        if (!colour || colour === 'transparent') return 0;
        const slash = colour.match(/\/\s*([\d.]+)(%?)\s*\)/);
        if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
        const rgba = colour.match(/^rgba\((?:[^,]+,){3}\s*([\d.]+)\s*\)/);
        return rgba ? Number(rgba[1]) : 1;
      };
      const name = (el) => el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.classList.length ? '.' + el.classList[0] : '');
      const hit = points.map(() => false);
      const by = [], unread = [];
      for (const el of document.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const over = points.map(([x, y]) => x >= r.left && x < r.right && y >= r.top && y < r.bottom);
        if (!over.some(Boolean)) continue;
        const style = getComputedStyle(el);
        if (style.visibility !== 'visible') continue;
        let opacity = 1;
        for (let up = el; up; up = up.parentElement) opacity *= Number(getComputedStyle(up).opacity);
        const tag = el.tagName.toUpperCase();
        if (tag === 'CANVAS' && el !== plate && opacity > 0.5 && !unread.includes(name(el))) unread.push(name(el));
        const picture = tag === 'IMG' || tag === 'VIDEO' || style.backgroundImage !== 'none';
        if (Math.max(alpha(style.backgroundColor), picture ? 1 : 0) * opacity <= 0.5) continue;
        over.forEach((o, i) => { if (o) hit[i] = true; });
        if (by.length < 8 && !by.includes(name(el))) by.push(name(el));
      }
      return JSON.stringify({
        canvas: true,
        box: [box.left, box.top, box.width, box.height],
        view: [innerWidth, innerHeight],
        covered: hit.filter(Boolean).length / hit.length,
        by, unread,
        ms: Math.round((performance.now() - began) * 10) / 10,
      });
    })();
    """#
}
