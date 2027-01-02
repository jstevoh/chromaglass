# 37x-12e-l: the sharp picture and the dye under it are laid in two different boxes
Need: check

Item: 37x-12e-l
Run: none yet
Waits: Antigravity's build of the fix, which by `docs/handoff.md` starts from a check shown red on main. The check needs no GPU: pour made pictures of several shapes (1:1, 2:1, 1:2, 1.63:1) through `pourPictureCpu` into a target that writes down the cells it is handed, ask `seedPourImage` and `readPourMapState` for the HD pass's box for the same picture, and hold the two boxes together to within a cell; the same for a logo, `logoRevealInks`'s `box` against `seedPourLogo`'s. It could be a line of `npm run pouredge` (37x-12l) once that check is on main
Added: 2027-01-02

What was read (software Vulkan, a 512 px plate, a 256 grid, a square 1024 by 1024 picture; the story is in `docs/plan/log/2027-01/02-hd-pour-native-reading.md`). A poured still: the dye pad is 0.83 of the plate wide and 0.51 high, the sharp picture over it 0.73 by 0.73, so the picture stands 0.11 of the plate past the dye at the top and the bottom and the dye shows 0.05 past the picture at each side. Logo Reveal: the pad 0.76 square, the sharp logo 0.71.

Why, from the code. `pourPictureCpu` (`src/lib/videoFlow.ts`) lays every picture over x 0.19 to 0.81 and y 0.31 to 0.69 of the grid, whatever its shape, so a square picture is poured 1.63 times as wide as it is high. `seedPourImage` (`src/lib/pourMapBridge.ts`) keeps the picture's shape inside 0.62 by 0.56. The two agree only for a picture 1.63 times as wide as it is high. For a logo, `logoRevealInks` lays it 0.56 wide and as high as its shape asks, and `seedPourLogo` stops the height at 0.54: they agree for a logo wider than 1.04 to 1 (a wordmark) and part for a square or tall one.

Which is right is part of the fix: a picture poured in its own shape is the real thing (the dye is the picture), so the dye's box should follow the picture's shape as the HD pass's does, with one function both ask.
