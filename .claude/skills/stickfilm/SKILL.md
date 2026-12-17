---
name: stickfilm
description: Make a vertical 1080×1920, 30 fps, 50–62 s story short in the "flat ink stickmen in a painted 3D world" style with the deterministic three.js engine (it downloads the engine from GitHub if it is not already here). Use when given a one-line idea to turn into a finished MP4 (script → script.json → film.json → build → QA), or when extending the engine (new set, pose, FX, lighting preset).
---

# Stick Film: flat ink stickmen in a painted 3D world

This skill turns **a one-line idea into a finished vertical short**. It is the original Antigravity build prompt, updated with what the first real build taught us. **The engine already exists** (`engine/`, `tools/`). A new film normally means writing only `films/<slug>/script.json` and `films/<slug>/film.json`, then running one build command. Change engine code only when the story needs something it can't do yet, such as a new set, pose or FX.

Treat every number here as a requirement. When something is ambiguous, pick what looks **more hand-made, more cinematic and more readable on a phone**. Every mesh, texture, face and effect is generated in code. Never download models, characters, HDRIs, textures or fonts at run time.

The reference stills are in the Style Bible PDF. Copy their **craft** (proportion, outline weight, light mood, camera height, caption placement) and never their **content** (characters, logos, sets, stories).

---

## Setup: get the engine first (do this automatically, without asking)

This skill needs the engine code, which lives at **https://github.com/KingMUfasa111/stickfilm**. If the working folder doesn't contain `engine/timeline.js`, set it up before doing anything else:

```bash
[ -f stickfilm/engine/timeline.js ] || git clone --depth 1 https://github.com/KingMUfasa111/stickfilm.git stickfilm
cd stickfilm
pip install -q -r requirements.txt
[ -f tts_models/kokoro-dur.onnx ] || tools/get_models.sh
```

- If the clone fails because the repo is private or unreachable, ask the user to attach the `KingMUfasa111/stickfilm` repository to the session (or make it public).
- The build also needs ffmpeg, Node 18+ and a Playwright Chromium. Cloud sessions already have them; elsewhere install them if missing (`npm i playwright && npx playwright install chromium`).
- Work inside the `stickfilm` folder from then on. Save finished films somewhere the user can open, and remind them the container is temporary: push new films to the repo when they ask to keep them.

## 0. Quick start (the normal workflow)

1. **Pick an idea** that "sounds fake but is true" and can be checked (§9). Write down the fact basis (rule, statute, paper) before writing anything else.
2. **Write the script** as a beat table, 145–170 words. Save it as `films/<slug>/script.json` (§9.3) and as a readable `films/<slug>/SCRIPT.md` with the beat table and shot list.
3. **Voice it:**
   ```bash
   python3 -I tools/tts.py films/<slug>
   ```
   This writes `audio/vo.wav` and `audio/timing.json` (word and viseme timings). Read back the word indices, because shots are timed to them (`"w:17"`).
4. **Write `film.json`** (§9.4). For long films, keep a small Python authoring script next to it (see `films/ashtray/author.py`) that writes film.json from compact `shot(...)` helpers. Re-run it after every tweak.
5. **Check the layout fast**, before any full render:
   ```bash
   node tools/shotcheck.mjs <slug> /tmp/sheet.jpg
   ```
   This tiles the middle frame of every shot, labelled, in about 1 min. Use `node tools/shotcheck.mjs <slug> out.jpg s14-x,s16-y` to check only some shots, and `node tools/still.mjs <slug> <dir> 736,740,812` for exact frames (transitions, flashes, first frames of shots).
6. **Build:**
   ```bash
   tools/build.sh <slug> 3
   ```
   This exports the frames with a determinism check, writes `out/video.mp4`, mixes `out/mix.wav`, muxes `out/final.mp4` and makes `out/contact_sheet.jpg`. It takes about 28 min for 61 s on 3 SwiftShader workers. Run it in the background with nohup and poll the log with **one** sleep at a time. Parallel sleeps return at once.
7. **QA** with the contact sheet and the scripted checks (§14). Fix, then re-export.
   - For a fix limited to a few shots, re-render only the stretch between two keyframes and splice it in (§14.3). Don't re-render the whole film.
8. **Deliver:** `out/final.mp4`, `out/contact_sheet.jpg`, `SCRIPT.md` (script + beat table), `script.json`, `film.json`, and a QA report that says honestly what was and wasn't checked.

To preview interactively, run `node tools/serve.mjs 8080` and open `http://127.0.0.1:8080/preview.html?film=<slug>`. The preview has a scrubber, frame counter, shot overlay toggle, and plays mix.wav (or vo.wav if there is no mix yet).

---

## 1. The look in one paragraph

Flat, hand-inked **2D stick characters** live inside **fully 3D, softly lit, hand-painted environments** that look like a high-end stylised game or a diorama.
- **Characters:** white round heads, bean or capsule bodies in a solid outfit colour, single-stroke stick limbs, dot hands.
- **Sets:** beveled chunky geometry, painted textures with brushy colour variation, ink-drawn contour lines on story props, real cast shadows, light shafts, bloom only on practical lights, floating dust.
- **How they belong together:** the characters are 2D but belong to the 3D world. They take the scene's light colour, cast real shadows, get rim light from glowing sources, and are hidden behind foreground objects.
- **Editing:** the camera **never stops moving**, shots last **1.2–3 s**, and one bold white **caption word** pops on every spoken word.

---

## 2. Tech stack and architecture (as built)

- **three.js r170**, ES modules, **vendored in `vendor/three`** and loaded through an import map. CDNs may be blocked, so stay fully offline. It uses `EffectComposer`, plain HTML + JS, no framework.
- **Deterministic time.** The film is a pure function `renderFrame(i)`. No `Date.now()`, no `Math.random()`, no real-time physics.
  - Use seeded mulberry32 everywhere.
  - **Gotcha:** three.js `SSAOPass` calls `Math.random()` for its kernel. `main.js` seeds `Math.random` globally, and `post.js` seeds it around the SSAOPass build. Keep both. Without them, frames differ between browsers.
- **Data-driven.** A film = `script.json` + `film.json`. The engine reads them.
- **Two modes:**
  1. `preview.html?film=<slug>`: real-time preview.
  2. `tools/export.mjs`: headless **Playwright Chromium**, the machine's pre-installed one (`tools/browser.mjs`). Don't install another Playwright or Puppeteer.
     - Runs with `--use-angle=swiftshader --enable-unsafe-swiftshader` at exactly 1080×1920, DPR 1.
     - Frames are read with `gl.readPixels` and piped as raw RGBA into ffmpeg (vflip).
     - Parallel workers each encode a contiguous chunk, and the concat demuxer joins them with `-c copy`.
     - Output: H.264 High, yuv420p, CRF 16, 30 fps. The final mux adds AAC 192k at 48 kHz with `+faststart`.
     - Flags: `--workers N --from A --to B --out path --check`.
- **`window.__film` API:** `{fps, frameCount, duration, renderFrame(i), sfx(), shots(), setSSAO, gl()}`. `window.__filmObj` is the Film instance, useful for debugging camera and projection.
- **Modules:**

  | Path | What |
  |---|---|
  | `engine/main.js` | boot, fonts, film.json + timing.json, `__film` API |
  | `engine/timeline.js` | `Film`: resolves word-timed shots, renders a frame (sets, actors, FX, camera, post, transitions, captions, end stamp) |
  | `engine/renderer.js`, `post.js`, `lighting.js`, `camera.js`, `captions.js`, `transitions.js`, `audio.js` | rendering pieces |
  | `engine/characters/` | `Character.js`, `faces.js`, `rig.js`, `poses.js` |
  | `engine/sets/` | `cabin.js`, `lavatory.js`, `sky.js`, `studio.js`, shared helpers in `common.js`, registry in `index.js` |
  | `engine/materials/painted.js` | painted textures, ink hull, ink boil |
  | `engine/fx/particles.js` | all FX |
  | `tools/` | `tts.py`, `export.mjs`, `mix.py`, `build.sh`, `contact_sheet.sh`, `shotcheck.mjs`, `still.mjs`, `serve.mjs`, `browser.mjs` |

- **Renderer:** `SRGBColorSpace`, `PCFSoftShadowMap`, a 2048 shadow map for the key light. The renderer's own `toneMapping` is **`NoToneMapping`**, because tone mapping happens in the post chain (§5.2).

---

## 3. Characters: flat ink stickmen (the most important part)

### 3.1 Construction
- Each character is a group of **flat vector meshes** (ShapeGeometry plus ribbon strokes) on a **cylindrical billboard**: it rotates about world Y only. They are never bitmaps.
- Proportions, with H = head diameter:
  - Head 1.0 W × 0.92 H; total height about 3 H.
  - Body: bean / capsule / round / pear / barrel, 0.85–1.0 H wide and 0.75–1.3 H tall. No neck; the head overlaps the body by about 10 %.
  - Legs 1.0–1.15 H, arms 0.8 H.
  - Dot hands 0.12 H, nub feet 0.18 H.
- Body types in the engine: `bean`, `capsule`, `capsule-tall`, `round`, `pear`, `barrel`. `bodyW` and `bodyH` override the size.

### 3.2 Line and colour
- **Outline:** ink `#231a17`, **7 px at 1080 wide**, constant in screen pixels and clamped to 5–9 px.
- **Limbs:** 6 px with round caps, drawn as quadratic Bézier rubber-hose curves.
- **Head:** `#fbfbf9` with a shading **crescent `#d8d9e2`** (about 25 % of the head) on the side away from the key light (the key light's direction projected to screen space). The highlight is tiny (0.06).
- **Body:** outfit colour, about 10 % darker at the bottom, with a light-side/shadow-side split. Ink details on top: collar, buttons, pocket, name tag, badge, belt.
- **Scene tint:** the fill is multiplied by the set's ambient colour, plus a 2–4 px **rim stroke** facing strong practical lights. Characters may drop at most **35 %** in shadow and never turn black.
- **Tone-mapping rule (learned the hard way):** ACES turns character whites grey (251 → 231). Character materials therefore **write alpha = 0**, and the custom tone-map pass applies ACES only to the world (alpha 1) and passes characters through untouched.
  - Every additive or scene material must **preserve destination alpha**: `CustomBlending`, `blendSrcAlpha: ZeroFactor`, `blendDstAlpha: OneFactor`. `keepAlpha()` in the timeline does this for sets.
  - Any new character material must output alpha 0. Use `flatMaterial()` / `flatMapMaterial()` from `rig.js`.

### 3.3 Faces (texture-swap expressions)
A face = brows + eyes + mouth + extras, drawn into a 512² CanvasTexture. Swaps are **instant** and timed to words.
- **Named faces:** `neutral smug happy shock angry worried suspicious sleep squint relieved sly blank panic back`. `back` is the back of the head.
- **Eyes:** `dot smug wide happy squint side sleep none`.
- **Brows:** `flat raised angry worried one-up none`.
- **Mouths:** `line smirk smile frown o open open-shout grin-teeth grimace talk-a talk-e talk-o talk-closed`.
- **Extras:** `sweat-drop blush stress-lines sunglasses` (the lens has a sunset gradient) `mustache stubble headlamp bandit-mask pencil-in-mouth`.
- **Rule:** the face changes on almost every key word. A face is never held longer than about 1.5 s while on camera. Blinks are automatic.

### 3.4 Identity = silhouette
Each character must be readable at thumbnail size from body shape + hair/hat + outfit colour + one prop. Never put two characters with the same outfit colour in one shot.
- **Hair:** `"style:#hex"` with style `tuft side-part bob bun buzz curly sideburns`.
- **Hats:** `captain-cap pillbox beanie headset` (more can be added).
- **Cast extras:** `nametag:TEXT`, `wings`, `tie`, `scarf`, `hoodie`, `clipboard`, and so on.

### 3.5 Rig and acting
- Rig parameters: `bodyOffset`, `bodyTilt`, `squash` (volume-preserving), `headOffset`, `headTilt`, and per limb `{root, ctrl, end}`.
- **Pose to pose with snap:** 3–5 frame transitions with `easeOutBack`. Never linear and never mushy.
- **Idle:** breathing ±1.5 % at 0.4 Hz, head bob, a blink every 2.5–4 s.
- **Squash and stretch** on impacts (`impact: true`) and pop-ins (`pop: true`).
- **Talking:** when an actor has `talk: <speaker>`, the mouth flaps from the visemes in timing.json.
- **Hold and hit:** on the punchline, snap to the extreme pose and hold 10–15 frames while the camera drifts.
- **Pose library (built):** `stand hand-on-hip hands-on-hips arms-crossed point point-up shrug wave facepalm lean-on-object sit sit-on-edge crawl dig carry-bag hold-phone hold-up hold-front drink smoke sleep-float sleep jump-out-of-hole dive-into-hole shout-with-fist-up knock peek-from-behind sneak walk float talk-gesture laugh hand-on-chest alarmed hide-behind-back push-flap hands-up`. Use `side: "L"|"R"` to mirror.
- **Held props** (`hold: {hand, prop}`): `cigarette cigarette-out lighter handset cup clipboard magazine`.
- **Signature spark:** every dot hand has a 2 px white highlight spark.
- **Shadows:** a hidden silhouette duplicate with `castShadow` and an alpha-tested depth material, so stick legs included cast shadows.
- **Depth:** characters write depth, so 3D props in the foreground hide them correctly.

---

## 4. Environments: painted 3D diorama

### 4.1 Geometry
- Use beveled boxes everywhere, with chunky cartoon proportions.
- One builder per set: `buildCabin(opts)` and so on, registered in `sets/index.js`.
- **25–60 props** of set dressing. Empty rooms are forbidden.
- Signs and screens carry **big, short, readable text**. Pass `maxWidth` to `fillText` so long text never clips.
- Animated screens are canvas-drawn and emissive. Keep screen meshes **in front of their bezel** (z offset ≥ 0.0135), or they vanish inside it.
- **Built sets:**

  | Set | Options and state |
  |---|---|
  | `cabin` | airliner aisle, seats, bins, galley, lavatory door with ashtray. `setOpts`: `night`, `rows`, `time`. `setState`: `occupied`, `doorOpen`, `screen{alert}`, `ashtrayCig`, `lidUp`, `flapOpen`. |
  | `lavatory` | toilet, sink, mirror, detector, bin. `setOpts`: `cutaway` (cross-section wall cabinet), `night`. `setState`: `led`, `towels`, `cig`. |
  | `sky` | airliner exterior over painted clouds, day or night (`night`). |
  | `studio` | neutral grey test set. |

- **Anchors** for FX and camera targets: `"anchor:NAME:dx:dy:dz"`, with NAME one of `ashtray bin binTop detector doorway mirror toilet`.

### 4.2 Painted materials (`materials/painted.js`)
- Canvas2D textures at 1024² or 2048², built in layers:
  1. base fill;
  2. 300–1500 soft brush dabs (±6 % hue/value);
  3. a pattern layer (tiles, planks, panel seams, strata);
  4. grime/AO near edges;
  5. wobbly ink accents.
- Material: `MeshStandardMaterial`, roughness 0.55–0.9, metalness 0–0.3.
- Use `paintedTexture(...)` when you need a **texture**. `painted(...)` returns a **material**. Passing a material as a `map` crashes with "reading 'elements'".

### 4.3 Selective ink outlines
- **Inverted-hull outline** (`#231a17`, 60–90 % opacity, 1.5–3 % scale) **only on hero and story props**. Background architecture gets none.
- Hero props get the **ink boil**: the outline jitters ±1 px every 3 frames.

### 4.4 Special set types
- Cross-section / cut-away diorama.
- Exploded view: parts stagger out with `easeOutBack`, 2–4 frames apart.
- Macro shot with shallow DOF.
- Graphic-in-world: a screen, paper or phone in 3D, **never** a 2D overlay.
- POV shot.
- Exterior establishing shot.

### 4.5 Interior lighting lessons
- Room shells (walls, ceiling, bins) need **`shadow: false`**. Otherwise the key light can't reach inside and interiors go black.
- Don't put a panel between the camera and the subject in cutaways. Remove the camera-side panel.
- Before you light a shot, check that the camera isn't inside a seat, wall or prop.

---

## 5. Lighting

### 5.1 Presets (call them by name in film.json)

| Preset | Key | Fill / ambient | Practicals / atmosphere | Grade |
|---|---|---|---|---|
| `day-interior-window` | warm sun `#fff1dc` 3.0 through a high window | hemi `#cfe0ff`/`#5a3a40` 0.6 | god-ray shaft 12–20 %, dust in the beam | warm highs, cool shadows |
| `night-cell-moon` | cool blue `#6f86ff` 1.2 | indigo `#1b1f4a` 0.35 | amber point from below `#ffb347` 25 / dist 4, embers | blue/purple shadows, orange accents |
| `vault-gold` | warm spot `#ffe2a8` | `#4a3820` | gold glints, dust | rich, warm |
| `canteen-spotlight` | hard overhead cone | `#2a2f3a` | pool of light | theatrical vignette |
| `fluorescent-institutional` | RectArea grid `#eef4ff` | bright neutral | emissive screens | clean, cool |
| `space-sun` | hard sun 4.0, no fill | `#05060c` | 3-layer starfield, sun with bloom and flare | deep blacks |
| `control-room-blue` | low key | `#1a2a6a`, screen RectAreas | floor rings, scrolling UI | moody blue |
| `night-sleep-blue` | very dim blue | one warm lamp | – | desaturated |
| `exterior-sunny` | `#ffe9c4` 3.5, long shadows | sky hemi | depth haze, leaves | bright, airy |
| `cabin-day` | window sun | hemi, ground `#c9bfb4` | – | neutral warm |
| `cabin-night` | area strip `#8a9cff` 1.6 | hemi 0.9 | – | exposure 1.2 |
| `lav-fluoro` / `lav-night` | lavatory day / night | | | |
| `alarm-red` | red alarm wash | | pulsing alarm FX | red |
| `studio-grey` | test lighting | | | |

### 5.2 Post chain (`post.js`), in order
1. RenderPass.
2. **SSAO**: subtle, seeded.
3. **UnrealBloom**: **threshold 2.0** (the scene is HDR, so 0.85 blows out whole walls), radius 0.35, strength 0.35–0.9 by preset. Per-shot override: `look.bloom.strength`.
4. **Bokeh DOF**: macro and close-up only (`dof: {focus, aperture, maxblur}`).
5. God rays where a preset asks.
6. **ToneMap pass**: ACES for the world, pass-through for characters (alpha mask), then sRGB encode. Exposure goes through `uExposure`; per-shot override is `look.exposure`.
7. Grade: lift/gamma/gain, saturation, split tone.
8. Vignette 0.25–0.4 (`look.grade.vignette`).
9. Grain 2–3 %.
10. FXAA.

Lighting must **change within a shot** when the story says so: use `keyScale` keys, `overlay` + `overlayColor` (an alarm wash, capped at about 0.35–0.45), FX lights (`glow`, `fire`, `alarm`), and `charLight.tint`.

**Brightness limits:** alarm FX `intensity` about 8–10 and `pulse` about 3. Values of 25–30 blow the frame to white. Glows near a macro lens need a small `size` (about 0.012) and `light` about 0.5.

---

## 6. Colour system
- Ink `#231a17`, head `#fbfbf9`.
- **Outfits:** orange `#f28a2e`, yellow `#f5c518`, red `#d9342b`, purple `#7d4fc9`, teal `#2fb5a6`, blue `#2f5fd0`, grey `#9aa0a8`, brown `#6b4a2e`, pink `#ef8fb3`, green `#4caf50`.
- Sets are less saturated than characters, with one dominant hue plus one accent.
- **Story colours:** red = danger, green = OK, gold = reward, cyan = tech.
- Wipe bands and foreground sweeps use a **light, set-matching colour** (e.g. `#cfc8b8`). A dark band reads as a black frame.

---

## 7. Camera direction (it never stops)

### 7.1 Rules
- **Lens:** 28–35 mm for wides, 40–50 mm for mediums, 60–85 mm+ for macro. Camera height is at or a little below eye level.
- **Every shot moves.** The default is a slow push-in (3–8 %) with a 1–3° arc.
- **Moves:** `pushIn pullOut arcLeft arcRight revealPullback` plus explicit `from/to` and `lookAt/lookAtTo`, `lensTo`, `snap {at, factor}` (4-frame punch-in), `handheld` (degrees, 0.3–1.6 on tense beats), `track` (actor id), `ease`.
- **Whip pans:** 38° yaw (55° strobes), 5–6 frames, with **9 motion-blur subframes**. Ordinary shots use 5.
- **9:16 framing:**
  - The hero's face sits at **y ≈ 35–45 %** from the top. The **caption zone 66–74 % must be clear of faces.**
  - In practice: put `lookAt` y 0.2–0.4 m **below** the head so the face rides high, then check with `still.mjs`.
  - Leave 6–10 % headroom. Stagger three-shots in depth.
- `revealPullback` and dissolves must **not start inside a face**. Start at least about 0.9 m back, or the dissolve shows a giant ghost head.

### 7.2 Shot mix
- About 35 % medium and medium-close.
- 20 % wides and establishing shots.
- 20 % insert, macro or graphic-in-world.
- 10 % POV.
- 15 % big reveal moves.

### 7.3 Rhythm and transitions
- **Average shot 1.6–2.2 s, every shot 1.2–3.5 s.** Check this after timing. If a word-timed start makes a shot too short, move the next shot's start word.
- Cut on the word.
- **Transitions** (`transitionIn`):

  | Transition | Use |
  |---|---|
  | `cut` | about 70 % of all transitions |
  | `dissolve {frames: 8–12}` | time jumps and "you see…" pivots |
  | `screenReveal` | `screens: {name: {shot}}` |
  | `throughWindow` | camera moves through an opening into the next set |
  | `followObject` | the camera rides along an object |
  | `whipPan` | the authoring script sets `whipOut`/`whipIn` on the neighbouring cameras |
  | `flashCut {color}` | 2 frames, for impacts and alarms |
  | `wipeByForeground {color, frames}` | a foreground object sweeps the lens |

- The shot *revealed* by a wipe or dissolve must be lit from its first frame.

---

## 8. Captions (exact)
- One word at a time, from the word timestamps. Groups of 2–3 words only when speech is very fast.
- **Font:** Poppins ExtraBold 800, loaded locally from `fonts/`. **74 px**, `#ffffff`.
- **Stroke:** 9 px black with round join, plus a soft shadow (0, 4, blur 6, 45 %). No box. Keep spoken casing and punctuation.
- **Position:** centred, vertical centre at **70 %** (y ≈ 1344).
- **Animation:** pop 0.6 → 1.08 → 1.0 over 4 frames, `easeOutBack`. No fade; each word replaces the last instantly.
- **Emphasis:** `emphasis: [wordIndex…]` turns a word **yellow `#ffd84a` at 1.15×**, at most **3 per film**.
- Captions render in an orthographic overlay **after** post-processing.

---

## 9. From idea to script

### 9.1 Formula
"absurd rule → broken → weird consequence → you see… → clever real explanation → button".
- Third-person, present tense, dry, with 1–3 deadpan quoted lines.
- **145–170 words for 52–62 s** (about 2.7 words/s).

| Beat | Time | Purpose |
|---|---|---|
| 1. HOOK | 0–4 s (8 s at most) | A paradox; the most visual moment shown immediately (**within 1.5 s**). Ends on a question ("But why?"). |
| 2. RULE / SETUP | 4–10 s | The world, the authority, the stakes. The rule of three works well. |
| 3. SKEPTIC | 10–15 s | A quoted line that dismisses the rule. |
| 4. ACTION | 15–20 s | Someone breaks it anyway. |
| 5. CONSEQUENCE + ESCALATION | 20–30 s | A strange visual result, authority arrives, a twist. |
| 6. PIVOT | ~30 s | "You see,…" |
| 7. MECHANISM | 30–50 s | The real logic; **each clause = one visual**. |
| 8. BUTTON | 50–60 s | Ties back to the hook. The last line rhymes with the first. End on a wide, moving shot. |

**Writing rules:**
- Every sentence names something you can see.
- Sentences of 6–14 words, with contractions.
- The most visual noun goes last.
- The hook's question is answered by the button.
- Facts must be checkable; write the source in SCRIPT.md. Frame fiction as a story.

**Script → shots:** split the narration into clauses, one shot per clause. For each clause choose shot size, set, cast, pose and face, move, lighting, transition and SFX.

### 9.2 Worked example (first film, `films/ashtray`)
*"Why Airplane Bathrooms Still Have Ashtrays"*: 170 words, 59.9 s of VO, 61.0 s of film, 35 shots, average shot 1.74 s. The fact basis is 14 CFR 25.853(g). Hook: smoking has been banned for decades, yet every airplane bathroom needs an ashtray. Button: "That ashtray isn't for people who follow the rules. It's for the one who won't." Use it as the template for SCRIPT.md, script.json, film.json and `author.py`.

### 9.3 `script.json`
```json
{
  "voice": "am_michael", "speed": 1.1,
  "lines": [
    {"beat": "HOOK", "text": "Smoking on planes has been banned for decades.", "pause": 0.15},
    {"beat": "SKEPTIC", "text": "An ashtray? Who's gonna use that?", "speaker": "rookie", "voice": "af_heart", "pause": 0.3}
  ]
}
```
`tools/tts.py` (local Kokoro ONNX in `tts_models/`) writes `audio/vo.wav` and `audio/timing.json` (`words[{w,t0,t1}]` plus visemes). `pause` is the silence after a line, in seconds. Lines can override `voice` and `speed`, and `speaker` drives lip-flap for that cast member.

### 9.4 `film.json` schema (as implemented)
```json
{
  "slug": "ashtray", "title": "…", "fps": 30, "width": 1080, "height": 1920,
  "timing": "audio/timing.json", "duration": 61.0,
  "emphasis": [17, 91, 169],
  "stamp": {"target": [-1.16, 1.0, 1.35], "frames": 14},
  "cast": {
    "rookie": {"color": "#2fb5a6", "body": "bean", "hair": "bob:#6b3a22", "hat": "pillbox",
               "extras": ["nametag:ROOKIE", "wings", "scarf"]}
  },
  "shots": [
    {
      "id": "s14-detector", "at": "w:63", "beat": "CONSEQUENCE",
      "set": "lavatory", "setOpts": {"night": true}, "lighting": "lav-night",
      "transitionIn": {"type": "flashCut", "color": "#ff3a2a"},
      "camera": {"from": [0.12, 1.45, 0.65], "to": [0.1, 1.44, 0.55], "lookAt": [0.04, 2.05, -0.1], "lens": 40, "handheld": 0.4},
      "actors": [{"id": "smoker", "pos": [-0.15, 0, 0.1],
                  "poses": [{"at": -99, "pose": "hold-up"}, {"at": "w:66", "pose": "alarmed", "impact": true}],
                  "faces": [{"at": 0, "face": "sly", "mouth": "smirk"}, {"at": "w:66", "face": "panic", "mouth": "open-shout", "extras": ["sweat-drop"]}],
                  "hold": {"hand": "R", "prop": "cigarette"}}],
      "setState": {"led": [{"at": 0, "v": 0}, {"at": "w:66", "v": 1, "ease": "step"}]},
      "fx": [{"type": "alarm", "pos": [0, 2.0, -0.1], "start": "w:66", "intensity": 8, "pulse": 3}],
      "overlayColor": "#ff2a2a", "overlay": [{"at": "w:66", "v": 0.35, "dur": 0.07}, {"at": "w:66+0.5", "v": 0.1}],
      "look": {"exposure": 1.3, "bloom": {"strength": 0.35}, "grade": {"vignette": 0.5}},
      "dof": {"focus": 0.36, "aperture": 0.015, "maxblur": 0.014},
      "sfx": [{"at": "w:66", "name": "alarm"}]
    }
  ]
}
```
- **Time values:** seconds from the shot start, or `"w:N"`, `"w:N+0.2"`, `"e:N"` (end of word N). A shot ends where the next one starts.
- **Positions:** `[x,y,z]`, `"anchor:NAME[:dx:dy:dz]"` or `"actor:ID:handR|handL|head|tip"`.
- **Actors:** `pos` or `path[{at,pos}]`, `poses[]`, `faces[]`, `hold`/`holds`, `talk`.
- **FX types:** `dust smoke(style puff|wisp) fire sparkle alarm paperExplode impact glow cigarette leaves money ice debris`.
- **Per-shot extras:** `charLight {tint}`, `keyScale [{at,v}]`, `screens`.

---

## 10. Sound (`tools/mix.py`)
- **VO:** dry and close-mic, with word timestamps from TTS. They drive captions, cuts and lip-flap.
- **SFX on every visual event.** The procedural library: `whoosh whoosh-soft whoosh-short pop thud hit alarm-hit alarm knock door flap rustle paper spark fire sizzle ding shimmer glint lighter steps tiptoe snore stamp`.
  - Transitions and moves add whooshes and hits automatically.
  - Add story SFX per shot with `sfx: [{at, name}]`. Add new sounds to `make_sfx()`.
- **Music:** a pizzicato underscore at **−28 LUFS**, ducked **4 dB** under words, with sections that follow the beats and swells on the reveal and the button. A final chord lands on the stamp: `stamp_t = last word t1 + (6 + stamp.frames)/30`. Leave about 1 s after it in `duration` so the chord rings out.
- Room-tone beds per set.
- **Master:**
  - VO peaks **−3 dBFS**: an iterative VO peak limiter runs before the bus.
  - Integrated **−14 LUFS**.
  - Bus limiter at −1 dBFS.
  - `<out>_report.json` records the numbers.
- Use `uniform_filter1d` for smoothing, never `np.convolve` with long kernels (it hangs).

---

## 11. FX library
All FX are procedural, instanced and seeded:
- dust motes
- debris (outlined)
- cracks
- money bills
- sparkles and glints (4-point stars)
- ice crystals
- smoke puffs (cartoon outline) and wisps
- fire with embers and a light
- glow (point light plus sprite)
- alarm (rotating red light with sweep)
- impact star lines
- paper explode
- 3D cigarette that follows path keys, with a glowing tip
- leaves
- sweat drop
- screen UI

---

## 12. 1-of-1 rules
1. **An original cast only**, with our own names, silhouettes, colours and props.
2. **House touches in every film:**
   - a highlight **spark** on dot hands;
   - an **ink boil** on hero props;
   - an **end stamp**: after the last word the frame holds 6 frames, then an ink-circle iris closes to black **around the hero object** (`stamp.target`, projected through the camera every frame).
3. All sets, signage, logos and UIs are invented. No real brands; make up airline names such as "SKYLARK AIR".
4. New stories only.

---

## 13. Common mistakes
- ❌ 3D cylinder stickmen; characters that ignore the light or go black; characters with no cast shadow.
- ❌ A static camera; any shot over 3.5 s or under 1.2 s.
- ❌ Linear or mushy tweens; frozen expressions.
- ❌ Empty or flat-coloured rooms; outlining the background architecture.
- ❌ 2D overlay graphics; captions in boxes, as full sentences, or under post.
- ❌ Neon mush:
  - bloom threshold below 2.0;
  - alarm intensity above about 10;
  - an overlay above about 0.45;
  - a big glow sprite next to a macro lens.
- ❌ `Math.random()` or wall-clock time anywhere. Check what three.js passes do internally too (SSAO).
- ❌ Downloaded assets of any kind, or a CDN at run time.
- ❌ A shot that opens black: unlit set, closed door, camera inside geometry, FX that start late (`start: 0.15`). Light it from frame 0.
- ❌ A dark wipe band, or a dissolve or pullback that starts inside a face.
- ❌ Mirrored or clipped sign text. Livery on the far side of a fuselage needs `ctx.scale(-1,-1)` after the rotation. Use `fillText(maxWidth)`.
- ❌ A caption over a face, which is common in the final medium shot. Aim the camera lower.

---

## 14. Build order, QA and fixing

### 14.1 Building a new engine feature
Work in this order and verify each step with stills:
1. skeleton and determinism;
2. characters (a turnaround sheet: every face × pose);
3. painted materials and sets (stills from 4 angles, 25+ props);
4. lighting presets (one still per preset next to the matching reference);
5. moves and transitions (a 20 s reel);
6. captions, VO and SFX;
7. the full film.

### 14.2 QA pass (each film)
Export the contact sheet (`tools/contact_sheet.sh`: one frame per 0.5 s with a timestamp, 10 across) and check each frame against this list:
- [ ] new shot every 1.2–3.5 s, average 1.6–2.2 s; the camera moves in every frame
- [ ] faces readable at 25 % zoom, at 35–45 % height, never under a caption
- [ ] expression changes on key words
- [ ] every character has a shadow and matches the scene light
- [ ] the hook visual appears within the first 1.5 s
- [ ] the mechanism has one distinct visual per clause
- [ ] the button ties back to the hook; the final shot is wide and moving
- [ ] captions: one word, ±1 frame, 70 % height, white with black stroke; at most 3 yellow
- [ ] no black frames, no white blowouts, no popping, z-fighting or shadow acne
- [ ] the iris closes on the hero object (check frames in the last 0.5 s)

Scripted checks to run as well:
```bash
ffprobe -v error -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,sample_rate,bit_rate -show_entries format=duration -of compact out/final.mp4
```
```bash
ffmpeg -i out/final.mp4 -vf "blackdetect=d=0.03:pix_th=0.05" -an -f null - 2>&1 | grep black_start
```
The only allowed black is the end-stamp iris. Also read `out/mix_report.json` (−14 LUFS, VO −3 dBFS, music −28 LUFS) and check the build log's determinism line, which must say `IDENTICAL`.

Contact-sheet thumbnails exaggerate 1–2-frame flashes. Before calling a flash a blowout, look at the real frames with `still.mjs`, or with `ffmpeg -ss T … tile`.

### 14.3 Fast fix-and-splice (no full re-render)
1. Edit and regenerate film.json, then check the changed shots with `shotcheck.mjs` / `still.mjs`.
2. Find keyframes around the change:
   ```bash
   ffprobe -v error -select_streams v -show_entries frame=key_frame -of csv=p=0 out/video.mp4 | awk -F, '$1==1{print NR-1}'
   ```
3. Re-render only that stretch:
   ```bash
   node tools/export.mjs <slug> --workers 3 --from K1 --to K2 --out /tmp/p/mid.mp4
   ```
4. Split the old video at the same keyframes:
   ```bash
   ffmpeg -i out/video.mp4 -map 0:v -c copy -f segment -segment_frames K1,K2 -reset_timestamps 1 /tmp/p/seg%d.mp4
   ```
5. Join seg0 + mid + seg2 with the concat demuxer (`-c copy`). Verify the frame count, and that untouched frames are bit-identical (compare `framemd5` outside K1–K2).
6. Copy the new `film_meta.json` (SFX times may have moved), then re-run:
   ```bash
   python3 -I tools/mix.py films/<slug> out/film_meta.json out/mix.wav
   ```
   Then mux and rebuild the contact sheet, using the last three lines of `tools/build.sh`.

### 14.4 Report
Say what was checked and what passed, what failed and was fixed, and **what was not done**. Never claim a check that wasn't run.

---

## 15. Deliverables per film
- `out/final.mp4`: H.264 High, yuv420p, CRF 16, 30 fps, 1080×1920, AAC 192k / 48 kHz, 50–62 s.
- `out/contact_sheet.jpg`.
- `films/<slug>/SCRIPT.md`: script with timings, beat table, shot list, fact basis.
- `films/<slug>/script.json` and `films/<slug>/film.json`, plus `author.py` if you used one.
- The QA report (§14.4).

After the first film, each new one-line idea should need only a new script and film.json. Add engine features only when a story needs a set, pose, prop or FX that doesn't exist yet, and list any you add in the report.
