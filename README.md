# Дебагперчатка: Фэнтези-RPG

Веб-RPG для обучения программированию на Python и техническому английскому для детей 10–12 лет (5 класс) в сеттинге Hi-Bit техно-фэнтези. Адаптирована под **ноутбук** (клавиатура/мышь) и **планшет** (сенсорная навигация, D-pad, кнопки `±`, обёртка кавычек `"…"`).

> **Игра онлайн (GitHub Pages):** **[https://gmlol11.github.io/DGame/](https://gmlol11.github.io/DGame/)** (репозиторий `gmlol11/DGame`)  
> **Для ревью и масштабирования:** полная сводка архитектуры собрана в **[CODEX_REVIEW.md](./CODEX_REVIEW.md)**, а структурированный поэтапный план работ (Этапы 0–4) — в **[SCALING_PLAN.md](./SCALING_PLAN.md)**.

## Быстрый запуск

Требуется Node.js 18+ (проверено на `v20.13.1`, `npm 10.5.2`).

```bash
npm install
npm run dev          # локальный dev-сервер (http://localhost:5173)
npm run dev -- --host  # для открытия с планшета в локальной сети
npm test             # автотесты симуляции, интерпретатора Python и продуктов (Vitest)
npm run build        # проверка типов tsc -b + продакшн-сборка в dist/ и dist/DGame.html
npm run test:e2e     # сквозная Playwright-проверка (file:// dist/DGame.html + 390x844..1440x900)
npm run deploy:pages # пересборка и публикация dist/ на ветку gh-pages (GitHub Pages)
npm run start:ai     # (опционально) локальный серверный AI-прокси /api/ai/* на порт 8787
npm run preview      # предпросмотр собранного бандла dist/
```

## Управление

Автономный игровой бандл `dist/DGame.html` создаётся командой `npm run build` (через `scripts/build-standalone.mjs`) и открывается без сервера. Панорама главы (`src/assets/chapter-dusk.png`) и кириллический пиксельный шрифт **DGame Runes** (`src/assets/dgame-runes.woff`) встроены внутрь HTML. Задание по ретро-оформлению зафиксировано в [ANTIGRAVITY-RETRO.md](./docs/ANTIGRAVITY-RETRO.md), а итоги приёмки — в [RETRO-ACCEPTANCE-REPORT.md](./docs/RETRO-ACCEPTANCE-REPORT.md).

На широком экране (`>= 960 px`) карта и Гримуар видны рядом. На планшетах и смартфонах (`<= 959 px`, проверено вплоть до `390×844` и `820×1180`) работает переключатель «Карта / Задание» с сохранением черновика и состояния при повороте экрана; все кнопки и поля имеют область нажатия не менее `44×44` CSS-пикселей, а диалоги поддерживают закрытие по `Escape` с возвратом фокуса. Свободная клетка задаёт маршрут (BFS), для шагов доступны клавиши `WASD`/стрелки или экранный D-pad под картой. Правила объекта, справка «Как читать Python» и дополнительные действия раскрываются в Гримуаре.

## Что реализовано (Полный курс: Главы 1–6, 60 уровней и 6 продуктов)

- **Canvas 12×10 (`576×480`, тайл `48×48`, `image-rendering: pixelated`)**: процедурные Hi-Bit спрайты с оффскрин-кэшем тайлов и свечения, послойный герой (`cloak + gauntlet + hat + trail`), эволюция спутника по количеству звёзд, анимация лавы/факелов и ходимый **2D-Лагерь Мага** (`CampWorldModal`) с покупкой и расстановкой мебели.
- **Безопасный пошаговый интерпретатор Python (`src/engine/pyRunner.ts`) + Хроно-трассировщик (`ChronoTracerPanel.tsx`)**: выполнение `for`/`range`/`while`/`break`/`continue`/`if`/`elif`/`else`/`and`/`or`/`not`, списков (`list`, `.append`, `.remove`, `.pop`, `len`), словарей (`dict`), пользовательских функций `def`/`return` и `randint`/`choice` с защитой от вечных циклов (`MAX_EXECUTION_STEPS = 500`) и табличным редактором для планшета `TokenCodeEditor.tsx`.
- **Кампания 1.1–6.10 + 6 созидательных продуктов**:
  - **Глава 1 (`1.1–1.10`)**: `int`, `bool`, `str`, координаты, Парсонс, арифметика, **Продукт 1.10 «Конструктор Сейфа-Лабиринта»** (`CreatorStudio`, BFS-проверка `findPath()`, шаринг `#play=`).
  - **Глава 2 (`2.1–2.10`)**: циклы `for`/`while`, **Продукт 2.10 «Пиксельный Тир и Аниматор Щитов»** (`ShooterStudio`).
  - **Глава 3 (`3.1–3.10`)**: ветвления `if/elif/else` и логика `and/or/not`, **Продукт 3.10 «Боевой Голем на Арене»** (`arenaSim.ts` + `ArenaStudio`).
  - **Глава 4 (`4.1–4.10`)**: списки, словари и `def`/`return`, **Продукт 4.10 «Алхимический Крафтер и Торговец»** (`alchemySim.ts` + `AlchemyStudio`).
  - **Глава 5 (`5.1–5.10`)**: физика скорости (`x += vx`), отскоки и события, **Продукт 5.10 «Своя Мини-Аркада на Canvas»** (`arcadeSim.ts` + `ArcadeStudio`).
  - **Глава 6 (`6.1–6.10`)**: рефакторинг, отладка границ/типов, 3-фазный Финальный Босс «Проклятый Архи-Компилятор» (`6.9`), **Продукт 6.10 «Моя Мини-RPG: 3 комнаты»** (`rpgCreator.ts` + `MiniRpgStudio`) и экспорт именного **Королевского Патента Архимага PNG** (`PatentExportModal`).
- **Английский и удержание (`EnglishEngine v2`)**: 69 английских рун в 4 форматах (`decode`, `spell`, `listen`, `match`) + интервальные повторения **SRS**, Звания Гильдии, Ежедневные **Баг-Контракты** и **Таверна Сфинкса / Бесконечный Разлом** (`SphinxRiftModal`, серверный прокси `server/aiProxy.mjs` на `@google/genai` с 100% оффлайн-фолбэком в `src/engine/aiClient.ts`).
- **Мета-прогрессия и `SaveData v2`**: автоматическая миграция сохранений `v1 -> v2`, защита от гонки вкладок через `storage` listener и delta-merge в `src/engine/storage.ts`, Панель Наставника в `CodexModal`, единый пиксельный **Осколок Кода** (`<PixelShard />`).

## Структура репозитория

- `src/App.tsx` + `src/state/sceneReducer.ts` — оркестрация кампании, продуктов, модалок и сохранения (`debug_gauntlet_save_v1`, `SaveData v2`)
- `src/data/` — уровни глав 1–6 (`levels.ts`, `chapters/chapter2.ts`..`chapter6.ts`, `mapHelper.ts`), английские руны (`englishRunes.ts`), мета-прогрессия и ранги (`meta.ts`)
- `src/engine/` — модульные обработчики (`handlers/`), симуляция (`simulation.ts`), Python VM (`pyRunner.ts`), симуляторы продуктов (`creator.ts`, `campWorld.ts`, `arenaSim.ts`, `alchemySim.ts`, `arcadeSim.ts`, `rpgCreator.ts`), контракты (`dailyContracts.ts`), SRS (`englishEngine.ts`), AI-клиент (`aiClient.ts`), BFS (`pathfinding.ts`), спрайты (`sprites.ts`), освещение (`lighting.ts`), `localStorage` (`storage.ts`)
- `src/components/` — UI (`GameCanvas`, `GrimoirePanel`, `TokenCodeEditor`, `ChronoTracerPanel`, `CreatorStudio`, `ShooterStudio`, `ArenaStudio`, `AlchemyStudio`, `ArcadeStudio`, `MiniRpgStudio`, `CampWorldModal`, `PatentExportModal`, `SphinxRiftModal`, `CodexModal`, `CampModal`, `LevelMapModal`, `VictoryModal`, `PixelIcons`...)
- `server/aiProxy.mjs` — опциональный Node-прокси `/api/ai/*` на `@google/genai` (API-ключ не попадает в клиентский бандл `dist/DGame.html`)
- `tests/` — автотесты (`pathfinding.test.ts`, `simulation.test.ts`, `stage0.test.ts`, `stage1.test.ts`, `stage2.test.ts`, `stage3.test.ts`, `stage4.test.ts`) + Playwright E2E (`scripts/e2e_acceptance.py`)
