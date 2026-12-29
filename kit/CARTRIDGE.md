# Build a Visual Cartridge for ChromaGlass (AI & Creator Starter Guide)

Give this whole page to **Claude Code, Cursor, Codex, Antigravity, Windsurf, or ChatGPT** when you want to vibe-code a Visual Cartridge that runs across **ChromaGlass Mac, Web, Phone Remote, and ChromaGlass Lamp CG-L1**.

If you want to build a hardware **gadget** that listens to or plays ChromaGlass over LAN, use [`paste.md`](paste.md). If you want to build a **guarded script add-on** that turns ChromaGlass fluid dials, read [`docs/addons.md`](../docs/addons.md). If you want to **share or sell** what you make, read [`MAKERS.md`](MAKERS.md) — what you make is yours.

---

## 1. What a Visual Cartridge Is

A Cartridge is a self-contained visual instrument (`.cgcart.json`) with:
- **Render code** in **WebGL2 GLSL ES 3.00** (`"renderer": "shader"`), **2D Canvas JS** (`"renderer": "2d"`), **MilkDrop** (`"renderer": "milk"`), or **WGSL** (`"renderer": "wgsl"`).
- **Any reasonable number of native control panels (`panels[]`, up to 8 panels, up to 64 total controls)** using ChromaGlass's own tactile widgets — so you **never** write custom HTML/CSS/React UI and automatically get Desktop Desk panels, Phone Remote touch controls, presets, and CG-L1 brass hardware control bindings.
- **Software-customizable CG-L1 hardware mappings (`hardware["cg-l1"]`)** so your Cartridge feels purpose-built on ChromaGlass Lamp's 5 solid-brass physical controls, while letting owners override any dial or coin in software.

---

## 2. Declarative Control Types (`panels[].controls[]`)

| `type` | Native ChromaGlass Widget | Live Value Shape | GLSL Uniform Binding |
| :--- | :--- | :--- | :--- |
| `knob` | Rotary dial / fader | `number` (`min`, `max`, `step`, `unit`) | `uniform float u_<key>;` |
| `slider` | Touch slider | `number` (`min`, `max`, `step`, `unit`) | `uniform float u_<key>;` |
| `tilt` | 2D Gravity Tilt Dish (spring or hold; supports phone tilt) | `{ x, y }` (`-1..1`) | `uniform vec2 u_<key>;` |
| `xy` | 2D Lens / Position Pad (optional `hasZ: true`) | `{ x, y, z? }` (`-1..1`, `z: 0..1`) | `uniform vec2/vec3 u_<key>;` |
| `toggle` | Boolean switch | `boolean` | `uniform float u_<key>;` (`0.0` or `1.0`) |
| `button` | Momentary trigger / impulse | `0..1` smooth decay after press | `uniform float u_<key>;` |
| `choice` | Segmented buttons (`options[]`, 2..12 strings) | `string` | `uniform int u_<key>;` (0-based index) |
| `color` | Color swatch picker | `"#rrggbb"` | `uniform vec3 u_<key>;` (`0..1` RGB) |
| `palette` | 3–5 color triad (`followAlbumArt: true` default) | `["#rrggbb", ...]` | `u_<key>0`, `u_<key>1`, `u_<key>2` (`vec3`) |

Limits: max **8 panels**, **64 controls**, **24 presets**, **256 KB** code. Control keys must match `/^[a-z][a-zA-Z0-9_]{0,31}$/` and be unique across all panels.

---

## 3. Standard Audio, Time & Palette Inputs

### WebGL2 GLSL ES 3.00 (`// @shader` + `#version 300 es`)
```glsl
uniform vec2  uRes;
uniform float uTime, uBass, uMid, uTreble, uLevel, uHit;
uniform float uGain, uSpeed, uLamp, uNight;
uniform vec3  uCol0, uCol1, uCol2; // Smoothly morphing active / album-art palette
```

### 2D Canvas JS (`"renderer": "2d"`)
Your script body receives `(ctx, w, h, t, audio, state, params, triggers)`:
- `audio`: `{ level, bass, mid, treble, hit }` (`0..1`)
- `state`: `{ gain, speed, lamp, night, hold, activePalette, nowPlaying }`
- `params`: `{ [controlKey]: liveValue }`
- `triggers`: `{ [buttonKey]: 0..1 impulse envelope }`

---

## 4. Customizing CG-L1 Physical Brass Controls (`hardware["cg-l1"]`)

Available physical slots on **ChromaGlass Lamp CG-L1**:
- Unprotected visual slots (active automatically when your Cartridge loads unless overridden by the owner):
  - `pulse.turn`, `pulse.press`, `drift.turn`, `drift.press`, `visuals.left`, `visuals.right`, `visuals.down`, `visuals.analog`
- Protected system slots (only active if the owner explicitly enables Cartridge remap of Input & Music):
  - `input.turn`, `music.left`, `music.right`, `music.down`, `music.analog`
- Hard-wired (never remappable): holding both T-slot coins DOWN for 5s = Factory Safe Mode.

```json
"hardware": {
  "cg-l1": {
    "pulse.turn":    { "control": "drive", "step": 0.08 },
    "drift.turn":    { "control": "bloom", "step": 0.05 },
    "visuals.left":  { "action": "preset.prev" },
    "visuals.right": { "action": "preset.next" },
    "visuals.down":  { "control": "burst" }
  }
}
```

---

## 5. Living-Room & Stage Visual Craft Rules

1. **Deep OLED black negative space** (`#000000`) so colors glow like projected oil or phosphor.
2. **Flash-guard safety:** No full-screen strobing faster than ~2.5 Hz; use smooth audio envelopes.
3. **Hold 60 fps** on Apple Silicon and Intel N150 (`<= 40` raymarch steps, avoid heavy branching).
4. **Harmonize with `uCol0..2`** so vinyl/streamer album art tints your visual naturally.
5. **Include 2–4 curated `presets[]`** and group controls cleanly into 1–3 thoughtful panels.

---

## 6. Minimal Complete `.cgcart.json` Example

```json
{
  "schema": "chromaglass-cartridge",
  "version": 2,
  "id": "phosphor-dish",
  "name": "Phosphor Dish",
  "description": "Audio-reactive interference rings with Gravity Tilt and presets.",
  "renderer": "shader",
  "accent": "#34d399",
  "palette": ["#34d399", "#38bdf8", "#f43f5e"],
  "panels": [
    {
      "id": "optics",
      "title": "Optics & Glow",
      "controls": [
        { "key": "drive", "type": "knob", "label": "Audio Drive", "min": 0, "max": 2.5, "step": 0.05, "value": 1.1 },
        { "key": "bloom", "type": "slider", "label": "Phosphor", "min": 0.1, "max": 1.5, "step": 0.05, "value": 0.85 },
        { "key": "mode", "type": "choice", "label": "Geometry", "options": ["rings", "spiral", "mandala"], "value": "rings" }
      ]
    },
    {
      "id": "dish",
      "title": "Dish & Gravity",
      "controls": [
        { "key": "tilt", "type": "tilt", "label": "Gravity Tilt", "spring": true, "value": { "x": 0, "y": 0 } },
        { "key": "burst", "type": "button", "label": "Pulse Burst" }
      ]
    }
  ],
  "presets": [
    { "name": "Emerald Lab", "values": { "mode": "rings", "bloom": 0.85 } },
    { "name": "Spiral Cathedral", "values": { "mode": "spiral", "bloom": 1.2 } }
  ],
  "hardware": {
    "cg-l1": {
      "pulse.turn": { "control": "drive", "step": 0.08 },
      "drift.turn": { "control": "bloom", "step": 0.05 },
      "visuals.left": { "action": "preset.prev" },
      "visuals.right": { "action": "preset.next" },
      "visuals.down": { "control": "burst" }
    }
  },
  "made": { "id": "your-studio.phosphor-dish", "by": "Your Studio", "version": "1.0" },
  "code": "// @shader\n#version 300 es\nprecision highp float;\nin vec2 vUv;\nout vec4 fragColor;\nuniform vec2 uRes, u_tilt;\nuniform float uTime, uBass, uHit, u_drive, u_bloom, u_burst;\nuniform int u_mode;\nuniform vec3 uCol0, uCol1, uCol2;\nvoid main(){\n  vec2 p = (vUv - 0.5) * vec2(uRes.x / max(1.0, uRes.y), 1.0) * 2.0 + u_tilt * 0.45;\n  float r = length(p), a = atan(p.y, p.x);\n  float ph = r * 8.0 - uTime * 1.4 + (u_mode == 1 ? a * 3.0 : 0.0);\n  float w = exp(-abs(sin(ph)) * (5.5 - u_bloom * 2.0));\n  vec3 c = mix(uCol0, uCol1, 0.5 + 0.5 * sin(a * 2.0 + uTime)) * w + uCol2 * exp(-r*r*3.5) * (0.5 + uBass * u_drive + u_burst);\n  fragColor = vec4(c * smoothstep(1.8, 0.25, r), 1.0);\n}"
}
```
