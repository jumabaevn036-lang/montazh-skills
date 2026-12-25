#!/usr/bin/env python3
"""DENI · счётчик сценария: строки, слова, примерная длительность — для казахского, русского и английского.

  python3 count_words.py SCRIPT.md                 # язык угадывается по буквам
  python3 count_words.py SCRIPT.md --lang kk --seconds 61
  python3 count_words.py SCRIPT.md --wpm 150       # свой темп (лучше всего: замерить по своему голосу)

Сценарий — нумерованные строки "1. ...", "2. ..." под заголовком (первый такой список в файле).
Если в файле есть раздел "## Текст" / "## Мәтін" / "## Сценарий" / "## Script", читается только он.
Если нумерации нет, считаются все непустые строки.
Текст в [квадратных скобках] — реплики-ремарки персонажа: считаются отдельно.
Пауза "..." добавляет 0.25 с.

Темп по умолчанию (слов в минуту, плотная дикторская подача без «воды»):
  en 178 · ru 140 · kk 118 (замер: Қорқыт, 176 слов, голос 1.15x = 77.9 с). Казахские слова длинные: 60 с ≈ 115-135 слов.
  Если вы потом ускоряете голос (например 1.1x), передайте --speed 1.1.
Цели по длине (строк / секунд): 45 с -> 7 строк, 61 с -> 9 строк, 90 с -> 13 строк. Строка 1 (хук) — самая короткая
мысль, укладывается в первые 4-5 секунд.
"""
import argparse, re, sys

WPM = {"en": 178, "ru": 140, "kk": 118}
WORD = re.compile(r"[\wҚқҒғҮүҰұӘәІіӨөҢңҺһЁё]+(?:[-'’][\wқғүұәіөңһё]+)*")
NUM = re.compile(r"^\s*(\d{1,2})[.)]\s+(.*\S)")
TARGET = {45: 7, 61: 9, 90: 13}


def guess_lang(t):
    if re.search(r"[ҚқҒғҮүҰұӘәІіӨөҢңҺһ]", t): return "kk"
    if re.search(r"[А-Яа-яЁё]", t): return "ru"
    return "en"


def lines_of(text):
    m = re.search(r"^##\s*(Текст|Мәтін|Сценарий|Script)\b.*$", text, flags=re.M | re.I)
    if m:                                   # a script section exists: read only that section
        text = re.split(r"^##\s", text[m.end():], flags=re.M)[0]
    out, on = [], False
    for raw in text.splitlines():
        m = NUM.match(raw)
        if m and (on or m.group(1) == "1"):
            if on and int(m.group(1)) != len(out) + 1: break
            out.append(m.group(2)); on = True
        elif on and raw.strip() and not raw.startswith((" ", "\t")):
            break
        elif on and raw.startswith((" ", "\t")) and raw.strip():
            out[-1] += " " + raw.strip()
    if out: return out
    body = text
    return [p.strip() for p in body.splitlines() if p.strip() and not p.startswith("#")]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("file"); ap.add_argument("--lang"); ap.add_argument("--wpm", type=float)
    ap.add_argument("--seconds", type=int, default=61); ap.add_argument("--speed", type=float, default=1.0)
    a = ap.parse_args()
    text = sys.stdin.read() if a.file == "-" else open(a.file, encoding="utf-8").read()
    ls = lines_of(text)
    if not ls: sys.exit("Текст не найден")
    lang = a.lang or guess_lang(" ".join(ls))
    wpm = (a.wpm or WPM.get(lang, 150)) * a.speed
    aside = re.compile(r"\[[^\]]*\]")
    per = [len(WORD.findall(aside.sub(" ", x))) for x in ls]
    extra = sum(len(WORD.findall(" ".join(aside.findall(x)))) for x in ls)
    pauses = sum(x.count("...") + x.count("…") for x in ls)
    n = sum(per); secs = n / wpm * 60 + pauses * 0.25
    print(f"язык {lang}, темп {wpm:.0f} сл/мин")
    print(f"{len(ls)} строк, {n} слов, ≈{secs:.0f} с" + (f" (+{extra} слов ремарок)" if extra else "") + f", пауз {pauses}")
    print("по строкам:", " ".join(map(str, per)))
    notes = []
    want = TARGET.get(a.seconds)
    if want and len(ls) != want: notes.append(f"строк {len(ls)}, для {a.seconds} с обычно {want}")
    if not (a.seconds - 4 <= secs <= a.seconds + 5): notes.append(f"≈{secs:.0f} с при цели {a.seconds}: " + ("режьте" if secs > a.seconds else "добавьте бит"))
    hook_s = per[0] / wpm * 60
    if hook_s > 5.5: notes.append(f"хук ≈{hook_s:.1f} с — первая мысль должна прозвучать за 4-5 с")
    print("OK" if not notes else "ПРОВЕРИТЬ: " + "; ".join(notes))
    print("Это оценка. Точная длина — только по записанному голосу (ffprobe voice.wav).")


if __name__ == "__main__":
    main()
