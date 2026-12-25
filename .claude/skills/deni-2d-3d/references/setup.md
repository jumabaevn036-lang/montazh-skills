# DENI · Шаг 0. Установка с нуля

Этот файл читает Claude Code, когда скилл запускается на чистом компьютере. Задача: **Claude сам ставит всё, что можно
поставить командой**, и проводит человека по шагам только там, где нужен человек: пароль администратора, вход в аккаунт,
API-ключ, оплата. Ученик может ничего не знать о терминале.

## Правила для Claude

1. Сначала проверка, потом установка. Запусти `python3 scripts/doctor.py <2d3d|8bit|blender>`. Если `python3` нет
   (Windows), сначала поставь Python: `winget install Python.Python.3.12`.
2. Ставь только то, что не прошло проверку. Перед каждой установкой одной строкой скажи, что ставишь и зачем.
3. Если команда просит пароль Mac (`sudo`, Homebrew), скажи человеку: «Сейчас откроется запрос пароля, это пароль от
   вашего компьютера, введите его сами в терминале». Пароли и ключи Claude не вводит и не просит прислать в чат.
4. После установки снова запусти `doctor.py` и покажи результат.
5. Ничего не ставь глобально без нужды: npm-пакеты проекта ставятся в папку проекта (`npm install`), а не через `-g`.
6. Временные файлы рендера могут занять десятки гигабайт. Создай в проекте папку `remotion-tmp` и рендери с
   `REMOTION_TMP=$PWD/remotion-tmp`. Когда проект закончен, предложи её очистить.

## Что ставится

| Компонент | Зачем | Mac | Windows |
|---|---|---|---|
| Homebrew | установщик программ на Mac | `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"` | — |
| Node.js 22+ | Remotion, three.js, HyperFrames | `brew install node` | `winget install OpenJS.NodeJS.LTS` |
| ffmpeg | склейка звука и видео, проверки | `brew install ffmpeg` | `winget install Gyan.FFmpeg` |
| git | скачивание библиотек (pixelfx) | `xcode-select --install` | `winget install Git.Git` |
| Python 3.10+ + numpy, Pillow | звук, проверки, вырезание фона | есть в macOS; `python3 -m pip install --user numpy pillow` | `winget install Python.Python.3.12` |
| Whisper | тайминги слов по голосу | `python3 -m pip install --user mlx-whisper` (Apple M) | `pip install faster-whisper` |
| Google Chrome | браузер для рендера | `brew install --cask google-chrome` | `winget install Google.Chrome` |
| Blender 4.2+ | только для стиля 3D Blender (и по желанию 8-bit) | `brew install --cask blender` | `winget install BlenderFoundation.Blender` |

Если `pip install --user` ругается «externally managed environment», создай окружение в проекте:
`python3 -m venv .venv && source .venv/bin/activate && pip install numpy pillow mlx-whisper`, и дальше запускай скрипты
из него.

Пакеты проекта ставятся внутри проекта:

- **Remotion + three.js** (стили 2D-3D и 8-bit): `npm install` в папке, где лежит `package.json` шаблона.
  Для нового проекта: `npm i remotion @remotion/cli @remotion/bundler @remotion/renderer @remotion/three three
  @react-three/fiber @react-three/postprocessing postprocessing react react-dom` и `npm i -D typescript @types/react
  @types/three`.
- **HyperFrames** (титры, графика, объяснялки поверх): ничего ставить не нужно, запускается как `npx hyperframes ...`
  (нужны Node 22+ и ffmpeg). Первый запуск скачает пакет сам.
- **pixelfx** (пиксельные эффекты, стиль 8-bit): `git clone https://github.com/patch-gg/pixelfx` рядом с проектом.

## API-ключ Gemini (Nano Banana) — по желанию

Весь пайплайн DENI работает **без** генерации картинок: персонажи, мир и эффекты рисуются кодом. Nano Banana нужен, чтобы
быстрее получить текстуры, орнаменты, пропсы и концепт-кадры.

Честно о цене: в API у бесплатного уровня Google лимит на image-модели равен нулю (ответ `429 ... free_tier ... limit:
0`). Чтобы скрипт `nano_banana.py` генерировал сам, нужно включить биллинг, и тогда каждая картинка платная. Бесплатный
путь: генерировать вручную на aistudio.google.com или в приложении Gemini, на чистом зелёном фоне, и вырезать фон командой
`python3 scripts/nano_banana.py --cutout-file картинка.png`.

Как провести человека по ключу (Claude сам ключ не создаёт и не вставляет):

1. «Откройте aistudio.google.com и войдите своим Google-аккаунтом.»
2. «Слева нажмите **Get API key**, потом **Create API key**. Скопируйте ключ. Никому его не присылайте, и мне в чат тоже.»
3. Для платной генерации: «В том же разделе нажмите **Set up billing** у проекта ключа и привяжите карту. Это делаете
   вы сами.»
4. Ключ человек сохраняет сам. Mac: Claude открывает файл настроек командой `open -e ~/.zshrc` и говорит: «Добавьте в
   конец строку `export GEMINI_API_KEY=ваш_ключ`, сохраните, закройте и откройте терминал заново.» Windows: «Пуск →
   "Изменение переменных среды" → Создать → имя `GEMINI_API_KEY`, значение = ключ.»
5. Проверка без показа ключа: `python3 scripts/nano_banana.py --list`. Должен появиться список моделей с `image`.

## Голос

Лучше всего свой голос: запись на телефон или петличку в тихой комнате, WAV или M4A. Платно и быстро: ElevenLabs
(сайт, ключ вводит человек). Бесплатно на английском, локально: Kokoro TTS
(`pip install kokoro-onnx soundfile`, модели скачиваются с GitHub thewh1teagle/kokoro-onnx). Казахский и русский
синтезаторы хорошего качества бесплатно сейчас не найти: запишите голос сами.

## Как ученик ставит сам скилл

В Claude (приложение для компьютера) откройте вкладку **Code**, выберите рабочую папку, перетащите туда папку скилла и
напишите: «Установи этот скилл в ~/.claude/skills и запусти шаг 0». Claude скопирует папку в `~/.claude/skills/<имя>/`.
Скилл подхватится в новой сессии.
