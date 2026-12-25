/*
 * How the Dawn helper comes by the app's IOSurfaces (PLAN 13-native-6a-1):
 * by number, or by a mach port the app hands it.
 *
 * Since 13-native-6a the Mac app has made the plate's IOSurfaces with
 * `kIOSurfaceIsGlobal` and told the helper their numbers; the helper's
 * dawn.node looked each number up (`IOSurfaceLookup`). That works, and it is
 * what every reading so far was taken on, but a global surface can be looked
 * up by any process of the same user that guesses a small number, and Apple
 * calls the flag deprecated. The other way is the one Apple documents for
 * two processes: the owner makes a mach port for the surface
 * (`IOSurfaceCreateMachPort`) and sends it to the one process it means.
 *
 * The lines between the app and the helper do not change for it. An `open`,
 * a `resize` and a `target` still name surfaces by number; the number is now
 * only a name. When the app runs with `CG_SURFACE_PORTS=1` it makes the
 * surfaces without the global flag, checks a one-off bootstrap name in, and
 * starts the helper with that name in `CG_SURFACE_SERVICE`
 * (mac/Sources/ChromaGlassNative/PlateSurfacePorts.swift). The helper's
 * dawn.node then asks that name for "surface N" and is answered with the
 * port (`importIOSurfaceByPort`, mac/dawn/DawnIOSurface.cpp, over
 * mac/Sources/CGSurfacePorts). The app answers only its own helper (the
 * kernel names the asker's pid), with whatever surface that number finds in
 * the app's own process: its own surfaces whatever their flag, and nothing
 * the helper could not already have found by number while they were global.
 *
 * This file is the one place that chooses between the two, so a check with
 * no Mac can hold the choice to known answers (`scripts/surfaceportstest.mjs`):
 *
 *  - no service named: by number, as before, through `importIOSurface`;
 *  - a service named: by port, through `importIOSurfaceByPort`, and never by
 *    number, because the app that named a service made its surfaces without
 *    the global flag and a lookup by number would find nothing (or, worse,
 *    another process's surface that happens to carry the number);
 *  - a service named and a dawn.node built before the port import: an error
 *    that says so and says what to run, not a silent fall to the number.
 *
 * The errors keep the word `importIOSurface`: the app and the checks tell an
 * open that failed at its surfaces from any other by that word
 * (scripts/enginehelper-open.mjs, scripts/macshell-plate.mjs).
 *
 * The film's frames (scripts/dawnplate-film.mjs) take the same road
 * (13-native-6a-1b): the app makes them global or not by the same word, and
 * its one answer finds them by number as it finds the plate's.
 */

/** The environment word the app names its surface service in. */
export const SURFACE_SERVICE = 'CG_SURFACE_SERVICE';

/**
 * The way this helper's surfaces come, from its dawn.node and its
 * environment. `by` is 'port' or 'id', `service` the bootstrap name (empty
 * by id), and `open(device, id, width, height, format)` imports one surface
 * and returns what dawn.node returns (`{ texture, begin, end }`). Throws if
 * this dawn.node cannot import the way the app asked.
 */
export function surfaceRoute(dawn, env = process.env) {
  const service = typeof env[SURFACE_SERVICE] === 'string' ? env[SURFACE_SERVICE].trim() : '';
  if (service) {
    if (typeof dawn?.importIOSurfaceByPort !== 'function') {
      throw new Error(`this dawn.node has no importIOSurfaceByPort (importIOSurface by mach port), and the app hands its surfaces by port (${SURFACE_SERVICE} is set): rebuild it with mac/dawn/build.sh, or run the app without CG_SURFACE_PORTS`);
    }
    return { by: 'port', service, open: (device, id, width, height, format) => dawn.importIOSurfaceByPort(device, service, id, width, height, format) };
  }
  if (typeof dawn?.importIOSurface !== 'function') throw new Error('this dawn.node has no importIOSurface: build it with mac/dawn/build.sh');
  return { by: 'id', service: '', open: (device, id, width, height, format) => dawn.importIOSurface(device, id, width, height, format) };
}

/** One line for the helper's log: how many surfaces came, and which way. */
export function surfaceWord(route, count) {
  return route.by === 'port'
    ? `dawnplate: ${count} surface${count === 1 ? '' : 's'} by mach port from ${route.service}`
    : `dawnplate: ${count} surface${count === 1 ? '' : 's'} by number (global)`;
}
