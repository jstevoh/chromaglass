# env-setup: add .agents/environment.json for cloud environment bootstrap

Ships: none

Added `.agents/environment.json` with an idempotent, non-interactive `install` command for remote cloud sessions and collaborators: strips any non-interactive early-return guard from `~/.bashrc` on Linux, runs `npm install --no-audit --no-fund` (passing `--dangerously-allow-all-scripts` on npm 12+ so native addons such as `canvas`, `esbuild`, and `koffi` build without modifying `package.json`), installs Playwright Chromium and verifies its libraries with `scripts/chromiumlibs.mjs`, and installs `ffmpeg` and `xvfb` via `apt-get` when missing on Linux. Verified running the `install` command twice in a row (both exited 0), plus `npm run lint`, `npm run sizes`, `npm run rules -- --check`, `npm run planlog`, and `npm run build`.
