/*
  The song render's portrait sizes, as the free site and a paid one offer them (PLAN.md 34f-3).

  34f-3 added two portrait sizes to the render panel, Portrait 1080 (1080x1920, the size a Reel or a
  Short is shown at) and Portrait 720 (720x1280), and the free site's clamp keeps a free render to
  720 lines whichever way up it is. What `npm run tiers` had not asked until now is whether the
  panel offers the two to the right people: a free visitor on the hosted site should be able to pick
  Portrait 720 and not Portrait 1080, and "Loop for a Canvas" (a Spotify Canvas is portrait) should
  land a free visitor on the portrait size they may have rather than on a locked one or on landscape.
  A paid key, or the app, has both and the loop picks 1080.

  These lines open the panel the way a person does: a song on the shelf put on (the
  `chromaglassMusic` back door sets the song up, it does not perform the check), then the Render
  button on the desk, then the panel's own buttons. They read the buttons' state from the DOM
  (`disabled`, `aria-checked`, `data-cg-render-locked`), which is what the visitor can or cannot
  press, not a flag inside React. Each page is its own fresh context, so nothing from the license
  halves of `npm run tiers` (a Home key kept in localStorage) leaks into the free read.

  What it cannot see: the film itself. That a 720x1280 render comes out 720x1280, and that a free
  1080x1920 request comes out 720x1280 with the mark, is `npm run render-app`'s (item 8 there),
  which needs a GPU that reads frames back.
*/

async function openPanel(page, waitFor) {
  const ready = await waitFor(
    () => page.evaluate(() => typeof window.chromaglassSettings === 'function' && typeof window.chromaglassMusic === 'function').catch(() => false),
    45_000,
  );
  if (!ready) return 'the app never came up';
  await page.evaluate(() => window.chromaglassMusic());
  const button = page.locator('[data-testid="render-song"]');
  if (!(await waitFor(() => button.isVisible().catch(() => false), 20_000))) return 'no Render button on the desk with a song on';
  await button.click();
  if (!(await waitFor(() => page.locator('[data-testid="render-panel"]').isVisible().catch(() => false), 10_000))) return 'the render panel did not open';
  if (await page.locator('[data-testid="render-unsupported"]').count()) return 'this browser has no WebCodecs, so the panel offers no sizes';
  return null;
}

async function readSizes(page) {
  return page.evaluate(() => {
    const read = (id) => {
      const b = document.querySelector(`[data-testid="render-size-${id}"]`);
      if (!b) return null;
      return {
        label: b.textContent?.trim() ?? '',
        disabled: b.disabled,
        checked: b.getAttribute('aria-checked') === 'true',
        locked: b.getAttribute('data-cg-render-locked'),
      };
    };
    return {
      v1080: read('vertical'),
      v720: read('vertical-720'),
      l720: read('720p'),
      l1080: read('1080p'),
      freeCap: document.querySelector('[data-cg-render-free-cap]')?.getAttribute('data-cg-render-free-cap') ?? null,
    };
  });
}

const fmt = (s) => s ? `${JSON.stringify(s.label)} ${s.disabled ? 'disabled' : 'enabled'}${s.checked ? ' checked' : ''}${s.locked ? ` locked=${s.locked}` : ''}` : 'missing';

/*
  `{ browser, ORIGIN, testPublicJwk, check, waitFor }` are tiers.mjs's own: its browser, the local
  server it built, the test key the license halves trust, its ok/FAIL printer and its poll.
*/
export async function renderPortraitLines({ browser, ORIGIN, testPublicJwk, check, waitFor }) {
  for (const gated of [true, false]) {
    const who = gated ? 'free site' : 'unlocked';
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      await ctx.addInitScript((jwk) => { window.__cgTestLicensePublicKey = jwk; }, testPublicJwk);
      const page = await ctx.newPage();
      await page.goto(`${ORIGIN}/?debug${gated ? '&tierGates=1' : ''}`);
      const failed = await openPanel(page, waitFor);
      if (failed) {
        check(`16. Render panel (${who}): offers Portrait 1080 and Portrait 720`, false, failed);
        continue;
      }
      const sizes = await readSizes(page);
      const both = sizes.v1080 && sizes.v720 &&
        /portrait/i.test(sizes.v1080.label) && /1080/.test(sizes.v1080.label) &&
        /portrait/i.test(sizes.v720.label) && /720/.test(sizes.v720.label);
      if (gated) {
        check(
          '16. Render panel (free site): offers Portrait 1080 and Portrait 720, Portrait 720 open and Portrait 1080 locked to the app',
          Boolean(both) &&
            sizes.v720.disabled === false && sizes.v720.locked === null &&
            sizes.v1080.disabled === true && sizes.v1080.locked === 'vertical' &&
            sizes.l1080?.locked === '1080p' && sizes.l720?.disabled === false &&
            sizes.freeCap === '720p',
          `Portrait 1080 ${fmt(sizes.v1080)}; Portrait 720 ${fmt(sizes.v720)}; 720p ${fmt(sizes.l720)}; 1080p ${fmt(sizes.l1080)}; banner cap=${sizes.freeCap}`,
        );
      } else {
        check(
          '16b. Render panel (unlocked): offers Portrait 1080 and Portrait 720, both open, no free banner',
          Boolean(both) &&
            sizes.v720.disabled === false && sizes.v720.locked === null &&
            sizes.v1080.disabled === false && sizes.v1080.locked === null &&
            sizes.freeCap === null,
          `Portrait 1080 ${fmt(sizes.v1080)}; Portrait 720 ${fmt(sizes.v720)}; banner cap=${sizes.freeCap}`,
        );
      }
      // "Loop for a Canvas" is portrait: it should pick the largest portrait the visitor may have.
      await page.locator('[data-testid="render-mode-loop"]').click();
      await waitFor(() => page.locator('[data-testid="render-mode-loop"][aria-checked="true"]').count().then((n) => n > 0).catch(() => false), 5_000);
      const loop = await readSizes(page);
      const want = gated ? 'Portrait 720' : 'Portrait 1080';
      check(
        `16${gated ? 'c' : 'd'}. Render panel (${who}): Loop for a Canvas picks ${want}`,
        gated
          ? loop.v720?.checked === true && loop.v1080?.checked === false
          : loop.v1080?.checked === true && loop.v720?.checked === false,
        `Portrait 1080 ${fmt(loop.v1080)}; Portrait 720 ${fmt(loop.v720)}`,
      );
    } finally {
      await ctx.close();
    }
  }
}
