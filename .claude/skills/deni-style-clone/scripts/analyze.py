#!/usr/bin/env python3
"""Замеры видео-референса без видеокарты: листы кадров, склейки, палитра, камера, громкость, удары звука, темп.
  python3 analyze.py ref.mp4 analysis/ref1            -> report.json + картинки
  python3 analyze.py --compare analysis/ref1 analysis/ours   -> таблица «оригинал | наш»
Склейки: hyperframes, если стоит в текущей папке (npm i hyperframes), иначе свой простой детектор."""
import json, os, subprocess, sys
import numpy as np, cv2


def sh(*a, raw=False):
    r = subprocess.run(a, capture_output=True)
    return r.stdout if raw else r.stdout.decode("utf8", "replace") + r.stderr.decode("utf8", "replace")


def probe(v):
    d = json.loads(sh("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", v, raw=True))
    s = next(x for x in d["streams"] if x["codec_type"] == "video")
    n, m = map(int, s["avg_frame_rate"].split("/"))
    return {"fps": round(n / m, 3), "duration": round(float(d["format"]["duration"]), 3),
            "audio": any(x["codec_type"] == "audio" for x in d["streams"]), "vcodec": s["codec_name"]}


def small_frames(v, w=180):
    c = cv2.VideoCapture(v); W, H = int(c.get(3)), int(c.get(4)); out = []
    while True:
        ok, f = c.read()
        if not ok: break
        H, W = f.shape[:2]
        out.append(cv2.resize(f, (w, max(2, round(H * w / W))), interpolation=cv2.INTER_AREA))
    return out, W, H


def cuts(v, fr, fps):
    exe = os.path.join("node_modules", ".bin", "hyperframes")
    if os.path.exists(exe):
        r = subprocess.run([exe, "measure", "cuts", v], capture_output=True, text=True,
                           env={**os.environ, "HYPERFRAMES_NO_TELEMETRY": "1"})
        try:
            return [c["frame"] for c in json.loads(r.stdout)["cuts"]], "hyperframes"
        except Exception: pass
    d = np.array([0] + [np.abs(a.astype(np.int16) - b).mean() for a, b in zip(fr[1:], fr)])
    return [i for i in range(1, len(d)) if d[i] > 22 and d[i] > 3 * np.median(d[max(0, i - 12):i + 13]) + 4
            and d[i] == d[max(0, i - 4):i + 5].max()], "простой детектор"


def sheet(fr, idx, fps, path, cols):
    h, w = fr[0].shape[:2]; rows = -(-len(idx) // cols); S = np.zeros((rows * (h + 18), cols * (w + 4), 3), np.uint8)
    for k, i in enumerate(idx):
        y, x = k // cols * (h + 18), k % cols * (w + 4)
        S[y + 18:y + 18 + h, x:x + w] = fr[i]
        cv2.putText(S, f"{i/fps:.2f}s #{i}", (x + 2, y + 13), 0, .42, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(path, S, [cv2.IMWRITE_JPEG_QUALITY, 88])


def palette(fr, path, k=7):
    px = np.concatenate([f[::4, ::4].reshape(-1, 3) for f in fr[::max(1, len(fr) // 60)]]).astype(np.uint8)
    lab = cv2.cvtColor(px[None], cv2.COLOR_BGR2LAB)[0].astype(np.float32); cv2.setRNGSeed(1)
    _, l, c = cv2.kmeans(lab, k, None, (3, 40, .5), 3, cv2.KMEANS_PP_CENTERS)
    n = np.bincount(l.ravel(), minlength=k) / len(l); o = np.argsort(-n)
    rgb = cv2.cvtColor(c[o].astype(np.uint8)[None], cv2.COLOR_LAB2RGB)[0]
    bar = np.concatenate([np.full((120, max(8, int(900 * n[i])), 3), rgb[j][::-1], np.uint8) for j, i in enumerate(o)], 1)
    cv2.imwrite(path, bar)
    return [{"hex": "#%02x%02x%02x" % tuple(map(int, rgb[j])), "share": round(float(n[i]), 3)} for j, i in enumerate(o)]


def camera(fr, a, b):
    """Сдвиг/наезд/крен всего кадра за план. Крупный движущийся человек искажает: сверять глазами."""
    pts = np.linspace(a + 1, max(a + 1, b - 2), 9).astype(int); T = np.eye(3); ok = 0
    for i, j in zip(pts, pts[1:]):
        if i == j: continue
        g, h = (cv2.cvtColor(fr[x], cv2.COLOR_BGR2GRAY) for x in (i, j))
        p = cv2.goodFeaturesToTrack(g, 300, .01, 5)
        if p is None: continue
        q, st, _ = cv2.calcOpticalFlowPyrLK(g, h, p, None); st = st.ravel() == 1
        if st.sum() < 12: continue
        M, inl = cv2.estimateAffinePartial2D(p[st], q[st], ransacReprojThreshold=1.5)
        if M is None or inl.mean() < .4: continue
        T = np.vstack([M, [0, 0, 1]]) @ T; ok += 1
    if ok < 4: return None
    H, W = fr[0].shape[:2]; c = T @ [W / 2, H / 2, 1]
    return {"zoom": round(float(np.hypot(T[0, 0], T[1, 0])), 3), "dx": round(float(c[0] / W - .5), 3),
            "dy": round(float(c[1] / H - .5), 3), "roll": round(float(np.degrees(np.arctan2(T[1, 0], T[0, 0]))), 1)}


def audio(v, out):
    sr = 22050
    x = np.frombuffer(sh("ffmpeg", "-v", "error", "-i", v, "-ac", "1", "-ar", str(sr), "-f", "f32le", "-", raw=True), np.float32)
    L = sh("ffmpeg", "-hide_banner", "-nostats", "-i", v, "-af", "ebur128=peak=true", "-f", "null", "-").split("Summary:")[-1]
    val = lambda k: next((float(l.split(":")[1].split()[0]) for l in L.splitlines() if l.strip().startswith(k + ":")), None)
    sh("ffmpeg", "-y", "-v", "error", "-i", v, "-lavfi", "showspectrumpic=s=1400x500:legend=1", os.path.join(out, "spectrum.png"))
    r = {"lufs": val("I"), "lra": val("LRA"), "true_peak": val("Peak")}
    hop, n = 256, 1024
    if len(x) < sr: return r
    F = np.lib.stride_tricks.sliding_window_view(x, n)[::hop] * np.hanning(n)
    S = np.log1p(50 * np.abs(np.fft.rfft(F, axis=1))); f = np.maximum(np.diff(S, axis=0), 0).mean(1); t = hop / sr
    m = np.array([np.median(f[max(0, i - 40):i + 41]) for i in range(len(f))]); e = f - m; th = 1.5 * e.std()
    on = [i for i in range(3, len(e) - 3) if e[i] > th and e[i] == e[i - 3:i + 4].max()]
    r["onsets"] = [round((i + 1) * t, 2) for i in on]; r["onsets_per_10s"] = round(len(on) / (len(x) / sr) * 10, 1)
    z = f - f.mean(); ac = np.correlate(z, z, "full")[len(z) - 1:]; lags = np.arange(int(60 / 180 / t), int(60 / 65 / t))
    b = lags[np.argmax(ac[lags])]; r["bpm_guess"] = round(60 / (b * t), 1); r["bpm_strength"] = round(float(ac[b] / ac[0]), 2)
    win = int(sr * .25); db = [20 * np.log10(np.sqrt((x[i:i + win] ** 2).mean()) + 1e-6) for i in range(0, len(x) - win, win)]
    r["silence_s"] = [round(i * .25, 2) for i, d in enumerate(db) if d < -45]
    return r


def run(v, out):
    os.makedirs(out, exist_ok=True); r = {"video": v, **probe(v)}
    fr, r["width"], r["height"] = small_frames(v); fps = r["fps"]; N = len(fr); r["frames"] = N
    c, r["cuts_by"] = cuts(v, fr, fps); e = [0] + c + [N]; r["cuts"] = c
    r["shots"] = [{"a": a, "b": b, "sec": round((b - a) / fps, 2), "camera": camera(fr, a, b)} for a, b in zip(e, e[1:])]
    L = [s["sec"] for s in r["shots"]]
    r["shot_mean"], r["shot_median"] = round(float(np.mean(L)), 2), round(float(np.median(L)), 2)
    r["shots_per_min"] = round(len(L) / (N / fps) * 60, 1)
    hook = list(range(min(N, round(3 * fps))))
    for k in range(0, len(hook), 40): sheet(fr, hook[k:k + 40], fps, os.path.join(out, f"hook_{k//40+1}.jpg"), 10)
    al = list(range(0, N, max(1, round(fps / 2))))
    for k in range(0, len(al), 50): sheet(fr, al[k:k + 50], fps, os.path.join(out, f"sheet_{k//50+1}.jpg"), 10)
    for k in range(0, len(c), 5):
        sheet(fr, [min(N - 1, max(0, i + d)) for i in c[k:k + 5] for d in range(-5, 5)], fps, os.path.join(out, f"cuts_{k//5+1}.jpg"), 10)
    r["palette"] = palette(fr, os.path.join(out, "palette.png"))
    if r["audio"]: r["sound"] = audio(v, out)
    json.dump(r, open(os.path.join(out, "report.json"), "w"), ensure_ascii=False, indent=1)
    print(json.dumps({k: x for k, x in r.items() if k != "shots"}, ensure_ascii=False)[:1800])


def compare(a, b):
    A, B = (json.load(open(os.path.join(d, "report.json"))) for d in (a, b)); g = lambda r, k: r.get("sound", {}).get(k)
    lab = lambda h: cv2.cvtColor(np.array([[[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]]], np.float32), cv2.COLOR_RGB2LAB)[0, 0]
    print("| Метрика | Оригинал | Наш |\n|---|---|---|")
    for n, f in [("Формат", lambda r: f'{r["width"]}×{r["height"]} {r["fps"]} fps'), ("Длительность, с", lambda r: r["duration"]),
                 ("Планов в минуту", lambda r: r["shots_per_min"]), ("Средний план, с", lambda r: r["shot_mean"]),
                 ("Медианный план, с", lambda r: r["shot_median"]), ("LUFS", lambda r: g(r, "lufs")), ("True peak", lambda r: g(r, "true_peak")),
                 ("Атак звука на 10 с", lambda r: g(r, "onsets_per_10s")), ("BPM (оценка)", lambda r: g(r, "bpm_guess"))]:
        print(f"| {n} | {f(A)} | {f(B)} |")
    for p in A["palette"][:5]:
        q = min(B["palette"], key=lambda q: np.linalg.norm(lab(p["hex"]) - lab(q["hex"])))
        print(f'| Цвет {p["share"]:.0%} | {p["hex"]} | {q["hex"]}, ΔE {np.linalg.norm(lab(p["hex"]) - lab(q["hex"])):.0f} |')


if __name__ == "__main__":
    if len(sys.argv) < 3: sys.exit(__doc__)
    compare(*sys.argv[2:4]) if sys.argv[1] == "--compare" else run(sys.argv[1], sys.argv[2])
