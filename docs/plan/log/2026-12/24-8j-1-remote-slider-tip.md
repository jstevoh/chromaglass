# 8j-1: hover and tap cards on the remote page's sliders

Ships: 8j-1

The remote page's own sliders (`src/components/RemoteSlider.tsx`) now share
`useControlTip` and `helpFor` with the desk faders and Play's `TouchSlider`. All
105 fields drawn by `RemoteControl.tsx` already have lines in `src/lib/controlHelp.ts`.

On a mouse or keyboard, resting on a slider or focusing it waits `TIP_DELAY_MS`
(1.5 s) before showing the card with the whole name, the one-line description,
and the live value. On a phone (or a direct click), the label is a 48 px button
(`data-info="name"`, `aria-expanded`, `aria-describedby`, with an `Info` icon)
using the same `-mx-3 -my-3.5 px-3 py-3.5` overlap as the Mixer slider in
`src/components/ui/index.tsx` so the row keeps its spacing.

`dist/assets/RemoteControl-*.js` went from `89.75 kB` (`23.33 kB` gzip) to
`90.34 kB` (`23.53 kB` gzip), pulling in no extra chunks. A headless Playwright
probe against `server/remote-server.js` verified 42 rendered remote sliders at
390×844 (all buttons ≥ 48 px, no horizontal overflow), phone tap open/swap/close/outside-close,
live readout match, desktop hover delay (absent at 900 ms, up after 1800 ms),
pointer-leave dismiss, keyboard focus-visible open, and blur dismiss (`all 13 ok`,
zero page errors).

## Notes
- **16e**: While running `scripts/remotemix.mjs` as a smoke check on the remote page,
  the unrelated back-plate slider check failed identically on both unmodified
  `origin/main` (`7d29c93b4`) and this branch (`27/28 checks passed`;
  `back 0.5 → 0.5 (want 0.51), front 1 → 1`). `MixerPanel.tsx` uses
  `src/components/ui/index.tsx`, not `RemoteSlider.tsx`.
