# 52-13o: the liquid where foam walls meet, and the specks

Ships: 52-13o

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

With the sides drawn a little too tight all 1,128 are wrong, so the line sees the shape and not only that something is there.

The specks needed no new drawing. 52-13j's page half sends them as spheres and the tracer already draws a sphere as a round film;
nothing had held that down to a speck's size, where a single-precision hit can miss a surface it is almost touching.
Line 0l does: 0 wrong of 3,444 pixels at 200 µm and 0 of 3,464 at 700 µm, against 3,443 and 3,463 with the specks left out.

Line 14 is the Swift's half, for a Mac (`docs/plan/needs/52-13o-borders-mac.md`): the picture changes along the thread and
nowhere else. The ray plate is the Mac app's own projector picture, so there is no phone half.

## Found
- **52-13o-2** The liquid along a foam's outside is not drawn: where two walls meet the dome of open air, and where a wall
  meets the water. A real foam has a thread there too. The page does not send them, and a thread that rises out of the
  water ends at the dome with no surface over its open end.
- **52-13o-3** Where four bubbles crowd one another, a thread between three of them can run inside the fourth. The page
  should leave such a thread out, or cut it where the fourth bubble begins (four threads meet there in a real foam).

## Notes
- **52-13o**: a thread's radius is the page's fixed one, not the liquid's own amount; that is still 52-13g-4. Its sides are
  straight along its length, as 52-13g-3's walls are flat.
