#!/usr/bin/env node
/**
 * The display a measuring run names (`scripts/display.mjs`, PLAN 47p-7c-2q),
 * against known answers, in node:
 *
 *   npm run displayname
 *
 * What a row of `npm run framecost` or `npm run jitter` says about its
 * display is only worth reading if the sums behind it are right, and none of
 * them can be checked off a Mac's screen in CI. So each is given input whose
 * answer is known:
 *
 *   refresh   stamps at 120 Hz with two missed frames still read 120 (the
 *             median, not the mean, which the misses would pull to ~117);
 *             60 Hz stamps read 60; too few stamps read nothing rather than
 *             a guess.
 *   screens   `internal`, `external` and a label's words each pick the
 *             screen they name from a laptop-and-projector list, and a
 *             projector that is not plugged in picks nothing (a run then
 *             says so instead of measuring the laptop and calling it the
 *             projector).
 *   macOS     a `system_profiler SPDisplaysDataType -json` of the laptop
 *             panel and a 4K projector gives each one's pixels, refresh,
 *             built in or not and main, as macOS wrote them.
 *   name      a Retina HDR row and a projector SDR row each read as the
 *             line a person would write, pixels worked out from points
 *             and scale.
 *   window    a fullscreen window fills its screen; the MBP's first run's
 *             1200×727 window on a 1512×993 screen, and a window under the
 *             menu bar, do not; a row names a window smaller than its screen.
 *   colour    a native run drops Playwright's --force-color-profile=srgb
 *             (it told the XDR panel's page it was SDR and sRGB); the old
 *             page keeps it.
 *   options   `--screen` alone means the screen's own scale; `--screen`
 *             with the old harness page is refused (it would measure
 *             1440×900 and name the projector); nothing given is the old
 *             page, so old and new rows compare.
 */
import { contextOptions, displayName, displayOptions, fillsScreen, HARNESS_VIEW, launchOptions, macDisplays, pickScreen, refreshOf } from './display.mjs';

let failed = 0;
const line = (ok, what, got) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`); };

// refresh
const at = (hz, n, skip = []) => { const out = []; let t = 1000; for (let i = 0; i < n; i++) { t += 1000 / hz * (skip.includes(i) ? 2 : 1); out.push(t); } return out; };
line(refreshOf(at(120, 90, [20, 50])) === 120, '120 Hz stamps with two missed frames read 120 Hz', refreshOf(at(120, 90, [20, 50])));
const mean = (() => { const s = at(120, 90, [20, 50]); return +(1000 / ((s.at(-1) - s[0]) / (s.length - 1))).toFixed(1); })();
line(mean < 119, 'and the mean would not have (the misses are in the stamps)', mean);
line(refreshOf(at(60, 60)) === 60, '60 Hz stamps read 60 Hz', refreshOf(at(60, 60)));
line(refreshOf(at(59.94, 60)) === 59.9, '59.94 Hz stamps read 59.9 Hz', refreshOf(at(59.94, 60)));
line(refreshOf(at(60, 5)) === null, 'five stamps read nothing', refreshOf(at(60, 5)));

// screens
const laptop = { label: 'Built-in Retina Display', isInternal: true, isPrimary: true, left: 0, top: 0, width: 1512, height: 982 };
const projector = { label: 'NEBULA X1', isInternal: false, isPrimary: false, left: 1512, top: 0, width: 1920, height: 1080 };
const both = [laptop, projector];
line(pickScreen(both, 'internal') === laptop, '"internal" picks the laptop panel', pickScreen(both, 'internal')?.label);
line(pickScreen(both, 'external') === projector, '"external" picks the projector', pickScreen(both, 'external')?.label);
line(pickScreen(both, 'nebula') === projector, 'words from the label pick it, case aside', pickScreen(both, 'nebula')?.label);
line(pickScreen(both, 'nebula x9') === null, 'words not all in a label pick nothing', pickScreen(both, 'nebula x9')?.label ?? 'none');
line(pickScreen([laptop], 'external') === null, 'no projector plugged in: "external" picks nothing, not the laptop', pickScreen([laptop], 'external')?.label ?? 'none');

// macOS
const sp = {
  SPDisplaysDataType: [{
    _name: 'Apple M5 Max',
    spdisplays_ndrvs: [
      { _name: 'Color LCD', _spdisplays_pixels: '3024 x 1964', _spdisplays_resolution: '1512 x 982 @ 120.00Hz', spdisplays_resolution: '1512 x 982 @ 120.00Hz', spdisplays_connection_type: 'spdisplays_internal', spdisplays_main: 'spdisplays_yes' },
      { _name: 'NEBULA X1', _spdisplays_pixels: '3840 x 2160', _spdisplays_resolution: '3840 x 2160 @ 60.00Hz', spdisplays_resolution: '1920 x 1080 @ 60.00Hz' },
    ],
  }],
};
const mac = macDisplays(sp);
line(mac.length === 2, 'macOS lists both displays', mac.length);
line(mac[0].internal && mac[0].main && mac[0].pixels === '3024×1964' && mac[0].hz === 120 && mac[0].looksLike === '1512×982', 'the panel: built in, main, 3024×1964 pixels at 120 Hz, looks like 1512×982', JSON.stringify(mac[0]));
line(!mac[1].internal && !mac[1].main && mac[1].pixels === '3840×2160' && mac[1].hz === 60 && mac[1].looksLike === '1920×1080', 'the projector: external, 3840×2160 at 60 Hz, looks like 1920×1080', JSON.stringify(mac[1]));
line(macDisplays({}).length === 0 && macDisplays(null).length === 0, 'nothing listed reads as no displays');

// name
const retina = displayName({ label: 'Built-in Retina Display', internal: true, w: 1512, h: 982, dpr: 2, hz: 120.1, hdr: true, p3: true, canvas: '3024×1964', format: 'rgba16float', hdrNow: true });
line(retina === 'Built-in Retina Display, built in: 1512×982 pt at 2x = 3024×1964 px, 120.1 Hz, HDR, P3; canvas 3024×1964 rgba16float HDR now', 'a Retina HDR row names itself', retina);
const wall = displayName({ label: 'NEBULA X1', internal: false, w: 1920, h: 1080, dpr: 2, hz: 60, hdr: false, p3: false, canvas: '3840×2160', format: 'bgra8unorm', hdrNow: false });
line(wall === 'NEBULA X1, external: 1920×1080 pt at 2x = 3840×2160 px, 60 Hz, SDR; canvas 3840×2160 bgra8unorm SDR now', 'a projector SDR row names itself', wall);
line(displayName({ w: 1440, h: 900, dpr: 1, hz: 120 }).startsWith('screen unnamed: 1440×900 pt at 1x = 1440×900 px, 120 Hz, SDR'), 'a row with no label says so', displayName({ w: 1440, h: 900, dpr: 1, hz: 120 }));
line(displayName(null) === 'display not read', 'a row with nothing read says so');

// window
line(fillsScreen([1512, 993], [1512, 993]), 'a fullscreen window fills its screen');
line(!fillsScreen([1200, 727], [1512, 993]), 'the first MBP run\'s 1200×727 window on a 1512×993 screen does not');
line(!fillsScreen([1512, 900], [1512, 993]), 'nor does one under the menu bar');
line(!fillsScreen(null, [1512, 993]), 'nor one not read');
const small = displayName({ label: 'Built-in Retina Display', internal: true, w: 1512, h: 993, dpr: 2, hz: 120.5, inner: '1200×727', canvas: '2400×1454' });
line(small.includes('window 1200×727 pt'), 'a row in a window smaller than its screen says so', small);

// colour
line(launchOptions({ display: 'native' }).ignoreDefaultArgs?.includes('--force-color-profile=srgb'), 'a native run drops Playwright\'s sRGB colour profile');
line(!launchOptions({ display: 'harness' }).ignoreDefaultArgs, 'the old page keeps it');

// options
const o1 = displayOptions([]);
line(o1.display === 'harness' && o1.screen === null && contextOptions(o1).viewport === HARNESS_VIEW, 'no options: the old 1440×900 page');
const o2 = displayOptions(['--screen', 'external']);
line(o2.display === 'native' && o2.screen === 'external' && contextOptions(o2).viewport === null, '--screen alone: the screen\'s own scale, no viewport');
const o3 = displayOptions(['--display', 'native']);
line(o3.display === 'native' && o3.screen === null, '--display native alone: the screen the window opens on');
let refused = false;
try { displayOptions(['--display', 'harness', '--screen', 'external']); } catch { refused = true; }
line(refused, '--screen on the harness page is refused');
let bad = false;
try { displayOptions(['--display', 'retina']); } catch { bad = true; }
line(bad, 'an unknown --display is refused');

console.log(failed ? `\n${failed} line(s) failed` : '\nall lines ok');
process.exit(failed ? 1 : 0);
