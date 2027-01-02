/**
 * The two ends `kitpackcheck.mjs` puts an assistant's server between: a show
 * for it to join, and an assistant that speaks to it over stdio. Both only
 * write down what they are told, so that ours and the packed one can be laid
 * side by side.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';
import { WebSocketServer } from 'ws';

/** A show for the assistant's server to join: what it is told, and an answer to everything. `deny` is what it says at the door. */
export async function standIn(p, deny) {
  const heard = [];
  const http = createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ key: 'a-key', path: '/remote-ws' })); });
  const wss = new WebSocketServer({ server: http, path: '/remote-ws' });
  wss.on('connection', (ws) => ws.on('message', (b) => {
    const m = JSON.parse(String(b)); heard.push(m);
    if (m.type === 'hello') {
      if (deny) { ws.send(JSON.stringify({ type: 'denied', reason: deny })); return ws.close(); }
      ws.send(JSON.stringify({ type: 'assistant-mode', mode: 'full' }));
      return ws.send(JSON.stringify({ type: 'state', state: { activePresetId: 'silk', isActive: true, fadeSeconds: 4, presets: [{ id: 'silk', name: 'Silk', user: false }], settings: { ...Object.fromEntries(ROOM.map((k, i) => [k, i])), ...Object.fromEntries(INFO.map((k, i) => [k, i / 100])) } } }));
    }
    ws.send(JSON.stringify({ type: 'assistant-reply', id: m.id, ok: true }));
    ws.send(JSON.stringify({ type: 'assistant-answer', answer: m.id, ok: true, data: { items: [] } }));
  }));
  await new Promise((resolve, reject) => { http.on('error', reject); http.listen(p, '127.0.0.1', resolve); });
  return { heard, close: () => { for (const c of wss.clients) c.terminate(); http.close(); } };
}
export const ROOM = JSON.parse(readFileSync('server/assistant-room-keys.json', 'utf8')), INFO = Object.keys(JSON.parse(readFileSync('mcp/assistant-settings.json', 'utf8')));
/** The assistant's server, over stdio as an assistant runs it: `ask(method, params)` and `end()`. */
export function assistant(cmd, args, env, cwd) {
  const kid = spawn(cmd, args, { env, cwd, stdio: ['pipe', 'pipe', 'pipe'] });
  const waits = new Map(); let id = 0, err = '', gone = false;
  kid.stderr.on('data', (b) => { err += b; }); kid.stdin.on('error', () => {});
  const over = () => { gone = true; for (const w of waits.values()) w({ ended: err.slice(-300) || 'it ended without a word' }); waits.clear(); };
  kid.on('error', (e) => { err += e.message; over(); }); kid.on('exit', over);
  createInterface({ input: kid.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } waits.get(m.id)?.(m.result ?? m.error); waits.delete(m.id); });
  return {
    ask: (method, params) => new Promise((resolve) => { if (gone) return resolve({ ended: err.slice(-300) }); const n = ++id; waits.set(n, resolve); setTimeout(() => resolve({ ended: `no answer to ${method} in 9 s ${err.slice(-200)}` }), 9_000).unref(); kid.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`); }),
    end: () => { kid.stdin.end(); setTimeout(() => kid.kill('SIGKILL'), 500).unref(); },
  };
}

/**
 * And then every tool there is, whatever it does, with arguments made from what it says it takes: once for each
 * value of its first list of choices, so a `command` is asked in every way. The words need not make a sensible
 * request. Both programs are given the same, and one that swaps x for y, or sends another cue than it says,
 * answers or sends something else. The first draft called eleven of the 58, and a pour with x and y swapped passed.
 */
const VALUE = { string: 'silk', number: 0.25, integer: 2, boolean: true, array: [], object: {} };
const filled = (s, i = 0) => s.enum ? s.enum[i % s.enum.length] : s.properties ? Object.fromEntries(Object.entries(s.properties).map(([k, v], n) => [k, v.type === 'number' ? 0.25 + n / 100 : filled(v, i)])) : s.items ? [filled(s.items, i)] : VALUE[[s.type].flat()[0]] ?? 'silk';
export const everyWay = ({ name, inputSchema: s = {} }) => { const ways = Object.values(s.properties ?? {}).find((p) => p.enum)?.enum.length ?? 1; return Array.from({ length: ways }, (_, i) => [name, filled({ properties: {}, ...s }, i)]); };
