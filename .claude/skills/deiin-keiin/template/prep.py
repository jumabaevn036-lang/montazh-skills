"""Шикі видео -> media/raw, media/after, media/cut, media/info.json, media/voice.wav.  python3 prep.py"""
import cv2, json, glob, os, shutil, subprocess, urllib.request, numpy as np
from concurrent.futures import ThreadPoolExecutor
C = json.load(open('config.json')); W, H, FPS = 1080, 1920, 30
MODEL = 'models/rvm_mobilenetv3_fp32.onnx'
URL = 'https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx'
run = lambda *a: subprocess.run(a, check=True)

def probe(sel, key):
    return subprocess.run(['ffprobe', '-v', 'error', '-select_streams', sel, '-show_entries', 'stream=' + key, '-of', 'csv=p=0', C['video']], capture_output=True, text=True).stdout.strip().split('\n')[0].strip(',')

def extract():
    for d in ('raw', 'after', 'cut', 'seg'):
        shutil.rmtree('media/' + d, ignore_errors=True); os.makedirs('media/' + d)
    # iPhone HDR (HLG/PQ) қарапайым түске келтіріледі, әйтпесе видео бозарып кетеді
    hdr = 'zscale=t=linear:npl=203,format=gbrpf32le,tonemap=mobius:param=0.6:desat=0,zscale=p=bt709:t=bt709:m=bt709:r=tv,format=yuv420p,' if probe('v:0', 'color_transfer') in ('arib-std-b67', 'smpte2084') else ''
    audio, n, wavs = bool(probe('a:0', 'index')), 0, []; joins = []
    for k, (a, b, *sp) in enumerate(C['cuts']):  # үшінші сан — жылдамдық: 0.5 баяу
        v = sp[0] if sp else 1; joins.append(n); cnt = round((b - a) / v * FPS); L = cnt / FPS
        run('ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-i', C['video'], '-vf', f'setpts=(PTS-STARTPTS)/{v},{hdr}fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}',
            '-frames:v', str(cnt), '-start_number', str(n), '-q:v', '2', 'media/raw/%05d.jpg')
        got = len(glob.glob('media/raw/*.jpg')) - n
        if got < cnt: print(f'назар аудар: {k + 1}-бөлік {got / FPS:.2f} с шықты, {L:.2f} с емес'); L = got / FPS
        n += got
        if audio:
            w = f'media/seg/{k}.wav'; wavs.append(w)
            run('ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-i', C['video'], '-map', '0:a:0', '-af',
                f'aresample=48000,atempo={max(.5, v)},aformat=channel_layouts=stereo,apad,atrim=0:{L},afade=t=in:d=0.01,afade=t=out:st={max(0, L - .012)}:d=0.012', w)
    if os.path.exists('media/voice.wav'): os.remove('media/voice.wav')
    if wavs:
        open('media/seg/l.txt', 'w').write(''.join(f"file '{os.path.basename(w)}'\n" for w in wavs))
        run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-i', 'media/seg/l.txt', '-c', 'copy', 'media/voice.wav')
    else: print('назар аудар: видеода дыбыс жоқ')
    return joins

def matte():
    """Адамды фоннан бөлу. RVM видеоға арналған, шеті дірілдемейді; жүктелмесе — mediapipe."""
    try:
        if not os.path.exists(MODEL):
            urllib.request.urlretrieve(URL, MODEL + '.part'); os.rename(MODEL + '.part', MODEL)
        import onnxruntime as ort
        s = ort.InferenceSession(MODEL, providers=['CPUExecutionProvider']); r = [np.zeros((1, 1, 1, 1), np.float32)] * 4
        def f(im, new):
            nonlocal r
            if new: r = [np.zeros((1, 1, 1, 1), np.float32)] * 4
            x = cv2.resize(im, (576, 1024), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
            for _ in range(4 if new else 1):  # бірінші кадрда модель қызып алсын
                o = s.run(None, dict(src=x, r1i=r[0], r2i=r[1], r3i=r[2], r4i=r[3], downsample_ratio=np.array([.5], np.float32))); r = o[2:]
            return cv2.resize(o[1][0, 0], (W, H), interpolation=cv2.INTER_CUBIC).clip(0, 1)
        return f
    except Exception as e:
        print('RVM жоқ, mediapipe қолданамын:', e)
        import mediapipe as mp
        from mediapipe.tasks.python import vision, BaseOptions
        p = '../../.claude/skills/nurserik-studio-hook/template/models/selfie_segmenter.tflite'
        g = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_buffer=open(p, 'rb').read()), output_confidence_masks=True))
        def f(im, new):
            m = g.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(cv2.resize(im, (540, 960)), cv2.COLOR_BGR2RGB))).confidence_masks[0].numpy_view().squeeze()
            return cv2.GaussianBlur(np.clip((cv2.resize(m, (W, H)) - .35) / .3, 0, 1), (0, 0), 2)
        return f

def smooth(v, s):
    r = 3 * s; w = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2)
    return np.convolve(np.pad(v, r, 'edge'), w / w.sum(), 'valid')

def grade(i, im, m, gain):
    """Түс: фон күңгірт, адам жарық (бет жарығына қарай), контраст пен қанықтық сәл жоғары."""
    M = m[..., None]; f = im.astype(np.float32) / 255
    f = f * (min(.80 * gain ** .5, 1.) * (1 - M) + gain * M)
    f = np.where(f > .8, .8 + .2 * np.tanh((f - .8) / .2), f)
    g = f.mean(2, keepdims=True); f = np.clip(g + (f - g) * 1.16, 0, 1); f = f * .8 + (f * f * (3 - 2 * f)) * .2
    o = (f * 255).astype(np.uint8)
    cv2.imwrite(f'media/after/{i:05d}.jpg', o, [1, 93])
    cv2.imwrite(f'media/cut/{i:05d}.webp', np.dstack([o, (m * 255).astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 85])

joins = extract()
A = sorted(glob.glob('media/raw/*.jpg')); N = len(A); seg = matte()
det = cv2.FaceDetectorYN.create('models/face_detection_yunet_2023mar.onnx', '', (540, 960), .6)
def shot_gain(i, end):  # бір план — бір жарық, жыпылықтамасын
    L = []
    for j in np.linspace(i, end - 1, 6).astype(int):
        q = cv2.resize(cv2.imread(A[j]), (540, 960)); _, F = det.detect(q)
        if F is not None:
            x, y, w, h = max(F, key=lambda r: r[2] * r[3])[:4].astype(int); c = q[max(0, y + h // 4):y + h * 3 // 4, max(0, x + w // 4):x + w * 3 // 4]
            if c.size: L.append(c.mean() / 255)
    return float(np.clip(.50 / max(.05, np.median(L)), .95, 1.75)) if L else 1.1
th = [cv2.imread(p, cv2.IMREAD_REDUCED_COLOR_8).astype(np.float32) for p in A]
df = np.array([0] + [np.abs(th[i] - th[i - 1]).mean() for i in range(1, N)])
# нағыз склейка — жеке шың; камера жылдам бұрылғандағы қатар өзгерістер саналмайды
hard = [i for i in range(1, N) if df[i] > 28 and df[i] > 2.5 * np.median(np.r_[df[max(1, i - 4):i], df[i + 1:i + 5]])]
breaks = [0] + sorted({j for j in joins if 0 < j < N} | {i for i in hard if all(abs(i - j) > 3 for j in joins)}) + [N]
gains = {a: shot_gain(a, b) for a, b in zip(breaks, breaks[1:])}
faces, tops, jobs = {}, [], []
with ThreadPoolExecutor(3) as ex:
    for i, p in enumerate(A):
        im = cv2.imread(p); new = i in gains
        if new: gain = gains[i]
        m = seg(im, new); jobs.append(ex.submit(grade, i, im, m, gain))
        if len(jobs) > 8: jobs.pop(0).result()
        if i % 2 == 0 or new:
            _, F = det.detect(cv2.resize(im, (540, 960)))
            if F is not None: faces[i] = (max(F, key=lambda q: q[2] * q[3])[:4] * 2).tolist()
        rows = np.where((m > .5).sum(1) > W * .03)[0]; tops.append(float(rows[0]) if len(rows) else 400.)
        if i % 60 == 0: print(f'{i}/{N}', flush=True)
    for j in jobs: j.result()
if not faces: print('назар аудар: бет табылмады'); faces[0] = [390, 500, 300, 380]
K = sorted(faces); info = np.zeros((N, 5))
for a, b in zip(breaks, breaks[1:]):  # план ауысқанда бет орны бірден ауысады
    k = [x for x in K if a <= x < b] or K
    for c in range(4): info[a:b, c] = smooth(np.interp(np.arange(a, b), k, [faces[x][c] for x in k]), 14)
    info[a:b, 4] = smooth(np.array(tops[a:b]), 8)
json.dump(dict(n=N, breaks=breaks[1:-1], face=info.round(1).tolist()), open('media/info.json', 'w'))
print(N, 'кадр, ', round(N / FPS, 2), 'с; план ауысқан сәттер:', [round(x / FPS, 2) for x in breaks[1:-1]])
