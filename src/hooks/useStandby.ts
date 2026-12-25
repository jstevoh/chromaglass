import { useSyncExternalStore } from 'react';
import { readStandby, subscribeStandby } from '../lib/liveStandby';

/**
 * Stand-by as the desk reads it: `lib/liveStandby.ts`'s own word, as a hook.
 *
 * It sits here and not beside the switch because the switch is within the
 * engine's reach since the card went to the Mac's Metal wall (54r-0c-2): the
 * frame asks `lib/metalProjector.ts` whether that wall traces the rays, and
 * that file tells the wall about the card. The engine bundles with nothing
 * from React (`npm run enginestate`), and one hook in `liveStandby.ts` put
 * the whole of React in both of its bundles.
 */
export const useStandby = () => useSyncExternalStore(subscribeStandby, readStandby, readStandby);
