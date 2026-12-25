#!/usr/bin/env python3
"""DENI · Nano Banana (Google Gemini image) — генерация и правка картинок для шортсов, без Higgsfield.

Ключ: переменная окружения GEMINI_API_KEY (Google AI Studio -> Get API key). Ключ в код и в чат не вставлять.
Зависимости: только стандартная библиотека; для --cutout нужен Pillow + numpy (pip install pillow numpy).

Примеры:
  python3 nano_banana.py "flat painted wooden kobyz, side view" -o assets/kobyz.png --cutout
  python3 nano_banana.py "same character, back view" --ref assets/korkyt_front.png -o assets/korkyt_back.png
  python3 nano_banana.py "seamless tileable steppe grass texture, top-down" -o tex/grass.png --aspect 1:1
  python3 nano_banana.py --list                       # какие image-модели доступны этому ключу
  python3 nano_banana.py --cutout-file my.png          # вырезать зелёный фон у готовой картинки (из AI Studio,
                                                       # Gemini-приложения, любой генерации на #00FF00)

--cutout: модель не умеет настоящую прозрачность, поэтому мы просим чистый хромакей-фон (#00FF00) и вырезаем его сами
          (мягкий край + удаление зелёного ореола). Результат: PNG с альфой.
--model:  по умолчанию gemini-2.5-flash-image (Nano Banana). Сильнее и дороже: gemini-3-pro-image (Nano Banana Pro).
          Список меняется: смотрите --list.
ВАЖНО про бесплатность (проверено 27.11.2026): в API у бесплатного уровня лимит на image-модели = 0, ответ 429
"free_tier ... limit: 0". Чтобы скрипт генерировал, в Google AI Studio нужно включить биллинг (платно, за картинку).
Бесплатный путь: генерировать вручную в aistudio.google.com или приложении Gemini на зелёном фоне, скачать
и прогнать через --cutout-file. Пайплайн DENI работает и вовсе без картинок от AI: всё рисуется кодом.
"""
import argparse, base64, json, mimetypes, os, sys, urllib.request, urllib.error

API = "https://generativelanguage.googleapis.com/v1beta"
CHROMA = (0, 255, 0)


def call(path, body=None):
    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not key:
        sys.exit("Нет GEMINI_API_KEY. Добавьте в ~/.zshrc: export GEMINI_API_KEY=...  и откройте новый терминал.")
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body else None,
                                 headers={"x-goog-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Gemini API {e.code}: {e.read().decode()[:600]}")


def cutout(png_path):
    import numpy as np
    from PIL import Image
    im = np.asarray(Image.open(png_path).convert("RGB")).astype(np.float32) / 255
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    green = g - np.maximum(r, b)                       # how much "more green" than the other channels
    a = 1 - np.clip((green - 0.12) / 0.25, 0, 1)       # soft key: 0.12..0.37 is the transition
    spill = np.clip(green, 0, None) * (a > 0)          # despill: pull the green halo back to neutral
    out = im.copy(); out[..., 1] = g - spill * 0.9
    rgba = np.dstack([out, a])
    ys, xs = np.where(a > 0.02)
    if len(xs):                                        # trim to content + 8 px margin
        x0, x1, y0, y1 = max(xs.min() - 8, 0), xs.max() + 9, max(ys.min() - 8, 0), ys.max() + 9
        rgba = rgba[y0:y1, x0:x1]
    Image.fromarray((np.clip(rgba, 0, 1) * 255).astype("uint8"), "RGBA").save(png_path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("prompt", nargs="?")
    ap.add_argument("-o", "--out", default="nano_banana.png")
    ap.add_argument("--ref", action="append", default=[], help="референс-картинка (можно несколько раз)")
    ap.add_argument("--model", default=os.environ.get("NANO_BANANA_MODEL", "gemini-2.5-flash-image"))
    ap.add_argument("--aspect", default=None, help="1:1, 9:16, 16:9, 3:4, 4:3 ...")
    ap.add_argument("--cutout", action="store_true", help="хромакей-фон и вырезание в PNG с альфой")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--cutout-file", help="только вырезать хромакей у готового файла (на месте, сохраняет PNG)")
    a = ap.parse_args()

    if a.cutout_file:
        from PIL import Image
        dst = os.path.splitext(a.cutout_file)[0] + ".png"
        Image.open(a.cutout_file).convert("RGB").save(dst); cutout(dst); print("saved", dst)
        return

    if a.list:
        d = call("/models?pageSize=200")
        print("\n".join(m["name"].split("/")[-1] for m in d.get("models", []) if "image" in m["name"]))
        return
    if not a.prompt:
        ap.error("нужен текст промпта")

    prompt = a.prompt
    if a.cutout:
        prompt += (". Isolated single object on a perfectly flat pure chroma green background (#00FF00), no shadow on the"
                   " background, no gradient, no floor, no text, no watermark, the whole object visible with margin.")
    parts = [{"text": prompt}]
    for p in a.ref:
        parts.append({"inline_data": {"mime_type": mimetypes.guess_type(p)[0] or "image/png",
                                      "data": base64.b64encode(open(p, "rb").read()).decode()}})
    cfg = {"responseModalities": ["IMAGE"]}
    if a.aspect:
        cfg["imageConfig"] = {"aspectRatio": a.aspect}
    d = call(f"/models/{a.model}:generateContent", {"contents": [{"parts": parts}], "generationConfig": cfg})

    imgs = [p["inlineData"]["data"] for c in d.get("candidates", []) for p in c.get("content", {}).get("parts", [])
            if "inlineData" in p]
    if not imgs:
        sys.exit("Картинки нет в ответе: " + json.dumps(d)[:600])
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    open(a.out, "wb").write(base64.b64decode(imgs[0]))
    if a.out.lower().endswith(".png"):           # the API may return JPEG bytes: re-encode so the extension is true
        try:
            from PIL import Image
            Image.open(a.out).save(a.out, "PNG")
        except ImportError:
            pass
    if a.cutout:
        cutout(a.out)
    print("saved", a.out)


if __name__ == "__main__":
    main()
