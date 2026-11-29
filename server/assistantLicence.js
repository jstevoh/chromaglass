/**
 * Who may join as the assistant, and the switch that lets it (PLAN 44l-1).
 *
 * Until 2026-11-28 the assistant link was the owner's alone: a switch nobody
 * else had (one word in a file the Mac app points into its own data folder),
 * so a customer's show never admitted the role. The owner then asked for the
 * link itself, the MCP server in `mcp/`, to be published as an open package
 * anyone can install, with joining a show of ChromaGlass kept for a Home or
 * Pro licence. That rule has to live here, in the show server the app ships,
 * and not in the published package: anything in an open package can be
 * edited out by whoever installs it, whereas the server is what every
 * packet passes through, and it already holds the tier it gates OSC, Art-Net
 * and Link on (`refreshTier` in `remote-server.js`, a verified Ed25519 key
 * read every two seconds). So the open half asks, and this half answers.
 *
 * Two things follow from the tier, and both are here so `remote-server.js`
 * only calls them:
 *
 *  - The hello. A role `assistant` is refused, in this order: from anywhere
 *    but the Mac itself (as before); with no Home or Pro key on an enforced
 *    launch (the packed Mac app); with the switch off. The licence comes
 *    before the switch because a Free show's switch is greyed in the Show
 *    menu, so "it is off" would send its owner looking for a switch they
 *    cannot turn, where "it needs Home or Pro" says what would help. A tier
 *    not read yet (the first few milliseconds after start) is refused too,
 *    as OSC is: cheaper than admitting a role before its tier is known.
 *
 *  - The switch. What the server acts on is the switch's word while the
 *    tier allows it, and `off` otherwise (`effectiveAssistantMode`), so a key
 *    taken out, or a refund that removes it, goes down the same road as the
 *    switch turned off: the glides stop, the socket is cut, OSC in opened to
 *    the network for the assistant closes again. One road, already measured
 *    by `npm run assistant`, rather than a second one written for the tier.
 *
 * A bare `npm run show` on a developer's machine reads as Pro (the page's own
 * rule, `getEffectiveTier`), so the checks and anyone working on the server
 * need no key, exactly as for OSC.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ASSISTANT_MODES } from './assistant.js';

/** The tiers whose key lets an assistant join. */
export const ASSISTANT_TIERS = new Set(['home', 'pro']);

/** `tier` as `remote-server.js` keeps it: 'free', 'home', 'pro', or null before the first read. */
export const assistantLicensed = (tier) => ASSISTANT_TIERS.has(tier);

/** The mode the show acts on: the switch's word, or off below Home. */
export const effectiveAssistantMode = (switchMode, tier) => (assistantLicensed(tier) ? switchMode : 'off');

/** The words a refused hello carries, read by the MCP server (`mcp/chromaglass-mcp.js`). */
export const ASSISTANT_DENIED = { notLaptop: 'not-laptop', licence: 'assistant-needs-licence', off: 'assistant-off' };

/**
 * Why a hello as `assistant` is refused, or null to admit it. `tier` is the
 * show's, `switchMode` the word in the switch; see above for the order.
 */
export function assistantRefusal({ laptop, tier, switchMode }) {
  if (!laptop) return ASSISTANT_DENIED.notLaptop;
  if (!assistantLicensed(tier)) return ASSISTANT_DENIED.licence;
  if (switchMode === 'off') return ASSISTANT_DENIED.off;
  return null;
}

/**
 * The Show menu's choice written as the switch (desktop/main.js). Refused
 * below Home, so the menu cannot turn on what the hello would refuse anyway,
 * and an unknown word is refused rather than read as off later. Returns
 * `{ ok, mode }` or `{ ok: false, why }`.
 */
export function writeAssistantSwitch(file, mode, tier) {
  if (!ASSISTANT_MODES.includes(mode)) return { ok: false, why: `unknown mode: ${mode}` };
  if (mode !== 'off' && !assistantLicensed(tier)) return { ok: false, why: ASSISTANT_DENIED.licence };
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${mode}\n`, { mode: 0o600 });
  } catch (error) {
    return { ok: false, why: String(error?.message ?? error) };
  }
  return { ok: true, mode };
}
