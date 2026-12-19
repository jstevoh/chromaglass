# 39e: the native app's host log read on a Mac
Need: mac
Mac: any
Item: 39e
Run: npm run macshell
Waits: the core's host-log lines on Darwin (a crash written by its signal's name and the app still dying of it, SIGTERM written then quit, the helper killed by its signal), Gate A row 32
Added: 2026-12-19

The host log (`mac/Sources/ChromaGlassShellCore/HostLog.swift`) is proven by `npm run macshell
-- --core` on Linux, where CI runs it, and its packed-app line ("its own log: the app writes its
start, with its version, and why it quit when sent SIGTERM") by `node scripts/macpack.mjs --check`
in the native job on macOS 26. A Mac's own `npm run macshell` runs the same core lines on
Darwin's signals, where a crash handler that re-raises behaves as the kernel there decides. If the
crash line is red only on the Mac, look first at `catchCrashes` restoring SIG_DFL before raising.
