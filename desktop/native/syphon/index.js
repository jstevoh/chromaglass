/**
 * Loads the macOS Syphon native add-on (`build/syphon.node`) and wires the
 * pool of offscreen shared-texture receiver windows in the main process
 * (PLAN.md 13.2).
 *
 * When packed in `app.asar`, `electron-builder` unpacks `*.node` into
 * `app.asar.unpacked`; Node/Electron's `createRequire` resolves unpacked `.node`
 * binaries, and we check the unpacked path explicitly as well.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

function loadAddon() {
  if (process.platform !== 'darwin') return null;
  const localNode = join(HERE, 'build', 'syphon.node');
  const unpackedNode = localNode.replace('app.asar', 'app.asar.unpacked');
  if (!existsSync(unpackedNode) && !existsSync(localNode)) {
    const buildScript = join(HERE, 'build.mjs');
    if (existsSync(buildScript) && !HERE.includes('app.asar')) {
      spawnSync(process.execPath, [buildScript], { stdio: 'ignore' });
    }
  }
  const target = existsSync(unpackedNode) ? unpackedNode : localNode;
  try {
    return require(target);
  } catch {
    return null;
  }
}

const addon = loadAddon();

export const syphonAddon = {
  loaded: Boolean(addon),
  start(name = 'ChromaGlass') {
    if (!addon) return false;
    return Boolean(addon.start(name));
  },
  stop() {
    if (!addon) return true;
    return Boolean(addon.stop());
  },
  publishIOSurface(ioSurfaceBuffer) {
    if (!addon) return false;
    return Boolean(addon.publishIOSurface(ioSurfaceBuffer));
  },
  state() {
    if (!addon) return { serving: false, name: null, published: 0, hasClients: false };
    return addon.state();
  },
};

// How many hidden receiver windows feed the Syphon server, and how often each
// one is asked to paint. Why a pool, and not one window at 60 Hz:
//
// Antigravity's build drove one offscreen shared-texture window at 60 Hz, and
// `npm run desktop` measured 3 to 8 published frames a second on the owner's
// Mac. The window was not the problem: on its own, or with the show page
// blanked, the same window painted 60 times a second. With the show running,
// it painted about half as often as the show drew (show at 24 fps gave 13.5
// paints/s, at 44 fps 26/s, at 6 fps 3.5/s). A bare test rig, two Electron
// windows and nothing of ours, gives the same numbers, so it is how Chromium's
// offscreen capture shares a saturated GPU: each capture waits its turn behind
// the busy window's frames, about two of them per paint, however high its
// frame rate is set (`setFrameRate(240)` gave 12/s) and whether the texture is
// shared or copied to the CPU (10.5/s). The wait is per window, not a limit on
// throughput: under the same load, 1 window painted 13/s, 2 windows 24/s and
// 4 windows 58/s, and the busy window did not slow down.
//
// So the plate goes to a pool of receivers, each asked for a share of 60 Hz,
// and every paint any of them makes is published and released. On the test
// rig, 6 windows at 10 Hz gave 60 paints/s idle, 61/s with the busy window at
// 20 fps, and 34/s at 10 fps (where one window at 60 Hz gave about 5). In the
// app on the owner's Mac, with a DAW open beside it, Syphon went from 3 to 8
// publishes a second to 35 to 43. Paint rate is set per window and their
// phases are free, so an idle Mac publishes about 60 a second, not 360.
// The pool is a workaround for Chromium's capture, not the end state: PLAN
// 13.2-2 (publish the show's own frame), 13.2-3 (a late paint can be a frame
// old), 13.2-4 (release after the GPU has run the copy).
const POOL = 6;
const PAINT_HZ = 10;

export function createSyphonController({ BrowserWindow, ipcMain, Menu, MessageChannelMain, show, readShowFile, writeShowFile, getShowWindow, webPreferences }) {
  let syphonWindows = [];
  let syphonWanted = false;
  const origGetAllWindows = BrowserWindow.getAllWindows.bind(BrowserWindow);
  BrowserWindow.getAllWindows = () => origGetAllWindows().filter((w) => !syphonWindows.includes(w));

  const syphonState = {
    loaded: syphonAddon.loaded,
    serving: false,
    name: null,
    published: 0,
    released: 0,
    receivers: 0,
  };
  globalThis.__chromaglassSyphon = syphonState;

  function liveReceivers() {
    return syphonWindows.filter((w) => w && !w.isDestroyed());
  }

  function askReceivers(wanted, invalidate = false) {
    for (const w of liveReceivers()) {
      try {
        w.webContents.send('chromaglass:syphon-ask', wanted);
        if (invalidate) w.webContents.invalidate();
      } catch { /* ignore */ }
    }
  }

  function setMenuChecked(checked) {
    const item = Menu.getApplicationMenu()?.getMenuItemById('syphon-out');
    if (item && item.checked !== checked) item.checked = checked;
  }

  function stopServer() {
    syphonWanted = false;
    syphonAddon.stop();
    syphonState.serving = false;
    syphonState.name = null;
  }

  function requestSyphonOut(on) {
    const wanted = Boolean(on);
    show.syphon = wanted;
    writeShowFile({ syphon: wanted });
    setMenuChecked(wanted);
    const showWindow = getShowWindow();
    if (!wanted) {
      stopServer();
      askReceivers(false);
      if (showWindow && !showWindow.isDestroyed()) {
        try { showWindow.webContents.send('chromaglass:syphon-ask', false); } catch { /* ignore */ }
      }
      return;
    }
    if (showWindow && !showWindow.isDestroyed()) {
      try { showWindow.webContents.send('chromaglass:syphon-ask', true); } catch { /* ignore */ }
    }
  }

  ipcMain.on('chromaglass:syphon-set', (_event, allowed) => {
    const ok = Boolean(allowed) && show.syphon && syphonAddon.loaded;
    if (!ok) {
      show.syphon = false;
      writeShowFile({ syphon: false });
      setMenuChecked(false);
      stopServer();
      askReceivers(false);
      return;
    }
    if (syphonAddon.start('ChromaGlass')) {
      syphonWanted = true;
      askReceivers(true, true);
    } else {
      stopServer();
    }
  });

  // One channel per receiver. The show's preload keeps the show-side ends in
  // order (`index` of `count`) and sends each frame to every receiver, so
  // whichever receiver paints next shows the newest plate it has.
  function connectChannel() {
    const showWindow = getShowWindow();
    const receivers = liveReceivers();
    if (!showWindow || showWindow.isDestroyed() || receivers.length === 0) return;
    receivers.forEach((w, index) => {
      const { port1, port2 } = new MessageChannelMain();
      w.webContents.postMessage('chromaglass:syphon-port', null, [port1]);
      showWindow.webContents.postMessage('chromaglass:syphon-port', { index, count: receivers.length }, [port2]);
      w.webContents.send('chromaglass:syphon-ask', syphonWanted);
    });
    showWindow.webContents.send('chromaglass:syphon-ask', show.syphon);
  }

  function onPaint(e) {
    const tex = e?.texture;
    const ioSurface = tex?.textureInfo?.handle?.ioSurface;
    if (syphonWanted && ioSurface) {
      if (syphonAddon.publishIOSurface(ioSurface)) {
        syphonState.published += 1;
        syphonState.serving = true;
        syphonState.name = 'ChromaGlass';
      }
    }
    if (tex && typeof tex.release === 'function') {
      tex.release();
      syphonState.released += 1;
    }
  }

  async function openWindow() {
    if (process.platform !== 'darwin') return;
    const made = [];
    for (let i = 0; i < POOL; i++) {
      const w = new BrowserWindow({
        width: 640,
        height: 360,
        show: false,
        backgroundColor: '#000000',
        webPreferences: {
          ...webPreferences(),
          offscreen: { useSharedTexture: true },
        },
      });
      w.webContents.setFrameRate(PAINT_HZ);
      w.webContents.on('paint', onPaint);
      made.push(w);
    }
    syphonWindows = made;
    syphonState.receivers = made.length;
    // allSettled, not all: one receiver that fails to load should cost a sixth
    // of the rate, not every port and the app's startup (main.js awaits this).
    // connectChannel skips any receiver that is gone.
    await Promise.allSettled(made.map((w) => w.loadURL(`http://127.0.0.1:${show.port}/privacy.html?syphon=1`)));
    connectChannel();
  }

  function closeAll() {
    stopServer();
    for (const w of origGetAllWindows()) {
      if (!w.isDestroyed()) w.destroy();
    }
    syphonWindows = [];
    syphonState.receivers = 0;
  }

  return {
    readSetting() {
      try { return Boolean(readShowFile().syphon); } catch { return false; }
    },
    request: requestSyphonOut,
    connectChannel,
    openWindow,
    closeAll,
  };
}
