"""Generate the narration with local Kokoro TTS and exact word timestamps.

Usage: python3 -I tools/tts.py films/<slug>
Reads  films/<slug>/script.json
Writes films/<slug>/audio/vo.wav and films/<slug>/audio/timing.json

Word times come from the model's own per-phoneme durations (we expose the
duration predictor as an extra ONNX output), so captions, cuts and lip-flap
are locked to the real audio, not estimated.
"""
import json, re, sys, os
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
film_dir = os.path.abspath(sys.argv[1])
script = json.load(open(os.path.join(film_dir, 'script.json')))
k = Kokoro(os.path.join(ROOT, 'tts_models/kokoro-dur.onnx'), os.path.join(ROOT, 'tts_models/voices-v1.0.bin'))
SR = 24000
STRESS = set('ˈˌː')
PUNCT = set(' .,;:!?—…"\'()-')
VOWELS = set('aeiouæɑɐɒɔəɛɜɪʊʌɚɝyøœɯɤɨʉ')

def core(ph):
    return [c for c in ph if c not in STRESS and c not in PUNCT]

lead = 0.12
audio_parts = [np.zeros(int(lead * SR), np.float32)]
cursor = lead
words, lines, visemes = [], [], []
for li, line in enumerate(script['lines']):
    voice = line.get('voice', script['voice'])
    speed = line.get('speed', script.get('speed', 1.0))
    text = line['text']
    a, sr, tim = k.create_timed(text, voice, speed, trim=True, sentence_pause=0.0, clause_pause=0.06)
    assert sr == SR
    # spoken phonemes (exclude stress/punct/space) with times
    sp = [(t.phoneme, t.start, t.end) for t in tim if t.phoneme not in STRESS and t.phoneme not in PUNCT]
    # tokens as displayed (keep punctuation attached), expected phoneme counts per word
    toks = text.split()
    exp = []
    for w in toks:
        clean = re.sub(r"[^A-Za-z0-9'\-]", '', w)
        n = len(core(k.tokenizer.phonemize(clean, 'en-us'))) if clean else 1
        exp.append(max(1, n))
    tot = sum(exp); N = len(sp)
    acc = 0
    for wi, w in enumerate(toks):
        i0 = int(round(acc / tot * N)); acc += exp[wi]; i1 = int(round(acc / tot * N)) - 1
        i0 = min(max(i0, 0), N - 1); i1 = min(max(i1, i0), N - 1)
        t0 = cursor + sp[i0][1]; t1 = cursor + sp[i1][2]
        words.append({'w': w, 't0': round(t0, 3), 't1': round(t1, 3), 'line': li,
                      'speaker': line.get('speaker', 'narrator')})
    if line.get('speaker'):
        for p, s, e in sp:
            visemes.append({'t0': round(cursor + s, 3), 't1': round(cursor + e, 3),
                            'open': p in VOWELS, 'ph': p, 'speaker': line['speaker']})
    dur = len(a) / SR
    lines.append({'i': li, 'text': text, 'beat': line['beat'], 'speaker': line.get('speaker', 'narrator'),
                  't0': round(cursor, 3), 't1': round(cursor + dur, 3)})
    pause = line.get('pause', 0.15)
    audio_parts += [a.astype(np.float32), np.zeros(int(pause * SR), np.float32)]
    cursor += dur + pause

audio = np.concatenate(audio_parts)
peak = np.abs(audio).max()
audio = audio / peak * 10 ** (-3 / 20)  # VO peaks at -3 dBFS
os.makedirs(os.path.join(film_dir, 'audio'), exist_ok=True)
sf.write(os.path.join(film_dir, 'audio/vo.wav'), audio, SR)
json.dump({'duration': round(len(audio) / SR, 3), 'words': words, 'lines': lines, 'visemes': visemes},
          open(os.path.join(film_dir, 'audio/timing.json'), 'w'), indent=1)
print('duration', len(audio) / SR, 'words', len(words))
for l in lines:
    print(f"{l['t0']:6.2f}-{l['t1']:6.2f} {l['beat']:12s} {l['text']}")
