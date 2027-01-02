# 34a-32e: what the cartridge promise says about a later file format
Need: owner
Item: 34a-32e
Waits: the owner's choice of what, if anything, docs/cartridge-promise.md says about cartridge files once there is a newer file format
Added: 2027-01-02

The promise page (34a-32) says the names, types and places a cartridge's shader reads do not
move. It says nothing yet about the file format's own version, because that is a lasting public
commitment and the owner's to make. Two wordings were on the table:

- **Never refused for being old.** If there is ever a format 3, ChromaGlass keeps opening
  format 2 files. Strongest for makers; it means carrying a reader for every old format for
  as long as the app lives.
- **Named and announced.** A file says which format it was made for, and a change that would
  stop old files opening is announced on the page ahead of time, with its date and reason.
  Lighter to keep; a maker may one day have to re-save a cartridge.

Until one is chosen the page carries neither. `npm run cartridgepromise` holds that the
cartridge file kept on 2027-01-02 still opens, whichever is chosen.
