# Работа в облаке (Claude Code)

Проверено: HyperFrames 0.10.71 рендерит здесь 1080×1920, 5 с за ~11 с, казахские буквы целы.

- Установка в папку проекта, не в корень репозитория: `cd work/<имя> && npm init -y && npm i hyperframes`. Node нужен 22.19+.
- Телеметрию отключить: `export HYPERFRAMES_NO_TELEMETRY=1`.
- Проект: `npx hyperframes init <папка> --example blank --resolution portrait --non-interactive` (горизонталь — без `--resolution`).
- Скиллы `hyperframes`, `hyperframes-registry` лежат в `~/.claude/skills` после `init`; если их нет — читать `node_modules/hyperframes/dist/skills/hyperframes/SKILL.md`.
- GSAP подключать локально: скопировать `node_modules/hyperframes/dist/vendor/npm/gsap@*/dist/gsap.min.js` в `assets/`.
- Шрифт — файлом через `@font-face`. С казахскими буквами уже есть Inter: `/usr/share/fonts/opentype/inter/`.
- `npx hyperframes check`, затем `npx hyperframes render --output out.mp4`. Предпросмотр и приложение HyperFrames пользователю не предлагать: он с телефона, сразу отдавать MP4.
- ElevenLabs: сначала назвать стоимость и дождаться согласия. Без него — свои/синтезированные звуки или честно сказать, что ролик немой.
