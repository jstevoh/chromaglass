import { Laptop } from 'lucide-react';
import { goRemote, isPhoneApp } from '../../lib/appLink';

/**
 * The full layout's way to become the laptop's remote, in the iPhone/iPad app
 * only (PLAN 12 step 4a). The phone layout's More has had Laptop remote
 * (`phone-laptop-remote`) since the app shipped, but an iPad gets the full
 * layout, and so does a phone that took More › Full layout: neither had any
 * way to reach a show on the laptop (`npm run deskreach`'s `remote` line
 * found no control at 1024×1366 or 1366×1024). It calls the same `goRemote()`
 * as the phone's tile, so the remembered laptop, the `?remote=1` page and the
 * form that asks for a laptop when none is remembered are `lib/appLink.ts`'s,
 * one road for both layouts.
 *
 * Absent on the website, whose https page cannot open the plain ws:// socket
 * a laptop on the same Wi-Fi listens on: a button there would lead to a page
 * that cannot connect.
 */
export function LaptopRemoteButton() {
  if (!isPhoneApp()) return null;
  return (
    <button
      type="button"
      onClick={goRemote}
      className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-elevated px-2.5 font-sans text-[12px] font-medium text-text-2 transition-colors hover:bg-hover hover:text-text"
      title="Use this device as the remote for a show on the laptop"
      data-testid="desk-laptop-remote"
    >
      <Laptop size={12} className="shrink-0 text-muted" />
      <span>Laptop remote</span>
    </button>
  );
}
