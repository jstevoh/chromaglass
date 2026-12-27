/** Every `data-testid` in the document now, with how many elements carry it. */
export const testIdCountsOn = (page) => page.evaluate(() => {
  const seen = {};
  for (const el of document.querySelectorAll('[data-testid]')) {
    let id = el.getAttribute('data-testid');
    // The guide's Symptom tab is a list, ten rows of one kind (280eb37c), so a row is told by its
    // words: the list drawn twice over is still every row twice.
    if (id === 'symptom-row') id += ` "${(el.textContent ?? '').trim().slice(0, 40)}"`;
    seen[id] = (seen[id] ?? 0) + 1;
  }
  return seen;
});
