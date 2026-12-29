import { memo } from 'react';
import { AddonsPanel } from '../AddonsPanel';
import { PhoneCartridges } from './PhoneCartridges';
import { SectionLabel } from './PhoneUi';

/**
 * The phone layout's Add-ons & Cartridges cards (PLAN 61c-2), inside the More sheet below
 * Gadgets. Always shown so the performer can manage their shelf and see why a
 * file was refused, even before a show server is connected.
 */
export const PhoneAddons = memo(function PhoneAddons() {
  return (
    <>
      <SectionLabel>Add-ons</SectionLabel>
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="phone-addons">
        <AddonsPanel touch />
      </div>
      <PhoneCartridges />
    </>
  );
});
