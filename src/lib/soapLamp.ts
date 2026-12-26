/**
 * Film Lamp (soapFilmLamp, PLAN 59-50): a lamp of the soap film's own, and
 * the iris that closes for it.
 *
 * What was reported. The owner judged Soap Film beside a real light show
 * (2026-12-24): "a bit washed out and muddy". Measured on the take he judged
 * (reelreader), the picture stood between 0.28 and 0.56 of white and was two
 * hues, red and rose, the colours of the dye in the two plates behind the
 * frame. The film itself could hardly be seen, and that is the physics: since
 * 32d-6 its reflection is the real one, and a soap film in air sends back at
 * most 7.7% of the light that falls on it (SOAP_PEAK below). Lit by the light
 * the plate is seen in, a film is a faint sheen on a bright plate. That is
 * why nobody shows one that way. A soap film is shown by a lamp of its own, a
 * soft box in front of the frame many times brighter than anything behind
 * it, against a ground kept dark.
 *
 * What this is. Film Lamp is that lamp, in times the plate's own light: 1 is
 * no lamp, the film in the plate's light alone, every look as it was made.
 * A camera in front of the frame then closes its iris so that the film's
 * brightest band, in front of a white plate, still stands at white:
 *
 *   iris = 1 / (1 + SOAP_PEAK (lamp - 1))
 *
 * (white behind, seen through the band, is 1 - SOAP_PEAK; the band's own
 * light is SOAP_PEAK lamp; the two sum to 1 + SOAP_PEAK (lamp - 1), and the
 * iris is what brings that sum back to 1). The film's light is drawn at
 * lamp x iris and the plate behind at iris. At 40 the film is drawn ten
 * times brighter and the plate at a quarter: the take filmed in the Mac app
 * for the owner, where the film's own colours carry the picture (orange,
 * blue, violet and yellow in near equal shares, against red and rose).
 *
 * Why not a plain gain on the film. That was tried first (the film's light
 * times 8, the plate as it was): the frame went to bright pastel from edge to
 * edge, lighter than before and no stronger in colour, because the plate
 * behind still filled every dark. And why not a second dial for the plate:
 * the two are one act of the hand at the camera, and a film lamp with the
 * iris left open is the pastel frame.
 *
 * What it does not do: it adds no black. A film thicker than about 150 nm is
 * bright in every band, so the picture's range of light stays near one stop
 * whatever stands behind it. Black comes only where the film has thinned to
 * black film, and getting more of that into the frame is the film's own
 * physics (the plan's row for it is open).
 */
import { SOAP } from './filmTable';

/** The most light a film in air reflects, the top of the Airy sum for its two faces: 4r / (1 + r)^2 with r the one face's share. 7.7% for soapy water. */
const FACE = ((SOAP.n1 - SOAP.n0) / (SOAP.n1 + SOAP.n0)) ** 2;
const SOAP_PEAK = (4 * FACE) / ((1 + FACE) * (1 + FACE));

/** The brightest lamp the dial reaches: at 64 the plate behind is a sixth of itself, and past it the film only clips. */
const SOAP_LAMP_MOST = 64;

/** The most Thinner Film takes off a fresh film, nm, and the setting held to its range (gpu/soapFilmPlate.ts freshFilm says why 300). */
const SOAP_THIN_MOST = 300;
export function soapThin(nm: number | undefined): number {
  return Number.isFinite(nm) ? Math.max(0, Math.min(SOAP_THIN_MOST, nm as number)) : 0;
}

/**
 * Film Stretch (soapFilmElastic, PLAN 53-20e): the film's elasticity in N/m
 * for the dial, 0 meaning a film that cannot stretch at all.
 *
 * A soap film's surface carries surfactant, and pulling the film out spreads
 * it thinner, which raises the tension there: E is how many N/m the tension
 * gains for each doubling-by-e of the area. That is what holds a film up in
 * its frame (the top hangs from surfactant stretched thin), and what lets it
 * stretch and spring back. The dial asks how much it stretches, so it runs
 * the other way to E: a stiffer film stretches less. The film with no dial is
 * the limit of an endlessly stiff one, so just above 0 the dial starts at
 * 0.4 N/m, ten times stiffer than a real soap film, where the plate can
 * hardly be told from today's; it falls by ten every 40 points, so 40 is
 * a real film (0.04 N/m, a frame's height of it stretched 2.5%) and 100 is
 * 0.0013 N/m, thirty times softer than any soap, whose top runs to two thirds
 * of its resting thickness and which slides and springs as rubber does.
 */
const SOAP_STRETCH_STIFFEST = 0.4;
export function soapElasticity(dial: number | undefined): number {
  const d = Number.isFinite(dial) ? Math.max(0, Math.min(100, dial as number)) : 0;
  return d > 0 ? SOAP_STRETCH_STIFFEST * 10 ** (-d / 40) : 0;
}

/** The gain on the film's reflected light and on the plate seen through it, for a Film Lamp setting. 1 and 1 with no lamp. */
export function soapLampGains(lamp: number | undefined): { film: number; plate: number } {
  const l = Number.isFinite(lamp) ? Math.max(1, Math.min(SOAP_LAMP_MOST, lamp as number)) : 1;
  const iris = 1 / (1 + SOAP_PEAK * (l - 1));
  return { film: l * iris, plate: iris };
}
