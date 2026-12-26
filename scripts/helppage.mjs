#!/usr/bin/env node
/**
 * The site's help page, public/help.html: the three pieces of the docs that the app and the
 * site send people to (PLAN 19ak-96c).
 *
 *   npm run helppage              # does the committed page match the docs, and hold up?
 *   npm run helppage -- --write   # make it again after editing the docs
 *
 * The "ChromaGlass needs WebGPU" screen, the page for pros and the Mac app's Show Server
 * Details each named a file on this repository's own pages (docs/guide.md, docs/osc.md). Those
 * open for anyone only while the repository is public; once it is private a visitor who cannot
 * start the plate is sent to a 404, which is the one moment they most need an answer. So the
 * site carries them.
 *
 * The docs stay the one place each is written, because `npm run rig` holds docs/osc.md to the
 * show server address by address, and a second copy typed by hand would drift from it within
 * a month. What only someone with the source can use (the npm scripts that check a claim, the
 * plan's numbers) stands between `<!-- repo -->` and `<!-- /repo -->` there and is left out here.
 *
 * The converter reads only the Markdown those pieces use (headings, paragraphs, lists, tables,
 * fenced code, bold, italics, code, links) and stops on a link it cannot send anywhere, rather
 * than taking a dependency for one page.
 */
import fs from 'node:fs';

const PAGE = 'public/help.html';
const SCRIPT = 'docs/osc/chromaglass_touchdesigner.py';
const SCRIPT_OUT = 'public/help/chromaglass_touchdesigner.py';
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

/** Links in the docs, and where the page sends them. Anything else that is not a web address is an error. */
const LINKS = { 'osc/chromaglass_touchdesigner.py': `/${SCRIPT_OUT.replace('public/', '')}` };

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');

function inline(text) {
  // Code first and set aside, so that a `*` or a `<key>` inside it is left as it is typed.
  const code = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => `\u0000${code.push(`<code>${esc(c)}</code>`) - 1}\u0000`);
  s = esc(s)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, to) => {
      const href = /^https:\/\//.test(to) ? to : LINKS[to];
      if (!href) throw new Error(`helppage: "${label.replace(/\u0000\d+\u0000/g, '…')}" links to ${to}, which the site does not have`);
      return `<a href="${href}">${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => code[+i]);
}

/** Markdown to HTML. `down` is how many levels each heading goes down, so a doc's title becomes a section. */
export function toHtml(md, down = 0) {
  const lines = md.replace(/<!-- repo -->\n[\s\S]*?<!-- \/repo -->\n?/g, '').split('\n');
  const out = [];
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const starts = /^(#{1,6} |```|\||[-*] |\d+\. )/;
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const h = l.match(/^(#{1,6}) (.*)/);
    if (h) { const n = Math.min(6, h[1].length + down); out.push(`<h${n} id="${slug(h[2])}">${inline(h[2])}</h${n}>`); i++; continue; }
    if (l.startsWith('```')) {
      const body = [];
      for (i++; !lines[i].startsWith('```'); i++) body.push(lines[i]);
      out.push(`<pre><code>${esc(body.join('\n'))}</code></pre>`); i++; continue;
    }
    if (l.startsWith('|')) {
      const rows = [];
      for (; i < lines.length && lines[i].startsWith('|'); i++) rows.push(cells(lines[i]));
      const [head, , ...rest] = rows;
      out.push(`<div class="table"><table>${head.some(Boolean) ? `<tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr>` : ''}\n${rest.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('\n')}</table></div>`);
      continue;
    }
    const li = l.match(/^([-*]|\d+\.) /);
    if (li) {
      const tag = /\d/.test(li[1]) ? 'ol' : 'ul';
      const items = [];
      for (; i < lines.length && lines[i].trim(); i++) {
        if (/^([-*]|\d+\.) /.test(lines[i])) items.push(lines[i].replace(/^([-*]|\d+\.) /, ''));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
      }
      out.push(`<${tag}>\n${items.map((t) => `<li>${inline(t)}</li>`).join('\n')}\n</${tag}>`); continue;
    }
    const para = [l];
    for (i++; i < lines.length && lines[i].trim() && !starts.test(lines[i]); i++) para.push(lines[i]);
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

/** One section of a doc: its heading and all that is under it, to the next heading of its level or above. */
function section(md, heading) {
  const at = md.indexOf(`\n${heading}\n`);
  if (at < 0) throw new Error(`helppage: no "${heading}" in the guide`);
  const level = heading.match(/^#+/)[0].length;
  const rest = md.slice(at + heading.length + 2);
  const end = rest.search(new RegExp(`^#{1,${level}} `, 'm'));
  return `${heading.slice(level - 1)}\n${end < 0 ? rest : rest.slice(0, end)}`;
}

function page() {
  const guide = read('docs/guide.md');
  const parts = [
    ['webgpu', toHtml(section(guide, '### Turning WebGPU on'), 1)],
    ['osc', toHtml(read('docs/osc.md'), 1)],
    ['art-net', toHtml(section(guide, "## Art-Net: the room's lights follow the plate"), 1)],
  ];
  return `<!doctype html>
<!-- Made by scripts/helppage.mjs from the guide and the OSC page: edit those, not this. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Help · ChromaGlass</title>
<meta name="description" content="Turning WebGPU on, every OSC address with Resolume and TouchDesigner maps, and Art-Net for the room's lights.">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
  :root { color-scheme: dark; --bg: #07070a; --text: #e8e6e3; --muted: #9a978f; --rule: #24232a; --link: #c9b8ff; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.65 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 760px; margin: 0 auto; padding: 48px 16px 88px; }
  h1 { font-size: 28px; font-weight: 600; margin: 0 0 4px; }
  h2 { font-size: 22px; font-weight: 600; margin: 0 0 10px; }
  h3 { font-size: 17px; font-weight: 600; margin: 30px 0 8px; }
  h4 { font-size: 15px; font-weight: 600; margin: 24px 0 8px; }
  section { margin-top: 44px; padding-top: 28px; border-top: 1px solid var(--rule); }
  a { color: var(--link); }
  nav a { display: inline-flex; align-items: center; min-height: 44px; margin-right: 20px; }
  ul, ol { padding-left: 20px; }
  li { margin: 6px 0; }
  code { font-size: 14px; overflow-wrap: anywhere; }
  pre { overflow-x: auto; background: #111116; border: 1px solid var(--rule); border-radius: 8px; padding: 12px 14px; }
  pre code { font-size: 13px; overflow-wrap: normal; }
  /* A wide table scrolls inside itself, so a phone's page never slides sideways. */
  .table { overflow-x: auto; }
  table { border-collapse: collapse; min-width: 100%; font-size: 15px; }
  th, td { text-align: left; vertical-align: top; padding: 7px 14px 7px 0; border-bottom: 1px solid var(--rule); }
  /* On a phone three columns leave a word each, or break an address in the middle: a row is a small stack instead. */
  @media (max-width: 600px) {
    th { display: none; }
    tr { display: block; padding: 9px 0; border-bottom: 1px solid var(--rule); }
    td { display: block; padding: 1px 0; border: 0; }
  }
</style>
</head>
<body>
<main>
<h1>Help</h1>
<nav><a href="#webgpu">Turning WebGPU on</a><a href="#osc">OSC</a><a href="#art-net">Art-Net</a><a href="/">ChromaGlass</a></nav>
${parts.map(([id, html]) => `<section id="${id}">\n${html}\n</section>`).join('\n')}
</main>
</body>
</html>
`;
}

const made = page();
if (process.argv.includes('--write')) {
  fs.mkdirSync('public/help', { recursive: true });
  fs.writeFileSync(PAGE, made);
  fs.writeFileSync(SCRIPT_OUT, read(SCRIPT));
  console.log(`helppage: wrote ${PAGE} (${made.length} bytes) and ${SCRIPT_OUT}`);
  process.exit(0);
}

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const kept = fs.existsSync(PAGE) ? read(PAGE) : '';
check('the committed page is the one the docs make (npm run helppage -- --write)', kept === made);
check('the TouchDesigner script it gives is the one in the docs', fs.existsSync(SCRIPT_OUT) && read(SCRIPT_OUT) === read(SCRIPT));
const owed = kept.match(/[^>\n]{0,40}(npm run |PLAN[ .]|\bsrc\/|docs\/|github\.com\/jstevoh\/chromaglass(?!-releases))[^<\n]{0,40}/g) ?? [];
check('it sends nobody to the source, its scripts or its plan', kept !== '' && owed.length === 0, owed.join(' / '));
const table = (md) => [...md.matchAll(/^\| `(\/chromaglass\/[^`]+)`/gm)].map((m) => m[1]);
const addresses = table(read('docs/osc.md'));
const lost = addresses.filter((a) => !kept.includes(`<code>${esc(a)}</code>`));
check('every address the OSC tables list is on it', addresses.length > 10 && lost.length === 0, `${addresses.length} listed, ${lost.length} missing ${lost.join(' ')}`);
const ids = [...kept.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
check('no two places on it share a name', new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i).join(' '));
// The places that name it: each must land on a section that is there, and none may still name the repository.
const NAMED = ['src/components/NeedsWebGpu.tsx', 'public/pro.html', 'desktop/main.js', 'mac/Sources/ChromaGlassShellCore/ShowMenu.swift'];
for (const f of NAMED) {
  const to = [...read(f).matchAll(/help\.html#([\w-]+)/g)].map((m) => m[1]);
  check(`${f} sends people to a section of it`, to.length > 0 && to.every((t) => ids.includes(t)) && !/github\.com\/jstevoh\/chromaglass\/blob/.test(read(f)), to.join(' ') || 'no link to it');
}
console.log(failed ? `\n${failed} FAIL` : '\nhelppage: all ok');
process.exit(failed ? 1 : 0);
