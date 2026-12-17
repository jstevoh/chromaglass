import type { useCastSender } from '../hooks/useCastSession';
import { ProjectorFillChip } from './ProjectorFillChip';
import { ProjectorBuildChip } from './ProjectorBuildChip';

/*
  The chips that say something is wrong with the projector window, in one
  place so App mounts them with one line (App.tsx is over its size budget and
  does not grow; PLAN 14k, item 1.8 added the second chip).

  - The window is not filling its screen (ProjectorFillChip).
  - The window is from another build (ProjectorBuildChip), stacked under the
    first when both are up so neither hides the other.

  Both only while a window is being cast to; App mounts this only while its
  overlays show.
*/
export function ProjectorChips({ cast }: { cast: ReturnType<typeof useCastSender> }) {
  if (!cast.isCasting) return null;
  const fillShown = cast.windowFullscreen === false && !cast.fillDismissed;
  return (
    <>
      {fillShown && <ProjectorFillChip onFill={cast.fillWindow} onDismiss={cast.dismissFill} />}
      {cast.receiverBuild && <ProjectorBuildChip build={cast.receiverBuild} onDismiss={cast.dismissBuild} stacked={fillShown} />}
    </>
  );
}
