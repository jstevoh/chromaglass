# 55-43: last deck panel growth and edit-mode "+ Panel here" check
Need: check
Item: 55-43
Waits: check line owed: last deck panel grows up to 2x deckWidth and "+ Panel here" shows only in edit mode (55-43)
Added: 2026-12-17

Add check lines verifying:
1. Outside edit mode, `[data-testid="deck-add"]` ("+ Panel here") is not rendered; opening the
   pencil (`[data-testid="tabs-edit"]`) reveals it and clicking it opens `[data-testid="panel-browser"]`.
2. The last panel in a deck row grows into spare width up to `2 * deckWidth` (e.g. Sequence's
   `sequences` 400 -> 800 px at 1440x900, and Setup's `live` 340 -> 680 px when docked last).
