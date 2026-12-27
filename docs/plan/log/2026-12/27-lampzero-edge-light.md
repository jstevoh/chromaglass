# The lamp check draws Edge Light on drops and bubbles

Ships: none

`npm run lampzero` draws every look on one dish of flat dye and asks that it is not black. Edge Light (62-4) was, at 0 of 765,
and it should be: level liquid sends a side lamp's light past the lens, so with no drop and no bubble there is nothing for it
to light. The question was put to the owner, who said to give it bubbles and oil (2026-12-27).

A look with Edge Lamps up is now drawn after the plain looks, on the same dish plus three drops of oil and five bubbles, the way
Galaxy is drawn on its own clear film. Every other look keeps the dish it had, and no limit moved. The check first asks that
such a look is dark (under 5 of 765) on the dye alone and stops if it is not, so that a lamp fault that puts a look's dye
out cannot hide behind a few bright rims.

| Edge Light in `lampzero`, Lamp Ground 0 | before | now |
|---|---|---|
| its light, of 765 | 0 | 14 |
| against the same picture before the lamp was built | the same bytes, both black | the same bytes, both lit |

## Found

- **19ak-102** (S, open): `npm run camrelief` is red on main (found 2026-12-27). Of the ten holes that bubbles cut in one dye it finds 3 where it
  asks for 5. The commit before Edge Light prints the same ten numbers, so the cause is older.

## Notes

- **62-4**: a new look with a light of its own needs a scene here as well as a name in `nightOn` and, if it has air, in `lookair`.
