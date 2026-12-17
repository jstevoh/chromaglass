import { Projector, X } from 'lucide-react';

/*
  The chip that says the projector window is from another build (PLAN 14k,
  item 1.8).

  A wall window keeps running the files it loaded. A desk that has since
  reloaded onto a new deploy, or a Mac app that updated, then drives a window
  that may not know a setting the desk is sending, and the wall quietly shows
  something other than the desk's look. The receiver's hello now carries its
  build (`castBuildTag`), the sender compares it with its own, and this says so
  with what to do: close the wall window and send to the wall again, which
  opens one from this build.

  It sits where ProjectorFillChip does, top and centre, in the same amber, and
  is dismissed the same way, for this window: a window reloaded onto yet
  another build asks again (`useCastSender` clears the dismissal when the note
  changes). On the phone layout it is the same chip: it is `fixed`, capped at
  the viewport's width, and truncates, so it never pushes the controls.

  Stacked under the fill chip when both are up, so neither hides the other.
*/
export function ProjectorBuildChip({ build, onDismiss, stacked }: { build: string; onDismiss: () => void; stacked?: boolean }) {
  return (
    <div
      className={`fixed ${stacked ? 'top-12' : 'top-3'} left-1/2 z-40 -translate-x-1/2 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-amber-400/30 bg-black/70 pl-4 pr-1.5 py-1 text-xs text-amber-200 backdrop-blur`}
      role="status"
      data-testid="projector-build-chip"
    >
      <Projector size={14} className="shrink-0" />
      <span className="truncate" data-testid="projector-build-text" title={`The wall window is ${build}`}>
        {`The wall window is ${build}: close it and send to the wall again`}
      </span>
      <button
        onClick={onDismiss}
        className="shrink-0 rounded-full p-1 text-amber-200/60 hover:text-amber-100"
        aria-label="Dismiss"
        data-testid="projector-build-dismiss"
      >
        <X size={12} />
      </button>
    </div>
  );
}
