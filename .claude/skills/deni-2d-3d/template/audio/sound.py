#!/usr/bin/env python3
"""Korkyt short: original score (dombra ostinato + kyl-kobyz, synthesized) + SFX (synth nature + CC0 pack whooshes/impacts)
+ mix under the voice. Everything is timed to the picture (story.ts shots, words.json). Output: mix.wav 48 kHz stereo,
exact length 77.8667 s, stems/, cues.md.  Run: python -I sound.py   (needs numpy, ffmpeg)"""
import json, os, subprocess, numpy as np

SR = 48000
DUR = 2336 / 30
N = int(round(DUR * SR))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # project folder: voice/ and audio/ live next to each other
VOICE = os.path.join(ROOT, "voice", "voice.wav")
WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))
# optional CC0 sound pack: folders whoosh/, impact/, ... with wav/mp3 inside (Freesound/Openverse CC0). Without it: synthesized fallbacks.
PACK = os.environ.get("SFX_PACK", os.path.join(ROOT, "sfx"))
R = np.random.default_rng(1980)
t_ = lambda s: int(round(s * SR))
CUES = []

def cue(kind, t0, what): CUES.append((t0, kind, what))

# ---------------- helpers ----------------
def load(path, sr=SR):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "2", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
def put(buf, x, t0, g=1.0, pan=0.0):
    i = t_(t0)
    if x.ndim == 1: x = np.stack([x * np.sqrt(0.5 * (1 - pan)), x * np.sqrt(0.5 * (1 + pan))], 1) * np.sqrt(2)
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), N - i)
    if n > 0: buf[i:i + n] += g * x[:n]
def db(x): return 10 ** (x / 20)
def env(n, a, r, hold=None):
    e = np.ones(n); A = min(n, int(a * SR)); Rr = min(n - A, int(r * SR))
    if A: e[:A] = np.linspace(0, 1, A)
    if Rr: e[n - Rr:] *= np.linspace(1, 0, Rr) ** 2
    return e
def lp(x, fc):  # one-pole low-pass, fc may be array
    a = np.exp(-2 * np.pi * np.asarray(fc) / SR) * np.ones(len(x))
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a[i]) * x[i] + a[i] * s; y[i] = s
    return y
def lp_fast(x, fc):
    # cascaded FFT low-pass (static fc), cheap for long buffers
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X /= (1 + (f / fc) ** 4) ** 0.5
    return np.fft.irfft(X, len(x))
def bp_fast(x, f0, q):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (q * (f / f0 - f0 / np.maximum(f, 1))) ** 2) ** 0.5
    return np.fft.irfft(X, len(x))
def m2f(m): return 440 * 2 ** ((m - 69) / 12)
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
def nm(s):  # "D3" -> midi
    return 12 * (int(s[-1]) + 1) + NOTE[s[:-1]]

# ---------------- instruments ----------------
def dombra(f, dur, vel=1.0, bright=0.5):
    """Karplus-Strong plucked gut/nylon string with a small wooden body resonance"""
    n = int(dur * SR); p = max(2, int(SR / f)); buf = (R.random(p) * 2 - 1) * vel
    buf = lp(buf, 1500 + 4000 * bright)
    y = np.zeros(n); d = 0.996 - 0.002 * (f / 400)
    b = buf.copy(); j = 0
    for i in range(n):
        y[i] = b[j]; nj = (j + 1) % p; b[j] = d * 0.5 * (b[j] + b[nj]); j = nj
    body = bp_fast(y, 230, 3) * 0.35 + bp_fast(y, 480, 4) * 0.2
    return (y + body) * env(n, 0.002, min(0.25, dur * 0.5))
_dcache = {}
def dombra_c(f, dur, vel, bright):
    k = (round(f, 1), round(dur, 2), round(bright, 2))
    if k not in _dcache: _dcache[k] = dombra(f, dur, 1.0, bright)
    return _dcache[k] * vel
def kobyz(notes, vib=5.2, breath=0.12):
    """bowed horsehair kobyz: sawtooth-ish harmonic stack, slow bow swell, vibrato, rough bow noise, nasal formants.
    notes = [(t0, dur, midi, vel)] relative to the phrase start; returns mono"""
    end = max(a + d for a, d, *_ in notes) + 0.6; n = int(end * SR); y = np.zeros(n)
    tt = np.arange(n) / SR
    for a, d, m, v in notes:
        i0, nn = int(a * SR), int((d + 0.35) * SR); nn = min(nn, n - i0)
        tl = np.arange(nn) / SR; f = m2f(m) * (1 + 0.006 * np.sin(2 * np.pi * vib * tl) * np.clip(tl / 0.4, 0, 1))
        ph = 2 * np.pi * np.cumsum(f) / SR
        s = sum(np.sin(k * ph) / k ** 1.1 * (1 if k < 6 else 0.6) for k in range(1, 14))
        s += breath * (R.random(nn) * 2 - 1) * (0.6 + 0.4 * np.sin(ph))
        e = np.clip(tl / 0.12, 0, 1) * np.clip((d + 0.35 - tl) / 0.35, 0, 1) ** 1.5 * (0.85 + 0.15 * np.sin(2 * np.pi * 0.8 * tl))
        y[i0:i0 + nn] += v * s * e
    y = bp_fast(y, 900, 0.7) * 0.6 + bp_fast(y, 2600, 2.5) * 0.25 + lp_fast(y, 3500) * 0.35
    return y * 0.18
def drone(dur, midi=(38, 45), vel=1.0):
    n = int(dur * SR); tl = np.arange(n) / SR; y = np.zeros(n)
    for m in midi:
        f = m2f(m) * (1 + 0.002 * np.sin(2 * np.pi * 0.21 * tl + m))
        ph = 2 * np.pi * np.cumsum(f) / SR
        y += sum(np.sin(k * ph) / k ** 1.4 for k in range(1, 10))
    y += 0.1 * (R.random(n) * 2 - 1)
    return lp_fast(y, 1400) * vel * 0.08 * env(n, 1.2, 1.5)
def noise(n): return R.standard_normal(n)

# ---------------- score ----------------
MUS = np.zeros((N, 2))
SCALE = ["D3", "E3", "F3", "G3", "A3", "C4", "D4", "E4", "F4", "G4", "A4"]  # D dorian-ish
# kobyz theme (original): a falling küy phrase, D minor
THEME = [(0.0, 0.9, "A4", 0.9), (0.9, 0.45, "G4", 0.8), (1.35, 0.45, "F4", 0.8), (1.8, 1.2, "E4", 0.85), (3.0, 0.6, "D4", 0.8),
         (3.6, 0.6, "F4", 0.8), (4.2, 1.6, "D4", 0.9)]
THEME2 = [(0.0, 0.6, "D4", 0.8), (0.6, 0.6, "F4", 0.8), (1.2, 0.9, "A4", 0.9), (2.1, 0.45, "C5", 0.85), (2.55, 1.3, "A4", 0.9),
          (3.85, 0.6, "G4", 0.8), (4.45, 1.8, "A4", 0.9)]
def kphrase(notes, t0, g=1.0, pan=-0.15, k=1.0, tr=0):
    y = kobyz([(a * k, d * k, nm(m) + tr, v) for a, d, m, v in notes])
    put(MUS, y, t0, g, pan); cue("music", t0, "kobyz phrase")
def ostinato(t0, t1, bpm=132, g=1.0, gallop=False, chords=(("D3", "A3"), ("D3", "A3"), ("C3", "G3"), ("D3", "A3"))):
    """dombra two-string strum pattern: down-up 8ths (or a 6/8 gallop 'shabys'), root+fifth strings"""
    e8 = 60 / bpm / 2; t = t0; k = 0
    while t < t1:
        bar = int(k / 8) % len(chords); lo, hi = chords[bar]
        pat = [1, 0.45, 0.7, 0.45, 1, 0.45, 0.7, 0.5] if not gallop else [1, 0.5, 0.75, 1, 0.5, 0.75, 1, 0.5]
        v = pat[k % 8]
        for s, m in enumerate((lo, hi)):
            put(MUS, dombra_c(m2f(nm(m)), 0.5, 0.33 * v, 0.35 + 0.3 * v), t + s * 0.008, g, -0.25 + 0.5 * s)
        k += 1; t += e8 * (1 if not gallop else (0.66 if k % 3 else 1.68) / 1.0)
    cue("music", t0, f"dombra ostinato to {t1:.2f}")
def pluck(t0, m, v=0.6, g=1.0, pan=0.1): put(MUS, dombra_c(m2f(nm(m)), 1.2, v, 0.6), t0, g, pan)
def dro(t0, t1, midi=(38, 45), g=1.0):
    put(MUS, drone(t1 - t0, midi), t0, g); cue("music", t0, f"drone to {t1:.2f}")

# timeline (s)
kphrase(THEME, 0.05, 1.0)                               # hook: he plays on screen
dro(0.0, 3.2, (38, 45), 0.7)
ostinato(3.1, 9.3, 132, 0.8)                            # setting / carving
pluck(8.70, "D4", 0.8); pluck(8.70, "A3", 0.6)          # "Қорқыт" accent
dro(9.35, 12.2, (37, 44), 0.9)                          # dream: low, uneasy (C#/G#)
put(MUS, kobyz([(0, 1.3, nm("G#3"), 0.7), (1.3, 1.3, nm("A3"), 0.7)]), 10.7, 0.8)
ostinato(12.15, 24.4, 150, 0.85, gallop=True)            # the ride + the four graves
for tt in (17.70, 23.80): put(MUS, drone(1.4, (26, 38), 2.2), tt - 0.02, 1.0)   # "Қорқыттың": low thud chord
dro(24.4, 29.2, (38, 45, 50), 1.1)                      # the vast world
kphrase(THEME2, 25.0, 0.55, k=1.1)
dro(29.2, 37.2, (38, 45), 0.8); ostinato(32.6, 37.2, 120, 0.55)
kphrase(THEME, 37.25, 1.0); kphrase(THEME2, 41.5, 1.0); kphrase(THEME, 44.3, 0.9, k=1.25)   # he plays, day and night
dro(37.2, 47.44, (38, 45), 0.8)
# 47.44 "Үн тынады": everything stops
dro(48.1, 50.3, (37, 43), 0.9)
put(MUS, kobyz([(0, 2.0, nm("A#3"), 0.4)], vib=7, breath=0.3), 48.2, 0.7)
pluck(51.14, "D4", 0.7); pluck(51.62, "F4", 0.6); pluck(52.5, "A4", 0.6)   # "Luckily": bright
pluck(54.02, "D3", 0.8); pluck(54.82, "C#3", 0.7); pluck(55.76, "C3", 0.7) # "Unluckily": deadpan descent
dro(56.8, 73.4, (38, 45), 0.9)
kphrase(THEME, 57.3, 0.8, k=1.15); ostinato(60.4, 65.0, 120, 0.5); kphrase(THEME2, 63.0, 0.7)
kphrase(THEME, 68.9, 0.75, k=1.1)
dro(73.3, DUR, (38, 45, 50, 57), 1.0); kphrase(THEME2, 73.4, 0.85, k=1.05)
pluck(76.82, "D4", 0.9); pluck(76.84, "A3", 0.7)

# ---------------- SFX ----------------
SFX = np.zeros((N, 2))
def _synth_fx(cat):  # fallback when no CC0 pack is present: a filtered-noise whoosh / hit
    dur = 2.5 if "riser" in cat else 0.6
    n = int(dur * SR); tl = np.arange(n) / SR; x = R.standard_normal(n)
    if "riser" in cat:
        e = (tl / dur) ** 2; y = lp(x, 200 + 6000 * e) * e
    elif "whoosh" in cat or "swish" in cat or "trans" in cat:
        e = np.sin(np.pi * np.clip(tl / 0.6, 0, 1)) ** 2; y = lp(x, 300 + 3500 * e) * e
    else:
        e = np.exp(-tl * 18); y = lp(x, 1800) * e + 0.6 * np.sin(2 * np.pi * 70 * tl) * np.exp(-tl * 9)
    y = y / (np.abs(y).max() + 1e-9) * 0.7; return np.stack([y, y], 1)
def pack(cat, i=0):
    d = os.path.join(PACK, cat)
    fs = sorted(f for f in os.listdir(d) if f.lower().endswith((".wav", ".mp3", ".flac", ".ogg"))) if os.path.isdir(d) else []
    return load(os.path.join(d, fs[i % len(fs)])) if fs else _synth_fx(cat)
def amb_wind(t0, t1, g=1.0, gusty=0.6):
    n = t_(t1 - t0); x = noise(n); tl = np.arange(n) / SR
    gust = 0.55 + gusty * 0.45 * (np.sin(2 * np.pi * 0.13 * tl) * 0.6 + np.sin(2 * np.pi * 0.31 * tl + 1) * 0.4)
    y = bp_fast(x, 420, 0.8) * 0.6 + bp_fast(x, 1300, 1.5) * 0.25
    put(SFX, y * gust * env(n, 0.4, 0.4) * 0.05, t0, g, 0.0); cue("sfx", t0, f"wind to {t1:.2f}")
def amb_water(t0, t1, g=1.0):
    n = t_(t1 - t0); y = lp_fast(noise(n), 900) * 0.05
    k = np.zeros(n)
    for _ in range(int((t1 - t0) * 6)):
        i = R.integers(0, n - 4000); f = 400 + 700 * R.random(); tl = np.arange(3000) / SR
        k[i:i + 3000] += np.sin(2 * np.pi * f * tl * (1 + 2 * tl)) * np.exp(-tl * 40) * 0.08
    put(SFX, (y + k) * env(n, 0.3, 0.3), t0, g, 0.15); cue("sfx", t0, f"river to {t1:.2f}")
def amb_night(t0, t1, g=1.0, fire=True):
    n = t_(t1 - t0); y = np.zeros(n); tl = np.arange(n) / SR
    for c in range(3):  # crickets
        f = 4200 + 500 * c; on = (np.sin(2 * np.pi * (0.9 + 0.2 * c) * tl) > 0.3) * (np.sin(2 * np.pi * 28 * tl) > 0)
        y += np.sin(2 * np.pi * f * tl) * on * 0.01
    if fire:
        y += lp_fast(noise(n), 500) * 0.03
        for _ in range(int((t1 - t0) * 9)):
            i = R.integers(0, n - 600); y[i:i + 400] += noise(400) * np.exp(-np.arange(400) / 60) * 0.12
    put(SFX, y * env(n, 0.3, 0.3), t0, g, -0.1); cue("sfx", t0, f"night (crickets{' + fire' if fire else ''}) to {t1:.2f}")
def thud(t0, g=1.0, f=70):
    n = t_(0.25); tl = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * tl * (1 - tl)) * np.exp(-tl * 22) + lp_fast(noise(n), 600) * np.exp(-tl * 40) * 0.6
    put(SFX, y * 0.25, t0, g)
def scrape(t0, g=1.0):
    n = t_(0.32); tl = np.arange(n) / SR
    y = bp_fast(noise(n), 2200, 1.2) * np.exp(-tl * 9) * np.clip(tl / 0.03, 0, 1) + bp_fast(noise(n), 500, 1) * np.exp(-tl * 16) * 0.5
    put(SFX, y * 0.18, t0, g, 0.2)
def hiss(t0, dur, g=1.0):
    n = t_(dur); y = bp_fast(noise(n), 6500, 1.5) * env(n, 0.08, 0.25)
    put(SFX, y * 0.06, t0, g, 0.3); cue("sfx", t0, "snake hiss")
def hum(t0, dur, f0=220, g=1.0, pipes=1):
    n = t_(dur); tl = np.arange(n) / SR; y = np.zeros(n)
    for k in range(pipes):
        f = f0 * [1, 1.5, 2, 1.25, 3][k % 5] * (1 + 0.003 * np.sin(2 * np.pi * (0.3 + 0.1 * k) * tl))
        y += (np.sin(2 * np.pi * f * tl) + 0.3 * np.sin(4 * np.pi * f * tl)) / (1 + k * 0.4)
    y += bp_fast(noise(n), f0 * 2, 3) * 0.6
    put(SFX, y * env(n, 0.35, 0.6) * 0.05, t0, g); cue("sfx", t0, f"hum {f0} Hz x{pipes}")

# ambiences per shot
amb_water(0, 3.07, 1.0); amb_wind(0, 3.07, 0.6)
amb_wind(3.07, 9.33, 1.0); amb_night(9.33, 12.13, 1.0)
amb_wind(12.13, 29.17, 1.2, 0.9)
amb_wind(29.17, 37.23, 0.8); amb_water(32.6, 41.47, 1.0)
amb_water(41.47, 42.63, 1.0); amb_night(42.63, 43.57, 0.8, False); amb_water(43.57, 45.47, 1.0)
amb_night(45.47, 51.13, 0.8, False); amb_water(45.47, 51.13, 0.8)
amb_water(51.13, 58.4, 0.9); amb_wind(58.4, DUR, 1.0, 0.8)
# camel pacing thuds (ride, 1.35 Hz pace, two feet per side), arrival steps at each grave
for k in range(int((14.53 - 12.13) * 2.7)): thud(12.13 + k / 2.7, 0.8, 60 + 8 * (k % 2))
# digging: spade bites on the down stroke of sin(6.5 t)
for a, b in ((14.53, 17.6), (18.4, 19.55), (20.1, 21.25), (21.7, 23.7)):
    t = a
    while t < b:
        ph = (6.5 * t) % (2 * np.pi)
        if abs(ph - 4.71) < 0.11: scrape(t, 0.9); t += 0.5
        else: t += 0.005
# cuts / crossfades whooshes (pack), flash hits, impacts
WH = [(3.07, 0, 0.6), (4.9, 3, 0.35), (9.33, 1, 0.45), (12.13, 2, 0.45), (14.53, 4, 0.4), (18.4, 5, 0.5), (20.1, 6, 0.5), (21.7, 7, 0.5),
      (24.47, 8, 0.45), (29.17, 9, 0.4), (32.63, 10, 0.35), (41.47, 11, 0.3), (42.63, 12, 0.3), (43.57, 13, 0.3), (45.47, 14, 0.35),
      (51.13, 15, 0.4), (54.0, 16, 0.35), (56.8, 17, 0.4), (58.4, 18, 0.45), (65.1, 19, 0.35), (67.9, 0, 0.35), (71.4, 3, 0.4), (73.33, 1, 0.45)]
for t0, i, g in WH:
    x = pack("whoosh", i); put(SFX, x, t0 - min(0.25, len(x) / SR * 0.5), g); cue("sfx", t0, "whoosh")
put(SFX, pack("project_extra", 3), 3.05, 0.5); cue("sfx", 3.05, "flash (powder)")
put(SFX, pack("impact", 1), 17.68, 0.35); put(SFX, pack("impact", 1), 23.78, 0.5); cue("sfx", 23.78, "answer hit")
put(SFX, pack("pop", 2), 40.84, 0.6); cue("sfx", 40.84, "snake bounces off the tune")
hiss(0.2, 2.4, 0.8); hiss(38.6, 1.8, 0.7); hiss(48.5, 1.7, 1.0)
put(SFX, pack("riser", 5)[: t_(1.9)] * env(t_(1.9), 0.6, 0.05)[:, None], 48.4, 0.35); cue("sfx", 48.4, "tension riser")
put(SFX, pack("impact", 0), 50.24, 0.9); put(SFX, pack("impact_sub", 0), 50.24, 0.6); cue("sfx", 50.24, "BITE impact")
put(SFX, pack("project_extra", 3), 50.24, 0.4)
hum(65.3, 2.5, 233, 0.9, 1)                                       # kid blows the bottle (on "Бөтелкенің ... ыңылдайды")
hum(68.9, 3.0, 147, 1.0, 3); hum(71.4, DUR - 71.4, 147, 1.1, 5)   # wind into the pipes, the memorial sings to the end
amb_wind(76.6, DUR, 1.3, 1.0)

# ---------------- mix ----------------
def wav(path, x):
    x = np.clip(x, -1, 1); subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", path], input=x.astype(np.float32).tobytes())
def lufs(x):  # simple K-weighted integrated loudness (ITU-ish, gated)
    from math import log10
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR)
    k = (1 + (f / 1500) ** 2) ** 0.5 / (1 + (38 / np.maximum(f, 1)) ** 2) ** 0.5
    y = np.fft.irfft(X * k[:, None], len(x), axis=0)
    blk = int(0.4 * SR); hop = blk // 4
    ms = np.array([np.mean(y[i:i + blk] ** 2) * 2 for i in range(0, len(y) - blk, hop)])
    lk = -0.691 + 10 * np.log10(ms + 1e-12); g = ms[lk > -70]
    rel = -0.691 + 10 * np.log10(g.mean()) - 10; g = g[(-0.691 + 10 * np.log10(g + 1e-12)) > rel]
    return -0.691 + 10 * log10(g.mean())
v = load(VOICE)[:N]; v = np.pad(v, ((0, N - len(v)), (0, 0)))
# duck the music under speech (-6 dB) from words.json spans
duck = np.ones(N)
for w in WORDS:
    a, b = t_(w["s"] - 0.08), t_(w["e"] + 0.15); duck[max(0, a):b] = db(-3)
duck = lp(duck, 6.0)
Lv, Lm, Ls = lufs(v), lufs(MUS), lufs(SFX)
# balance: music bed 10 LU under the voice (13 LU base + 3 dB house rule), SFX 6 dB under the music bed
gm = db((Lv - 10 + 3) - Lm); gs = db((Lv - 10 + 3 - 6 + 4) - Ls)  # ref: bed 5-10 dB under speech; music +3, SFX -6
m = MUS * gm * duck[:, None]; s = SFX * gs
mix = v + m + s
def ff_lufs(x):
    tmp = os.path.join(HERE, "_meas.wav"); wav(tmp, x)
    o = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", tmp, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    os.remove(tmp); return float([l for l in o.splitlines() if l.strip().startswith("I:")][-1].split()[1])
def ceil(x, c=db(-1.3)):  # soft knee limiter above -4 dBFS
    k = db(-4.0); a = np.abs(x); over = a > k
    y = x.copy(); y[over] = np.sign(x[over]) * (k + (c - k) * np.tanh((a[over] - k) / (c - k))); return y
g = 1.0
for _ in range(3):
    mix2 = ceil(mix * g); g *= db(-14.0 - ff_lufs(mix2))
mix = ceil(mix * g)
os.makedirs(os.path.join(HERE, "stems"), exist_ok=True)
wav(os.path.join(HERE, "mix.wav"), mix)
wav(os.path.join(HERE, "stems", "voice.wav"), v * g); wav(os.path.join(HERE, "stems", "music.wav"), m * g); wav(os.path.join(HERE, "stems", "sfx.wav"), s * g)
with open(os.path.join(HERE, "cues.md"), "w", encoding="utf-8") as fh:
    fh.write("# Korkyt cues (s)\n\n| t | kind | what |\n|---|---|---|\n")
    for t0, k, w in sorted(CUES): fh.write(f"| {t0:6.2f} | {k} | {w} |\n")
print(f"voice {Lv:.1f}  music {Lm:.1f} -> {Lm + 20*np.log10(gm):.1f}  sfx {Ls:.1f} -> {Ls + 20*np.log10(gs):.1f}  mix {ff_lufs(mix):.1f} LUFS (ffmpeg)  peak {20*np.log10(np.abs(mix).max()):.1f} dBFS  len {len(mix)/SR:.4f}s")
