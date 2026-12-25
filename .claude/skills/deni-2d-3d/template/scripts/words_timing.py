#!/usr/bin/env python3
"""DENI · тайминги слов из озвучки -> words.json [{"w","s","e"}] (секунды). По ним синхронизируется всё: шоты, камера,
реакции персонажей, звук, субтитры.

Движок (бесплатно, локально, ключи не нужны), любой из двух:
  Mac Apple Silicon:  pip install mlx-whisper          (быстро на M-чипах)
  Любой компьютер:    pip install faster-whisper
Модель large-v3 понимает казахский (kk), русский (ru), английский (en) и др. Первый запуск скачивает модель (~3 ГБ).

Примеры:
  python3 words_timing.py voice/voice.wav voice/words.json --lang kk
  python3 words_timing.py voice/voice.wav voice/words.json --lang ru --script voice/script.txt

--script: текст озвучки (ровно то, что произносится). Whisper иногда ошибается в словах, особенно в казахском;
          с --script слова берутся из вашего текста, а время из Whisper (выравнивание по буквам). Слова, которые не
          удалось сопоставить, получают "guess": true — проверьте их глазами.
"""
import argparse, difflib, json, re, sys


def transcribe(path, lang, model):
    try:
        import mlx_whisper
        r = mlx_whisper.transcribe(path, path_or_hf_repo=f"mlx-community/whisper-{model}-mlx", language=lang,
                                   word_timestamps=True)
        return [{"w": w["word"].strip(), "s": w["start"], "e": w["end"]} for s in r["segments"] for w in s.get("words", [])]
    except ImportError:
        pass
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("Нет движка: pip install mlx-whisper (Mac M) или pip install faster-whisper")
    m = WhisperModel(model, compute_type="int8")
    segs, _ = m.transcribe(path, language=lang, word_timestamps=True, vad_filter=False)
    return [{"w": w.word.strip(), "s": w.start, "e": w.end} for s in segs for w in (s.words or [])]


WORD = r"[\wҚқҒғҮүҰұӘәІіӨөҢңҺһЁё]+(?:[-'’][\wқғүұәіөңһё]+)*"
norm = lambda s: re.sub(r"[^\w]", "", s.lower())


def align(heard, text):
    toks = re.findall(WORD, text)
    A, ai, B, bi = "", [], "", []
    for i, w in enumerate(heard):
        s = norm(w["w"]); A += s; ai += [i] * len(s)
    for j, t in enumerate(toks):
        s = norm(t); B += s; bi += [j] * len(s)
    own = {}
    for a, b, n in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
        for k in range(n):
            own.setdefault(bi[b + k], []).append(ai[a + k])
    out, last = [], 0.0
    for j, t in enumerate(toks):
        ids = own.get(j)
        if ids:
            s, e = heard[min(ids)]["s"], heard[max(ids)]["e"]
            out.append({"w": t, "s": round(max(s, last), 3), "e": round(e, 3)}); last = out[-1]["s"]
        else:
            out.append({"w": t, "s": round(last, 3), "e": round(last, 3), "guess": True})
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("audio"); ap.add_argument("out")
    ap.add_argument("--lang", default="kk", help="kk / ru / en ...")
    ap.add_argument("--model", default="large-v3")
    ap.add_argument("--script", help="текст озвучки для точных слов")
    a = ap.parse_args()
    heard = transcribe(a.audio, a.lang, a.model)
    out = align(heard, open(a.script, encoding="utf-8").read()) if a.script else \
        [{"w": w["w"], "s": round(w["s"], 3), "e": round(w["e"], 3)} for w in heard]
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    g = sum(1 for w in out if w.get("guess"))
    print(f"{len(out)} слов, конец {out[-1]['e'] if out else 0} с" + (f", {g} без точного времени (guess)" if g else ""))


if __name__ == "__main__":
    main()
