# 59-36: the Lumia row is light off bent metal

Ships: none

The owner, 2026-12-23: only physical objects, and camera effects as analogue as possible. Going
through the new looks against that, one thing did not fit: the Lumia row, which Drifting Light is
made of and Spark Field and Soapy Mess have behind them. It was named for Thomas Wilfred's light
art and was drawn, the sine of a noise field sharpened into bands.

- **It is now the machine** (`src/lib/lumia.ts`): two coloured lamps on three sheets of polished
  metal, bent by hand, turning slowly. Where the metal curves in, neighbouring rays cross, and the
  edge of that is a fold: the bright curved line a wedding ring throws on a table.
- **Worked out once a frame on a grid of 160 by 96** (`src/gpu/lumia.ts`) and read by the display
  through a smooth spline. Worked out at every pixel it took 432 ms a 1024 frame on software
  against the noise's 16. The display's eight storage buffers and sixteen textures are all taken,
  so the grid crosses as a uniform. It runs only while the row is up.
- **It turns by the show's own seconds** (`lumiaSeconds`). The first films of Drifting Light in the
  app had ten frames alike over twenty seconds: the metal was handed the look's clock, and at a Speed
  of 0.008 that had run a tenth of a second. The check's line 6 asks the uniforms the plate is given.
- **`npm run lumia`** (new) throws a million rays a row at the same metal: the shader is within
  5.9% of the row's mean (bar 8%), the total within 0.23% (bar 3%), and the display's grid within
  3.7% of the law, wide and upright (bar 8%). Metal bent a tenth deeper reads 29.7% apart (bar over
  16%).
- **The three looks that wear it**, by still: Drifting Light is crossing coral and blue folds on
  black; Spark Field's share goes from 0.25 to 0.15, because a real fold is a sharper thing than the
  haze was and it pulled the eye off the sparks; Soapy Mess, before and after, is the same look.
- The phone draws the same pass on the same grid; there is nothing of its own to set.

Not modelled: the metal's own colour, the lamp's fall-off with angle, a second bounce. How it moves
over minutes, and its cost on a real GPU, wait for the films of the looks.
