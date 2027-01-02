import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'crypto';
import { build as esbuild } from 'esbuild';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { defineConfig, loadEnv, type Plugin, type Rollup } from 'vite';
import { APP_WORDS } from './src/lib/showPath';
import { assistantSettingsText, deviceDialsText, kitDialsText, kitPasteText } from './scripts/assistantSettingsTable.mjs';
import { fileFormatOutputs } from './scripts/fileFormatSchemas.mjs';

/**
 * The app's chunks, asked for by the page itself rather than by the entry.
 *
 * `main.tsx` imports the app lazily, so the remote and a cast can load
 * without it. That made the show's load a chain: the page, then the entry
 * (207 kB, React and the black box), run, and only then the app's four
 * chunks (about 1.5 MB, 450 kB compressed), a round trip and the entry's
 * whole run later than they could have started. This writes a few lines
 * into the built page that ask for them at once, alongside the entry, unless
 * the address is the remote's or a cast's. `npm run loadtime` measures when
 * the app's chunk starts against when the entry ends.
 *
 * Not at the landing page's address (PLAN.md 14v-9). chromaglass.art shows
 * the webpage first (main.tsx, `landingFirst`), whose own chunk is 4 kB, and
 * the app's preloads there were 590 kB of the 811 kB the page fetched,
 * measured against the live site 2026-10-28: the webpage's chunk was asked
 * only after the entry had arrived and run (1.40 s), and its pictures after
 * that (1.67 s), sharing the line with an app the visitor had not asked for.
 * At that address the page now preloads the webpage's chunk beside the
 * entry, and leaves `window.__cgPreloadApp` for main.tsx to call once the
 * webpage has loaded or Play is pressed. The test is the same one main.tsx
 * makes (lib/showPath.ts), on a build that has a sign-in at all: a build with
 * none (the Mac app's show server, the harnesses) has no webpage.
 */
function preloadApp(signIn: boolean): Plugin {
  let base = '/';
  return {
    name: 'chromaglass-preload-app',
    apply: 'build',
    configResolved(config) { base = config.base; },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const chunks = Object.values(ctx.bundle ?? {}).filter((c): c is Rollup.OutputChunk => c.type === 'chunk');
        const app = chunks.find((c) => c.facadeModuleId?.replace(/\\/g, '/').endsWith('/src/App.tsx'));
        if (!app) throw new Error('preloadApp: no chunk for src/App.tsx');
        const byName = new Map(chunks.map((c) => [c.fileName, c]));
        const walk = (c: Rollup.OutputChunk, files = new Set<string>()) => {
          if (c.isEntry || files.has(c.fileName)) return files;
          files.add(c.fileName);
          for (const i of c.imports) { const d = byName.get(i); if (d) walk(d, files); }
          return files;
        };
        const files = walk(app);
        const list = JSON.stringify([...files].map((f) => `${base}${f}`));
        const landing = chunks.find((c) => c.facadeModuleId?.replace(/\\/g, '/').endsWith('/src/components/Landing.tsx'));
        if (signIn && !landing) throw new Error('preloadApp: no chunk for src/components/Landing.tsx');
        const own = landing ? walk(landing) : new Set<string>();
        /*
          The landing test, as main.tsx's landingFirst() makes it before it
          knows who is signed in: `/` with no app word in its query, not an
          emailed sign-in link coming back, not a sign-in redirect still
          pending. A visitor who must sign in meets the webpage at any other
          address too; there the app is preloaded as before, which costs only
          what it always cost.
        */
        const atLanding = signIn
          ? `const p=location.pathname;let w=(p==='/'||p===''||p===${JSON.stringify(base)}||p===${JSON.stringify(base.replace(/\/$/, ''))})&&!${JSON.stringify(APP_WORDS)}.some(k=>q.has(k))&&!(q.get('mode')==='signIn'&&q.get('oobCode'));try{if(sessionStorage.getItem('chromaglass-redirect-pending')==='1')w=false}catch{}`
          : 'const w=false;';
        const script = `<script>(()=>{const q=new URLSearchParams(location.search);if(q.has('remote')||q.has('cast')||q.has('guest')||q.has('tvear')||q.has('signInFor'))return;const add=h=>{const l=document.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=h;document.head.appendChild(l)};let done=false;const app=()=>{if(done)return;done=true;for(const h of ${list})add(h)};${atLanding}if(!w)return app();for(const h of ${JSON.stringify([...own].map((f) => `${base}${f}`))})add(h);window.__cgPreloadApp=app})()</script>`;
        // Before the stylesheet: a script after one waits for it to arrive,
        // and the first try, at the end of the head, asked for the chunks
        // only once the CSS was in (0.62 s, after the entry's 0.54 s).
        const at = html.search(/<script type="module"|<link rel="stylesheet"/);
        if (at < 0) throw new Error('preloadApp: no entry script or stylesheet in the page');
        return `${html.slice(0, at)}${script}\n    ${html.slice(at)}`;
      },
    },
  };
}

/**
 * The page's version (lib/appVersion.ts, PLAN 13-version): a Mac app release's
 * own, from desktop.yml's `CHROMAGLASS_VERSION`, or package.json's. Written
 * into the page as a meta tag too, so a check (and a cast, a phone, anything
 * that fetches the page) can read which build it is without running it.
 */
const APP_VERSION = process.env.CHROMAGLASS_VERSION || JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version;
const appVersion = (): Plugin => ({
  name: 'chromaglass-version',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'chromaglass-version', content: APP_VERSION }, injectTo: 'head' }],
});

/**
 * Digest of the GPU solver and passes (`src/gpu/**`), so the governor's
 * saved per-grid step measurements are dropped whenever a build changes the
 * solver, and kept across UI-only deploys (PLAN 47p-7c-2s).
 */
function solverBuildHash(rootDir: string): string {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts')) files.push(full);
    }
  };
  walk(rootDir);
  files.sort();
  const h = createHash('sha256');
  for (const f of files) {
    h.update(path.relative(rootDir, f).replace(/\\/g, '/'));
    h.update('\0');
    h.update(readFileSync(f));
    h.update('\0');
  }
  return h.digest('hex').slice(0, 16);
}
const SOLVER_BUILD = solverBuildHash(path.resolve(__dirname, 'src/gpu'));

/**
 * Build manifest for offline precaching (PLAN 14h).
 *
 * `public/sw.js` needs the exact list of chunks, stylesheets, workers and
 * self-hosted fonts emitted by this build, plus a cache version that changes
 * whenever any of them changes. Vite's built-in `.vite/manifest.json` is under
 * a dot-directory that `firebase.json` ignores (`"**\/.*"`), so we write a
 * plain `precache-manifest.json` at the root of `dist/` and stamp the same
 * version string into `dist/sw.js` so the browser detects a new deploy and
 * installs the new worker before wiping older caches.
 */
function precacheManifest(): Plugin {
  let base = '/';
  let outDir = 'dist';
  return {
    name: 'chromaglass-precache-manifest',
    apply: 'build',
    configResolved(config) {
      base = config.base;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const assetsDir = path.join(outDir, 'assets');
      const assetFiles = existsSync(assetsDir)
        ? readdirSync(assetsDir)
          .filter((name) => !name.endsWith('.map'))
          // The add-ons' engine and its worker (PLAN 61c-1), 560 kB that only a show with an add-on on ever asks for, and only from the laptop's own show server.
          .filter((name) => !/^(addonWorker|emscripten-module|wall)-/.test(name))
          .sort()
          .map((name) => `${base}assets/${name}`)
        : [];
      // Every path is under the build's base: '/' for Stable, the Electron app
      // and the Mac shell, '/latest/' for the Latest channel that rides under
      // chromaglass.art/latest (13-train-5). The page itself is the base.
      const shell = [
        '',
        'intro-burst.svg',
        'intro-hub.svg',
        'intro-name.svg',
        'favicon.svg',
        'manifest.webmanifest',
        'icon-192.png',
        'apple-touch-icon.png',
      ].filter((p) => p === '' || existsSync(path.join(outDir, p))).map((p) => `${base}${p}`);
      const files = [...shell, ...assetFiles];
      const swPath = path.join(outDir, 'sw.js');
      const swSource = existsSync(swPath) ? readFileSync(swPath, 'utf8') : '';
      const h = createHash('sha256');
      for (const f of files) {
        const diskPath = f === base ? path.join(outDir, 'index.html') : path.join(outDir, f.slice(base.length));
        h.update(f);
        h.update('\0');
        if (existsSync(diskPath)) h.update(readFileSync(diskPath));
        h.update('\0');
      }
      h.update(swSource);
      // A cache name carries its channel, so the two service workers on one
      // origin (root and /latest/) each delete only their own old caches:
      // 'chromaglass-<hash>' at the root, as before, and
      // 'chromaglass@latest-<hash>' under /latest/. public/sw.js and
      // src/main.tsx's ownCache() read the same shape.
      const tag = base.replace(/^\/+|\/+$/g, '').replace(/\//g, '-');
      const version = `chromaglass${tag ? `@${tag}` : ''}-${h.digest('hex').slice(0, 12)}`;
      writeFileSync(path.join(outDir, 'precache-manifest.json'), JSON.stringify({ version, files }, null, 2) + '\n');
      if (swSource) {
        const stamped = swSource.replace(/const VERSION = '[^']+';/, `const VERSION = '${version}';`);
        if (stamped === swSource) throw new Error('precacheManifest: could not stamp VERSION in dist/sw.js');
        writeFileSync(swPath, stamped);
      }
    },
  };
}

/**
 * Build-time table of each setting's travel and help line for the assistant
 * (PLAN 44c-3).
 *
 * `mcp/chromaglass-mcp.js` is plain Node and cannot read TypeScript, so
 * `get_settings` used to return values with no ranges or meaning. This reads
 * `PIN_RANGE`, `LEARNABLE_SETTINGS` / `curveOf` and `helpFor` from the app's
 * own modules and writes `mcp/assistant-settings.json`, skipping the write
 * when the file on disk already matches so an unchanged build leaves no churn.
 * The table itself is made by `assistantSettingsText` (scripts/), which
 * `npm run assistantsettings` also calls to fail a committed file that no
 * longer matches the app.
 */
function assistantSettings(): Plugin {
  let root = process.cwd();
  return {
    name: 'chromaglass-assistant-settings',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    async buildStart() {
      const out = await esbuild({
        stdin: {
          contents: `
            export { PIN_RANGE } from './src/lib/deskPins.ts';
            export { LEARNABLE_SETTINGS, curveOf } from './src/lib/midi.ts';
            export { helpFor } from './src/lib/controlHelp.ts';
            export { DEFAULT_SETTINGS, GO_ON_MODES, BLEND_MODES, MIX_BLENDS, LED_MODES, AUDIO_FEATURES, ON_NEW_SONG_MODES, LOOK_SHUFFLE_MODES, VISCOSITY_MODES, MACRO_CAMERA_MODES, PLATE_SCALES, RENDER_STYLES, DEFAULT_LIQUID_TYPES, MUSIC_ROLES } from './src/types.ts';
            export { PALETTE } from './src/constants.ts';
            export { SETTING_TRAVEL } from './src/lib/sceneMap.ts';
            export { isRoomKey } from './src/lib/lookFade.ts';
            export { sanitizePatch } from './src/lib/sanitizeSettings.ts';
            export { VALID_MOIRE_SHEETS } from './src/lib/moire.ts';
            export { VALID_CUT_KINDS } from './src/lib/cutGels.ts';
            export { VALID_SLIT_SHAPES } from './src/lib/slitScan.ts';
            export { ROCK_STYLES } from './src/lib/rockStyles.ts';
            export { DROP_MOVE_IDS } from './src/lib/dropMoves.ts';
            export { POUR_STYLES, AREA_BANDS, MAX_LOOK_DYES, MAX_LOOK_LIQUIDS, MAX_LOOK_AREAS, PALETTE_SIZE } from './src/lib/lookBuild.ts';
            export { AREA_TARGETS, CORD_MASTERS, HAND_VOLUME_MAX } from './src/lib/areaCords.ts';
            export { PACE_MOMENTS } from './src/lib/scenePacing.ts';
            export { PRESET_VERSION, PRESET_FORMAT, SEQUENCE_FORMAT } from './src/lib/userPresets.ts';
            export { SETLIST_FORMAT, SETLIST_VERSION } from './src/lib/setList.ts';
            export { LIQUID_FORMAT, LIQUID_FORMAT_VERSION, BEHAVIOUR_PROPERTIES, DROP_RANGES } from './src/lib/liquidFile.ts';
            export { SHOWS_FILE_KIND } from './src/lib/songShows.ts';
            export { NAME_MOST, PROSE_MOST, ID_MOST, SONG_MOST, MOST } from './src/lib/strangerFile.ts';
          `,
          resolveDir: root,
          loader: 'ts',
        },
        bundle: true,
        platform: 'node',
        format: 'esm',
        write: false,
        logLevel: 'silent',
      });
      const mod = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
      const roomKeys = JSON.parse(readFileSync(path.resolve(root, 'server', 'assistant-room-keys.json'), 'utf8'));
      const linkDoc = readFileSync(path.resolve(root, 'docs', 'link.md'), 'utf8');
      const formatsDir = path.resolve(root, 'kit', 'formats');
      for (const [outPath, next] of [
        [path.resolve(root, 'mcp', 'assistant-settings.json'), assistantSettingsText(mod)],
        [path.resolve(root, 'server', 'device-dials.json'), deviceDialsText(mod, roomKeys)],
        [path.resolve(root, 'kit', 'dials.json'), kitDialsText(mod, roomKeys)],
        [path.resolve(root, 'kit', 'paste.md'), kitPasteText(mod, roomKeys, linkDoc)],
        ...fileFormatOutputs(mod).map(([name, text]) => [path.resolve(formatsDir, name), text]),
      ]) {
        mkdirSync(path.dirname(outPath), { recursive: true });
        if (!existsSync(outPath) || readFileSync(outPath, 'utf8') !== next) writeFileSync(outPath, next);
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  // The webpage exists only in a build with a sign-in (main.tsx, LazySignIn).
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION), __SOLVER_BUILD__: JSON.stringify(SOLVER_BUILD) },
  plugins: [react(), tailwindcss(), appVersion(), preloadApp(Boolean(loadEnv(mode, process.cwd(), 'VITE_').VITE_FIREBASE_API_KEY)), precacheManifest(), assistantSettings()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  // Workers as ES modules: the engine's worker loads its host with a dynamic import, once the page's globals
  // are in place (src/engine/worker.ts, PLAN 50d-5e), which the default (one classic script) cannot split.
  // Every worker the app makes from a module is made `{ type: 'module' }` already.
  worker: { format: 'es' },
}));
