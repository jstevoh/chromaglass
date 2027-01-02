#!/usr/bin/env node
/**
 * Build the public `chromaglass-mcp` repository tree from `kit/` and `mcp/`
 * (docs/kit-repo.md, PLAN 61d-1).
 *
 * Writes the assembled files into the target folder passed on the command line
 * and does nothing else: no network calls, no git writes, no publishing, and no
 * writes inside this repository. Every replacement in the server source fails
 * immediately if the expected text is missing or duplicated, so an upstream
 * edit cannot silently slip through unpacked.
 *
 * Refuses any target folder that is not empty (ignoring `.git`) unless it holds
 * a valid `.packed.json` covering every non-`.git` file inside it with no path
 * escaping the folder. Package name is never trusted as proof of ownership.
 */
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = join(ROOT, 'scripts', 'kitpack');
const LIST = '.packed.json';
const NAME = 'chromaglass-mcp';
const REPO = 'https://github.com/jstevoh/chromaglass-mcp';
const AUTHOR = { name: 'OmniBrains', url: 'https://omnibrains.org' };

/** Fail fast if a required source fragment moved or duplicated. */
function replaceExact(source, find, replacement, label) {
  const first = source.indexOf(find);
  if (first === -1) throw new Error(`kitpack: could not find ${label}`);
  if (source.indexOf(find, first + 1) !== -1) throw new Error(`kitpack: found more than one ${label}`);
  return source.slice(0, first) + replacement + source.slice(first + find.length);
}

const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const buf = (text) => Buffer.from(text, 'utf8');

/** Read tracked files under `kit/` from git, never arbitrary disk strays. */
function readTrackedKit() {
  const raw = execFileSync('git', ['ls-files', '-z', 'kit'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  });
  return raw.split('\0').filter((p) => p.length > 0).sort();
}

/** Check whether a path segment list stays strictly inside the target root. */
function isSafeRelative(rel) {
  if (typeof rel !== 'string' || rel.length === 0) return false;
  if (rel.includes('\0') || rel.includes('\\') || rel.startsWith('/')) return false;
  if (rel === LIST || rel === '.git' || rel.startsWith('.git/')) return false;
  const parts = rel.split('/');
  return parts.every((part) => part.length > 0 && part !== '.' && part !== '..');
}

/** Walk all files under `dir`, skipping top-level `.git`, refusing symlinks. */
function listExisting(dir, realRoot, prefix = '') {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!prefix && entry.name === '.git') continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = join(dir, entry.name);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) throw new Error(`kitpack: refusing symlink inside target: ${rel}`);
    if (st.isDirectory()) {
      out.push(...listExisting(full, realRoot, rel));
    } else if (st.isFile()) {
      const resolved = resolve(realRoot, rel);
      if (!resolved.startsWith(realRoot + sep)) {
        throw new Error(`kitpack: existing path escapes target: ${rel}`);
      }
      out.push(rel);
    } else {
      throw new Error(`kitpack: refusing non-regular entry inside target: ${rel}`);
    }
  }
  return out.sort();
}

/**
 * Validate the destination before writing or removing anything. Returns the
 * previous `.packed.json` list (empty for a new or empty folder).
 */
function validateTarget(target) {
  if (!existsSync(target)) return [];
  const st = lstatSync(target);
  if (st.isSymbolicLink() || !st.isDirectory()) {
    throw new Error(`kitpack: target is not a regular directory: ${target}`);
  }
  const realRoot = realpathSync(target);
  const existing = listExisting(target, realRoot);
  const listPath = join(target, LIST);
  if (!existing.includes(LIST)) {
    if (existing.length > 0) {
      throw new Error(`kitpack: refusing non-empty folder without ${LIST}: ${target}`);
    }
    return [];
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(listPath, 'utf8'));
  } catch (err) {
    throw new Error(`kitpack: invalid ${LIST}: ${err.message}`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`kitpack: ${LIST} must be a JSON array of relative paths`);
  }
  for (const rel of parsed) {
    if (!isSafeRelative(rel)) {
      throw new Error(`kitpack: refusing unsafe path in ${LIST}: ${String(rel)}`);
    }
    const resolved = resolve(realRoot, rel);
    if (!resolved.startsWith(realRoot + sep)) {
      throw new Error(`kitpack: path in ${LIST} escapes target: ${rel}`);
    }
  }
  const allowed = new Set(parsed);
  for (const rel of existing) {
    if (rel === LIST) continue;
    if (!allowed.has(rel)) {
      throw new Error(`kitpack: refusing folder with file not listed in ${LIST}: ${rel}`);
    }
  }
  return parsed;
}

/** Assemble every output file in memory so nothing is written on failure. */
function buildTree() {
  const files = new Map();
  const add = (rel, data, mode = 0o644) => {
    if (!isSafeRelative(rel)) throw new Error(`kitpack: invalid output path: ${rel}`);
    files.set(rel, { data, mode });
  };
  const copyFile = (srcRel, dstRel = srcRel, modeOverride = null) => {
    const abs = join(ROOT, srcRel);
    const st = lstatSync(abs);
    if (!st.isFile()) throw new Error(`kitpack: expected regular file: ${srcRel}`);
    const mode = modeOverride ?? ((st.mode & 0o111) ? 0o755 : 0o644);
    add(dstRel, readFileSync(abs), mode);
  };
  const copyTemplate = (srcRel, dstRel = srcRel) => {
    const abs = join(TEMPLATES, srcRel);
    add(dstRel, readFileSync(abs), 0o644);
  };

  const mcpPkg = JSON.parse(readFileSync(join(ROOT, 'mcp', 'package.json'), 'utf8'));
  const version = mcpPkg?.version;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[\w.]+)?$/.test(version)) {
    throw new Error(`kitpack: mcp/package.json has no valid version: ${String(version)}`);
  }

  for (const kitRel of readTrackedKit()) {
    const abs = join(ROOT, kitRel);
    if (!existsSync(abs)) throw new Error(`kitpack: tracked kit file missing on disk: ${kitRel}`);
    copyFile(kitRel);
  }

  // The two imports from server/ are copied beside the packed server: room keys
  // as JSON, and the edit text limit extracted directly from assistantEdit.js.
  copyFile('server/assistant-room-keys.json', 'mcp/room-keys.json', 0o644);
  copyFile('mcp/assistant-settings.json', 'mcp/assistant-settings.json', 0o644);

  const editSrc = readFileSync(join(ROOT, 'server', 'assistantEdit.js'), 'utf8');
  const maxMatch = editSrc.match(/^export const EDIT_TEXT_MAX = ([\d_]+);$/m);
  if (!maxMatch) throw new Error('kitpack: could not find EDIT_TEXT_MAX in server/assistantEdit.js');
  const editToolsSrc = replaceExact(
    readFileSync(join(ROOT, 'mcp', 'editTools.js'), 'utf8'),
    "import { EDIT_TEXT_MAX } from '../server/assistantEdit.js';",
    `const EDIT_TEXT_MAX = ${maxMatch[1]};`,
    'EDIT_TEXT_MAX import in mcp/editTools.js',
  );
  add('mcp/editTools.js', buf(editToolsSrc), 0o644);

  let serverSrc = readFileSync(join(ROOT, 'mcp', 'chromaglass-mcp.js'), 'utf8');
  serverSrc = replaceExact(
    serverSrc,
    "\n *\n * The owner's private tool (2026-11-07): it is not shipped inside the Mac app,\n * and nothing in the app, the guide or the site points at it.",
    '',
    'private-tool comment at top of mcp/chromaglass-mcp.js',
  );
  serverSrc = replaceExact(
    serverSrc,
    "import { ROOM_KEYS } from '../server/assistant.js';\n",
    '',
    'ROOM_KEYS import in mcp/chromaglass-mcp.js',
  );
  serverSrc = replaceExact(
    serverSrc,
    "const VERSION = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;",
    "const ROOM_KEYS = new Set(JSON.parse(readFileSync(new URL('./room-keys.json', import.meta.url), 'utf8')));\nconst VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;",
    'package.json version read in mcp/chromaglass-mcp.js',
  );
  serverSrc = replaceExact(
    serverSrc,
    "ws.send(JSON.stringify({ type: 'hello', role: 'assistant', key: info.key }));",
    "ws.send(JSON.stringify({ type: 'hello', role: 'assistant', key: info.key, v: 1 }));",
    'hello message in mcp/chromaglass-mcp.js',
  );
  serverSrc = replaceExact(
    serverSrc,
    "/* One request, answered through `write`: stdout here, and the tunnel's socket\n   in tunnel mode (PLAN 44h, ./tunnel.js), so claude.ai over the internet is\n   answered by exactly this code and these tools. */",
    '/* One request, answered through `write` (stdout). */',
    'onRequest comment in mcp/chromaglass-mcp.js',
  );
  serverSrc = replaceExact(
    serverSrc,
    "/* `tunnel` (and `tunnel key`, `tunnel status`, `tunnel revoke`): the same\n   server, answering claude.ai through the owner's relay (PLAN 44h) instead of\n   stdio. Nothing below the tunnel reads stdin. */\nif (process.argv[2] === 'tunnel') {\n  const { tunnelMain } = await import('./tunnel.js');\n  await tunnelMain(process.argv.slice(3), { onRequest, link, linked: () => socket?.readyState === 1, log });\n} else {\n",
    '',
    'relay branch in mcp/chromaglass-mcp.js',
  );
  serverSrc = replaceExact(
    serverSrc,
    'log(`ready; the show at ${HOST}:${PORT}`);\n}',
    'log(`ready; the show at ${HOST}:${PORT}`);',
    'closing brace of relay branch in mcp/chromaglass-mcp.js',
  );
  add('mcp/chromaglass-mcp.js', buf(serverSrc), 0o755);

  const changelogSrc = replaceExact(
    readFileSync(join(TEMPLATES, 'CHANGELOG.md'), 'utf8'),
    '{{VERSION}}',
    version,
    'version marker in scripts/kitpack/CHANGELOG.md',
  );
  add('CHANGELOG.md', buf(changelogSrc), 0o644);
  copyTemplate('README.md', 'README.md');
  copyTemplate('LICENSE', 'LICENSE');
  copyTemplate('gitignore', '.gitignore');
  copyTemplate('test/kit.mjs', 'test/kit.mjs');
  copyTemplate('scripts/mcpb.mjs', 'scripts/mcpb.mjs');
  copyTemplate('workflows/release.yml', '.github/workflows/release.yml');
  copyTemplate('workflows/test.yml', '.github/workflows/test.yml');

  const description = 'Connect an AI assistant to ChromaGlass over MCP, plus the builder kit for makers: file formats, dial table, checker, stand-in show and hardware examples.';
  const short = 'Connect an AI assistant to a running ChromaGlass show over MCP (requires ChromaGlass Home or Pro).';
  const keywords = ['chromaglass', 'liquid-light-show', 'visualizer', 'mcp', 'mcp-server', 'model-context-protocol', 'makers', 'esp32', 'osc'];

  add('package.json', buf(jsonText({
    name: NAME,
    version,
    description,
    type: 'module',
    bin: { [NAME]: 'mcp/chromaglass-mcp.js' },
    main: 'mcp/chromaglass-mcp.js',
    engines: { node: '>=22' },
    os: ['darwin', 'linux', 'win32'],
    license: 'MIT',
    author: AUTHOR,
    homepage: REPO,
    repository: { type: 'git', url: `git+${REPO}.git` },
    bugs: { url: `${REPO}/issues` },
    keywords,
    files: ['mcp/', 'kit/', 'README.md', 'LICENSE', 'CHANGELOG.md'],
    publishConfig: { access: 'public', provenance: true },
    scripts: {
      test: 'node test/kit.mjs',
      mcpb: 'node scripts/mcpb.mjs',
    },
  })), 0o644);

  add('.claude-plugin/plugin.json', buf(jsonText({
    name: NAME,
    version,
    description: short,
    author: AUTHOR,
    homepage: REPO,
    repository: REPO,
    license: 'MIT',
    keywords: ['chromaglass', 'light-show', 'visualizer', 'mcp'],
  })), 0o644);

  add('.claude-plugin/marketplace.json', buf(jsonText({
    name: NAME,
    owner: AUTHOR,
    metadata: {
      description: `${NAME}: connect an AI assistant to ChromaGlass.`,
      version,
    },
    plugins: [
      {
        name: NAME,
        source: './',
        description: short,
        version,
        category: 'creative',
        homepage: REPO,
        license: 'MIT',
      },
    ],
  })), 0o644);

  add('.mcp.json', buf(jsonText({
    mcpServers: {
      chromaglass: {
        command: 'npx',
        args: ['-y', `${NAME}@${version}`],
      },
    },
  })), 0o644);

  add('mcpb/manifest.json', buf(jsonText({
    manifest_version: '0.3',
    name: NAME,
    display_name: 'ChromaGlass',
    version,
    description: 'Connect an AI assistant to a running ChromaGlass show over MCP.',
    long_description: `${short}\n\nRun ChromaGlass on the same computer with Assistant Control switched on.`,
    author: AUTHOR,
    repository: { type: 'git', url: REPO },
    homepage: REPO,
    documentation: `${REPO}#readme`,
    support: `${REPO}/issues`,
    license: 'MIT',
    keywords: ['chromaglass', 'light-show', 'visualizer', 'mcp'],
    server: {
      type: 'node',
      entry_point: 'mcp/chromaglass-mcp.js',
      mcp_config: {
        command: 'node',
        args: ['${__dirname}/mcp/chromaglass-mcp.js'],
      },
    },
    compatibility: {
      platforms: ['darwin', 'win32', 'linux'],
      runtimes: { node: '>=22.0.0' },
    },
  })), 0o644);

  return files;
}

/** Remove empty directories created by stale removals, never `.git` or root. */
function pruneEmptyParents(startDir, realRoot) {
  let cur = startDir;
  while (cur !== realRoot && cur.startsWith(realRoot + sep)) {
    if (readdirSync(cur).length > 0) break;
    rmdirSync(cur);
    cur = dirname(cur);
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !args[0].trim()) {
    process.stderr.write('usage: node scripts/kitpack.mjs <target-folder>\n');
    process.exit(2);
  }
  const target = resolve(args[0]);
  const oldList = validateTarget(target);
  const files = buildTree();
  const sortedPaths = [...files.keys()].sort();

  mkdirSync(target, { recursive: true });
  const realRoot = realpathSync(target);

  for (const stale of oldList) {
    if (files.has(stale)) continue;
    const abs = resolve(realRoot, stale);
    if (!abs.startsWith(realRoot + sep)) {
      throw new Error(`kitpack: refusing to remove path outside target: ${stale}`);
    }
    rmSync(abs, { force: true });
    pruneEmptyParents(dirname(abs), realRoot);
  }

  for (const rel of sortedPaths) {
    const { data, mode } = files.get(rel);
    const abs = resolve(realRoot, rel);
    if (!abs.startsWith(realRoot + sep)) {
      throw new Error(`kitpack: refusing to write path outside target: ${rel}`);
    }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, data, { mode });
    chmodSync(abs, mode);
  }

  writeFileSync(join(realRoot, LIST), jsonText(sortedPaths), { mode: 0o644 });
  console.log(`packed ${sortedPaths.length} files into ${target}`);
}

main();
