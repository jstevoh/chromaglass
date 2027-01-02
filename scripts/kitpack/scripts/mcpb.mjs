#!/usr/bin/env node
/**
 * Build the Claude Desktop extension (.mcpb) using Anthropic's pinned packer.
 * Stages only the manifest, server folder, licence, README and package metadata
 * so tests and workflows stay out of the bundle.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MCPB = '@anthropic-ai/mcpb@2.1.2';
const out = resolve(process.argv[2] ?? 'chromaglass-mcp.mcpb');
const stage = mkdtempSync(join(tmpdir(), 'chromaglass-mcpb-'));

try {
  copyFileSync(join(ROOT, 'mcpb', 'manifest.json'), join(stage, 'manifest.json'));
  cpSync(join(ROOT, 'mcp'), join(stage, 'mcp'), { recursive: true });
  for (const f of ['LICENSE', 'README.md', 'package.json']) {
    copyFileSync(join(ROOT, f), join(stage, f));
  }
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  execFileSync(npx, ['-y', MCPB, 'pack', stage, out], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  console.log(`built ${out}`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
