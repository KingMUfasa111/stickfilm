#!/usr/bin/env bash
# Fetch the Kokoro TTS model (too big for git) and expose its duration predictor
# as an extra ONNX output, which tools/tts.py uses for exact word timings.
#   tools/get_models.sh
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p tts_models
REL=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -f tts_models/kokoro-v1.0.onnx ] || curl -L --fail -o tts_models/kokoro-v1.0.onnx $REL/kokoro-v1.0.onnx
[ -f tts_models/voices-v1.0.bin ]  || curl -L --fail -o tts_models/voices-v1.0.bin  $REL/voices-v1.0.bin
python3 - <<'PY'
import onnx
from onnx import helper, TensorProto
m = onnx.load('tts_models/kokoro-v1.0.onnx')
m.graph.output.append(helper.make_tensor_value_info('/encoder/Round_output_0', TensorProto.FLOAT, None))
onnx.save(m, 'tts_models/kokoro-dur.onnx')
print('wrote tts_models/kokoro-dur.onnx')
PY
