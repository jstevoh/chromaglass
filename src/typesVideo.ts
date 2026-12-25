/**
 * Analogue video's settings (PLAN 59-19b; gpu/videoSignal.ts), beside
 * `types.ts` because that file is at its size limit: `VisualizerSettings`
 * extends this, and `DEFAULT_SETTINGS` spreads the defaults. All off at 0.
 */
export interface VideoSignalSettings {
  tape: number;           // Worn Tape: how much of the tape and its tube is on the picture, 0 off
  tapeTear: number;       // how badly the lines are timed: the lean at the top and the band that has lost tracking
  tapeRoll: number;       // the vertical hold, frames a second: the picture slides past its blanking bar
  tapeSmear: number;      // how far colour runs to the right of what it belongs to
  tapeSnow: number;       // noise and dropouts
  tapeLines: number;      // the tube's scan lines
  glitch: number;         // Lost Sync: stretches of the picture lean away and come back (the key is what the first build did)
  colorizer: number;      // each step of brightness given a colour of its own
  colorizerBands: number; // how many steps
  colorizerTurn: number;  // those colours turned round the wheel, degrees
  raster: number;         // Scan Relief: the picture drawn by a beam its own brightness lifts
  rasterLines: number;    // the scan lines it is drawn with
  rasterHeight: number;   // how far white lifts a line, frame heights
  rasterSmooth: number;   // the deflection's bandwidth: how far along a line its lift is averaged (0 a point, 1 three segments either way)
}

export const VIDEO_SIGNAL_DEFAULTS: VideoSignalSettings = {
  tape: 0, tapeTear: 0.35, tapeRoll: 0, tapeSmear: 0.6, tapeSnow: 0.3, tapeLines: 0.4,
  glitch: 0,
  colorizer: 0, colorizerBands: 7, colorizerTurn: 0,
  raster: 0, rasterLines: 90, rasterHeight: 0.2, rasterSmooth: 0,
};
