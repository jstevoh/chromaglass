# 63-rev-georef: the review's five lines on how a reference's breaks are read

Ships: none

The fix for repeated GDTF geometry (63-rev-georef) was sent back once: its first draft passed the `georef` line and still put some lamp files' channels in the wrong place or lost them. An `Overwrite` channel took the reference's first break-1 `Break` where the format gives it the last; a `DMXOffset` written `Universe.Address` was thrown away; a reference with no `Break` lost its channels, which main had read; and 170 pixels of 30 parts each were refused as too many. The fix answers all four. These lines hold it there.

`npm run reviewfaults` gains five lines, each read channel by channel. With the first draft's `src/lib/fixtureLibrary.ts` (0a40ca066) all five fail; with the merged one all five pass.
