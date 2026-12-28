"""Дауыс + жұмсақ дыбыстар -> media/mix.wav, -14 LUFS"""
import json, os, re, subprocess
C = json.load(open('config.json')); D = json.load(open('media/info.json'))['n'] / 30
S = []
if C.get('whip'): S.append((C['whip']['t'] - .6, 'cin1', .16))   # cin1 шыңы 0,6 с-та
for w in C.get('words', []): S.append((w['t'], 'pop' if w.get('style') == 'outline' else 'thud', .13))
if (C.get('cards') or {}).get('images'): S.append((C['cards']['t'], 'whoosh', .07))
if C.get('calendar'): S += [(C['calendar']['t'] + i * .09, 'tick', .06) for i in range(6)]
if C.get('notif'): S.append((C['notif']['t'], 'ding', .10))
if C.get('cta'): S.append((C['cta']['t'], 'pop', .13))
has = os.path.exists('media/voice.wav')
a = ['-i', 'media/voice.wav'] if has else ['-f', 'lavfi', '-i', f'anullsrc=r=48000:cl=stereo:d={D}']
f, m = [f'[0:a]loudnorm=I=-16:TP=-2,aresample=48000[v]' if has else '[0:a]anull[v]'], '[v]'
for i, (t, n, v) in enumerate(S, 1):
    cut = max(0, -t); a += ['-i', f'a/sfx/{n}.wav']
    f.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start={cut},asetpts=PTS-STARTPTS,adelay={round(max(0, t) * 1000)}:all=1,volume={v}[s{i}]'); m += f'[s{i}]'
f.append(f'{m}amix=inputs={len(S) + 1}:normalize=0:duration=longest,apad,atrim=0:{D}[o]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *a, '-filter_complex', ';'.join(f), '-map', '[o]', 'media/pre.wav'], check=True)
e = subprocess.run(['ffmpeg', '-i', 'media/pre.wav', '-af', 'loudnorm=I=-14:TP=-1.5:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(re.findall(r'\{[^{}]+\}', e)[-1]); ln = 'anull' if not has else (f"loudnorm=I=-14:TP=-1.5:linear=true:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'media/pre.wav', '-af', ln, '-ar', '48000', 'media/mix.wav'], check=True)
