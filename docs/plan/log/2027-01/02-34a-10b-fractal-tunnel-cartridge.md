# 34a-10b: Fractal Tunnel is the first cartridge the app can load, and sound stays at its portal

Ships: 34a-10b, 34a-rev-10, 34a-rev-10b

The app had a slot a cartridge's shader could be loaded into (34a-10) and nothing that loaded one:
no panel, no reader for a file, and no way for the page to reach an engine running in a worker or in
the Mac app's helper. The one shader written for the slot, the tunnel, was reachable only as a lens
look, and it zoomed and brightened the whole picture with the music, which this app never does.

**What a cartridge is, in the app.** WGSL only: one function, `fn cartridge(uv: vec2f) -> vec4f`,
wrapped by the app's own preamble, with up to 64 dials read as `param(i)`. A file is the Cartridge
Studio's own format (`chromaglass-cartridge`, version 2, `renderer: "wgsl"`), so a file made there
opens here and the packed tunnel opens there. The 2D, GLSL and MilkDrop kinds are refused in a
sentence: the app has one GPU path and does not carry a second renderer for them. A file's knobs and
sliders fill the slots in the order the file lists them.

**The door.** `src/lib/cartridgeFile.ts` opens a file through `strangerFile.ts` and then refuses a
lock, another kind, a shader that brings its own stage or bindings, a file too big or too deep, and
dials outside their own ends; what can be repaired is repaired and said.

**The tunnel.** Nine dials (Detail, Mirrors, Roll, Twist, Morph, Fog, Glow, Portal, Liquid) each rest
at the constant the shader had, so a saved look that uses the Fractal Tunnel lens draws the same
picture in silence: largest step against main's shader 0 of 255. Eight looks move the dials inside
their ends. The shader and the manifest are TypeScript (`fractalTunnelCartridge.ts`,
`cartridgeTunnel.ts`); `npm run cartridge -- --pack` joins them into
`public/cartridges/fractal-tunnel.cartridge.json`, and the check fails when the file on disk is not
what the sources make.

**Sound.** The bass zoom, the roll and the brightening of the whole picture are gone. Sound reaches
the portal at the far end and nowhere else. `npm run tunnelsteady` with nothing owed: bass moved 86%
of the picture and now moves 1%, mid 89% and now 0%, energy 36% and now 2%, every input at once 95%
and now 2%; brightness rose 30.3%, 26.5% and 55.1% and now rises at most 0.7%. In `npm run cartridge`:
outside the portal the largest step between silence and loud is 1 of 255 (main: 236), inside it the
mean step is 4.83; the control, with the old bass zoom put back, is caught at 175.

**Reaching the engine.** The page asks with one command, `{ op: 'cartridge', ask }`, and the engine
answers with one event, `{ event: 'cartridge', id, ok, error }`, so the shelf works the same with the
engine on the page, in a worker and in the Mac helper (`npm run enginewire` 166 of 166). A shader the
GPU refuses is taken off and its row shows the words. `window.__cgCartridge` is gone.

**The shelf and the panels.** `src/app/cartridgeShelf.ts` keeps the built-in cartridges and any file
opened this sitting; one plays at a time and every show opens with none on. On the desk the Cartridges
block sits at the top of the Add-ons panel; on the phone it is a card in More, above Add-ons.

**A build the driver refused is tried again.** `cartridgePass.ts` never rebuilt a revision after a
failed compile (`void this.compile(...)` ran once a revision). A pipeline refused for the driver's own
reason is now built again on a later frame, twice at most; a shader's own error is never built twice.
This is the fix the effects' timing thread asked for under its id 19ak-a9d, which lands with its own
pull request; three rows of `npm run cartridge` hold it.

`npm run cartridge`: 96 rows, 1 control caught.

## Found
- **34a-10b** (M, open): Fractal Tunnel as a cartridge and the way the app opens and plays one, as above.
- **34a-10d** (S, open): **flight speed as a dial.** The tunnel's position is time multiplied by a constant in the shader, so a speed dial would jump the camera when it moves. It needs a running position kept in the engine and handed to the cartridge as a uniform.
- **34a-10e** (S, open): **a cartridge's dials saved in a look.** The shelf's dials are not settings, so a look, a sequence and a set list do not carry which cartridge plays or where its dials stand.
- **34a-10f** (S, open, the owner's call): **whether a stranger's cartridge is kept between sittings.** Today it stays until the page is closed; only the built-in ones' dials are kept.
- **34a-10g** (S, open): **cartridge dials on MIDI.** Add-on dials can be learned; a cartridge's cannot yet.
- **34a-10h** (S, open): **a desk panel of its own.** The block lives inside the Add-ons panel so no panel id was added; with more than a few cartridges it wants its own.
- **34a-10i** (M, open): **a guard on a heavy cartridge.** A stranger's shader can cost any amount of GPU time a frame. Time the pass and take a cartridge off, with a sentence, when it holds the frame past a budget.
- **34a-10j** (S, open): **a stranger's cartridge can answer sound across the whole picture.** The tunnel keeps sound at one place because its shader was rewritten; a file's shader reads the same audio texture and nothing holds it to one place. Decide whether the app damps it or says so on the row.
- **34a-10k** (S, open): **a file that follows the look's colours.** The built-in tunnel wears the look's palette; a file draws its own.
- **34a-10l** (S, open): **a travelling pulse of light on a hit.** A drum as a ring of light that starts at the portal and runs down the walls, one place at a time, in place of the old whole-picture flash.
- **34a-10m** (S, open): **the Studio does not say which slot a control fills.** The app fills slots in listed order; the Studio should show the slot beside each control and hold the order when one is moved.
- **34a-10n** (S, open): **the Studio trims a shader's ends and the app does not.** The two readers agree on everything else; the check compares the trimmed text today.
- **34a-10o** (S, open): **once the cloud's adapter keeps its device under a lens (19ak-a9b), the live reading joins the check.** `npm run cartridge -- --live` is a Mac reading until then (`docs/plan/needs/34a-10b-cartridge-live.md`).
- **34a-10p** (S, open): **what else goes in the cartridge.** Not built, for the owner to choose: a calm tunnel and a crystal look with their own shaders, the live plate on the walls at full strength, trails from the previous frame, a logo at the far end.
- **34a-10q** (S, open): **the Studio's format brief says a cartridge runs where it does not.** The brief in `public/cartridges/studio.js` names TVs, the web, the Mac and the Lamp. The app plays the WGSL kind on the web and the Mac today and nothing else. The developer site's pull request left the brief to this lane (its note 34a-9t-4); correct it in the pull request after this one.

## Notes
- **34a-10**: `loadLiveCartridge` now has a caller, the shelf, through `askCartridge`.
- **34a-9s-2**: the file format is unchanged, so a lamp that can receive a Studio file later receives this one.
- **34a-10e**: until a look carries a cartridge's dials, the shelf's store `chromaglass-cartridges` is left out of a show backup, with that reason in `src/lib/showKit.ts` (`npm run showkit`, 35 passed).
- **37x-12o**: `npm run clearbeads` threw before its first line on main and here (`Cannot read properties of undefined (reading 'current')`): the stage reads `dropMoveRef` since 57-70 and the check's stand-in refs had none. They now hold an empty list; no bar moved, and it reads 6 passed, 0 failed, 3 owed.
- **34a-rev-10**, **34a-rev-10b**: `--owed=still,bright` is out of the `tunnelsteady` entry in `scripts/checks.json`; nothing else in that script changed.
- **34a-10b**: tried and left, the whole app on the cloud's software WebGPU. The GPU process ends inside `createRenderPipelineAsync` for any lens or cartridge while the plate runs, main's own tunnel included; the same pass builds on a bare device. Another thread has the cause.
