# Night Rings gets its picture in the Looks grid

Ships: none

Night Rings (62-5) shipped with no still, so its card in the Looks grid was the only empty one and
`npm run looksgrid` read 97 of 98 on main. The still is rendered by
`npm run lookstills -- --only night-rings`, from the app's own look: two blue rings on black, 240 by
150, 2.4 KB. Nothing was added by hand.

`npm run looksgrid` after: 98 looks on the desk, the narrow window and the phone, the closest two
still 22.4 apart (the limit is 20, and it did not move). Its one red line is 34b-2's hover preview,
which is owed on main and is not touched here.

## Found

- **34b-9** (XS, open): nothing stops a look from shipping without its still. The pull request's own
  checks do not run `looksgrid`, so the gap shows only on main (Fractal Tunnel, Logo Stencil and now
  Night Rings). A plain node line that every shipped look has a file in `public/looks/` would catch it
  before the merge.
