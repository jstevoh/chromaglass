import { layWindblown } from './presetsPaint';
import { DEFAULT_SETTINGS } from './types';
import type { Preset } from './presets';
import { layMoireLooks } from './presetsMoire';
import { layCutLooks, laySlitLooks } from './presetsCut';
import { layPaceLooks } from './presetsPace';
import { layRetuneLooks } from './presetsRetune';
import { layGlowLooks } from './presetsGlow';
import { layPhysicsLooks } from './presetsPhysics';
import { layNightLooks, finishNightLooks } from './presetsNight';
import { layOuzoLooks } from './presetsOuzo';
import { layGardenLooks } from './presetsGarden';
import { layTideLooks, finishTidePool } from './presetsTide';
import { layVortexLooks } from './presetsVortex';
import { VORTEX_ON_HOLD } from './lib/vortexHold';
import { holdLooks } from './lib/lavaHold';
import { layStirCords } from './lib/stir';
import { laySlideCords } from './lib/glassSlide';
import { layMusicCords } from './lib/musicCords';
import { prepBeatLooks, finishBeatLooks, finishKindLooks } from './presetsBeat';
import { finishSoapFilm } from './presetsSoap';
import { finishBassDrop } from './presetsBass';
import { layAccents } from './presetsAccent';
import { layOwnerLooks } from './presetsOwner';
import { layLightLooks } from './presetsLight';
import { layAnalogOptics } from './presetsOptics';
import { layDrumPlaces } from './presetsDrumPlaces';
import { layStackedLooks } from './presetsStacked';
import { layLightOnGlass, layKindLooks } from './presetsKinds';
import { laySpiralGalaxy } from './presetsSpiral';
import { layVideoLooks } from './presetsVideo';
import { layOpenings } from './presetsOpening';
import { layCrowd } from './presetsCrowd';

/*
  What is laid over the built-in looks once they are written, in this order:
  Night Sea, the glow's look, among the house looks after Foam Cells
  (presetsGlow.ts, PLAN 48c-5), the looks for a dark room after it
  (presetsNight.ts, PLAN 62, whose own hands go in once the music's are laid), and Galaxy made again, before the old one (presetsSpiral.ts,
  PLAN 59-60), and Louche, the Ouzo bottle's look, after it
  (presetsOuzo.ts, PLAN 48s), and Chemical Garden after Louche (presetsGarden.ts,
  PLAN 48t), and Vortex Rings after it (presetsVortex.ts, PLAN 56-1b), and Drifting
  Light and Spark Field after Night Sea (presetsKinds.ts, PLAN 59-18); the moiré pack's looks, each over the look it starts from (presetsMoire.ts),
  and the ones with gels or card on the glass the same way (presetsCut.ts, PLAN 59-20),
  laid from the looks as they were so the pack's own pace is its own; then the
  lively looks worked at a real show's pace (presetsPace.ts, PLAN 48q); then
  the looks the real dye mixing left looking wrong, re-tuned with their own
  dials (presetsRetune.ts, PLAN 28i-8), before the stir so its cord is sized
  from their Turbulence; then the music's stir on every look, the pack's included (lib/stir.ts
  `layStirCords`, PLAN 38u-5); then the glass's slide on the looks that slid it
  (lib/glassSlide.ts `laySlideCords`, PLAN 38u-11, from the old 0.3 default);
  then the music's hands as cords on every look, from its own wiring and areas
  (lib/musicCords.ts, PLAN 38v-1), between the two halves of the looks that
  ride the beat (presetsBeat.ts, PLAN 57-2 to 57-4: the silent looks' Sound
  Drive and the three looks' dials before the stir, so each stir cord is sized
  from the dials the look now has; their pours taken out and the three looks' own
  hands after), and Soap Film's larger pours and its second glass's cords
  (presetsSoap.ts, PLAN 59-22), and Bass Drop's second glass (presetsBass.ts,
  PLAN 59-40), and Accent the One and the hands on the off-beat (presetsAccent.ts,
  PLAN 57-34), which need every press laid; last, the owner's saved looks, which carry
  their cords already (presetsOwner.ts, PLAN 34b-7); and after them all,
  the looks that clip at Classic laid on the Light dial's Physical end
  (presetsLight.ts, PLAN 52-2a), last so it reaches the owner's looks too
  (Soapy Mess is one) and after the moiré pack, whose copies keep the Light
  of the look they were made from until they are measured themselves; and
  at the very end the stacked looks, each a finished front look with a look
  of its own on the back plate (presetsStacked.ts), copied after every pass,
  and the kind looks (presetsKinds.ts, PLAN 59-18), each a finished house look
  behind a mirror or with its air let loose, and the video looks
  (presetsVideo.ts, PLAN 59-19), with a camera on the wall, and the slit-scan
  looks (presetsCut.ts, PLAN 59-20), copied the same way.

  A file beside presets.ts because that one is at the 100 KB line
  (`npm run sizes`) and each of these is a pass over every look, not a look.
*/
export function layLooks(presets: Preset[]): void {
  layGlowLooks(presets);
  layPhysicsLooks(presets);
  layNightLooks(presets);
  laySpiralGalaxy(presets);
  layOuzoLooks(presets);
  layGardenLooks(presets);
  layTideLooks(presets);
  layWindblown(presets);
  layLightOnGlass(presets);
  // On hold (lib/vortexHold.ts, PLAN 56-1k): not laid, so nothing offers it.
  if (!VORTEX_ON_HOLD) layVortexLooks(presets);
  layMoireLooks(presets);
  layCutLooks(presets);
  layPaceLooks(presets);
  layRetuneLooks(presets);
  prepBeatLooks(presets);
  layStirCords(presets, DEFAULT_SETTINGS.turbulenceScale, DEFAULT_SETTINGS.audioImpact);
  laySlideCords(presets, 0.3);
  layMusicCords(presets);
  finishBeatLooks(presets);
  finishSoapFilm(presets);
  finishBassDrop(presets);
  finishTidePool(presets);
  finishNightLooks(presets);
  layAccents(presets);
  layOwnerLooks(presets);
  // Drum hands placed apart on looks with no areas (presetsDrumPlaces.ts, PLAN 57-24), before copies inherit them.
  layDrumPlaces(presets);
  layStackedLooks(presets);
  layKindLooks(presets);
  finishKindLooks(presets);
  layVideoLooks(presets);
  laySlitLooks(presets);
  // Analog clock-glass optics & Physical Light laid after derived copies so copies keep their own Light and Focus (PLAN 52-2a, 34a-14).
  layAnalogOptics(presets);
  layLightLooks(presets);
  // Every look's opening set down a little differently each time (presetsOpening.ts, PLAN 59-55), over them all.
  layOpenings(presets);
  // Lava Pop's flatter dish and gentler hands (presetsCrowd.ts, PLAN 38h-16al), after every look made from it.
  layCrowd(presets);
  // On hold (lib/lavaHold.ts, PLAN 54r-1n-n): Lava Lamp and the looks made from it leave the
  // list last, after every pass has read them, so the derived looks were laid as they always are.
  holdLooks(presets);
}
