# 51c-5: APC40 mkII LED colours for Decks and the dark deck
Need: owner
Item: 51c-5
Waits: checking the real APC40 mkII pads in a dark room after switching to Projectors

`npm run apcdecks` verifies the MIDI bytes sent to the board in node (17/17 ok):

- **Decks pad (`note 32`, top-left pad):** velocity `21` (green) with Decks on, velocity `9` (amber/orange) with Decks off.
- **Dark-deck pad (`note 33`, top row, second from left):** velocity `33` (cyan) when Deck A is dark (`darkDeck(projCross) === 0`), velocity `53` (magenta) when Deck B is dark (`darkDeck(projCross) === 1`).
- Unbound pads from the previous layout are sent velocity `0` (off).

Only real APC40 mkII hardware in a dark room can confirm those two colour pairs read clearly apart across the booth and match the board's own palette velocities.
Added: 2026-12-25
