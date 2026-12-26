# A red check for Undo of an imported set list
Ships: none

A set list file can switch Logo keep for the room (37x-12e), and the assistant's Undo of that import
puts the set back and leaves the switch (37x-12e-e). `npm run setundo` mounts the app's own
`useSetActions` in a page with a set and a room and asks `askEdit` to import and undo. Main: the room
had it off and the file said on, it stays on; the other way round, it stays off; two imports taken back
one at a time give the last one's switch both times.

Four fixes were tried in a copy and taken back. Remembering the switch alone passes all nine lines. Putting the
whole room back takes a dimmer the performer had moved since; asking "is it still as I left it" of the
room as last drawn misses an Undo that comes before the next draw; and writing the room before the
refusal is decided moves it on an Undo that then says no. Each fails the line that is there for it.

## Notes
- **37x-12e-e**: reproduced, check written, `npm run setundo -- --owed=undo,steps,quick`.
