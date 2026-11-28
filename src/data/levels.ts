import { LevelDef, LevelId } from '../types/game';
import { createDefaultMazeConfig, compileCustomMazeToLevel } from '../engine/creator';
import { CHAPTER_2_LEVELS } from './chapters/chapter2';
import { CHAPTER_3_LEVELS } from './chapters/chapter3';
import { CHAPTER_4_LEVELS } from './chapters/chapter4';
import { CHAPTER_5_LEVELS } from './chapters/chapter5';
import { CHAPTER_6_LEVELS } from './chapters/chapter6';
import { parseMap } from './mapHelper';

export const CHAPTER_1_LEVELS: Record<LevelId, LevelDef> = {
  '1.1': {
    id: '1.1',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.1',
    title: 'Тяжелое наследие',
    subtitle: 'Переменные int и bool',
    conceptTag: 'int & bool',
    storyIntro:
      'Синтаксический Разлом утяжелил Древний Валун до 1000 пудов и отключил его сдвиг. Вскрой код валуна Дебагперчаткой!',
    objectiveText:
      'Сдвинь Валун Предков с прохода и дойди до синего портала.',
    map: parseMap([
      '############',
      '#T##T##T##T#',
      '############',
      '#T#T########',
      '#...########',
      '#......C...#',
      '####.#######',
      '####......P#',
      '###T##T##T##',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 7 },
    chests: [
      {
        id: 'chest_1_1_secret',
        x: 8,
        y: 5,
        shards: 25,
        secret: true,
        label: 'Тайный сундук за стеной',
      },
    ],
    npcs: [],
    objects: [
      {
        id: 'boulder_1',
        name: 'Валун_Предков',
        displayName: 'Валун Предков',
        visualType: 'boulder',
        x: 4,
        y: 5,
        mode: 'modify',
        loreDesc: 'Огромная рунная глыба. Физика мира подчиняется её переменным.',
        passportFacts: [
          'Герой может сдвинуть камень, только если его вес не больше 50 пудов.',
          'Если вес больше 50 — камень не сдвинется, даже если разрешить толкать.',
          'При весе 0 камень становится невесомым: толкни его вправо — возможно, он пробьёт треснувшую стену!',
        ],
        runeIds: ['rune_weight', 'rune_push', 'rune_bool'],
        readOnlyHeader: ['# Свиток объекта: Валун_Предков'],
        slots: [
          {
            key: 'weight',
            type: 'int',
            label: 'Вес (int)',
            ruMeaning: 'вес камня',
            defaultValue: '1000',
            comment: '# Целое число (без кавычек)',
            min: 0,
            max: 1000,
            step: 5,
          },
          {
            key: 'can_push',
            type: 'bool',
            label: 'Можно толкать (bool)',
            ruMeaning: 'можно ли толкать',
            defaultValue: 'False',
            comment: '# Переключатель: True (Да) или False (Нет)',
          },
        ],
      },
    ],
    initialRavenGreeting:
      'Выбери валун на карте, чтобы узнать, почему он не двигается.',
    socraticHints: [
      'Герой может сдвинуть камень весом до 50 пудов. Какой параметр ещё разрешает его толкать?',
      'Введи в `weight` число от 1 до 50 и выбери `can_push = True`. Запусти код и толкни камень вправо.',
      'Хочешь открыть тайник за треснувшей стеной? Попробуй сделать валун полностью невесомым: `weight = 0`!',
    ],
    bestiaryUnlockIds: ['var_int', 'var_bool'],
    parCompiles: 1,
  },

  '1.2': {
    id: '1.2',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.2',
    title: 'Призрачная переправа',
    subtitle: 'PRIMM Predict и координаты (x, y)',
    conceptTag: 'PRIMM + Координаты',
    storyIntro:
      'Река лавы рассекла катакомбы, а Рунический Мост завис в стороне как бестелесный призрак. Сначала пройди Файрвол Перчатки!',
    objectiveText:
      'Вычисли колонку X лавы, сделай мост твёрдым и перенеси его над рекой.',
    showCoordinates: true,
    map: parseMap([
      '############',
      '#T##T~T##T##',
      '#....~.....#',
      '#....~.....#',
      '#....~.....#',
      '#....~....P#',
      '#....~.....#',
      '#....~.....#',
      '#T###~###T##',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      {
        id: 'chest_1_2',
        x: 9,
        y: 2,
        shards: 20,
        label: 'Сундук на том берегу',
      },
    ],
    npcs: [],
    objects: [
      {
        id: 'bridge_1',
        name: 'Мост_Переправы',
        displayName: 'Призрачный Мост',
        visualType: 'bridge',
        x: 2,
        y: 5,
        mode: 'modify',
        loreDesc: 'Эфирная платформа переправы. Сейчас её координаты и плотность сбиты.',
        passportFacts: [
          'На верхней линейке карты клетки по горизонтали (ось X) пронумерованы с 0.',
          'Чтобы мост соединил оба берега, его нужно поставить ровно в колонку с лавой.',
          'По призрачному мосту (False) нельзя пройти — нужна твёрдость (True).',
        ],
        runeIds: ['rune_bridge', 'rune_solid'],
        firewall: {
          id: 'fw_1_2',
          title: 'Файрвол Перчатки: Предсказание (Predict)',
          prompt:
            'Посчитай клетки по верхней шкале X (начиная с 0). В какой колонке X сейчас течёт лава и что произойдёт с героем при текущем коде?',
          codeSnippet: [
            'bridge_x = 2',
            'bridge_y = 5',
            'is_solid = False',
          ],
          options: [
            {
              id: 'a',
              text: 'Лава на X = 4; при is_solid = False мост просто светится',
              isCorrect: false,
              feedback:
                'Пересчитай с самой левой стены: 0, 1, 2, 3, 4... Лава на следующей клетке! А если is_solid = False — мост не держит вес.',
            },
            {
              id: 'b',
              text: 'Лава на X = 5; если шагнуть на мост с is_solid = False — провалишься',
              isCorrect: true,
              feedback:
                'Точно в цель! Счёт идёт с 0, значит лава на X = 5, а призрачный мост нужно сделать твёрдым (`is_solid = True`).',
            },
            {
              id: 'c',
              text: 'Лава на X = 6; мост сам сдвинется при касании',
              isCorrect: false,
              feedback:
                'Ты посчитал на 1 клетку дальше, чем нужно! Начни счёт с крайней левой стены `X = 0`.',
            },
          ],
        },
        readOnlyHeader: ['# Свиток объекта: Мост_Переправы', 'bridge_y = 5'],
        slots: [
          {
            key: 'is_solid',
            type: 'bool',
            label: 'Твёрдость (bool)',
            ruMeaning: 'мост твёрдый',
            defaultValue: 'False',
            comment: '# True — можно идти, False — призрак',
          },
          {
            key: 'bridge_x',
            type: 'int',
            label: 'Позиция X (int)',
            ruMeaning: 'позиция моста по X',
            defaultValue: '2',
            comment: '# Номер колонки, куда поставить мост',
            min: 1,
            max: 10,
            step: 1,
          },
        ],
      },
    ],
    initialRavenGreeting:
      'Найди реку на карте. Число над ней подскажет, куда перенести мост.',
    socraticHints: [
      'Посмотри на цифры в самом верху карты: какая цифра висит ровно над рекой лавы?',
      'Нужно поменять две переменные: сделать мост твёрдым (`is_solid = True`) и вписать номер колонки лавы в `bridge_x`.',
      'На другом берегу вверху `(9, 2)` ждёт сундук с Осколками Кода!',
    ],
    bestiaryUnlockIds: ['coords_xy'],
    parCompiles: 1,
  },

  '1.3': {
    id: '1.3',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.3',
    title: 'Стражник с чужим именем',
    subtitle: 'Строки (str), кавычки и тревога',
    conceptTag: 'str & Кавычки',
    storyIntro:
      'Рунный Голем у Врат забыл слово пароля: вместо названия гильдии у него в памяти записано число 404, и ревёт сирена!',
    objectiveText:
      'Научи стража пускать гильдию Магов и отключи сигнал тревоги.',
    map: parseMap([
      '############',
      '#T###T###T##',
      '#....#.....#',
      '#....#.....#',
      '#....#.....#',
      '#.........P#',
      '#....#.....#',
      '#....#.....#',
      '#T###T###T##',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      {
        id: 'chest_1_3',
        x: 9,
        y: 7,
        shards: 20,
        label: 'Казна Стража Врат',
      },
    ],
    npcs: [],
    objects: [
      {
        id: 'guard_1',
        name: 'Страж_Врат',
        displayName: 'Страж Врат',
        visualType: 'guard',
        x: 5,
        y: 5,
        mode: 'modify',
        loreDesc: 'Каменный стражник прохода. Пропускает только свою гильдию при тихой сирене.',
        passportFacts: [
          'Мы ученики ордена «Маги». Именно это слово должно стоять в переменной допуска.',
          'В Python любой текст обязательно берётся в кавычки `"Маги"` — без них это имя переменной!',
          'Пока включена тревога (`alarm_active = True`), врата заблокированы.',
        ],
        runeIds: ['rune_allowed', 'rune_alarm'],
        readOnlyHeader: ['# Свиток объекта: Страж_Врат'],
        slots: [
          {
            key: 'allowed_guild',
            type: 'str',
            label: 'Гильдия допуска (str)',
            ruMeaning: 'кого пропускать',
            defaultValue: '404',
            placeholder: 'Напиши слово в "..."',
            comment: '# Текст обязательно в кавычках "..."!',
          },
          {
            key: 'alarm_active',
            type: 'bool',
            label: 'Тревога (bool)',
            ruMeaning: 'сирена включена',
            defaultValue: 'True',
            comment: '# True — сирена орёт, False — тишина',
          },
        ],
      },
    ],
    initialRavenGreeting:
      'Страж повторяет число 404 вместо названия твоей гильдии. Помоги ему вспомнить слово.',
    socraticHints: [
      'Если написать просто `Маги` без кавычек, Python подумает, что это имя переменной, а не слово! Нажми кнопку `"…"` или добавь кавычки сам.',
      'Правильный пароль: `"Маги"` (в кавычках!), и не забудь отключить сирену (`alarm_active = False`).',
      'Когда Страж посторонится, загляни вниз за сундуком `(9, 7)` перед входом в портал!',
    ],
    bestiaryUnlockIds: ['var_str'],
    parCompiles: 1,
  },

  '1.4': {
    id: '1.4',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.4',
    title: 'Проклятие Дня Сурка',
    subtitle: 'Задача Парсонса: порядок, отступ и сброс',
    conceptTag: 'Инициализация + Парсонс',
    storyIntro:
      'Хроно-Ключ должен дважды подряд проехать от точки 2 до алтаря X = 6. Без сброса старта второй запуск уносит его в пропасть!',
    objectiveText:
      'Собери алгоритм из строк, проверь отступ и запусти двойную проверку.',
    showCoordinates: true,
    map: parseMap([
      '############',
      '#T###T###T##',
      '#..#~~~~#..#',
      '#..#~~~~#..#',
      '#..#~~~~#..#',
      '#..======.P#',
      '#..#~~~~#..#',
      '#..#~~~~#..#',
      '#T###T###T##',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      {
        id: 'chest_1_4',
        x: 10,
        y: 2,
        shards: 25,
        label: 'Хроно-сундук',
      },
    ],
    npcs: [],
    objects: [
      {
        id: 'chrono_golem',
        name: 'Свиток_Телепорта',
        displayName: 'Хроно-Ключ (Парсонс)',
        visualType: 'golem_key',
        x: 2,
        y: 5,
        mode: 'parsons',
        loreDesc:
          'Свиток раскололся на строки! Собери правильный порядок запуска, расставь отступ и отбрось ловушки.',
        passportFacts: [
          'Алтарь находится на координате X = 6.',
          'Свиток запустят ДВАЖДЫ подряд: поэтому в самом начале нужно явно задать старт `2` и сбросить туда `x`.',
          'Для строки внутри условия `if x == 6:` нужен отступ в четыре пробела.',
        ],
        runeIds: ['rune_start', 'rune_if', 'rune_open_gate'],
        readOnlyHeader: ['# Дефрагментация свитка (Задача Парсонса)'],
        parsonsPool: [
          {
            id: 'p_step1',
            code: 'x = x + 2',
            ruHint: 'прибавить к x ещё 2 шага',
          },
          {
            id: 'p_distractor_999',
            code: 'start_x = 999',
            ruHint: 'задать старт = 999',
            isDistractor: true,
            distractorHint: 'Карр! `start_x = 999` — это ловушка! Голем улетел далеко за край карты!',
          },
          {
            id: 'p_open',
            code: 'open_gate = True',
            ruHint: 'открыть ворота = Да (нужен отступ после if!)',
          },
          {
            id: 'p_init',
            code: 'start_x = 2',
            ruHint: 'запомнить старт = 2',
          },
          {
            id: 'p_check',
            code: 'if x == 6:',
            ruHint: 'если x дошёл до 6:',
          },
          {
            id: 'p_distractor_lock',
            code: 'open_gate = False',
            ruHint: 'открыть ворота = Нет (запереть путь)',
            isDistractor: true,
            distractorHint: 'Упс! `open_gate = False` — плашка-вредитель, которая снова запирает проход!',
          },
          {
            id: 'p_reset',
            code: 'x = start_x',
            ruHint: 'сбросить позицию x в старт',
          },
          {
            id: 'p_step2',
            code: 'x = x + 2',
            ruHint: 'прибавить к x ещё 2 шага',
          },
        ],
      },
    ],
    initialRavenGreeting:
      'У Хроно-Ключа перепутаны строки программы. Начни с того, где он должен стоять перед каждым запуском.',
    socraticHints: [
      'Если не сбросить `x = start_x` после `start_x = 2`, то на первом прогоне голем дойдёт до 6, а на втором уедет с 6 в 10!',
      'Из точки `2` до алтаря `6` нужно сделать два шага по `+2` (`x = x + 2` два раза).',
      'После `if x == 6:` поставь `open_gate = True` с отступом в четыре пробела. Строки с `999` и `False` здесь лишние.',
    ],
    bestiaryUnlockIds: ['state_init', 'parsons_indent'],
    parCompiles: 1,
  },

  '1.5': {
    id: '1.5',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.5',
    title: 'Свихнувшийся Арбалет',
    subtitle: 'Босс: два решения и два объекта',
    conceptTag: 'Синтез + Вариативность',
    storyIntro:
      'Автоматическая Баллиста нацелена на героя, путь охраняют гоблины, а выход закрыт Магическим Барьером. Реши задачу своим способом!',
    objectiveText:
      'Обезвредь или перенацель Баллисту, затем отключи Магический Барьер и войди в Портал.',
    map: parseMap([
      '############',
      '#T###T###T##',
      '#.........##',
      '#.#####.####',
      '#.....#..###',
      '#.........P#',
      '#.....#..###',
      '#.#####..###',
      '#T###T###T##',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      {
        id: 'chest_1_5',
        x: 9,
        y: 2,
        shards: 35,
        label: 'Трофейный сундук босса',
      },
    ],
    npcs: [
      { id: 'goblin_1', visualType: 'goblin', x: 5, y: 5, label: 'Гоблин-Щитовик' },
      { id: 'goblin_2', visualType: 'goblin', x: 6, y: 5, label: 'Гоблин-Разбойник' },
    ],
    objects: [
      {
        id: 'ballista_1',
        name: 'Баллиста',
        displayName: 'Осадная Баллиста',
        visualType: 'ballista',
        x: 3,
        y: 4,
        mode: 'modify',
        loreDesc: 'Автоматическая турель. Может стрелять по врагам или быть обесточена.',
        passportFacts: [
          'Сейчас турель нацелена на `"hero"` (на тебя!).',
          'Тактика 1 (Штурм): направь её на врагов — слово `"goblin"` в кавычках, при ненулевом боезапасе.',
          'Тактика 2 (Стелс): обнули боезапас (`0`), и тогда сможешь прокрасться по верхнему тоннелю за спинами гоблинов!',
        ],
        runeIds: ['rune_target', 'rune_ammo', 'rune_goblin'],
        readOnlyHeader: ['# Свиток объекта: Баллиста'],
        slots: [
          {
            key: 'target',
            type: 'str',
            label: 'Цель (str)',
            ruMeaning: 'в кого стрелять',
            defaultValue: '"hero"',
            placeholder: '"hero" или ...',
            comment: '# Строка в кавычках!',
          },
          {
            key: 'ammo',
            type: 'int',
            label: 'Боезапас (int)',
            ruMeaning: 'сколько болтов заряжено',
            defaultValue: '99',
            comment: '# Целое число снарядов',
            min: 0,
            max: 99,
            step: 1,
          },
        ],
      },
      {
        id: 'barrier_1',
        name: 'Магический_Барьер',
        displayName: 'Магический Барьер',
        visualType: 'barrier',
        x: 9,
        y: 5,
        mode: 'modify',
        loreDesc: 'Силовое поле перед выходом из Катакомб.',
        passportFacts: [
          'Магический барьер работает от логического рубильника (`True` / `False`).',
          'Выключи его после победы над Баллистой, чтобы зайти в финальный портал.',
        ],
        runeIds: ['rune_barrier'],
        readOnlyHeader: ['# Свиток объекта: Магический_Барьер'],
        slots: [
          {
            key: 'barrier_active',
            type: 'bool',
            label: 'Щит активен (bool)',
            ruMeaning: 'включён ли барьер',
            defaultValue: 'True',
            comment: '# Переключи в False, чтобы открыть портал',
          },
        ],
      },
    ],
    initialRavenGreeting:
      'Начни с баллисты. Как пройти мимо неё, если она целится в тебя?',
    socraticHints: [
      'Пока Баллиста целится в `"hero"` и имеет патроны (`ammo > 0`), она сбивает тебя на подходе к центру.',
      'Можно перенацелить баллисту на `"goblin"` (в кавычках!) либо поставить `ammo = 0` и пройти через верхний тоннель.',
      'Когда дойдёшь до выхода справа, нажми на `Магический_Барьер` и выключи щит (`barrier_active = False`).',
    ],
    bestiaryUnlockIds: [],
    parCompiles: 2,
  },

  '1.6': {
    id: '1.6',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.6',
    title: 'Алхимия Маны',
    subtitle: 'Арифметика переменных (+ и *)',
    conceptTag: 'Формулы (+, *)',
    storyIntro:
      'Руническая Сфера пропускает только мага с зарядом ровно 22 единицы маны. Посчитай бонус на каждый кристалл!',
    objectiveText: 'Подбери множитель `bonus`, чтобы сумма `mana` стала равна 22.',
    map: parseMap([
      '############',
      '#T##T###T#T#',
      '#...#####..#',
      '#...#####..#',
      '#...#####..#',
      '#.........P#',
      '#...#####..#',
      '#...#####..#',
      '#T##T###T#T#',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      { id: 'chest_1_6', x: 9, y: 3, shards: 25, label: 'Тайник Алхимика' },
    ],
    npcs: [],
    objects: [
      {
        id: 'alchemy_orb',
        name: 'Сфера_Маны',
        displayName: 'Сфера Маны',
        visualType: 'barrier',
        x: 5,
        y: 5,
        mode: 'modify',
        loreDesc: 'Питается тремя кристаллами и базовой маной (10).',
        passportFacts: [
          'Базовый запас `base_mana = 10`, в сфере закреплены `crystals = 3` кристалла.',
          'В Python умножение `*` выполняется раньше сложения `+`.',
          'Для открытия прохода нужно получить ровно `mana == 22`.',
        ],
        runeIds: ['rune_mana', 'rune_crystal'],
        readOnlyHeader: ['# Свиток объекта: Сфера_Маны', 'base_mana = 10', 'crystals = 3'],
        readOnlyFooter: ['mana = base_mana + crystals * bonus  # Цель: 22'],
        slots: [
          {
            key: 'bonus',
            type: 'int',
            label: 'Бонус кристалла (int)',
            ruMeaning: 'энергия одного кристалла',
            defaultValue: '1',
            min: 0,
            max: 20,
            step: 1,
          },
        ],
      },
    ],
    initialRavenGreeting:
      'Послушай руну `mana`, затем подбери `bonus` так, чтобы `10 + 3 * bonus` дало `22`.',
    socraticHints: [
      'Сначала вычти базовую ману из цели: `22 - 10 = 12`. Сколько должно дать `3 * bonus`?',
      'Подели 12 на 3 кристалла и впиши результат в `bonus`!',
    ],
    bestiaryUnlockIds: ['arith_math'],
    parCompiles: 1,
  },

  '1.7': {
    id: '1.7',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.7',
    title: 'Счётчик Рунного Замка',
    subtitle: 'Накопление значений в переменной',
    conceptTag: 'Счётчики',
    storyIntro:
      'Рунный Замок начинает отсчёт от 2 и ждёт, пока его заряд увеличится ровно до 8.',
    objectiveText: 'Настрой шаг и число повторений, чтобы заряд достиг 8.',
    map: parseMap([
      '############',
      '#T##T###T#T#',
      '#....#.....#',
      '#....#.....#',
      '#....#.....#',
      '#.........P#',
      '#....#.....#',
      '#....#.....#',
      '#T##T###T#T#',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      { id: 'chest_1_7', x: 9, y: 7, shards: 25, label: 'Сундук Счётчика' },
    ],
    npcs: [],
    objects: [
      {
        id: 'counter_seal',
        name: 'Рунный_Замок',
        displayName: 'Рунный Замок',
        visualType: 'guard',
        x: 5,
        y: 5,
        mode: 'modify',
        loreDesc: 'Складывает импульсы поверх начального заряда `charge = 2`.',
        passportFacts: [
          'Начальный заряд замка всегда `2`.',
          'Итог вычисляется формулой `charge = charge + step_power * repeats`.',
          'Нужно получить ровно `8` (например, 2 шага по 3 или 3 шага по 2), при `repeats >= 1`.',
        ],
        runeIds: ['rune_charge', 'rune_steps'],
        readOnlyHeader: ['# Свиток объекта: Рунный_Замок', 'charge = 2'],
        readOnlyFooter: ['charge = charge + step_power * repeats  # Цель: 8'],
        slots: [
          {
            key: 'step_power',
            type: 'int',
            label: 'Сила импульса (int)',
            ruMeaning: 'прибавка за 1 шаг',
            defaultValue: '1',
            min: 1,
            max: 10,
            step: 1,
          },
          {
            key: 'repeats',
            type: 'int',
            label: 'Повторы (int)',
            ruMeaning: 'сколько раз прибавить',
            defaultValue: '1',
            min: 1,
            max: 10,
            step: 1,
          },
        ],
      },
    ],
    initialRavenGreeting:
      'Впиши недостающие буквы в руне `charge` и доведи итоговый заряд с 2 до 8.',
    socraticHints: [
      'Если начать с 2, не хватает `8 - 2 = 6` единиц заряда.',
      'Подойдёт любая пара чисел, произведение которых равно 6 (например `step_power = 3`, `repeats = 2`).',
    ],
    bestiaryUnlockIds: ['counter_update'],
    parCompiles: 1,
  },

  '1.8': {
    id: '1.8',
    chapter: 1,
    kind: 'puzzle',
    numberLabel: '1.8',
    title: 'Два Ключа и Ложный След',
    subtitle: 'Комбинация str, int и bool',
    conceptTag: 'int + str + bool',
    storyIntro:
      'В Казначействе два барьера: сигнальный страж требует кодовое слово и ключ, а внутренний шлюз — вычисленный код доступа.',
    objectiveText: 'Открой оба объекта последовательно и доберись до портала.',
    map: parseMap([
      '############',
      '#T##T##T##T#',
      '#..#....#..#',
      '#..#....#..#',
      '#..#....#..#',
      '#.........P#',
      '#..#....#..#',
      '#..#....#..#',
      '#T##T##T##T#',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      { id: 'chest_1_8', x: 9, y: 3, shards: 30, label: 'Сокровище Казначейства' },
    ],
    npcs: [],
    objects: [
      {
        id: 'signal_gate',
        name: 'Сигнальный_Страж',
        displayName: 'Сигнальный Страж',
        visualType: 'guard',
        x: 3,
        y: 5,
        mode: 'modify',
        loreDesc: 'Первый рубеж: проверяет строку допуска и номер ключа.',
        passportFacts: [
          'Сигнальное слово для открытия — `"open"` (не забудь кавычки!).',
          'Номер ключа гильдии `key_id` должен быть равен `4`.',
        ],
        runeIds: ['rune_key', 'rune_total'],
        readOnlyHeader: ['# Свиток объекта: Сигнальный_Страж'],
        slots: [
          {
            key: 'signal_word',
            type: 'str',
            label: 'Сигнал (str)',
            ruMeaning: 'слово команды',
            defaultValue: '"lock"',
            placeholder: '"open"',
          },
          {
            key: 'key_id',
            type: 'int',
            label: 'Ключ (int)',
            ruMeaning: 'номер ключа',
            defaultValue: '1',
            min: 0,
            max: 20,
            step: 1,
          },
        ],
      },
      {
        id: 'vault_seal',
        name: 'Шлюз_Казны',
        displayName: 'Шлюз Казны',
        visualType: 'barrier',
        x: 8,
        y: 5,
        mode: 'modify',
        loreDesc: 'Второй рубеж: требует вычислить итоговый код 12 и включить пропуск.',
        passportFacts: [
          'Переменная `total = 7`, а формула: `vault_code = total + bonus_num`.',
          'Нужно, чтобы `vault_code` стал равен `12`, а флаг `seal_open = True`.',
        ],
        runeIds: [],
        readOnlyHeader: ['# Свиток объекта: Шлюз_Казны', 'total = 7'],
        readOnlyFooter: ['vault_code = total + bonus_num  # Цель: 12'],
        slots: [
          {
            key: 'bonus_num',
            type: 'int',
            label: 'Добавка (int)',
            ruMeaning: 'число к сумме',
            defaultValue: '0',
            min: 0,
            max: 20,
            step: 1,
          },
          {
            key: 'seal_open',
            type: 'bool',
            label: 'Шлюз открыт (bool)',
            ruMeaning: 'открыть проход',
            defaultValue: 'False',
          },
        ],
      },
    ],
    initialRavenGreeting:
      'Сначала договорись с Сигнальным Стражем на X = 3, затем переключись на Шлюз Казны.',
    socraticHints: [
      'Для Сигнального Стража нужны `"open"` в кавычках и `key_id = 4`.',
      'У Шлюза Казны `7 + 5 = 12`: поставь `bonus_num = 5` и `seal_open = True`.',
    ],
    bestiaryUnlockIds: [],
    parCompiles: 2,
  },

  '1.9': {
    id: '1.9',
    chapter: 1,
    kind: 'exam',
    numberLabel: '1.9',
    title: 'Экзамен Катакомб',
    subtitle: 'Контрольная проверка Главы 1',
    conceptTag: 'Экзамен Главы 1',
    storyIntro:
      'Три печати проверяют, понял ли ты строки, кавычки, числа, булевы флаги и обновление переменных без угадывания!',
    objectiveText: 'Пройди все три испытательные печати и открой путь в Часовую Башню.',
    map: parseMap([
      '############',
      '#T###T###T##',
      '#..#..#....#',
      '#..#..#....#',
      '#..#..#....#',
      '#.........P#',
      '#..#..#....#',
      '#..#..#....#',
      '#T###T###T##',
      '############',
    ]),
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [
      { id: 'chest_1_9', x: 9, y: 2, shards: 35, label: 'Дипломный сундук Катакомб' },
    ],
    npcs: [],
    objects: [
      {
        id: 'exam_str',
        name: 'Печать_Типов',
        displayName: '1. Печать Типов',
        visualType: 'guard',
        x: 3,
        y: 5,
        mode: 'modify',
        loreDesc: 'Проверяет отличие числа `25` от строки `"25"`.',
        passportFacts: [
          'Число пишется без кавычек, а слово-пароль — обязательно в кавычках.',
          'Установи пароль `"code"` (строкой) и числовой код `level_num = 1`.',
        ],
        runeIds: [],
        firewall: {
          id: 'fw_1_9_a',
          title: 'Экзамен: Число или Строка?',
          prompt: 'Что произойдёт в Python при коде `weight = "25"` и попытке выполнить `weight + 5`?',
          codeSnippet: ['weight = "25"', 'total = weight + 5'],
          options: [
            {
              id: 'a',
              text: 'Получится 30, потому что внутри кавычек написаны цифры',
              isCorrect: false,
              feedback: 'В кавычках "25" — это текст (str)! Python не складывает текст с числом напрямую.',
            },
            {
              id: 'b',
              text: 'Ошибка TypeError: нельзя складывать текст "25" и число 5',
              isCorrect: true,
              feedback: 'Верно! Кавычки превращают даже цифры в текст (str).',
            },
            {
              id: 'c',
              text: 'Получится False',
              isCorrect: false,
              feedback: 'Булевы значения тут ни при чём — кавычки задают строку str.',
            },
          ],
        },
        readOnlyHeader: ['# Экзамен: Печать 1'],
        slots: [
          { key: 'seal_str', type: 'str', label: 'Пароль (str)', ruMeaning: 'строка "code"', defaultValue: 'code' },
          { key: 'level_num', type: 'int', label: 'Номер (int)', ruMeaning: 'глава = 1', defaultValue: '0', min: 0, max: 10 },
        ],
      },
      {
        id: 'exam_trace',
        name: 'Печать_Памяти',
        displayName: '2. Печать Памяти',
        visualType: 'golem_key',
        x: 6,
        y: 5,
        mode: 'modify',
        loreDesc: 'Проверяет умение мысленно отследить значения переменных.',
        passportFacts: [
          'Впиши результат выполнения кода: `a = 5`, затем `b = a + 3`.',
          'Переключи проверку `verified = True`.',
        ],
        runeIds: [],
        firewall: {
          id: 'fw_1_9_b',
          title: 'Экзамен: Трассировка переменной',
          prompt: 'Чему будет равен `x` после выполнения трёх строк?',
          codeSnippet: ['x = 4', 'x = x + 2', 'x = 10'],
          options: [
            { id: 'a', text: '6', isCorrect: false, feedback: 'После строки x = 6 идёт новая запись `x = 10`!' },
            { id: 'b', text: '16', isCorrect: false, feedback: 'Последняя строка записывает новое число `10`, а не прибавляет его.' },
            { id: 'c', text: '10 — последняя запись перезаписывает старое значение', isCorrect: true, feedback: 'Отлично! Переменная хранит последнее записанное в неё значение.' },
          ],
        },
        readOnlyHeader: ['# Экзамен: Печать 2', 'a = 5', 'b = a + 3'],
        slots: [
          { key: 'result', type: 'int', label: 'Значение b (int)', ruMeaning: 'ответ a + 3', defaultValue: '0', min: 0, max: 20 },
          { key: 'verified', type: 'bool', label: 'Проверено (bool)', ruMeaning: 'подтверждение', defaultValue: 'False' },
        ],
      },
      {
        id: 'exam_vault',
        name: 'Финальный_Шлюз',
        displayName: '3. Финальный Шлюз',
        visualType: 'barrier',
        x: 8,
        y: 5,
        mode: 'modify',
        loreDesc: 'Заключительная печать перед выходом из Катакомб.',
        passportFacts: ['Чтобы пройти экзамен, отключи тревогу (`alarm = False`) и разреши выход (`can_exit = True`).'],
        runeIds: [],
        readOnlyHeader: ['# Экзамен: Печать 3'],
        slots: [
          { key: 'alarm', type: 'bool', label: 'Тревога (bool)', ruMeaning: 'выключить сирену', defaultValue: 'True' },
          { key: 'can_exit', type: 'bool', label: 'Выход (bool)', ruMeaning: 'разрешить выход', defaultValue: 'False' },
        ],
      },
    ],
    initialRavenGreeting:
      'Пройди все три экзаменационные печати по порядку! Оценка зависит от внимательности.',
    socraticHints: [
      'В первой печати помни про кавычки `"code"` и `level_num = 1`.',
      'Во второй печати `a = 5`, значит `b = a + 3` равно `8`!',
      'В третьей печати выключи тревогу (`False`) и включи выход (`True`).',
    ],
    bestiaryUnlockIds: [],
    parCompiles: 3,
  },

  '1.10': {
    ...compileCustomMazeToLevel(createDefaultMazeConfig()),
    id: '1.10',
    chapter: 1,
    kind: 'product',
    productKind: 'maze_safe',
    numberLabel: '1.10',
    title: 'Конструктор Сейфа-Лабиринта',
    subtitle: 'Твой проект Главы 1: создай, проверь и поделись!',
    conceptTag: 'Продукт Главы 1',
    storyIntro:
      'Ты изучил все основы Главы 1! Построй собственный лабиринт с валуном, стражем пароля, сундуком и проверь его алгоритмом поиска пути (BFS).',
    objectiveText:
      'Спроектируй свой лабиринт в Конструкторе, проверь проходимость BFS и пройди его сам!',
    initialRavenGreeting:
      'Настрой карту лабиринта в Гримуаре, нажми «Проверить проходимость», а затем «Играть в свой уровень»!',
    socraticHints: [
      'Убедись, что от героя до синего портала есть свободная дорога (или проход через валун/стража).',
      'Ты можешь скопировать ссылку `#play=...` и отправить свой уровень другу или родителю!',
    ],
    bestiaryUnlockIds: ['maze_creator'],
    parCompiles: 1,
  },
};

export const CHAPTER_1_ORDER: LevelId[] = [
  '1.1', '1.2', '1.3', '1.4', '1.5',
  '1.6', '1.7', '1.8', '1.9', '1.10',
];

export const CHAPTER_2_ORDER: LevelId[] = [
  '2.1', '2.2', '2.3', '2.4', '2.5',
  '2.6', '2.7', '2.8', '2.9', '2.10',
];

export const CHAPTER_3_ORDER: LevelId[] = [
  '3.1', '3.2', '3.3', '3.4', '3.5',
  '3.6', '3.7', '3.8', '3.9', '3.10',
];

export const CHAPTER_4_ORDER: LevelId[] = [
  '4.1', '4.2', '4.3', '4.4', '4.5',
  '4.6', '4.7', '4.8', '4.9', '4.10',
];

export const CHAPTER_5_ORDER: LevelId[] = [
  '5.1', '5.2', '5.3', '5.4', '5.5',
  '5.6', '5.7', '5.8', '5.9', '5.10',
];

export const CHAPTER_6_ORDER: LevelId[] = [
  '6.1', '6.2', '6.3', '6.4', '6.5',
  '6.6', '6.7', '6.8', '6.9', '6.10',
];

export const LEVELS: Record<LevelId, LevelDef> = {
  ...CHAPTER_1_LEVELS,
  ...CHAPTER_2_LEVELS,
  ...CHAPTER_3_LEVELS,
  ...CHAPTER_4_LEVELS,
  ...CHAPTER_5_LEVELS,
  ...CHAPTER_6_LEVELS,
};

export const LEVEL_ORDER: LevelId[] = [
  ...CHAPTER_1_ORDER,
  ...CHAPTER_2_ORDER,
  ...CHAPTER_3_ORDER,
  ...CHAPTER_4_ORDER,
  ...CHAPTER_5_ORDER,
  ...CHAPTER_6_ORDER,
];
