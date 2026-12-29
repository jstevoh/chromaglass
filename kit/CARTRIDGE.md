# Building Visual Cartridges for ChromaGlass (AI & Creator Starter Guide)

Give this entire file to **Claude Code, Cursor, Codex, Antigravity, Windsurf, or ChatGPT** whenever you want to vibe-code a visual Cartridge for **ChromaGlass** (Mac, Web, Phone Remote, and **ChromaGlass Lamp CG-L1**).

Everything an AI assistant needs is right here: the exact manifest schema, every native UI widget, multi-panel layout rules, shader/JS uniform bindings, CG-L1 brass hardware mappings, OLED visual craft rules, and CLI validation commands.

---

## 1. Mental Model: How Cartridges Fit Into ChromaGlass

ChromaGlass has three open creator surfaces:
1. **Looks & Liquids** — configure ChromaGlass's flagship WebGPU Navier-Stokes fluid solver.
2. **Add-ons** (`kit/MAKERS.md`) — scripts that react to music and move ChromaGlass dials (never draw pixels).
3. **Visual Cartridges (this guide)** — custom visual instruments that draw their own pixels (WebGL2 GLSL ES 3.00 shaders, 2D Canvas JS, `.milk` presets, or WGSL) and declare **native ChromaGlass control panels** that automatically render on:
   * **ChromaGlass Mac & Web** (dockable Perform/Design Desk panels, MIDI learn, Set List presets, Mixer integration)
   * **iOS / Android Phone Remote & CG-L1 `:3840` Web Remote** (touch-native sliders, 2D tilt dish pads, switches, color pickers)
   * **ChromaGlass Lamp CG-L1** (maps cleanly onto the physical 5-control solid-brass front panel, with full user override!)

> **Never write custom HTML/CSS/React UI inside a Cartridge.** Declare your controls in `panels[]` and ChromaGlass renders them natively with dark-glass styling, touch support, double-click reset, MIDI learn, presets, and Lamp hardware bindings automatically.

> **Unbrickable Safety:** Every Cartridge runs inside an isolated sandbox with a **10-second frame watchdog** (reverts cleanly to built-in *Glow Ink* on error or stall).

---

## 2. Manifest Format (`cartridge.json` / `.cgcart.json`)

A Cartridge can be a single packed `.cgcart.json` file (with inline `"code"`) or a folder with `cartridge.json` + an entry file (`shader.frag`, `visual.js`, or `preset.milk`) packed via `node sdk/cg-cart.mjs pack`.

### Limits
* **Modules:** up to **`12`** render modules per Cartridge pack (`modules{}` — optional; omit for single-module Cartridges using top-level `code`)
* **Panels:** up to **`12`** control panels per Cartridge (`panels[]`; optional `panel.modules[]` scopes a panel to specific modules)
* **Controls:** up to **`64`** total controls across all panels
* **Looks:** up to **`32`** curated Looks per Cartridge (`looks[]`; `presets[]` accepted as a backwards-compatible alias)
* **Total code size:** up to **`512 KB`** UTF-8 across all modules
* **Control keys:** must match `/^[a-z][a-zA-Z0-9_]{0,31}$/` and be unique across the whole Cartridge

### Multi-Look & Multi-Module Packs (Core / Cartridge / Look Hierarchy)
Think of a **Cartridge** as a visual instrument pack (just like **ChromaGlass Core** holds the Liquid Light Looks):
* **Single-module Cartridge:** One `code` renderer + `panels[]` + `looks[]` (each Look sets starting `values`, `palette`, `accent`, and optional per-Look `hardware["cg-l1"]` overrides).
* **Multi-module Cartridge Pack:** Declare `"modules": { "mod-a": { "renderer": "2d", "code": "..." }, "mod-b": { "renderer": "shader", "code": "..." } }`, scope panels with `"modules": ["mod-a"]` (omit to show across all modules), and assign each Look `"module": "mod-a"`. On Lamp CG-L1, `VISUALS ◀ / ▶` steps seamlessly across all Looks in the active Cartridge!
* **Mixer Combinations (`Cartridge A` + `Cartridge B`):** Cartridges can be slotted into the ChromaGlass Mixer **over** Liquid Light (screen / add / multiply / normal with per-layer grading) or **under the glass** (in the Lamp House, refracting through moving oil & Beer–Lambert dye), or mixed with a second Cartridge while Liquid Light is faded to `0%` (zero GPU cost when faded out; CG-L1 Intel N150 auto-scales resolution to stay silent at 60 fps).

### Native Control Types (`panels[].controls[]`)

| `type` | ChromaGlass Native Widget | Value Shape | Extra Fields | GLSL Uniform Binding |
| :--- | :--- | :--- | :--- | :--- |
| `knob` | Rotary dial | `number` | `min`, `max`, `step`, `unit`, `value` | `uniform float u_<key>;` |
| `slider` | Touch-friendly horizontal fader | `number` | `min`, `max`, `step`, `unit`, `value` | `uniform float u_<key>;` |
| `tilt` | 2D Gravity / Tilt dish pad (supports phone tilt!) | `{ x, y }` (`-1..1`) | `spring` (`true` default), `value` | `uniform vec2 u_<key>;` |
| `xy` | 2D Position / Lens pad | `{ x, y }` (`-1..1`, optional `z` `0..1`) | `hasZ` (`boolean`), `value` | `uniform vec2 u_<key>;` (or `vec3` if `hasZ`) |
| `toggle` | Boolean switch | `boolean` | `value` | `uniform float u_<key>;` (`0.0` or `1.0`) |
| `button` | Momentary trigger / impulse | `0` or `1` (decays smoothly after press) | *(none)* | `uniform float u_<key>;` (`1.0` → `0.0` decay) |
| `choice` | Segmented buttons / mode picker | `string` | `options` (2..12 strings), `value` | `uniform int u_<key>;` (0-based index) |
| `color` | Color swatch picker | `"#rrggbb"` | `value` | `uniform vec3 u_<key>;` (`0..1` RGB) |
| `palette` | 3–5 color triad picker | `["#rrggbb", ...]` | `followAlbumArt` (`true` default), `value` | `u_<key>0`, `u_<key>1`, `u_<key>2` (`vec3`) |

---

## 3. Built-In Audio, Time & Palette Inputs (Always Available)

Every Cartridge automatically receives live audio analysis (30–60 Hz), tempo hits, global macros, and album-art colors even if it declares zero custom panels.

### WebGL2 GLSL ES 3.00 (`"renderer": "shader"`, file starts with `// @shader` + `#version 300 es`)
```glsl
// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

// Always-bound built-in uniforms:
uniform vec2  uRes;                        // Canvas pixels (width, height)
uniform float uTime;                       // Accumulated visual time (scales with DRIFT, pauses on HOLD)
uniform float uBass, uMid, uTreble;        // 0..1 frequency bands
uniform float uLevel, uHit;                // 0..1 overall loudness & onset beat spike
uniform float uGain, uSpeed, uLamp, uNight;// Global living-room macros
uniform vec3  uCol0, uCol1, uCol2;         // Smoothly morphing 3-color active / album-art palette

// Auto-bound from your `panels[].controls[]` by key:
uniform float u_bloom;                     // knob / slider / toggle / button
uniform vec2  u_tilt;                      // tilt / xy
uniform int   u_mode;                      // choice (0-based index into options[])
uniform vec3  u_tint;                      // color (0..1 linear/sRGB)
```

### 2D Canvas JavaScript (`"renderer": "2d"`)
Your script is the body of a per-frame render function receiving:
`(ctx, w, h, t, audio, state, params, triggers)`

* `ctx`: `CanvasRenderingContext2D`
* `w, h`: live canvas pixel dimensions (`16:9` HD/4K)
* `t`: accumulated visual time in seconds (scales with `DRIFT`, freezes on `HOLD`)
* `audio`: `{ level, bass, mid, treble, hit }` (`0..1`)
* `state`: `{ gain, speed, lamp, night, hold, activePalette, nowPlaying }`
* `params`: object containing every declared control's live value by `key` (e.g. `params.bloom`, `params.tilt.x`, `params.tilt.y`, `params.mode`)
* `triggers`: object mapping every `button` key to its `0..1` impulse envelope (peaks at `1.0` when clicked/flicked and decays smoothly)

### MilkDrop Presets (`"renderer": "milk"`, file starts with `// @milk` + `[preset00]`)
Drop any standard `.milk` preset file. Optional `panels[]` controls can still be attached for metadata/lamp tweaks.

---

## 4. Customizing CG-L1 Physical Brass Controls (`hardware["cg-l1"]`)

**ChromaGlass Lamp CG-L1** has 5 physical brass front-panel controls (zero front LEDs, zero inward-push buttons):

| Slot Key | Physical Control | Factory Default | Protected? |
| :--- | :--- | :--- | :---: |
| `input.turn` | Far-Left Brass Chicken-Head | Cycle `LINE · STREAM · MIC` | **Yes** |
| `music.left` / `music.right` / `music.down` | Left-Center `Music ┬` T-Slot Coin | Prev / Next / Play-Pause | **Yes** |
| `pulse.turn` | Center-Right `PULSE` Brass Dial | Audio Reactivity (`gain`) | No |
| `drift.turn` | Right-Center `DRIFT` Brass Dial | Flow Speed (`speed`) | No |
| `visuals.left` / `visuals.right` / `visuals.down` | Far-Right `Visuals ┬` T-Slot Coin | Prev Look / Next Look / Freeze (`hold`) | No |
| `visuals.analog` | Far-Right T-Slot in continuous joystick mode | *(optional `tilt` / `xy` steering)* | No |

**3-Layer Precedence:**
1. **User Override (App / Remote)** *always wins* — owners can remap any physical control globally, by profile, or per Cartridge.
2. **Cartridge Creator Default (`hardware["cg-l1"]`)** — activates automatically when your Cartridge loads (protected `input.*` and `music.*` slots only activate if the owner explicitly enables Cartridge remap of Input/Music controls).
3. **Factory Defaults** — match the faceplate labels.

**Never map Safe Mode:** Holding both T-slot coins DOWN for 5 seconds is hard-wired in firmware as factory Safe Mode reset.

```json
"hardware": {
  "cg-l1": {
    "pulse.turn":   { "control": "drive", "step": 0.05 },
    "drift.turn":   { "control": "flow",  "step": 0.05 },
    "visuals.left": { "action": "preset.prev" },
    "visuals.right":{ "action": "preset.next" },
    "visuals.down": { "control": "burst" }
  }
}
```
Supported `"action"` values: `"preset.prev"`, `"preset.next"`, `"look.prev"`, `"look.next"`, `"hold.toggle"`, `"lamp.step"`, `"night.step"`, `"gain.step"`, `"speed.step"`, `"idleEmber.toggle"`, `"calmMode.toggle"`.

---

## 5. Living-Room & OLED Craft Guidelines (Read Before Coding!)

1. **Embrace true obsidian black (`#000000`):** Living-room OLED TVs look jaw-dropping when 35–60% of the canvas breathes in deep black negative space so colors glow like projected oil or phosphor.
2. **Respect Flash Safety:** Never strobe the whole screen brighter/darker faster than ~2.5 Hz. Use smooth exponential attack/release envelopes on `uBass` and `uHit`.
3. **Hold 60 fps on Intel N150 & Apple Silicon:** Keep raymarching loops tight (`<= 40` steps), avoid heavy per-pixel branching, and favor analytical distance fields, domain warping, and smooth trigonometric/simplex interference.
4. **Make `tilt` and `xy` feel physical:** When using a `tilt` pad, treat `u_tilt` as a gentle gravity/drift vector or camera lean so flicking it on a phone feels tactile and organic.
5. **Respect `uCol0 / uCol1 / uCol2`:** Blend your visuals with the active palette so album cover art from vinyl/Eversolo/Plex tints your Cartridge seamlessly.
6. **Group controls thoughtfully:** Put 3–6 related controls in each panel (e.g., *Optics*, *Motion & Tilt*, *Color & Mood*) with sensible defaults that look gorgeous immediately on load.

---

## 6. Complete Multi-Panel Example (`cartridge.json` + `shader.frag`)

```json
{
  "schema": "chromaglass-cartridge",
  "version": 2,
  "id": "phosphor-dish",
  "name": "Phosphor Dish",
  "description": "Audio-reactive liquid interference rings with gravity tilt and phosphor bloom.",
  "renderer": "shader",
  "entry": "shader.frag",
  "accent": "#34d399",
  "palette": ["#34d399", "#38bdf8", "#f43f5e"],
  "panels": [
    {
      "id": "optics",
      "title": "Optics & Glow",
      "controls": [
        { "key": "drive",  "type": "knob",   "label": "Audio Drive", "min": 0, "max": 2.5, "step": 0.05, "value": 1.1 },
        { "key": "rings",  "type": "knob",   "label": "Ring Count",  "min": 3, "max": 18,  "step": 1,    "value": 8 },
        { "key": "bloom",  "type": "slider", "label": "Phosphor",    "min": 0.1, "max": 1.5, "step": 0.05, "value": 0.85 },
        { "key": "mode",   "type": "choice", "label": "Geometry",    "options": ["rings", "spiral", "mandala"], "value": "rings" },
        { "key": "tint",   "type": "color",  "label": "Core Tint",   "value": "#34d399" }
      ]
    },
    {
      "id": "dish",
      "title": "Dish & Gravity",
      "controls": [
        { "key": "tilt",   "type": "tilt",   "label": "Gravity Tilt", "spring": true, "value": { "x": 0, "y": 0 } },
        { "key": "center", "type": "xy",     "label": "Lens Focus",   "value": { "x": 0, "y": 0 } },
        { "key": "mirror", "type": "toggle", "label": "Kaleidoscope", "value": false },
        { "key": "burst",  "type": "button", "label": "Pulse Burst" }
      ]
    }
  ],
  "presets": [
    { "name": "Emerald Lab",    "values": { "mode": "rings",   "rings": 8,  "bloom": 0.85, "mirror": false } },
    { "name": "Spiral Cathedral","values": { "mode": "spiral",  "rings": 12, "bloom": 1.15, "mirror": true  } },
    { "name": "Velvet Mandala", "values": { "mode": "mandala", "rings": 10, "bloom": 0.70, "mirror": true  } }
  ],
  "hardware": {
    "cg-l1": {
      "pulse.turn":    { "control": "drive", "step": 0.08 },
      "drift.turn":    { "control": "bloom", "step": 0.05 },
      "visuals.left":  { "action": "preset.prev" },
      "visuals.right": { "action": "preset.next" },
      "visuals.down":  { "control": "burst" }
    }
  },
  "made": {
    "id": "chromaglass.phosphor-dish",
    "by": "ChromaGlass Lab",
    "version": "1.0",
    "about": "Reference multi-panel WebGL2 cartridge"
  }
}
```

And `shader.frag`:
```glsl
// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime, uBass, uMid, uTreble, uLevel, uHit;
uniform vec3 uCol0, uCol1, uCol2;

uniform float u_drive, u_rings, u_bloom, u_mirror, u_burst;
uniform vec2 u_tilt, u_center;
uniform int u_mode;
uniform vec3 u_tint;

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  vec2 p = (vUv - 0.5 - u_center * 0.35) * aspect * 2.0;
  p += u_tilt * 0.45;
  if (u_mirror > 0.5) p = abs(p);

  float r = length(p);
  float a = atan(p.y, p.x);
  float audio = (uBass * 0.65 + uMid * 0.35) * u_drive;

  float phase = r * u_rings - uTime * 1.4;
  if (u_mode == 1) phase += a * 3.0;
  if (u_mode == 2) phase += sin(a * 6.0 + uTime * 0.6) * (1.2 + uMid * 2.0);

  float wave = exp(-abs(sin(phase + sin(a * 4.0 - uTime) * (0.4 + audio))) * (5.5 - u_bloom * 2.2));
  float core = exp(-r * r * (3.2 - min(1.8, audio * 0.8)));

  vec3 col = mix(uCol0, uCol1, 0.5 + 0.5 * sin(a * 2.0 + uTime * 0.5)) * wave;
  col += mix(u_tint, uCol2, 0.45) * core * (0.55 + audio * 0.7 + u_burst * 0.9);
  col *= (1.0 + uHit * 0.45 * u_drive + u_burst * 0.6);
  col *= smoothstep(1.85, 0.25, r); // OLED-friendly obsidian vignette
  fragColor = vec4(col, 1.0);
}
```

---

## 7. Vibe-Coding CLI Workflow (`sdk/cg-cart.mjs`)

Always run `check` after every edit — AI coding agents should loop until `check` exits `0`:

```bash
# 1. Scaffold a new multi-panel Cartridge folder (includes CARTRIDGE.md, AGENTS.md, CLAUDE.md!)
node sdk/cg-cart.mjs init ./my-visual

# 2. Validate manifest, panels, controls, presets, hardware map & shader/JS syntax
node sdk/cg-cart.mjs check ./my-visual

# 3. Hot-push straight to your local Lamp CG-L1 (or dev server) on every save
node sdk/cg-cart.mjs push ./my-visual --host localhost:3840 --watch

# 4. Pack into a single shareable `.cgcart.json` file (for Mac, Web, or CG-L1)
node sdk/cg-cart.mjs pack ./my-visual
```
