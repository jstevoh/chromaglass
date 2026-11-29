import type { RemoteAction, RemoteState } from '../lib/remoteProtocol';
import { NDI_LINK, NDI_TRADEMARK } from '../lib/ndiOut';
import { LIT } from './ui';

/**
 * NDI® Out on the phone (PLAN 13.3): the Mac app's switch and what it is
 * doing, for whoever holds the phone at the side of the stage when the VJ
 * across the room asks for the feed. The phone version of the Show menu's
 * NDI Out, through the remote link (remoteProtocol's `ndi-on`, `ndi-off`).
 *
 * Shown only when the display is the Mac app (it reports `outputs.ndi`); the
 * website has no NDI and the row would be a button that could never work.
 * Below Pro it is a locked button that says so, never a press that seems to
 * do nothing. The link to ndi.video and the trademark line are NDI's SDK
 * terms for every place NDI is chosen.
 */
export function NdiRemoteRow({ ndi, action, className = '' }: {
  ndi: NonNullable<RemoteState['outputs']>['ndi'];
  action: (a: RemoteAction) => void;
  className?: string;
}) {
  if (!ndi) return null;
  const says = !ndi.pro ? 'Part of ChromaGlass Pro'
    : ndi.error ? ndi.error
    : !ndi.on ? 'Off: the plate is not on the network'
    : !ndi.sending ? 'Starting…'
    : `As “${ndi.source ?? 'ChromaGlass'}” · ${ndi.receivers === 1 ? '1 receiver' : `${ndi.receivers} receivers`}${ndi.width ? ` · ${ndi.width}×${ndi.height}` : ''}`;
  return (
    <div className={`flex flex-col gap-1 ${className}`} data-testid="remote-ndi-row">
      <div className="flex items-center gap-2">
        <button
          onClick={() => action(ndi.on ? 'ndi-off' : 'ndi-on')}
          disabled={!ndi.pro}
          aria-pressed={ndi.on}
          data-testid="remote-ndi"
          title="Send the plate to Resolume, OBS, vMix or any NDI app on this network"
          className={`min-h-12 flex-none rounded-full border px-5 text-[13px] font-semibold active:scale-95 disabled:opacity-60 ${ndi.on ? LIT : 'border-white/10 bg-white/5'}`}
        >
          NDI® out{!ndi.pro && ' · Pro'}
        </button>
        <span className="min-w-0 flex-1 text-[12px] leading-snug text-dim" data-testid="remote-ndi-says">{says}</span>
      </div>
      <span className="text-[12px] leading-snug text-dim">
        {NDI_TRADEMARK}. <a href={NDI_LINK} target="_blank" rel="noreferrer" className="underline">ndi.video</a>
      </span>
    </div>
  );
}
