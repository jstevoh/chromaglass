/**
 * Whether a gadget is still reason enough for the page to say how it is (PLAN 61a-2).
 *
 * The page reports its settings only while somebody listens, and that report is
 * how the show server knows a hand has just moved a dial. A gadget's glide
 * finishes after its link drops, up to thirty seconds later (docs/link.md), so
 * a page that fell silent with the last gadget left the server unable to hear
 * the performer: a fader moved by hand was pulled back to where the gadget had
 * been taking it, for as long as the glide had left. So the page goes on for the
 * longest glide and the ten seconds a hand is held for after it. The server
 * counts the same time (`GADGET_LINGER_MS`, server/deviceGuard.js), and takes
 * what it holds for current until it is up.
 */
export const GADGET_LINGER_MS = 40_000;

export function createGadgetsHeard(change: (heard: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let heard = false;
  const set = (on: boolean) => { if (on !== heard) { heard = on; change(on); } };
  const cancel = () => { if (timer) clearTimeout(timer); timer = null; };
  return {
    heard: () => heard,
    /** How many are connected now. */
    connected(count: number) {
      if (count > 0) { cancel(); set(true); }
      else if (heard && !timer) timer = setTimeout(() => { timer = null; set(false); }, GADGET_LINGER_MS);
    },
    /** The link to the show server is gone, and every gadget with it. */
    end() { cancel(); set(false); },
  };
}
