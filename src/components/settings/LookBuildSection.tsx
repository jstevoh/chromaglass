import { Blocks } from 'lucide-react';
import { groupOf } from '../../lib/settingsMap';
import { Info } from '../Info';
import { LookBuildPickers } from './LookBuildPickers';
import type { SectionCtx } from './props';

/*
  Build a Look (PLAN 59-54, lib/lookBuild.ts): the parts of a look that were
  written under a built-in's id and that no control reached. The pickers are
  LookBuildPickers, which the phone's Looks sheet and the remote draw too
  (phone/PhoneLookBuild.tsx).
*/
export const LookBuildSection = ({ c }: { c: SectionCtx }) => {
  const { settings, onUpdate, focusSection, keep, shown, CARD, TITLE, lookId, phone, onLayLook } = c;
  return (
    <>
    {keep('build') && (
    <section id="settings-build" className={`${CARD} ${shown('build') ? '' : 'hidden'} ${focusSection === 'build' ? 'border-accent-border' : 'border-white/[0.07]'}`} data-group={groupOf('build')} data-section="build">
      <h3 className={TITLE}>
        <Blocks size={12} /> Build a Look
      </h3>
      <Info>
        What a look is made of besides its dials: the dyes it works in, how its drops fall, the liquids on its dish, the places on the dish its music works, and the picture it opens on. Start from New or from any look, pick here, then Save. Each picker shows what the look has now; "Its own" puts back what the look came with.
      </Info>
      <LookBuildPickers settings={settings} onSetting={onUpdate} lookId={lookId} thumb={phone} onLay={onLayLook} testId="build" />
    </section>
    )}
    </>
  );
};
