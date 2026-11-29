#!/usr/bin/env node
/**
 * The owner's YouTube channel (PLAN 44i), now the published `sendreel` package (44i-2i).
 *
 * Until 2026-11-29 the whole server lived here, 77 KB of it, with its modules in
 * `mcp/youtube/`. It was released as `sendreel` (MIT, its own repository, npm, a Claude
 * Desktop extension), and that repository became the source of truth, the way reelreader's
 * did (47p-7): every change to the uploader lands there, is tested there (its harness is the
 * one that used to be `scripts/youtube.mjs`, 353 lines with its mutants, on Node 20 and 22),
 * and reaches ChromaGlass as a new exact pin in package.json.
 *
 * Why this file is kept instead of deleted. Three things on the owner's Mac name this path:
 * the assistant's server entry (`node <repo>/mcp/youtube-mcp.js`), the hourly drain's
 * LaunchAgent (`art.chromaglass.youtube-drain`, whose plist runs this file with `drain`), and
 * the commands in the owner's own setup notes (`login`, `whoami`, `vimeo-login`). Deleting it
 * would stop the queued uploads draining without a word. So it stays, as one import: the
 * package's server reads its command from `process.argv[2]` and runs on import, which is the
 * same argument whether node was handed this file or the package's own, and its folder of
 * keys, queue and settings (`~/.chromaglass/youtube/` while it exists) is found exactly as the
 * in-repo copy found it, because the package's `platform.js` is the same file byte for byte.
 *
 * One difference to know: the package names its drain job `org.omnibrains.sendreel-drain`,
 * and its `uninstall-agent` removes only that one. The Mac's existing agent keeps the old
 * label and keeps working through this file. Running `install-agent` again would add a
 * second agent beside it, so before any reinstall the old one comes off by its own name
 * (`launchctl bootout gui/$(id -u)/art.chromaglass.youtube-drain` and its plist in
 * ~/Library/LaunchAgents); sendreel learning to do that itself is PLAN 44i-2i-1.
 *
 * The package is a devDependency at the repository's root, so a checkout that pulled this
 * change and has not run `npm install` since has no sendreel to import. That is the one way
 * this file can break on the Mac, and it would break the hourly drain silently (its output
 * goes to drain.log), so it says what to run instead of printing a module resolution trace.
 *
 * `npm run youtube` (scripts/youtube.mjs) holds that this path still answers as the server.
 */
try {
  await import('sendreel');
} catch (e) {
  if (e?.code !== 'ERR_MODULE_NOT_FOUND' || !/'sendreel'/.test(e.message)) throw e;
  process.stderr.write('youtube-mcp: the sendreel package is not installed here. Run `npm install` in the ChromaGlass folder, then try again.\n');
  process.exit(1);
}
