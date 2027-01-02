#!/usr/bin/env node
/**
 * Is what we hand to the outside world what it says it is?
 *
 *   npm run presskit
 *
 * Two things leave the project for other people to use without asking us:
 * the press page (PLAN.md 37k, public/press.html at /press), whose readers
 * download a still for print or paste our two sentences into an article, and
 * the store listings (PLAN.md 12.6, docs/store-listings.md), which are pasted
 * into App Store Connect and the Play Console. Neither is read by any other
 * check, and each fails quietly: a still that 404s only when a newsletter's
 * editor clicks it, a price that changed on the landing page and not here, a
 * subtitle Apple cuts at 30 characters, a feature graphic Play refuses for its
 * alpha channel. So this reads the files themselves, not the page's captions:
 *
 *   1. /press is routed to the page before the app's catch-all, and every
 *      file the page links or shows exists in public/;
 *   2. six stills and two clips, the numbers 37k asks for; each still a JPEG
 *      at least 2400 px wide (a print column at 300 dpi is about 8 inches),
 *      read from its own frame header; each clip an MP4 whose index comes
 *      before its data (+faststart, or a phone downloads all of it before the
 *      first frame) and whose length, read from its own header, is the
 *      caption's to the second; the clips' music credit is on the page while
 *      any clip is;
 *   3. the logo PNGs are the sizes their captions name, read from the PNG;
 *   4. the prices on the page are the landing page's (src/components/Landing.tsx);
 *   5. each store listing field is filled and within its store's limit, no
 *      listing names a price or a way to buy (both apps are free with nothing
 *      to buy, PLAN.md §12), and the store pictures are the sizes the stores
 *      ask for, opaque where they must be;
 *   6. in Chromium, the page at a 360 px phone and at 1280 px scrolls only up
 *      and down, and every picture on it loads.
 *
 * What it cannot see: whether a still is a good picture. That is the owner's
 * eye, on the page itself.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const PAGE = 'public/press.html';
const LISTINGS = 'docs/store-listings.md';
const html = fs.readFileSync(PAGE, 'utf8');
const pub = (url) => path.join('public', decodeURIComponent(url.split(/[?#]/)[0]));

// 1. Routing, and every file the page names.
const fb = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
const rw = fb.hosting.rewrites;
const at = rw.findIndex((r) => r.source === '/press' && r.destination === '/press.html');
const all = rw.findIndex((r) => r.source === '**');
check('/press is routed to press.html before the app takes every path', at >= 0 && (all < 0 || at < all), `rewrite at ${at}, catch-all at ${all}`);
// Hosting applies redirects before rewrites, so one matching /press would send
// a reader elsewhere however the rewrite reads.
const redirected = (fb.hosting.redirects || []).filter((d) => d.source === '/press' || d.source === '**' || d.source === '/press/**' || d.source === '/press.html');
check('no redirect takes /press first', redirected.length === 0, redirected.map((d) => d.source).join(', '));

// The app's own routes are pages, not files.
const ROUTES = new Set(['/', '/show', '/pro']);
const urls = [...html.matchAll(/\b(?:href|src|poster)="(\/[^"]*)"/g)].map((m) => m[1]).filter((u) => !ROUTES.has(u));
const missing = [...new Set(urls)].filter((u) => !fs.existsSync(pub(u)));
check(`every file the page links or shows is in public/ (${new Set(urls).size} files)`, missing.length === 0, missing.join(', '));

// 2. Stills and clips.
const stills = [...new Set(urls.filter((u) => /^\/press\/stills\/[^/]+\.jpe?g$/.test(u)))];
const clips = [...new Set(urls.filter((u) => /^\/press\/clips\/[^/]+\.mp4$/.test(u)))];
check('six stills to download', stills.length === 6, `${stills.length}`);
check('two clips to download', clips.length === 2, `${clips.length}`);

// A JPEG's size is in its start-of-frame marker (SOF0 to SOF15, less the
// three that are not frames), after any number of other segments.
function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const m = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  return null;
}
// The figure a link sits in, for what its caption says.
const figureOf = (u) => {
  const at = html.indexOf(`"${u}"`);
  return at < 0 ? '' : html.slice(html.lastIndexOf('<figure', at), html.indexOf('</figure>', at));
};
for (const u of stills) {
  if (!fs.existsSync(pub(u))) continue;
  const buf = fs.readFileSync(pub(u));
  const s = jpegSize(buf);
  const mb = buf.length / 1048576;
  const [, cw, ch] = (figureOf(u).match(/(\d+) × (\d+) JPEG/) || []).map(Number);
  check(`${u} is a JPEG at least 2400 px wide, the size its caption says, under 3 MB`, !!s && s.w >= 2400 && s.w === cw && s.h === ch && mb < 3, s ? `${s.w}×${s.h} (caption ${cw}×${ch}), ${mb.toFixed(2)} MB` : 'not a JPEG');
}

// An MP4 is a list of boxes, each a 32-bit size and a 4-letter type. The
// length is in moov/mvhd: duration over timescale, at offsets that depend on
// the box's version.
function mp4(buf) {
  const top = [];
  let i = 0;
  while (i + 8 <= buf.length) {
    let size = buf.readUInt32BE(i);
    const type = buf.toString('latin1', i + 4, i + 8);
    if (size === 1) size = Number(buf.readBigUInt64BE(i + 8));
    if (size === 0) size = buf.length - i;
    if (size < 8) break;
    top.push({ type, at: i, size });
    i += size;
  }
  const moov = top.find((b) => b.type === 'moov');
  let seconds = null, w = 0, h = 0, sound = false;
  if (moov) {
    // Every search stays inside moov, so a stray four letters in the video's
    // own data can never be read as a header.
    const end = moov.at + moov.size;
    const find = (type, from) => { const k = buf.indexOf(type, from, 'latin1'); return k > 0 && k + 4 < end ? k : -1; };
    const m = find('mvhd', moov.at);
    if (m > 0) {
      const v = buf[m + 4];
      const ts = v === 1 ? buf.readUInt32BE(m + 24) : buf.readUInt32BE(m + 16);
      const dur = v === 1 ? Number(buf.readBigUInt64BE(m + 28)) : buf.readUInt32BE(m + 20);
      seconds = dur / ts;
    }
    // Each track's header ends with its width and height in 16.16 fixed
    // point, after a version-dependent block of times and a 36-byte matrix.
    for (let k = find('tkhd', moov.at); k > 0; k = find('tkhd', k + 4)) {
      const off = buf[k + 4] === 1 ? 92 : 80;
      w = Math.max(w, buf.readUInt32BE(k + off) / 65536);
      h = Math.max(h, buf.readUInt32BE(k + off + 4) / 65536);
    }
    // A handler box names its track's kind four bytes past its flags.
    for (let k = find('hdlr', moov.at); k > 0; k = find('hdlr', k + 4)) {
      if (buf.toString('latin1', k + 12, k + 16) === 'soun') sound = true;
    }
  }
  return { types: top.map((b) => b.type), seconds, w, h, sound };
}
for (const u of clips) {
  if (!fs.existsSync(pub(u))) continue;
  const buf = fs.readFileSync(pub(u));
  const { types, seconds, w, h, sound } = mp4(buf);
  const mb = buf.length / 1048576;
  const moov = types.indexOf('moov'), mdat = types.indexOf('mdat');
  check(`${u} is an MP4 that starts playing before it has all downloaded, under 15 MB`, types[0] === 'ftyp' && moov >= 0 && mdat >= 0 && moov < mdat && mb < 15, `${types.join(' ')}, ${mb.toFixed(2)} MB`);
  const fig = figureOf(u);
  const said = Number((fig.match(/(\d+)\s*s\s*·/) || [])[1]);
  check(`${u} is as long as its caption says`, seconds != null && Math.abs(seconds - said) < 1, `${seconds?.toFixed(2)} s, caption ${said} s`);
  const lines = Number((fig.match(/(\d+)p MP4/) || [])[1]);
  check(`${u} is the ${lines}p its caption says, with a sound track`, h === lines && w === Math.round(lines * 16 / 9) && sound, `${w}×${h}, sound ${sound}`);
}
const credit = (html.match(/<p class="note" id="music">([\s\S]*?)<\/p>/) || [])[1] || '';
check("the clips' music credit is on the page", clips.length === 0 || (/Kevin MacLeod/.test(credit) && /Attribution 4\.0/.test(credit)), credit.slice(0, 60));

// 3. PNG sizes from the PNG's own header.
const pngInfo = (file) => {
  const b = fs.readFileSync(file);
  // Transparent if its colour type carries alpha, or a tRNS chunk (before the
  // image data) gives a palette or RGB image a see-through colour.
  const trns = b.indexOf('tRNS', 8, 'latin1'), idat = b.indexOf('IDAT', 8, 'latin1');
  return b.toString('latin1', 1, 4) === 'PNG' ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20), alpha: b[25] === 4 || b[25] === 6 || (trns > 0 && trns < idat) } : null;
};
// The logo PNGs the page links, each named for its width (…-1024.png).
const logos = [...new Set(urls.filter((u) => /^\/press\/logo\/.+\.png$/.test(u)))];
check('the logo comes as PNGs as well as SVGs', logos.length >= 2, `${logos.length}`);
for (const u of logos) {
  const w = Number((u.match(/-(\d+)\.png$/) || [])[1]);
  const p = fs.existsSync(pub(u)) && pngInfo(pub(u));
  check(`${u} is the ${w} px wide its name says`, !!p && p.w === w, p ? `${p.w}×${p.h}` : 'missing');
}

// 4. Prices: the landing page's tier cards are where the price is set for the
// site; this page repeats them and must change with them.
const landing = fs.readFileSync('src/components/Landing.tsx', 'utf8');
for (const tier of ['home', 'pro']) {
  const there = (landing.match(new RegExp(`id: '${tier}',[\\s\\S]*?price: '(\\$[\\d,.]+)'`)) || [])[1];
  const here = (html.match(new RegExp(`data-price="${tier}">([^<]*)<`)) || [])[1] || '';
  // The whole number: "$199" must not pass for a landing price of "$19".
  const same = !!there && new RegExp(`\\${there}(?![\\d.,])`).test(here);
  check(`the ${tier} price is the landing page's`, same, `landing ${there}, press "${here}"`);
}
check('the page names who to write to', html.includes('href="mailto:support@chromaglass.art"'));

// 4b. The other pages that quote a price (PLAN.md 34a-7b). Reported 2026-11-29
// by a review that read the site from a buyer's seat: the share text in
// index.html still said Home $35 two weeks after Home went to $29 (23.21),
// /pro had no way to buy, and the Terms sold Pro features that never shipped.
// Nothing compared them with the landing page, so each drifted alone.
//
// The landing page stays where a price is set: its tier cards give Home and
// Pro and name the checkout each Buy button opens, and its Moiré card gives
// none, because Home and Pro include the pack (45a-2). The upgrade is not a number of its own but Pro less Home, and the
// landing's "$170 difference" is held to that too. Then every dollar figure
// on /pro, in index.html's meta tags and in the Terms must be one of those
// three, not just the one spot a page first names a tier, because a stale
// "$35" in an FAQ or a second meta tag reads as the price to a buyer just the
// same. The one figure that is not a price is the Terms' liability floor,
// "THIRTY-FIVE US DOLLARS ($35.00)", a legal amount the owner set, taken out
// below by its words so that a $35 anywhere else still fails.
//
// /pro's Buy buttons are found by every Lemon Squeezy checkout address on the
// page, not by their tag, so an untagged button cannot hide; each must carry
// data-cg-pro-buy, go to the very address the landing's card for that tier
// opens (a static page cannot import src/lib/checkoutLinks.ts), and say that
// tier's price. The hero must hold a Buy Pro and the tier table a Buy Home and
// a Buy Pro, so the page's two places to pay cannot quietly go. The store's
// own price is outside the build (Lemon Squeezy's page); 34a-7b's PR body
// records it as read on the day.
const checkout = fs.readFileSync('src/lib/checkoutLinks.ts', 'utf8');
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dollars = (t) => Number(String(t).replace(/[$,]/g, ''));
const tierOf = (tier) => {
  const m = landing.match(new RegExp(`id: '${tier}',[\\s\\S]*?price: '(\\$[\\d,.]+)',[\\s\\S]*?buy: (CHECKOUT_\\w+)`));
  return m ? { price: m[1], url: (checkout.match(new RegExp(`${m[2]} =\\s*'([^']+)'`)) || [])[1], name: m[2] } : {};
};
const homeTier = tierOf('home');
const proTier = tierOf('pro');
const upgrade = homeTier.price && proTier.price ? dollars(proTier.price) - dollars(homeTier.price) : NaN;
check('the landing page gives Home, Pro and their checkouts', !!(homeTier.url && proTier.url && upgrade > 0), JSON.stringify({ home: homeTier.price, pro: proTier.price, homeBuy: homeTier.name, proBuy: proTier.name }));
// The pack was $15 on top of Home until Home took it in. What would mislead a buyer now is a
// place that still prices it, so the landing's own card may hold no dollar figure, and the
// Terms and /pro must say the pack comes with Home.
const moireCard = landing.slice(landing.indexOf('data-cg-landing-moire'), landing.indexOf('data-cg-landing-pro'));
check('the landing page\'s Moiré Pack card says Home and Pro, and no price', /in Home and Pro/.test(moireCard) && !/\$\d/.test(moireCard), (moireCard.match(/\$\d+/g) || []).join(', '));
check('the landing page\'s upgrade is Pro less Home', new RegExp(`\\$${upgrade}(?![\\d.,]) difference`).test(landing), `$${upgrade}`);
const allowed = new Set([homeTier.price, proTier.price, `$${upgrade}`].filter(Boolean).map(dollars));
const metaText = [...fs.readFileSync('index.html', 'utf8').matchAll(/<meta [^>]*content="([^"]*)"/g)].map((m) => m[1]).join(' ');
const proPage = fs.readFileSync('public/pro.html', 'utf8');
const terms = fs.readFileSync('public/terms.html', 'utf8').replace('THIRTY-FIVE US DOLLARS ($35.00)', 'THIRTY-FIVE US DOLLARS');
for (const [where, text, needs] of [
  ['/pro', proPage, [homeTier.price, proTier.price, `$${upgrade}`]],
  ['the share text', metaText, [homeTier.price, proTier.price]],
  ['the Terms', terms, [homeTier.price, proTier.price, `$${upgrade}`]],
]) {
  const figures = text.match(/\$\d[\d,]*(?:\.\d+)?/g) || [];
  const stray = figures.filter((f) => !allowed.has(dollars(f)));
  check(`every price on ${where} is one the landing page sets`, figures.length > 0 && stray.length === 0, stray.length ? `not the landing's: ${[...new Set(stray)].join(', ')}` : `${figures.length} figures`);
  const missing = needs.filter((n) => !n || n === '$NaN' || !new RegExp(`${escapeRe(n)}(?![\\d.,])`).test(text));
  check(`${where} names each price it sells (${needs.length})`, missing.length === 0, missing.join(', '));
}
const termsHome = (terms.match(/<li><strong>ChromaGlass Home [\s\S]*?<\/li>/) || [''])[0];
const proRow = (proPage.match(/<tr><td>The Moiré Pack:[\s\S]*?<\/tr>/) || [''])[0];
const proCells = [...proRow.matchAll(/<td class="(y|n)\b[^"]*">/g)].map((m) => m[1]).join('');
check('the Terms and /pro\'s table put the Moiré Pack in Home', /Moiré Pack/.test(termsHome) && proCells === 'nyy', `Terms ${/Moiré Pack/.test(termsHome)}, table Free/Home/Pro ${proCells}`);
const anchors = [...proPage.matchAll(/<a [^>]*href="(https:\/\/[^"]*lemonsqueezy\.com\/checkout\/buy\/[^"]*)"[^>]*>([^<]*)</g)];
const heroEnd = proPage.indexOf('<main>');
const tiersAt = proPage.indexOf('id="tiers"');
const tiersEnd = proPage.indexOf('id="faq"');
// While the store is closed (SALES_OPEN false in checkoutLinks.ts: the owner's 2026-12-09
// teaser, "coming soon", prices kept, nobody orders) the page must hold no checkout address at
// all, and each place to pay keeps its price as a tagged "coming soon" (data-cg-pro-soon): the
// hero's Pro and the tier table's Home and Pro, each saying its own tier's landing price. Open,
// the Buy buttons below are held as before. Either way one branch is checked, never neither.
const salesOpen = /export const SALES_OPEN: boolean = true;/.test(checkout);
const salesClosed = /export const SALES_OPEN: boolean = false;/.test(checkout);
check('checkoutLinks.ts says whether the store is open', salesOpen !== salesClosed, salesOpen ? 'open' : salesClosed ? 'closed' : 'no SALES_OPEN line');
const soons = [...proPage.matchAll(/<span [^>]*data-cg-pro-soon="(\w+)"[^>]*>([^<]*)</g)];
const soonIn = (tier, from, to) => soons.some((s) => s.index > from && s.index < to && s[1] === tier);
if (salesClosed) {
  check('/pro links no checkout while the store is closed', anchors.length === 0 && !/lemonsqueezy\.com\/checkout/.test(proPage), `${anchors.length}`);
  for (const s of soons) {
    const t = s[1] === 'home' ? homeTier : s[1] === 'pro' ? proTier : null;
    check(`/pro's "${s[2]}" says coming soon at the landing's ${s[1]} price`,
      !!t && /coming soon/i.test(s[2]) && new RegExp(`${escapeRe(t.price || '?')}(?![\\d.,])`).test(s[2]), s[0]);
  }
  check('/pro\'s hero says Pro is coming soon', heroEnd > 0 && soonIn('pro', 0, heroEnd));
  check('/pro\'s tier table says Home and Pro are coming soon', tiersAt > 0 && tiersEnd > tiersAt && soonIn('home', tiersAt, tiersEnd) && soonIn('pro', tiersAt, tiersEnd));
} else {
check('/pro links a checkout', anchors.length > 0, `${anchors.length}`);
for (const a of anchors) {
  const tier = (a[0].match(/data-cg-pro-buy="(\w+)"/) || [])[1];
  const t = tier === 'home' ? homeTier : tier === 'pro' ? proTier : null;
  check(`/pro's checkout link "${a[2]}" is a tagged Buy button to the landing's ${tier || '?'} checkout, at its price`,
    !!t && !!t.url && a[1] === t.url && new RegExp(`${escapeRe(t.price || '?')}(?![\\d.,])`).test(a[2]), `${tier || 'untagged'} → ${a[1]}`);
}
const buyIn = (tier, from, to) => anchors.some((a) => a.index > from && a.index < to && a[0].includes(`data-cg-pro-buy="${tier}"`));
check('/pro\'s hero has a Buy Pro button', heroEnd > 0 && buyIn('pro', 0, heroEnd));
check('/pro\'s tier table has a Buy Home and a Buy Pro button', tiersAt > 0 && tiersEnd > tiersAt && buyIn('home', tiersAt, tiersEnd) && buyIn('pro', tiersAt, tiersEnd));
}

// 5. The store listings.
const md = fs.readFileSync(LISTINGS, 'utf8');
// The stores' own limits, kept here and not read from the file this guards:
// a heading raised to (40) must not let a 36-character subtitle through.
// App Store Connect's and the Play Console's field limits as of 2026-11.
const LIMITS = {
  'App Store': { 'Name': 30, 'Subtitle': 30, 'Promotional text': 170, 'Description': 4000, 'Keywords': 100, "What's New": 4000, 'Review notes': 4000 },
  'Google Play': { 'App name': 30, 'Short description': 80, 'Full description': 4000 },
  // The Android TV app's own listing (PLAN 12-tv-2b): the same Play limits.
  'Google Play TV': { 'App name': 30, 'Short description': 80, 'Full description': 4000 },
};
const fields = [...md.matchAll(/^### (App Store|Google Play TV|Google Play): ([^(\n]+) \((\d+)\)\n+```text\n([\s\S]*?)\n```/gm)]
  .map(([, store, field, limit, text]) => ({ store, field: field.trim(), limit: Number(limit), text }));
const headings = (md.match(/^### (App Store|Google Play TV|Google Play): /gm) || []).length;
check('every store field heading has its text block', fields.length === headings, `${fields.length} of ${headings}`);
for (const [store, want] of Object.entries(LIMITS)) {
  for (const [field, limit] of Object.entries(want)) {
    const f = fields.find((x) => x.store === store && x.field === field);
    // Apple and Google both count characters, not bytes; a code point is a character here.
    const n = f ? [...f.text].length : 0;
    check(`${store} ${field}: filled and within the store's ${limit}`, !!f && f.limit === limit && n > 0 && n <= limit, f ? `${n} characters, heading says ${f.limit}` : 'missing');
  }
}
const extra = fields.filter((f) => !(LIMITS[f.store] || {})[f.field]);
check('no listing field the script does not know the limit of', extra.length === 0, extra.map((f) => `${f.store} ${f.field}`).join(', '));
// Both apps are free with nothing to buy (PLAN.md §12): no price in any
// currency, no tier, no way to pay.
const SELLING = /[$€£¥]\s?\d|chromaglass\.art\/pro|lemon\s?squeezy|in-app purchase|upgrade|\bbuy\b(?! anything)|\bunlock|\bsubscri\w*|\bpremium\b|\bpaid\b|\b(Home|Pro) (tier|version|licen[cs]e)\b|\bPro\b/i;
const selling = fields.filter((f) => SELLING.test(f.text.replace(/nothing to buy/gi, '')));
check('no listing names a price, a tier or a way to buy', selling.length === 0, selling.map((f) => `${f.store} ${f.field}: "${f.text.match(SELLING)[0]}"`).join(', '));
// In the iPhone's web view there is no Web MIDI, no capture of other apps'
// sound and no projector window (§12), so its listing promises none of them.
const LAPTOP_ONLY = /\bMIDI\b|\bprojector\b(?! show)|\bAbleton\b|\bLink\b|\bsystem audio\b|\bOSC\b|\bArt-Net\b|\bSyphon\b|\bNDI\b/i;
const laptop = fields.filter((f) => f.store === 'App Store' && LAPTOP_ONLY.test(f.text.replace(/overhead-projector show/g, '')));
check('the App Store listing promises nothing only a laptop does', laptop.length === 0, laptop.map((f) => `${f.field}: "${f.text.match(LAPTOP_ONLY)[0]}"`).join(', '));
for (const [file, w, h, opaque] of [
  ['ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1024, true],
  ['docs/brand/store/play-icon-512.png', 512, 512, false],
  ['docs/brand/store/play-feature-1024x500.png', 1024, 500, true],
  // The TV listing's banner and the TV's own launcher banner: Play and the TV's
  // home screen both want an opaque 16:9 (12-tv-2b).
  ['docs/brand/store/play-tv-banner-1280x720.png', 1280, 720, true],
  ['androidtv/app/src/main/res/drawable-xhdpi/banner.png', 320, 180, true],
]) {
  const p = fs.existsSync(file) && pngInfo(file);
  check(`${file} is ${w}×${h}${opaque ? ' with no alpha channel' : ''}`, !!p && p.w === w && p.h === h && (!opaque || !p.alpha), p ? `${p.w}×${p.h}, alpha ${p.alpha}` : 'missing');
}
// The TV listing's screenshots (12-tv-2b): Play wants at least one 16:9 TV
// screenshot, and refuses one with an alpha channel, so they are JPEG, each
// measured by its frame header (jpegSize above) rather than its file name.
const TV_SHOTS = 'docs/brand/store/tv';
const tvShots = fs.existsSync(TV_SHOTS) ? fs.readdirSync(TV_SHOTS).filter((f) => f.endsWith('.jpg')) : [];
const badShots = tvShots.filter((f) => { const j = jpegSize(fs.readFileSync(path.join(TV_SHOTS, f))); return !j || j.w !== 1920 || j.h !== 1080; });
check('the TV listing has 1 to 8 screenshots, each a 1920×1080 JPEG', tvShots.length >= 1 && tvShots.length <= 8 && badShots.length === 0, `${tvShots.length} found${badShots.length ? `; wrong size: ${badShots.join(', ')}` : ''}`);
// The TV app's sample films (androidtv/…/Sample.java, PLAN 12-tv-2f) are the
// channel's six song films, the same list the TV page plays (src/lib/tvFilms.ts):
// a film named differently in the two would play on one screen and not the
// other, and a TV app cannot be fixed without a new release through Play. Each
// is fetched from the site's /films/ address, which firebase.json redirects to
// the films' release of the repository; without that redirect every TV's
// sample, and Play's TV review, would be an error. The files themselves are
// not in the repository, so whether the release holds them is `npm run
// tvfilms -- --probe` (a request to the live site), run when they are uploaded.
const sampleJava = fs.readFileSync('androidtv/app/src/main/java/app/chromaglass/tv/Sample.java', 'utf8');
const javaFilms = [...sampleJava.matchAll(/new Clip\("([^"]+)", "([^"]+)", "([^"]+)", "([^"]+)", (\d+)\)/g)]
  .map((m) => [m[1], m[2], m[3], m[4], Number(m[5])].join(' | '));
const { TV_FILMS, TV_FILMS_RELEASE, TV_FILMS_PATH } = await import('../src/lib/tvFilms.ts');
const pageFilms = TV_FILMS.map((f) => [f.id, f.look, f.title, f.performer, f.year].join(' | '));
const unmatched = [...javaFilms.filter((f) => !pageFilms.includes(f)), ...pageFilms.filter((f) => !javaFilms.includes(f))];
check('the TV app\'s sample films are the TV page\'s films, in the same order', javaFilms.length >= 6 && javaFilms.join('\n') === pageFilms.join('\n'),
  `${javaFilms.length} in Sample.java, ${pageFilms.length} in tvFilms.ts${unmatched.length ? `; in one only: ${unmatched.join('; ')}` : ''}`);
// And they are the webpage's films (src/lib/siteFilms.ts): the same id, look,
// piece, composer and year, so the TV never plays, or credits, music the
// site's SOURCES.md does not record (the check-skeptic, 2026-11-22: nothing
// tied the two lists together).
const { SITE_FILMS } = await import('../src/lib/siteFilms.ts');
const siteFilms = SITE_FILMS.map((f) => [f.id, f.lookName, f.music.title, f.music.artist, f.music.year].join(' | '));
check('the TV\'s sample films are the webpage\'s films, in the same order', siteFilms.length >= 6 && siteFilms.join('\n') === pageFilms.join('\n'),
  [...siteFilms.filter((f) => !pageFilms.includes(f)), ...pageFilms.filter((f) => !siteFilms.includes(f))].join('; '));
const hostingConf = JSON.parse(fs.readFileSync('firebase.json', 'utf8')).hosting;
const filmsRedirect = (hostingConf.redirects ?? []).find((r) => r.source === `${TV_FILMS_PATH}:file`);
check('the site redirects /films/ to the films\' release', filmsRedirect?.destination === `https://github.com/jstevoh/chromaglass-releases/releases/download/${TV_FILMS_RELEASE}/:file` && filmsRedirect.type === 302,
  JSON.stringify(filmsRedirect ?? null));
const shadowed = TV_FILMS.filter((f) => fs.existsSync(pub(`${TV_FILMS_PATH}${f.id}.mp4`)));
check('no file under public/films/ stands in front of the redirect', shadowed.length === 0, shadowed.map((f) => f.id).join(', '));
// The calm loops (PLAN 12-tv-loops-2): both TV apps carry their own copy of
// src/lib/tvLoops.ts, the list `npm run tvloops` renders, judges and uploads,
// because a TV app reads no file from the repository. A loop named in one and
// not the other is a black screen on one TV or a film nobody can reach, and
// neither app can be mended without a new store release, so the three lists
// must be one list: the same ids, titles and order, each fetched from the
// site's /loops/ address, which firebase.json sends on to the loops' release.
const { TV_LOOPS, TV_LOOP_ORIGIN, TV_LOOP_RELEASE } = await import('../src/lib/tvLoops.ts');
const libLoops = TV_LOOPS.map((l) => `${l.id} | ${l.title}`);
const loopsJava = fs.readFileSync('androidtv/app/src/main/java/app/chromaglass/tv/Loops.java', 'utf8');
const javaLoops = [...loopsJava.matchAll(/new Loop\("([^"]+)", "([^"]+)"\)/g)].map((m) => `${m[1]} | ${m[2]}`);
const loopsSwift = fs.readFileSync('tvos/App/Sources/CalmLoops.swift', 'utf8');
const swiftLoops = [...loopsSwift.matchAll(/Loop\(id: "([^"]+)", title: "([^"]+)"\)/g)].map((m) => `${m[1]} | ${m[2]}`);
check('the Google TV app\'s calm loops are tvLoops.ts\'s, in the same order', libLoops.length >= 6 && javaLoops.join('\n') === libLoops.join('\n'),
  `${javaLoops.length} in Loops.java, ${libLoops.length} in tvLoops.ts: ${javaLoops.filter((l) => !libLoops.includes(l)).concat(libLoops.filter((l) => !javaLoops.includes(l))).join('; ') || 'same set'}`);
check('the Apple TV app\'s calm loops are tvLoops.ts\'s, in the same order', libLoops.length >= 6 && swiftLoops.join('\n') === libLoops.join('\n'),
  `${swiftLoops.length} in CalmLoops.swift, ${libLoops.length} in tvLoops.ts: ${swiftLoops.filter((l) => !libLoops.includes(l)).concat(libLoops.filter((l) => !swiftLoops.includes(l))).join('; ') || 'same set'}`);
const javaOrigin = loopsJava.match(/ORIGIN = "([^"]+)"/)?.[1];
const swiftOrigin = loopsSwift.match(/static let origin = "([^"]+)"/)?.[1];
check('both TV apps fetch the loops from tvLoops.ts\'s address', javaOrigin === TV_LOOP_ORIGIN && swiftOrigin === TV_LOOP_ORIGIN,
  `Loops.java ${javaOrigin}, CalmLoops.swift ${swiftOrigin}, tvLoops.ts ${TV_LOOP_ORIGIN}`);
const loopsPath = new URL(TV_LOOP_ORIGIN).pathname;
const loopsRedirect = (hostingConf.redirects ?? []).find((r) => r.source === `${loopsPath}:file`);
check('the site redirects /loops/ to the loops\' release', loopsRedirect?.destination === `https://github.com/jstevoh/chromaglass-releases/releases/download/${TV_LOOP_RELEASE}/:file` && loopsRedirect.type === 302,
  JSON.stringify(loopsRedirect ?? null));
const loopShadowed = TV_LOOPS.filter((l) => fs.existsSync(pub(`${loopsPath}${l.id}.mp4`)));
check('no file under public/loops/ stands in front of the redirect', loopShadowed.length === 0, loopShadowed.map((l) => l.id).join(', '));

// 6. The page in a browser, served from public/ as Hosting serves it.
// Fonts and anything else off-site are refused so the check is the same with
// or without a network; the page falls back to the system font.
const server = http.createServer((req, res) => {
  let u = req.url.split('?')[0];
  if (u === '/press') u = '/press.html';
  const file = pub(u);
  if (!file.startsWith('public') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  const type = { '.html': 'text/html', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' }[path.extname(file)] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
// Every <img> written in the page, so a picture taken out of the page and out
// of the count together still fails.
const IMGS = (html.match(/<img\b/g) || []).length;
const { chromium } = await import('playwright');
const { launchChromium } = await import('./chromium.mjs');
const browser = await launchChromium(chromium);
try {
  for (const [label, viewport] of [['a 360 px phone', { width: 360, height: 740 }], ['a 1280 px laptop', { width: 1280, height: 800 }]]) {
    const page = await browser.newPage({ viewport });
    await page.route((url) => !url.href.startsWith(origin), (r) => r.abort());
    await page.goto(`${origin}/press`, { waitUntil: 'load' });
    // Lazy pictures load as they come into view: walk down the page.
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= h; y += viewport.height / 2) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(30); }
    await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 10000 }).catch(() => {});
    const r = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      title: document.title,
      broken: [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src')),
      n: document.images.length,
      blurb: document.getElementById('blurb')?.textContent.trim().split(/(?<=[.!?])\s+/).length,
    }));
    check(`on ${label}, /press opens the press page and scrolls only up and down`, r.title.includes('press') && r.sw <= r.iw, `scroll width ${r.sw}, window ${r.iw}`);
    check(`on ${label}, every picture loads`, r.n === IMGS && r.broken.length === 0, `${r.n - r.broken.length} of ${r.n}${r.broken.length ? `; broken ${r.broken.join(', ')}` : ''}`);
    if (label.includes('phone')) check('what it is, in two sentences', r.blurb === 2, `${r.blurb} sentences`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
