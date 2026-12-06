/**
 * Vortex Rings on hold (PLAN 56-1k).
 *
 * What was asked. The Vortex Rings look (PLAN 56-1b) went live early on
 * 2026-12-06. The owner watched the film made for judging it and said to
 * hold it "for much later", then: "I don't want this to be live". So it
 * leaves the shipped app while the launch's own work comes first.
 *
 * Why a switch and not a revert. The physics (lib/vortexFilaments.ts), the
 * layer (sim/vortexRingsLayer.ts), the GPU pass (gpu/ringDraw.ts) and their
 * check (`npm run vortexrings`) are finished, measured work, and the owner's
 * rule is that no work is thrown away. A revert of 56-1b would also have to
 * take back the plan, the help cards and the MIDI table by hand, and bring
 * them all back by hand later; one constant read in the few places a person
 * meets the look takes it out of the app completely and puts it back with a
 * one-word change.
 *
 * Where it is read, each the only door to the feature from there:
 *  - presetsLay.ts: the look is not laid, so no list, picker, random pick,
 *    phone or remote offers it, and `?look=vortex-rings` opens the default;
 *  - engine/frame/stepRings.ts: the layer never steps or draws, so a setting
 *    that still says `vortexRings: 1` (a saved look, `?set=`, a MIDI knob
 *    taught before this) shows nothing and costs one comparison a frame;
 *  - settings/MotionSections.tsx, phone/PhoneVortex.tsx and
 *    RemoteControl.tsx: the controls are not drawn.
 * And the Rings tool (PLAN 56-1a), which the owner chose to hold with it:
 *  - desk/tools.ts, the R key (app/useCommandPalette.ts), the phone's dock
 *    (PhoneStage.tsx), the remote pad (RemoteControl.tsx) and MIDI pads
 *    (lib/padTarget.ts): not offered;
 *  - sim/ringsLay.ts: `layRing` lays nothing, so a ring asked for by an
 *    older remote, a take or the assistant does nothing either.
 * The thin gap's momentum carry that came with the tool is physics every
 * look keeps, and is not held.
 * The settings keys stay in VisualizerSettings, so a look saved with them
 * still loads and keeps them for when the rings come back.
 */
export const VORTEX_ON_HOLD = true;
