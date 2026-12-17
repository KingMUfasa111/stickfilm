"""Soundtrack: VO + procedural SFX on every event + room-tone beds + quiet pizzicato underscore.

  python3 -I tools/mix.py films/<film> out/film_meta.json out/mix.wav

All sounds are synthesized here (seeded numpy), nothing downloaded. Targets from the spec:
underscore -28 LUFS ducked 4 dB under the voice, VO peaks -3 dBFS, final -14 LUFS integrated.
"""
import json, sys, os
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from scipy.signal import resample_poly, butter, sosfilt

SR = 48000
film_dir, meta_path, out_path = sys.argv[1:4]
meta = json.load(open(meta_path))
timing = json.load(open(os.path.join(film_dir, 'audio/timing.json')))
DUR = meta['duration']
N = int(round(DUR * SR))
rng = np.random.default_rng(1729)
meter = pyln.Meter(SR)

def t_(d): return np.arange(int(d * SR)) / SR
def env_ad(n, a=0.005, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype='band', fs=SR, output='sos'), x)
def lp(x, f, order=2): return sosfilt(butter(order, f, btype='low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, btype='high', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def norm(x, peak_db):
    m = np.max(np.abs(x)) + 1e-9
    return x / m * 10 ** (peak_db / 20)
def place(buf, x, t):
    i = int(round(t * SR)); j = min(len(buf), i + len(x))
    if i < len(buf) and j > max(i, 0): buf[max(i, 0):j] += x[max(0, -i):j - i]

# ---------------- SFX library ----------------
def whoosh(d=0.38, f0=300, f1=2400, bands=8):
    """Air whoosh: noise in log-spaced bands whose envelopes peak one after another (a pitch sweep)."""
    x = noise(d); n = len(x); u = np.linspace(0, 1, n); out = np.zeros(n)
    for b in range(bands):
        f = f0 * (f1 / f0) ** (b / (bands - 1)); c = (b + 0.5) / bands
        out += bp(x, f * 0.75, min(f * 1.3, SR / 2 - 100)) * np.exp(-((u - c) / 0.22) ** 2)
    return out * np.sin(np.pi * u) ** 1.2
def sine_sweep(d, f0, f1, decay):
    t = t_(d); ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / d)) / SR; return np.sin(ph) * np.exp(-t / decay)
def bell(f, d=0.8, decay=0.25):
    t = t_(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / (decay / m ** 0.5)) for m, a in [(1, 1), (2.76, 0.4), (5.4, 0.2)]) * np.minimum(1, t / 0.002)
def knock1():
    t = t_(0.18); return (lp(noise(0.18), 900) * np.exp(-t / 0.012) * 0.6 + np.sin(2 * np.pi * 170 * t) * np.exp(-t / 0.05)) * np.minimum(1, t / 0.001)
def crackle(d, rate=60, lo=2000, hi=9000):
    x = np.zeros(int(d * SR)); k = int(d * rate)
    for _ in range(k):
        i = rng.integers(0, len(x) - 800); g = rng.uniform(0.2, 1)
        x[i:i + 600] += noise(600 / SR) * np.exp(-np.arange(600) / rng.uniform(40, 160)) * g
    return bp(x, lo, hi)
def footstep():
    t = t_(0.12); return lp(noise(0.12), 400) * np.exp(-t / 0.025)

def make_sfx(name):
    t = None
    if name == 'whoosh': return norm(whoosh(0.4, 250, 3000), -9)
    if name == 'whoosh-soft': return norm(whoosh(0.65, 180, 1400), -15)
    if name == 'whoosh-short': return norm(whoosh(0.2, 600, 4000), -13)
    if name == 'pop':
        x = sine_sweep(0.09, 500, 1300, 0.03) + 0.3 * hp(noise(0.09), 3000) * env_ad(int(0.09 * SR), 0.001, 0.006); return norm(x, -12)
    if name == 'thud':
        x = sine_sweep(0.22, 110, 45, 0.07) + 0.4 * lp(noise(0.22), 300) * env_ad(int(0.22 * SR), 0.001, 0.02); return norm(x, -9)
    if name in ('hit', 'alarm-hit'):
        x = sine_sweep(0.35, 140, 50, 0.1) + 0.5 * bp(noise(0.35), 300, 5000) * env_ad(int(0.35 * SR), 0.001, 0.04)
        if name == 'alarm-hit': tt = t_(0.35); x = x + 0.5 * np.tanh(4 * np.sin(2 * np.pi * 880 * tt)) * np.exp(-tt / 0.12)
        return norm(x, -7)
    if name == 'alarm':
        d = 1.7; tt = t_(d); gate = ((tt % 0.36) < 0.22).astype(float); gate = lp(gate, 200)
        x = np.tanh(3 * np.sin(2 * np.pi * 3100 * tt)) * gate; return norm(lp(x, 6000), -13)
    if name == 'knock':
        x = np.zeros(int(0.45 * SR)); place(x, knock1(), 0); place(x, knock1() * 0.85, 0.16); return norm(x, -6)
    if name == 'door':
        d = 0.6; tt = t_(d); click = hp(noise(0.03), 2000) * env_ad(int(0.03 * SR), 0.0005, 0.005)
        creak = np.sin(2 * np.pi * (140 + 40 * np.sin(2 * np.pi * 7 * tt)) * tt + 3 * np.sin(2 * np.pi * 23 * tt)) * np.sin(np.pi * tt / d) * 0.5
        x = bp(creak, 200, 2500); place(x, click * 2, 0); return norm(x, -12)
    if name == 'flap':
        tt = t_(0.35); x = hp(noise(0.35), 1500) * np.exp(-tt / 0.01) + 0.6 * np.sin(2 * np.pi * 1250 * tt) * np.exp(-tt / 0.08) + 0.4 * np.sin(2 * np.pi * 1870 * tt) * np.exp(-tt / 0.06)
        return norm(x, -10)
    if name == 'rustle': return norm(crackle(0.45, 90, 1500, 8000) * np.sin(np.pi * np.linspace(0, 1, int(0.45 * SR))), -14)
    if name == 'paper': return norm(crackle(0.8, 140, 1200, 9000) * np.sin(np.pi * np.linspace(0, 1, int(0.8 * SR))) ** 0.5, -11)
    if name == 'spark': return norm(crackle(0.3, 120, 3000, 12000), -12)
    if name == 'fire':
        d = 1.5; tt = t_(d); body = lp(noise(d), 500) * np.minimum(1, tt / 0.25) * np.exp(-np.maximum(0, tt - 0.4) / 0.8)
        return norm(body + 0.5 * crackle(d, 50, 1500, 7000), -9)
    if name == 'sizzle':
        d = 1.6; tt = t_(d); return norm(hp(noise(d), 5000) * np.exp(-tt / 0.5) * np.minimum(1, tt / 0.05), -22)
    if name == 'ding':
        x = np.zeros(int(1.6 * SR)); place(x, bell(1318.5, 1.2, 0.5), 0); place(x, bell(987.8, 1.2, 0.5), 0.32); return norm(x, -12)
    if name == 'shimmer':
        x = np.zeros(int(0.9 * SR))
        for k, f in enumerate([1046.5, 1318.5, 1568, 2093]): place(x, bell(f, 0.6, 0.18), k * 0.06)
        return norm(x, -20)
    if name == 'glint': return norm(bell(2637, 0.6, 0.12) + 0.5 * bell(3951, 0.6, 0.08), -17)
    if name == 'lighter':
        x = np.zeros(int(0.5 * SR)); place(x, hp(noise(0.04), 3000) * env_ad(int(0.04 * SR), 0.0005, 0.008), 0)
        tt = t_(0.4); place(x, bp(noise(0.4), 400, 2500) * np.sin(np.pi * tt / 0.4) * 0.35, 0.05); return norm(x, -11)
    if name == 'steps':
        x = np.zeros(int(1.9 * SR))
        for k in range(5): place(x, footstep() * (0.8 + 0.2 * (k % 2)), k * 0.38)
        return norm(x, -18)
    if name == 'tiptoe':
        x = np.zeros(int(1.6 * SR))
        for k in range(4): place(x, pizz(784 if k % 2 else 659, 0.25) * 0.6, k * 0.36); place(x, hp(footstep(), 1200) * 0.4, k * 0.36)
        return norm(x, -18)
    if name == 'snore':
        d = 1.3; tt = t_(d); x = lp(noise(d), 350) * (0.5 + 0.5 * np.sin(2 * np.pi * 38 * tt)) * np.sin(np.pi * tt / d) ** 2; return norm(x, -20)
    if name == 'stamp':
        x = sine_sweep(0.4, 90, 40, 0.12) + 0.6 * lp(noise(0.4), 1500) * env_ad(int(0.4 * SR), 0.001, 0.015); return norm(x, -6)
    print('  (no synth for sfx', name, '- using pop)'); return make_sfx('pop')

# ---------------- pizzicato underscore ----------------
def pizz(f, d=0.45, bright=1.0):
    t = t_(d); x = np.zeros_like(t)
    for m in range(1, 9):
        if f * m > 9000: break
        x += (1 / m ** 1.3) * np.sin(2 * np.pi * f * m * t + m) * np.exp(-t / (0.32 / m ** (0.6 * bright)))
    x += 0.15 * lp(noise(d), f * 3) * np.exp(-t / 0.004)
    return x * np.minimum(1, t / 0.0015)
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(name):  # 'C4'
    n, o = name[:-1], int(name[-1]); return 440 * 2 ** ((NOTE[n] + 12 * (o + 1) - 69) / 12)
CHORD = {'C': ['C3', 'E3', 'G3', 'C4'], 'Am': ['A2', 'E3', 'A3', 'C4'], 'F': ['F2', 'C3', 'F3', 'A3'], 'G': ['G2', 'D3', 'G3', 'B3'],
         'E7': ['E2', 'B2', 'D3', 'G#3'], 'Dm': ['D2', 'A2', 'D3', 'F3'], 'Bb': ['A#1', 'F2', 'A#2', 'D3'], 'A': ['A1', 'E2', 'A2', 'C#3']}
BPM = 112; BEAT = 60 / BPM
words = timing['words']
def wt(i): return words[i]['t0']
stamp_t = words[-1]['t1'] + (6 + 14) / 30   # last word holds 6 frames, iris closes over 14: the stamp lands as it shuts
SECTIONS = [  # (start, end, style, chords, level)
    (0.0, wt(51), 'bounce', ['C', 'Am', 'F', 'G'], 1.0),
    (wt(51), wt(63), 'tiptoe', ['Am', 'E7'], 0.8),
    (wt(63), wt(85), 'tense', ['Am', 'E7', 'Am', 'E7'], 1.05),
    (wt(85), wt(92), 'bounce', ['F', 'C'], 0.85),
    (wt(92), wt(101), 'swell', ['Dm', 'A'], 1.0),
    (wt(101), wt(144), 'ostinato', ['Dm', 'Bb', 'Dm', 'A'], 1.0),
    (wt(144), wt(155), 'bounce', ['F', 'C', 'G', 'C'], 0.95),
    (wt(155), stamp_t, 'bounce', ['C', 'G', 'Am', 'F'], 1.1),
]
def score():
    m = np.zeros(N + SR)
    for s0, s1, style, chords, lvl in SECTIONS:
        t = s0; k = 0
        while t < s1 - 0.05:
            ch = CHORD[chords[(k // 8) % len(chords)]]; step = k % 8; amp = lvl
            if style == 'bounce':
                if step in (0, 4): place(m, pizz(hz(ch[0]), 0.6) * 0.9 * amp, t)
                if step in (2, 6): [place(m, pizz(hz(n), 0.35, 1.3) * 0.32 * amp, t + 0.006 * j) for j, n in enumerate(ch[1:])]
                if step == 7: place(m, pizz(hz(ch[3]) * 2, 0.25, 1.4) * 0.25 * amp, t)
            elif style == 'tiptoe':
                seq = [ch[3], None, ch[2], None, ch[1], None, ch[2], ch[0]]
                if seq[step]: place(m, pizz(hz(seq[step]) * 2, 0.22, 1.5) * 0.45 * amp, t)
                if step == 0: place(m, pizz(hz(ch[0]), 0.5) * 0.7 * amp, t)
            elif style == 'tense':
                place(m, pizz(hz(ch[1]) * 2, 0.18, 1.6) * (0.35 if step % 2 else 0.5) * amp, t)
                if step in (0, 3, 6): place(m, pizz(hz(ch[0]), 0.4) * 0.8 * amp, t)
            elif style == 'swell':
                g = 0.25 + 0.9 * (t - s0) / max(0.1, s1 - s0)
                place(m, pizz(hz(ch[step % 4]) * (2 if step >= 4 else 1), 0.4) * 0.5 * g * amp, t)
            elif style == 'ostinato':
                seq = [ch[0], ch[1], ch[2], ch[3], ch[2], ch[1], ch[2], ch[3]]
                place(m, pizz(hz(seq[step]) * 2, 0.24, 1.3) * 0.4 * amp, t)
                if step in (0, 4): place(m, pizz(hz(ch[0]) / 2 if hz(ch[0]) > 70 else hz(ch[0]), 0.7) * 0.9 * amp, t)
            t += BEAT / 2; k += 1
    # button resolve: final C chord exactly on the stamp
    for j, n in enumerate(['C2', 'G2', 'C3', 'E3', 'G3', 'C4']): place(m, pizz(hz(n), 1.6, 0.8) * 0.55, stamp_t + j * 0.012)
    return m[:N]

# ---------------- room tone beds ----------------
def beds():
    b = np.zeros(N); fade = int(0.05 * SR)
    base = {'sky': lp(noise(DUR + 1), 700) * 0.9 + hp(lp(noise(DUR + 1), 3000), 900) * 0.25,
            'cabin': lp(noise(DUR + 1), 220) * 1.0 + 0.05 * np.sin(2 * np.pi * 118 * np.arange(int((DUR + 1) * SR)) / SR),
            'lavatory': lp(noise(DUR + 1), 260) * 0.8 + bp(noise(DUR + 1), 900, 1800) * 0.12}
    lvl = {'sky': 0.06, 'cabin': 0.045, 'lavatory': 0.04}
    for s in meta['shots']:
        i, j = int(s['t0'] * SR), min(N, int(s['t1'] * SR) + fade)
        src = base.get(s['set'], base['cabin'])[i:j] * lvl.get(s['set'], 0.04)
        e = np.ones(j - i); e[:fade] = np.linspace(0, 1, fade); e[-fade:] = np.linspace(1, 0, fade)
        b[i:j] += src * e
    return b

# ---------------- VO ----------------
vo, vsr = sf.read(os.path.join(film_dir, 'audio/vo.wav'))
if vo.ndim > 1: vo = vo.mean(1)
vo = resample_poly(vo, SR, vsr)
vo = np.pad(vo, (0, max(0, N - len(vo))))[:N]
def compress(x, thr_db=-20, ratio=3.0, att=0.003, rel=0.08):
    a = np.exp(-1 / (att * SR)); r = np.exp(-1 / (rel * SR)); lvl = np.abs(x); envv = np.zeros_like(x); e = 0.0
    # block-wise envelope follower (fast enough in numpy via small blocks)
    blk = 64
    for k in range(0, len(x), blk):
        p = lvl[k:k + blk].max()
        e = p if p > e else e * (r ** blk)
        envv[k:k + blk] = e
    db = 20 * np.log10(envv + 1e-9); gr = np.minimum(0, (thr_db - db) * (1 - 1 / ratio))
    return x * 10 ** (gr / 20)
vo = compress(hp(vo, 70), -22, 3.0)
vo = norm(vo, -3.0)  # VO peaks at -3 dBFS

# duck envelope from word timings
duck = np.zeros(N)
for w in words: duck[int(max(0, w['t0'] - 0.05) * SR):int(min(DUR, w['t1'] + 0.12) * SR)] = 1
from scipy.ndimage import uniform_filter1d
duck = uniform_filter1d(duck, size=int(0.3 * SR)); duck = np.clip(duck * 1.6, 0, 1)  # 300 ms smoothing

music = score()
music *= 10 ** ((-28 - meter.integrated_loudness(music)) / 20)       # underscore at -28 LUFS
music_d = music * 10 ** (-4 * duck / 20)                              # duck 4 dB under the voice
music_d[int((stamp_t - 0.1) * SR):] = music[int((stamp_t - 0.1) * SR):]  # button swell is not ducked
bed = beds()
sfx = np.zeros(N); names = {}
events = meta['sfx'] + [{'t': stamp_t, 'name': 'stamp'}]
for e in events:
    if e['name'] not in names: names[e['name']] = make_sfx(e['name'])
    place(sfx, names[e['name']], e['t'])
print(f'{len(events)} sfx events, {len(names)} distinct sounds: {sorted(names)}')

from scipy.ndimage import maximum_filter1d
def limiter(x, ceil_db, look=0.005, release=0.06):
    ceil = 10 ** (ceil_db / 20); la = int(look * SR)
    need = maximum_filter1d(np.maximum(1, np.abs(x) / ceil), size=2 * la + 1)
    rel = np.exp(-1 / (release * SR)); gr = np.empty_like(need); cur = 1.0
    for i0 in range(0, len(need), 32):
        blk = need[i0:i0 + 32].max(); cur = blk if blk > cur else max(blk, cur * rel ** 32); gr[i0:i0 + 32] = cur
    return x / gr, gr
# VO peaks must sit at -3 dBFS in the final mix while the mix reaches -14 LUFS: limit the voice stem's
# peaks by however much the final gain would push them over, and iterate until both hold.
vo0 = vo.copy(); X = 0.0
for it in range(8):
    vo = vo0 if X <= 0 else limiter(vo0, -3.0 - X)[0] * 10 ** (X / 20)   # clip X dB of voice peaks, make up X dB
    mix = vo + music_d + bed + sfx
    g = 10 ** ((-14 - meter.integrated_loudness(mix)) / 20)
    vo_peak = 20 * np.log10(np.abs(vo).max() * g)
    if abs(vo_peak + 3.0) < 0.25: break
    X += vo_peak + 3.0
print(f'voice peak limiting: {X:.2f} dB')
mix = mix * g
mix, gr = limiter(mix, -1.0)   # bus ceiling -1 dBFS for SFX transients
sf.write(out_path, np.stack([mix, mix], 1).astype(np.float32), SR, subtype='PCM_24')
vo_final = vo * g / gr
report = {
    'final_LUFS': round(meter.integrated_loudness(mix), 2), 'final_peak_dBFS': round(20 * np.log10(np.abs(mix).max()), 2),
    'vo_peak_dBFS_in_mix': round(20 * np.log10(np.abs(vo_final).max()), 2), 'music_LUFS_before_duck': -28.0,
    'music_LUFS_after_duck': round(meter.integrated_loudness(music_d), 2), 'gain_to_target_dB': round(20 * np.log10(g), 2), 'duration_s': round(N / SR, 3),
}
print(json.dumps(report))
json.dump(report, open(os.path.splitext(out_path)[0] + '_report.json', 'w'), indent=1)
