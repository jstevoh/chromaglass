import type { useCastSender } from '../hooks/useCastSession';
import { ProjectorFillChip } from './ProjectorFillChip';
import { ProjectorBuildChip } from './ProjectorBuildChip';
import { WallStandbyChip } from './WallStandbyChip';

/*
  The chips that say the projector window is not showing what the desk shows, in one
  place so App mounts them with one line (App.tsx is over its size budget and
  does not grow; PLAN 14k, item 1.8 added the second chip).

  - The window is not filling its screen (ProjectorFillChip).
  - The window is from another build (ProjectorBuildChip), stacked under the
    first when both are up so neither hides the other.
  - The stand-by card is on the wall in place of the show (WallStandbyChip,
    54r-0c-2), under whichever of those are up. Not a fault, but the one
    thing on the wall that the desk's own plate does not show.

  All only while a window is being cast to; App mounts this only while its
  overlays show.
*/
export function ProjectorChips({ cast }: { cast: ReturnType<typeof useCastSender> }) {
  if (!cast.isCasting) return null;
  const fillShown = cast.windowFullscreen === false && !cast.fillDismissed;
  return (
    <>
      {fillShown && <ProjectorFillChip onFill={cast.fillWindow} onDismiss={cast.dismissFill} />}
      {cast.receiverBuild && <ProjectorBuildChip build={cast.receiverBuild} onDismiss={cast.dismissBuild} stacked={fillShown} />}
      <WallStandbyChip row={fillShown && cast.receiverBuild ? 2 : fillShown || cast.receiverBuild ? 1 : 0} />
    </>
  );
}
