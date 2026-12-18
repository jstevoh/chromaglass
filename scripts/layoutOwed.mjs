/*
  The layout lines the 55-11, 55-37 and 55-38 desk changes owed, run from
  `layout.mjs` (`npm run layout`) with its browser, address and check
  function. They sit in a module beside it because `layout.mjs` is at the
  size ceiling for a file; this is a pure move, the lines are as they were
  written there.
*/
export async function deskOwedLines({ browser, URL, check }) {
  // ── The controller's line in the footer, the Edit toggle, the folded saved looks ──
  /*
    55-37/55-45 took the controller readout out of a floating box over the
    plate and into the desk's footer, on the line that already carries the
    sound readout. `npm run qa` reads its words; what only a layout can say
    is where it sits: it must not be drawn before a message, must come up on
    the footer's own line (same row as the "hearing" readout, inside the
    footer's box) without making the footer taller, which would move the plate
    under it, and must do that on all three desks at the two common laptop
    sizes. A message is sent through the check hook the harness has for the
    browser's missing Web MIDI (`chromaglassTouch`), the same call the MIDI
    handler makes.
  */
  {
    const out = [];
    let seen = 0;
    for (const vp of [{ w: 1440, h: 900 }, { w: 1280, h: 800 }]) {
      for (const mode of ['perform', 'sequence', 'setup']) {
        const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
        const pg = await ctx.newPage();
        pg.setDefaultTimeout(60_000);
        await pg.addInitScript((m) => { try { localStorage.setItem('chromaglass-desk-mode', m); } catch { /* */ } }, mode);
        await pg.goto(URL, { waitUntil: 'networkidle' });
        for (let i = 0; i < 20 && !(await pg.getByTestId('desk-preview').count()); i++) await pg.waitForTimeout(300);
        await pg.waitForTimeout(1500);
        const tag = `${vp.w}×${vp.h} ${mode}`;
        const read = () => pg.evaluate(() => {
          const r = (el) => { const b = el?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; };
          const foot = document.querySelector('footer');
          const line = foot?.querySelector('[data-testid="midi-footer-activity"]');
          const hearing = foot?.querySelector('[data-testid="status-hearing"]');
          const clip = line?.closest('.truncate');
          const cut = !line ? false : [line, ...line.querySelectorAll('*')].some(e => e.scrollWidth > e.clientWidth + 1);
          return { foot: r(foot), line: r(line), hearing: r(hearing), clip: r(clip?.parentElement ?? clip), cut, text: line?.textContent ?? null };
        });
        const before = await read();
        if (!before.foot) { out.push(`${tag}: no footer`); await ctx.close(); continue; }
        if (before.line) out.push(`${tag}: the controller line is drawn before any message`);
        await pg.evaluate(() => window.chromaglassTouch?.('setting:dimmer', 0.42));
        let after = before;
        for (let i = 0; i < 10 && !after.line; i++) { await pg.waitForTimeout(200); after = await read(); }
        if (!after.line) out.push(`${tag}: no controller line after a message`);
        else {
          seen++;
          const cy = (b) => b.y + b.h / 2;
          if (!/dimmer/i.test(after.text ?? '') || !/42%/.test(after.text ?? '')) out.push(`${tag}: it reads "${after.text}"`);
          if (!after.hearing) out.push(`${tag}: no sound readout to sit beside`);
          if (after.line.w < 60) out.push(`${tag}: the line is only ${after.line.w.toFixed(0)} px wide`);
          if (after.cut) out.push(`${tag}: the line's words are cut off`);
          if (after.clip && after.line.x + after.line.w > after.clip.x + after.clip.w + 1) out.push(`${tag}: runs past the box that clips it`);
          if (after.hearing && after.line.x < after.hearing.x + after.hearing.w - 1 && after.line.x + after.line.w > after.hearing.x + 1) out.push(`${tag}: overlaps the sound readout`);
          if (after.hearing && Math.abs(cy(after.line) - cy(after.hearing)) > 4) out.push(`${tag}: on another row than the sound readout (${cy(after.line).toFixed(0)} vs ${cy(after.hearing).toFixed(0)})`);
          if (after.line.x < after.foot.x - 1 || after.line.x + after.line.w > after.foot.x + after.foot.w + 1
            || after.line.y < after.foot.y - 1 || after.line.y + after.line.h > after.foot.y + after.foot.h + 1) out.push(`${tag}: spills out of the footer`);
          if (Math.abs(after.foot.h - before.foot.h) > 0.5 || Math.abs(after.foot.y - before.foot.y) > 0.5) out.push(`${tag}: the footer moved (${before.foot.h.toFixed(1)}→${after.foot.h.toFixed(1)} high)`);
        }
        if (mode === 'setup') {
          // 55-45: the Output heading is a heading, not shouting.
          const heading = await pg.evaluate(() => {
            const el = [...document.querySelectorAll('div')].find(d => d.children.length === 0 && d.textContent === 'Output');
            return el ? getComputedStyle(el).textTransform : null;
          });
          if (heading === null) out.push(`${tag}: no "Output" heading found`);
          else if (heading === 'uppercase') out.push(`${tag}: the Output heading is uppercase`);
        }
        await ctx.close();
      }
    }
    check('the controller\'s line sits in the footer on its own row, only after a message, without moving the footer, on every desk at 1440 and 1280; Setup\'s Output heading is not shouted',
      out.length === 0 && seen === 6, out.length ? out.slice(0, 6).join(' | ') : `${seen} of 6 desks`);
  }

  /*
    55-11: a set row's × is drawn only while Edit is on (it hid behind hover,
    which a touch screen has none of). The fade ring a double-click draws on
    its chip (`data-fade-progress`) is not read here yet. The set is
    the starter one, so a cue is there to press; a set with no chips would
    make every line below vacuous, so that is a failure of its own.
  */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 833 } });
    const pg = await ctx.newPage();
    pg.setDefaultTimeout(60_000);
    await pg.addInitScript(() => { try { localStorage.setItem('chromaglass-desk-mode', 'perform'); } catch { /* */ } });
    await pg.goto(URL, { waitUntil: 'networkidle' });
    for (let i = 0; i < 20 && !(await pg.getByTestId('desk-preview').count()); i++) await pg.waitForTimeout(300);
    await pg.waitForTimeout(1500);
    const out = [];
    const removes = () => pg.locator('[data-testid^="cue-remove-"]').count();
    const chips = await pg.locator('[data-testid="cue-chips"] > [data-testid^="cue-"]').count();
    if (chips < 2) out.push(`only ${chips} cue chips to press`);
    const toggle = pg.getByTestId('set-edit');
    if (!(await toggle.count())) out.push('no Edit toggle');
    else {
      if (await removes()) out.push(`${await removes()} × drawn before Edit is on`);
      if (await toggle.getAttribute('aria-pressed') !== 'false') out.push(`Edit starts ${await toggle.getAttribute('aria-pressed')}`);
      await toggle.click();
      await pg.waitForTimeout(300);
      if (await toggle.getAttribute('aria-pressed') !== 'true') out.push('Edit does not read as on');
      const n = await removes();
      if (n < 1) out.push('Edit on draws no ×');
      else {
        const faint = await pg.evaluate(() => [...document.querySelectorAll('[data-testid^="cue-remove-"]')]
          .filter(e => { let o = 1; for (let el = e; el; el = el.parentElement) o *= parseFloat(getComputedStyle(el).opacity); return o < 0.9; }).length);
        if (faint) out.push(`${faint} × still faint with Edit on`);
      }
      await toggle.click();
      await pg.waitForTimeout(300);
      if (await removes()) out.push('Edit off leaves the × drawn');
    }
    check('55-11: a set row\'s × is drawn only while Edit is on, and at full strength', out.length === 0, out.length ? out.join(' | ') : `${chips} cues; Edit toggles the ×`);
    await ctx.close();
  }

  /*
    55-38: "Your saved looks" starts folded, so the set keeps the column. One
    look is saved through the desk's own Save; the list is then a line with
    its heading, opens on a click, remembers that across a reload, and at
    1440×833 the set still shows six or more cues with it folded.
  */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 833 } });
    const pg = await ctx.newPage();
    pg.setDefaultTimeout(60_000);
    await pg.addInitScript(() => { try { localStorage.setItem('chromaglass-desk-mode', 'perform'); } catch { /* */ } });
    const open = async () => {
      await pg.goto(URL, { waitUntil: 'networkidle' });
      for (let i = 0; i < 20 && !(await pg.getByTestId('desk-preview').count()); i++) await pg.waitForTimeout(300);
      await pg.waitForTimeout(1500);
    };
    await open();
    await pg.getByTestId('save-look').click();
    await pg.getByTestId('save-name').fill('Layout');
    await pg.getByTestId('save-confirm').click();
    await pg.waitForTimeout(500);
    const out = [];
    const toggle = pg.getByTestId('perform-saved-toggle');
    if (!(await toggle.count())) out.push('no saved-looks toggle after saving a look');
    else {
      if (await toggle.getAttribute('aria-expanded') !== 'false') out.push('the list starts open');
      if (await pg.getByTestId('perform-saved-list').count()) out.push('the folded list still draws its chips');
      const visible = await pg.evaluate(() => {
        const box = document.querySelector('[data-testid="cue-chips"]');
        const view = box?.parentElement?.getBoundingClientRect();
        if (!box || !view) return 0;
        return [...box.children].filter(c => { const r = c.getBoundingClientRect(); return r.width > 0 && r.top >= view.top - 1 && r.bottom <= view.bottom + 1; }).length;
      });
      if (visible < 6) out.push(`only ${visible} cues in view with the list folded`);
      await toggle.click();
      await pg.waitForTimeout(300);
      if (await toggle.getAttribute('aria-expanded') !== 'true' || !(await pg.getByTestId('perform-saved-list').count())) out.push('a click does not open it');
      await open();
      const again = pg.getByTestId('perform-saved-toggle');
      if (await again.getAttribute('aria-expanded') !== 'true') out.push('open does not survive a reload');
      await again.click();
      await pg.waitForTimeout(300);
      await open();
      if (await pg.getByTestId('perform-saved-toggle').getAttribute('aria-expanded') !== 'false') out.push('folding does not survive a reload');
    }
    check('55-38: saved looks start folded to a heading, open on a click, keep the choice across a reload, and leave six cues in view at 1440×833',
      out.length === 0, out.length ? out.join(' | ') : 'folded by default; open and fold persist');
    await ctx.close();
  }
}
