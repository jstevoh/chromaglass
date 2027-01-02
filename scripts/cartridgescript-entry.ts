/**
 * What `npm run cartridgescript` runs in Node (scripts/cartridgescript.mjs): the app's own shelf, the
 * bridge that carries what the shelf asks to the engine, and the sandbox a worker of ours would hold.
 *
 * Whole modules, not names, so this builds both before and after the shelf learns
 * `setCartridgeHearing` and the bridge learns `values`. The check asks for those by name and says so
 * when they are not there.
 */
export * as shelf from '../src/app/cartridgeShelf';
export * as bridge from '../src/lib/cartridgeBridge';
export { createSandbox } from '../src/addons/sandbox';
