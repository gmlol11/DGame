# Техническое задание MVP и Целевая Архитектура Платформы (Фазы 1–5)

## 1. Текущий реализованный фундамент (Фаза 1: MVP Главы 1, 1.1–1.5)

* **Стек и сборка:** React 18 + TypeScript + Vite 5 + TailwindCSS v4 + кастомные стилевые модули (`src/index.css`, `navigation.css`, `scene.css`, `grimoire.css`) + Vitest + упаковщик автономного HTML (`scripts/build-standalone.mjs` → `dist/DGame.html`). Кросс-девайс интерфейс под ноутбук (клавиатура/мышь, `>= 960 px` две колонки) и планшет/смартфон (`<= 959 px` вкладки «Карта / Задание», тап-навигация BFS, экранный D-pad, кнопки `±`, обёртка `"…"`, кнопочный/drag Парсонс, минимальные зоны нажатия `>= 44×44` CSS px).
* **Ключевые модули `src/` и графика:**
  * [src/engine/sprites.ts](file:///Users/gmlol/projects/DGame/src/engine/sprites.ts) и [src/engine/lighting.ts](file:///Users/gmlol/projects/DGame/src/engine/lighting.ts) — процедурный Hi-Bit Pixel Art `48×48` (`576×480`), освещение, хроматический глитч, луч сканирования, волна стабилизации, маркеры онбординга.
  * [src/assets/](file:///Users/gmlol/projects/DGame/src/assets) и `tools/build_rune_font.py` — сумеречная панорама `chapter-dusk.png` и локальный кириллический пиксельный шрифт `DGame Runes` (`dgame-runes.woff`, вес `400`).
  * [src/components/PixelIcons.tsx](file:///Users/gmlol/projects/DGame/src/components/PixelIcons.tsx) и [src/components/GameDialog.tsx](file:///Users/gmlol/projects/DGame/src/components/GameDialog.tsx) — единый пиксельный кристалл `PixelShard` (`16×16`) + `pluralShards`, `16×16` спрайты экипировки в Лагере `EquipmentSprite`, а также модальный контейнер `<dialog>` с закрытием по `Escape` и возвратом фокуса на кнопку-источник.
  * [src/engine/simulation.ts](file:///Users/gmlol/projects/DGame/src/engine/simulation.ts) и [src/engine/pathfinding.ts](file:///Users/gmlol/projects/DGame/src/engine/pathfinding.ts) — детерминированная симуляция `1.1–1.5`, перехват ошибок (`NameError`, `ValueError`, `IndentationError`), двойной прогон, вариативность мини-босса и BFS-поиск пути (без преждевременного выхода через портал на маршруте к сундуку).
  * [src/engine/explain.ts](file:///Users/gmlol/projects/DGame/src/engine/explain.ts) — живой перевод значений переменных на русский язык и шпаргалка синтаксиса.
  * [src/data/englishRunes.ts](file:///Users/gmlol/projects/DGame/src/data/englishRunes.ts) и [src/audio/speech.ts](file:///Users/gmlol/projects/DGame/src/audio/speech.ts) — 14 английских рун, Дешифратор Рун и озвучка `en-US`.
  * [src/audio/synth8bit.ts](file:///Users/gmlol/projects/DGame/src/audio/synth8bit.ts) и [src/engine/storage.ts](file:///Users/gmlol/projects/DGame/src/engine/storage.ts) — процедурный 8-bit звук и устойчивый `localStorage` (ключ `debug_gauntlet_save_v1`).
  * [tests/pathfinding.test.ts](file:///Users/gmlol/projects/DGame/tests/pathfinding.test.ts) и [tests/simulation.test.ts](file:///Users/gmlol/projects/DGame/tests/simulation.test.ts) — `8/8` автотестов маршрутов, сценариев `1.1–1.5`, рун и живых пояснений; UI-приёмка подтверждена в headless Chrome на ширинах `1440`, `1180`, `960`/`959`, `820×1180` и `390×844` (см. [RETRO-ACCEPTANCE-REPORT.md](./RETRO-ACCEPTANCE-REPORT.md)).

---

## 2. Целевая архитектура масштабирования (Фазы 2–5)

### 2.1. Собственный безопасный пошаговый интерпретатор Python (`src/engine/pyRunner.ts`)
Для Глав 2–6 (циклы `for`/`while`, ветвления, списки, функции, мини-аркады) вместо стороннего тяжёлого WASM-рантайма проектируется лёгкий **детерминированный степ-интерпретатор подмножества Python на TypeScript**:
* **Безопасность и защита от зависаний:** жёсткий лимит `MAX_EXECUTION_STEPS = 500` на запуск (мгновенно ловит бесконечные `while True:` и выводит объяснение Ворона).
* **Нативная поддержка Хроно-трассировщика:** каждый шаг возвращает снимок `{ lineNumber, variablesSnapshot, worldCommands[] }`, позволяя проигрывать цикл на Canvas покадрово с паузой и подсветкой текущей строки.
* **Дружелюбная диагностика ошибок:** перехват `SyntaxError`, `IndentationError`, `NameError`, `TypeError`, `IndexError`, `InfiniteLoopError` с привязкой к номеру строки и человеческим объяснением для 5-классника.
* **Гибридный ввод для планшета:** `TokenCodeEditor.tsx` позволяет собирать код как касаниями по палитре токенов (`for`, `i`, `in range()`, `if`, `==`, `and`, `def`, авто-отступ), так и обычной клавиатурой.

### 2.2. Подсистема Конструктора Творений и Шаринга (`src/engine/creator.ts`)
* Единый формат пользовательских проектов `CustomCreationV1` (поддерживает 4 шаблона: *Лабиринт Главы 1*, *Тир/Узор Главы 2*, *Скрипт Голема Главы 3*, *Мини-RPG / Мини-Аркада Глав 5–6*).
* **Валидатор проходимости перед публикацией:** встроенная проверка BFS + симуляции гарантирует, что автор сам не создал непроходимый или сломанный уровень (кнопка «Сыграй и проверь свой уровень перед сохранением»).
* **Шаринг:** сериализация в компактную строку (`#play=...` base64url / JSON-файл) для мгновенной отправки папе или одноклассникам без обязательной регистрации.

### 2.3. Языковой движок `EnglishEngine v2` (`src/engine/englishEngine.ts`)
* Расширение `EnglishRuneDef`: добавление `modeType` (`decode` | `listen` | `spell` | `match` | `voice`) и пула слов до 80–100 рун по всем 6 Главам.
* **Модуль SRS («Тускнеющие руны»):** хранение для каждого слова `{ strength: 0..5, lastReviewedAt: number, nextDueAt: number }`. При входе в Кодекс или по таймеру дня просроченные руны помечаются для быстрого 30-секундного повторения.
* **Аудио/Речь:** базово `window.speechSynthesis` (`en-US`) и опциональный `SpeechRecognition` для бонусных заданий; при подключении AI-бэкенда — высококачественная озвучка и транскрибация.

### 2.4. Многослойные спрайты и Интерактивный Лагерь-Хаб (`src/engine/campWorld.ts`)
* Рефакторинг `sprites.ts` к композитингу слоёв героя: `baseBody + hatLayer + cloakLayer + gauntletLayer + footstepParticles`.
* Лагерь Мага становится полноценной картой `12×10` на `GameCanvas` с размещаемыми предметами из инвентаря базы (`campLayout: { itemId, x, y }[]`), взаимодействием с Боевым Манекеном и Стендом Трофеев.

### 2.5. Движок Арены Големов и Мини-Аркад (`src/engine/arenaSim.ts`, `src/engine/arcadeSim.ts`)
* **Арена Големов:** тиковая симуляция боя на сетке с простым Python API для скрипта ученика (`enemy_dist`, `hero_hp`, `move_to()`, `attack()`, `heal()`, `shield()`).
* **Мини-Аркада:** 60fps цикл с привязкой к пользовательским функциям `on_start()` и `on_tick(dt)` на безопасном API объектов сцены (`player.x`, `player.vx`, `score`, `spawn_star()`).

### 2.6. Архитектура AI-интерактивности (`server/` Proxy + `@google/genai`)
* **Правило безопасности:** API-ключ Gemini хранится **только на сервере** (`server/` или serverless-функции); фронтенд общается через REST-эндпоинты `/api/ai/*` с лимитами частоты запросов и родительским тумблером включения AI.
* **SDK и модели (`@google/genai >= 3.5.0`, `client.interactions.create`):**
  1. `POST /api/ai/raven-review` (`gemini-4-hydrogen`): принимает условие уровня, код ученика и лог ошибки; системная инструкция запрещает выдавать готовый код — возвращает хвалу + 1 наводящий вопрос для 10-летнего ребёнка.
  2. `POST /api/ai/generate-room` (`gemini-4-hydrogen`, структурированный JSON): генерирует карту `12×10`, объекты и русско-английские подсказки по теме запроса; клиент прогоняет `findPath()` (BFS) для гарантии проходимости перед стартом.
  3. `POST /api/ai/sphinx-chat` (`gemini-3.5-flash-lite`): безопасный короткий диалог на простом английском с опорой строго на массив `unlockedEnglishIds` ученика + опциональный перевод сложных слов.
  4. `POST /api/ai/arena-commentary` (`gemini-3.5-flash-lite`): генерация живых 8-bit комментариев боя и подбор скрипта противника под уровень ученика.
  5. `POST /api/ai/minigame-scaffold` (`gemini-4-hydrogen`): генерация стартового шаблона мини-игры в Кузнице с 2–3 намеренными обучающими багами.
  6. *(Опционально)* `gemini-3.8-flash-lite-tts` и `gemini-3.5-transcribe` для студийной озвучки и проверки произношения.
* **Обязательный фолбэк:** при отсутствии интернета или ключа игра полностью работоспособна локально.

### 2.7. Эволюция сохранения (`SaveData v2`)
* Версионированная миграция с `v1` (`debug_gauntlet_save_v1`) в `v2` с сохранением всего текущего прогресса игрока.
* Новые поля: `englishSrs: Record<string, SrsState>`, `equippedHat`, `equippedTrail`, `equippedTheme`, `campPlacements`, `creations: CustomCreationV1[]`, `guildRank`, `chapterExams`, `statsForParent` (счётчики ошибок по типам для Отчёта Наставника), `aiEnabled`.

---

## 3. Детальный план задач реализации (Backlog по шагам)

### Пакет задач A — Завершение Главы 1 и Языковой апгрейд (Итерация 2)
1. Добавить `SaveData v2` и миграцию в `storage.ts`.
2. Реализовать 3 новые механики английского (`listen`, `spell`, `match`) + SRS-состояние в `englishRunes.ts`, `GrimoirePanel.tsx` и `CodexModal.tsx`.
3. Добавить уровни `1.6–1.9` в `levels.ts` / `simulation.ts` (арифметика, счётчики, комбинированный дебаг, Экзамен Катакомб).
4. Реализовать **Продукт 1.10 «Конструктор Сейфа-Лабиринта»** (`CreatorModal` / режим редактирования сетки + шаринг по URL-хэшу).
5. Добавить экран **Панель Наставника / Отчёт для родителя** + многослойную кастомизацию спрайтов (`hat`, `trail`, темы Гримуара).
6. Покрыть всё автотестами `Vitest` (миграция `v1 -> v2`, SRS, уровни `1.6–1.10`, валидатор пользовательских карт).

### Пакет задач B — Python-интерпретатор, Хроно-трассировщик и Глава 2 (Итерация 3)
1. Реализовать и протестировать `pyRunner.ts` (переменные, арифметика, `for range`, `while`, `if`, защита `MAX_STEPS`, снимки трассировки).
2. Добавить компонент `ChronoTracerPanel.tsx` и `TokenCodeEditor.tsx` (для планшетов).
3. Собрать **Главу 2 (2.1–2.10)** + 12 новых английских рун + **Продукт 2.10 «Пиксельный Тир и Аниматор Щитов»**.

### Пакет задач C — Интерактивный Лагерь, Глава 3 и Арена Големов (Итерация 4)
1. Построить карту Лагеря на `GameCanvas` с расстановкой купленных предметов и Боевым Манекеном.
2. Реализовать движок `arenaSim.ts` и интерфейс программирования ИИ-голема.
3. Собрать **Главу 3 (3.1–3.10)** + **Продукт 3.10 «Боевой Голем»** + Звания Гильдии и ежедневные Баг-Контракты.

### Пакет задач D — Главы 4–6, Финал и AI-модули (Итерация 5)
1. Расширить `pyRunner.ts` поддержкой списков, функций `def`/`return`, словарей и 2D-событий.
2. Собрать Главы 4, 5 и 6 + **Продукты 4.10, 5.10, 6.10** + генератор именного **Королевского Патента Архимага** (Canvas-to-PNG экспорт).
3. Поднять серверный прокси `/api/ai/*` на `@google/genai` и подключить: Умного Ворона, Генератор комнат «Бесконечный Разлом» (с BFS-валидацией), Таверну Сфинкса, Комментатора Арены и AI-Соавтора мини-игр.
4. Провести нагрузочное/регрессионное тестирование на ноутбуке и сенсорных планшетах (Safari iPadOS / Chrome Android).
