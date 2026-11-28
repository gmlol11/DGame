# Отчёт о доработке и приёмке ретро-интерфейса (Глава 1)

Дата фиксации: **27 ноября 2026**  
Основание: [ANTIGRAVITY-RETRO.md](./ANTIGRAVITY-RETRO.md) и ретро-эталон `DGame-retro.html`.

---

## 1. Исправленные расхождения и доработки поверх макета

1. **Экипировка в Лагере (`16 × 16`) — [PixelIcons.tsx](../src/components/PixelIcons.tsx), [CampModal.tsx](../src/components/CampModal.tsx), [navigation.css](../src/components/navigation.css):**
   - Заменён трёхцветный swatch `.nav-swatch` на рамку `.nav-item-icon` с пиксельными SVG `EquipmentSprite` (`32×32`, `viewBox="0 0 16 16"`, `shapeRendering="crispEdges"`).
   - Добавлены силуэты трёх категорий: `cloak` (капюшон и мантия), `gauntlet` (рукавица по знаку в шапке с руническим камнем), `familiar` (ворон/феникс и мини-голем по спрайтам `RavenFamiliar`), раскрашенные из `primaryColor` / `secondaryColor` / `accentColor` в `src/data/meta.ts`.
   - Тексты кнопок «Выбрано» / «Выбрать» и стоимость сохранены текстом; доступная метка задаётся один раз через `aria-label`.

2. **Единый пиксельный осколок и однозначные подписи — [PixelIcons.tsx](../src/components/PixelIcons.tsx), [RavenFamiliar.tsx](../src/components/RavenFamiliar.tsx), [VictoryModal.tsx](../src/components/VictoryModal.tsx), [CodexModal.tsx](../src/components/CodexModal.tsx), [App.tsx](../src/App.tsx), [simulation.ts](../src/engine/simulation.ts), [levels.ts](../src/data/levels.ts), [game.ts](../src/types/game.ts):**
   - Удалены системные эмодзи `💎` (подтверждено отсутствием в `src/` и итоговом DOM).
   - Создан единый пиксельный SVG `PixelShard` (`aria-hidden="true"`) и склонятор `pluralShards`.
   - Поля `rewardShards` и `rewardLabel` вынесены в `RavenMessage`:
     - обратная связь Ворона, компактное уведомление карты и Экзамен Рун показывают `Награда за перевод:` / `Награда за сундук:` / `Награда:` + `<PixelShard /> +N осколок/осколка/осколков`;
     - Лагерь показывает `Баланс: <PixelShard /> N осколков`;
     - Окно победы показывает `Награда за уровень:`, `Награда за достижение «...»:` и отдельной строкой `Текущий баланс:` с `PixelShard`.
   - Декоративный `<PixelShard />` скрыт от программ чтения с экрана (`aria-hidden="true"`), благодаря чему текст и число озвучиваются ровно один раз.

3. **Короткие и длинные подсказки + экран `390 px` — [grimoire.css](../src/components/grimoire.css), [index.css](../src/index.css), [RavenFamiliar.tsx](../src/components/RavenFamiliar.tsx):**
   - В `.grm-feedback` короткий заголовок (`> strong`) остаётся по центру, а абзац объяснения `p`, фрагменты кода `.grm-code` и строка награды `.grm-reward` выровнены слева в одной колонке.
   - На узких экранах (`<= 580 px`) уменьшены вертикальные отступы баннера уровня и шапки Гримуара, а в `RavenFamiliar` добавлен `scrollIntoView({ block: 'nearest' })` на `.grm-feedback`, чтобы при ширине `390×844` ученик одновременно видел текст ошибки и кнопки повторного ввода / кнопку «Запустить код».

4. **Контраст панорамы и шрифт заголовков — [index.css](../src/index.css), [navigation.css](../src/components/navigation.css):**
   - Добавлен затемняющий слой `.level-intro::after` и усилена тень `.level-goal` поверх светлого окна башни на [chapter-dusk.png](../src/assets/chapter-dusk.png).
   - В `.nav-dialog-heading h2` исправлен вес `500` → `400`, благодаря чему `"Лагерь"` и `"Уровень 1.1 пройден"` рендерятся шрифтом `DGame Runes` (`src/assets/dgame-runes.woff`), а не системным fallback-шрифтом.

---

## 2. Матрица проверок (Сборка, Автотесты, Chrome Playwright)

### 2.1. Тесты и сборка

- `npm test` (`vitest run`): **`2 passed (2)`**, **`8 passed (8)`** (`tests/pathfinding.test.ts` — `2`, `tests/simulation.test.ts` — `6`).
- `npm run build` (`tsc -b && vite build && node scripts/build-standalone.mjs`): сборка прошла без ошибок, собран [dist/DGame.html](../dist/DGame.html) (`318K`).

### 2.2. Прогон в браузере (headless Google Chrome, `deviceScaleFactor=2`)

Проверки выполнялись как на автономном [dist/DGame.html](../dist/DGame.html) по `file://`, так и на локальном предпросмотре `http://localhost:4173/`:

| Разрешение / Режим | Что проверено | Результат |
| --- | --- | --- |
| `1440×900` (`file://`) | Загрузка шрифта `DGame Runes:400`, панорама `chapter-dusk.png`, 3 вкладки Лагеря (16×16 миниатюры и `Баланс`), ошибка руны и 3-я подсказка (`weight = 0`), полное прохождение `1.1` (`weight=25`, `can_push=True` → валун → портал), окно победы и сохранность прогресса в `Уровни`/`Кодекс` после `reload`, `1.2` Файрвол Predict, `1.4` Парсонс (перестановка + отступ + 2 прогона), `1.5` (2 объекта + клик по клетке `(9, 5)` на `canvas`), `Tab`/`Enter`/`Escape` на «Кодексе» (возврат фокуса на кнопку без сдвига героя), `0` ошибок в консоли | Пройдено |
| `1180×820` (`http`) | Двухколоночная вёрстка (карта слева, Гримуар справа), контраст панорамы, зоны нажатия `>= 44×44` CSS px, `scrollWidth <= innerWidth` | Пройдено |
| `820×1180` + переходы `960×800` ↔ `959×800` (`has_touch=True`) | Переключение вкладок «Карта / Задание», сохранение активной вкладки и прогресса перевода при смене ориентации/порога `959/960` | Пройдено |
| `390×844` (`has_touch=True`) | Отсутствие горизонтальной прокрутки, видимые кнопки `>= 44×44` CSS px, одновременная видимость ошибки руны и вариантов ответа, а также ошибки компиляции (`weight=1000`) и кнопки «Запустить код» на одном экране | Пройдено |

> Примечание: в данной среде проверка планшетного и мобильного размеров (`820×1180`, `390×844`) проводилась через эмуляцию viewport и touch-событий в headless Chrome (`has_touch=True`); проверка на физическом iPad (Safari iPadOS) не запускалась.
