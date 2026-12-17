#!/usr/bin/env bash
# Full pipeline for one film: VO + timings → frames → soundtrack → final MP4 + contact sheet.
#   tools/build.sh <film-slug> [workers]
set -euo pipefail
FILM=${1:?film slug}; WORKERS=${2:-3}
cd "$(dirname "$0")/.."
OUT=out; mkdir -p "$OUT"   # spec deliverables: out/final.mp4, out/contact_sheet.jpg
[ -f films/$FILM/audio/timing.json ] || python3 -I tools/tts.py films/$FILM          # Kokoro VO + word/viseme timings
node tools/export.mjs "$FILM" --workers "$WORKERS" --out "$OUT/video.mp4" --check      # deterministic frames → H.264
python3 -I tools/mix.py films/$FILM "$OUT/film_meta.json" "$OUT/mix.wav"               # VO + SFX + beds + underscore
cp "$OUT/mix.wav" films/$FILM/audio/mix.wav                                            # preview.html plays this
ffmpeg -loglevel error -y -i "$OUT/video.mp4" -i "$OUT/mix.wav" -map 0:v -map 1:a -c:v copy \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest "$OUT/final.mp4"
tools/contact_sheet.sh "$OUT/final.mp4" "$OUT/contact_sheet.jpg"
echo "done: $OUT/final.mp4  $OUT/contact_sheet.jpg"
