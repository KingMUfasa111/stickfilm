# Stick Film Engine

Flat ink stickmen in a painted 3D world. This is a deterministic, code-only three.js engine. It renders vertical 1080×1920, 30 fps story shorts from two files per film: `script.json`, which is the voiceover, and `film.json`, which holds the shots.

## Setup

```bash
npm install                          # three.js + Poppins (already vendored in vendor/ and fonts/)
pip install -r requirements.txt      # TTS + mixer
tools/get_models.sh                  # downloads Kokoro (~350 MB) into tts_models/ and patches it for word timings
```

Needs ffmpeg, Node 18+ and Playwright's Chromium (`tools/browser.mjs` looks for a global Playwright; `npm i playwright && npx playwright install chromium` works too).

The Claude skill for making films lives in `.claude/skills/stickfilm/SKILL.md`.

## Making a film

```
films/<slug>/script.json   # lines with beats (+ optional speaker/voice per line)
films/<slug>/film.json     # cast + shots, timed to words ("w:17" = start of word 17)
```

```bash
python3 -I tools/tts.py films/<slug>          # Kokoro TTS → audio/vo.wav + audio/timing.json (words, visemes)
tools/build.sh <slug> 3                       # frames → H.264, soundtrack, out/final.mp4, out/contact_sheet.jpg
node tools/serve.mjs 8080                     # preview: http://127.0.0.1:8080/preview.html?film=<slug>
node tools/shotcheck.mjs <slug> sheet.png     # middle frame of every shot, tiled (fast layout check)
```

The preview page has a scrubber, a frame counter, a shot-name overlay toggle and audio playback. It plays `audio/mix.wav`, or `vo.wav` when there is no mix yet.

## Layout

| Path | What |
|---|---|
| `engine/main.js` | boot: fonts, film.json (+ timing.json), `window.__film` API (`renderFrame(i)`, `frameCount`, `sfx()`, `shots()`) |
| `engine/timeline.js` | `Film`: resolves word-timed shots, renders a frame (sets, actors, FX, camera, post, transitions, captions, end stamp) |
| `engine/characters/` | `Character` (flat vector meshes on a cylindrical billboard, screen-constant ink), `poses.js`, `faces.js`, `rig.js` |
| `engine/sets/` | `cabin`, `lavatory` (with `cutaway`), `sky` (airliner exterior), `studio`; shared prop helpers in `common.js` |
| `engine/materials/painted.js` | Canvas2D painted textures and inverted-hull ink outlines with the 3-frame ink boil |
| `engine/lighting.js` | lighting presets (the 9 from the spec plus cabin-day/night, lav-fluoro/night, alarm-red, studio-grey) |
| `engine/post.js` | Render → SSAO → Bloom → DOF → tone map (ACES for the world; characters bypass it) → grade/vignette/grain → FXAA |
| `engine/camera.js`, `transitions.js`, `captions.js`, `fx/particles.js` | moves, transitions + iris stamp, one-word captions, seeded FX |
| `tools/` | `tts.py`, `export.mjs` (parallel headless Chromium → ffmpeg), `mix.py` (SFX/score/loudness), `build.sh`, `contact_sheet.sh` |

## film.json essentials

- `timing: "audio/timing.json"`, `duration`, `emphasis: [wordIndex…]` (≤3, rendered yellow at 1.15×), `stamp: {target: [x,y,z]}`.
- `cast`: `{id: {color, body, hair: "style:#hex", hat, hatOpts, extras: [...], faceExtras: [...]}}`.
- `shots[]`: `{id, at: "w:N", set, setOpts, lighting, camera, actors, fx, setState, sfx, transitionIn, dof, look, charLight, keyScale, overlay}`.
  Any time value inside a shot can be a number (seconds from the shot start) or `"w:N"`, `"w:N+0.2"` or `"e:N"` (the end of word N).
- `camera`: `from/to`, `lookAt/lookAtTo`, `lens/lensTo` (mm), `move` (pushIn, pullOut, revealPullback, arcLeft, arcRight), `snap {at, factor}`, `handheld` (degrees), `track` (actor id).
- `actors[]`: `{id, cast?, pos | path[{at,pos}], poses[{at,pose,side,pop,impact}], faces[{at,face,mouth,look,extras}], hold(s){hand,prop}, talk: speaker}`.
- `fx[]`: `dust, smoke(puff|wisp), fire, sparkle, alarm, paperExplode, impact, glow, cigarette, leaves/money/ice, debris`. Positions can be `[x,y,z]`, `"anchor:NAME[:dx:dy:dz]"` or `"actor:ID:handR|handL|head|tip"`.
- `transitionIn`: `cut`, `dissolve`, `flashCut {color}`, `wipeByForeground`, `throughWindow`, `whipPan`. `screenReveal` works through `screens: {name: {shot}}`.

## Notes

- Fully offline. three.js r170 is vendored in `vendor/`, Poppins is in `fonts/`, and the Kokoro ONNX model is in `tts_models/`.
- Determinism: frames are pure functions of the frame index, with seeded RNGs only. `export.mjs --check` renders one frame three ways (directly, after other frames, and in a fresh browser) and compares hashes.
- Export uses the machine's pre-installed Playwright Chromium (SwiftShader WebGL) in place of Puppeteer.
