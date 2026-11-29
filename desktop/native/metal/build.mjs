#!/usr/bin/env node
/**
 * Builds the Metal wall add-on (`build/metalwall.node`) with the Mac's own
 * clang, from the library in native/metal/ (CGMetalWall.mm: the Metal, and
 * nothing of Node) and the Node-API binding beside this file (binding.mm). Nothing is fetched: Node-API's header comes with
 * the Node that runs this, and Metal, MetalFX and QuartzCore come with macOS.
 * Off a Mac it does nothing, and the app runs without the add-on
 * (desktop/metalWall.js then says the Metal wall is not available).
 *
 * MetalFX is linked weakly. It arrived in macOS 13 and Electron still opens on
 * 12, where a hard link would stop the add-on, and with it nothing else, from
 * loading; the code asks `@available` before it touches it.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'darwin') process.exit(0);

const HERE = dirname(fileURLToPath(import.meta.url));
const LIBRARY = resolve(HERE, '..', '..', '..', 'native', 'metal');
const OUT = join(HERE, 'build', 'metalwall.node');

function nodeInclude() {
  const candidates = [
    join(resolve(dirname(process.execPath), '..'), 'include', 'node'),
    '/opt/homebrew/include/node',
    '/usr/local/include/node',
  ];
  const found = candidates.find((dir) => existsSync(join(dir, 'node_api.h')));
  if (!found) throw new Error(`node_api.h is in none of ${candidates.join(', ')}`);
  return found;
}

mkdirSync(dirname(OUT), { recursive: true });
const arch = process.arch === 'x64' ? 'x86_64' : 'arm64';
const run = spawnSync('clang++', [
  '-arch', arch,
  '-std=c++17',
  '-O2',
  '-fobjc-arc',
  '-fPIC',
  '-Wall',
  '-mmacosx-version-min=12.0',
  `-I${nodeInclude()}`,
  `-I${LIBRARY}`,
  '-bundle',
  '-undefined', 'dynamic_lookup',
  join(LIBRARY, 'CGMetalWall.mm'),
  join(HERE, 'binding.mm'),
  '-framework', 'Cocoa',
  '-framework', 'Metal',
  '-weak_framework', 'MetalFX',
  '-framework', 'QuartzCore',
  '-framework', 'IOSurface',
  '-framework', 'CoreFoundation',
  '-o', OUT,
], { stdio: 'inherit' });
process.exit(run.status ?? 1);
