# Работа в облаке (Claude Code)

Проверено на шаблоне «Қорқыт ата»: стиллы и рендер идут, видеокарты нет.

- `doctor.py` и установку программ из `setup.md` пропусти: Node, ffmpeg, Python, Chrome, faster-whisper уже стоят. Homebrew и установку Blender не предлагать.
- Проект — в `work/<имя>/`: скопируй `template/`, `npm install`, создай `public/`, `out/`, `remotion-tmp/` (без `public/` сборка может не пойти).
- Стиллы: `CHROME_PATH=/usr/bin/google-chrome GL=swangle REMOTION_TMP=$PWD/remotion-tmp COMP=<Comp> node scripts/stills.mjs out/s_ <кадры> 0.5`.
- Рендер: `TMPDIR=$PWD/remotion-tmp npx remotion render src/index.ts <Comp> out/v.mp4 --gl=swangle --browser-executable=/usr/bin/google-chrome --concurrency=2 --crf 18`.
- Скорость: ~3 с на кадр в 1080×1920, минута ролика ≈ 1,5 часа. Поэтому: только 1080×1920 (не 2K), сначала всё проверить стиллами, предупредить пользователя о времени.
- Рендери в фоне кусками (`--frames=0-299`, `300-599`…, по одному, не параллельно) и склей через ffmpeg concat: обрыв не потеряет всё.
- Пользователь с телефона: показывать кадры картинками в чат. Голос — его запись с телефона; ElevenLabs только после названной цены и согласия.
- Nano Banana не нужен, ключ Gemini не просить.
