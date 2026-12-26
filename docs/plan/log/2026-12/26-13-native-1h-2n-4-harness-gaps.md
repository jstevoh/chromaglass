# Two native-harness gaps closed (2026-12-26)

Ships: 13-native-1h-2n-4, 13-native-6b-29k

**`npm run quick` now reaches the wall queue's check.** The tracer that records which files a
check reads (scripts/checks.mjs) left out `native/` and `mac/`, so a change to
CGMetalWall.mm or to either copy of CGWallQueue.h was listed as "read by no check traced".
Both folders are traced now, and the manifest's own selftest holds it for the three files.
Before: three FAIL. After: three ok, and `npm run quick -- --dry` runs `npm run wallqueue`.

**An open the engine gives up on closes its own engine.** `openApp` can throw after its
engine has started (no device in time, a canvas format the surfaces are not, a warm frame
that threw), and the host only gets a handle from the return, so nothing could close it. It
is closed before the refusal goes on. `npm run enginehelper -- --open-only` has a second
line: an open refused for its format. Before the fix the refused engine kept posting
(3 messages in 8 s). After: none, and nothing posted after its close. The review of the check
showed that silence alone proves nothing, because a closed engine is muted: with the close
removed and the mute kept it posts 59 reads, so the line also holds the helper's count of
late posts at none. The format refusal is the one path driven; the other two share the same
`catch`.

## Notes

- **13-native-6b-29k** The full `npm run enginehelper` runs on a cloud session with
  `mesa-vulkan-drivers` and `libvulkan1` installed; without them it fails with `no-adapter`.
