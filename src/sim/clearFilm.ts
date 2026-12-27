import type { GpuStepParams } from '../gpu/solverTypes';
import type { VisualizerSettings } from '../types';

const share = (v: number | undefined): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : 0);

/** The clear film's dials onto the step. The front plate only (`front`; solverTypes.ts says why). */
export function clearFilmStep(p: GpuStepParams, s: VisualizerSettings, front: boolean): void {
  p.clearFilm = front ? share(s.clearFilm) : 0;
  p.clearFilmArms = share(s.clearFilmArms);
  p.clearFilmPulse = share(s.clearFilmPulse);
  p.clearFilmStars = share(s.clearFilmStars);
}
