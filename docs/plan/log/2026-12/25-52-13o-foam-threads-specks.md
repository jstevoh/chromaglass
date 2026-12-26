# 52-13o: the liquid where foam walls meet, and the specks

Ships: 52-13o, 52-13g-5

Three soap films never meet at a bare line. The liquid between them is pulled into the corner and stands there
as a thread with three hollow sides (a Plateau border), and it is most of what a lens sees of a foam. The page
has sent each thread's place, direction and radius since the page half of 52-13g; 52-13g-2 read them and counted them. Now
`trace.msl` draws them: each side is an arc of the border's own radius that leaves two walls tangentially, water
inside and gas outside, so a ray bends going in and coming out by the same Snell and Fresnel as everywhere else. A
wall stops where its liquid begins. No film colour is laid on it, because a thread hundreds of microns thick has none.

`npm run raytrace -- --core` draws it with the kernel's own text beside a small tracer written from the geometry alone:

| line 0k, pixels whose ray goes through the thread | wrong before | wrong now |
|---|---|---|
| three bubbles alike, 300 µm | 1,128 of 1,128 | 0 |
| three unlike, thread aslant, 260 µm | 783 of 783 | 0 |
| three alike over a plate with oil on its water | 1,151 of 1,151 | 0 |
| three alike, the water's level half way up them | 6,253 of 6,253 | 0 |

With the sides drawn a little too tight all 1,128 are wrong, so the line sees the shape and not only that something is there.
The last row is foam floating half out of the water: a ray in the thread that passes the level is in water on both sides, so
nothing may bend there. With that rule taken out, 166 of the 175 pixels whose ray crosses the level inside the thread are wrong.

The specks needed no new drawing. 52-13j's page half sends them as spheres and the tracer already draws a sphere as a round film;
nothing had held that down to a speck's size, where a single-precision hit can miss a surface it is almost touching.
Line 0l does: 0 wrong of 3,444 pixels at 200 µm and 0 of 3,464 at 700 µm, against 3,443 and 3,463 with the specks left out.

Line 14 is the Swift's half, for a Mac (`docs/plan/needs/52-13o-borders-mac.md`): the picture changes along the thread and
nowhere else, and the rows the Swift wrote are the ones the processor's own reading makes (line 12 asks the same of the walls).
Line 0m tries line 14's question in the cloud first, on threads drawn wrong on purpose, so a Mac is not the first to find it blind. The ray plate is the Mac app's own projector picture, so there is no phone half.

## Found
- **52-13o-2** The liquid along a foam's outside is not drawn: where two walls meet the dome of open air, and where a wall
  meets the water. A real foam has a thread there too. The page does not send them, and a thread that rises out of the
  water ends at the dome with no surface over its open end.
- **52-13o-3** Where four bubbles crowd one another, a thread between three of them can run inside the fourth. The page
  should leave such a thread out, or cut it where the fourth bubble begins (four threads meet there in a real foam).
- **52-13o-4** A ray inside a thread passes over the plate's own surfaces, the oil's underside among them, so one that goes down
  through it there still counts as in oil when it is in water. Seen once, in 1 pixel of 25,000 of the oil scene: 0.134 of red
  where 0.045 is right.

## Notes
- **52-13o**: a thread's radius is the page's fixed one, not the liquid's own amount; that is still 52-13g-4. Its sides are
  straight along its length, as 52-13g-3's walls are flat.
