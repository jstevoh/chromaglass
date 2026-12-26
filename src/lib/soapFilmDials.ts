/**
 * The soap film's own dials: its lamp, its stretch and how thin it is drawn.
 * Their settings live here, beside src/types.ts, because that file is at its
 * size limit (`npm run sizes`) and the stretch would have taken it over; the
 * lamp and the thinning moved with it so the three read together. What each
 * dial means to the film is in src/lib/soapLamp.ts.
 *
 * No imports: src/types.ts is read by plain node in some checks, which
 * resolves only paths that carry their extension.
 */
export interface SoapFilmDialSettings {
  soapFilmLamp: number;       // the lamp on the film, in times the plate's own light: 1 is the film in the plate's light alone; past it the iris closes for the film and the plate behind dims (soapLampGains, 59-50)
  soapFilmElastic: number;    // how much the film stretches, 0 (it cannot: the film every look was made with) through 40 (a real soap film) to 100 (soapElasticity gives the N/m, 53-20e)
  soapFilmThin: number;       // nanometres thinner the film is drawn, 0 to 300: the first, strongest orders of colour in place of the pale high ones (freshFilm, 59-50)
}

export const SOAP_FILM_DIAL_DEFAULTS: SoapFilmDialSettings = {
  soapFilmLamp: 1,          // no lamp of its own: the film every look was made with
  soapFilmElastic: 0,       // cannot stretch
  soapFilmThin: 0,          // drawn at its full thickness
};
