/**
 * The soap film's own dials: its lamp, its stretch, how thin it is drawn, how
 * hard the plate's flow stirs it and which colour it is drawn in.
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
  soapFilmStir: number;       // how hard the plate's flow pushes the air over the film, in times the push it was built with: under 1 the film keeps its bands, at 1 it is wound smooth in seconds (soapStir, 59-50b)
  soapFilmColour: number;     // the film's colour from the grade of a photograph under a wide soft box (0) to its own colour under a small lamp (1) (soapFilmLut, 59-50b)
}

export const SOAP_FILM_DIAL_DEFAULTS: SoapFilmDialSettings = {
  soapFilmLamp: 1,          // no lamp of its own: the film every look was made with
  soapFilmElastic: 0,       // cannot stretch
  soapFilmThin: 0,          // drawn at its full thickness
  soapFilmStir: 1,          // the push every look was made with
  soapFilmColour: 0,        // the photograph's grade, as every look was made
};
