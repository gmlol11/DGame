import { parseMap } from '../data/mapHelper';
import type {
  CustomMazeConfig,
  GRID_COLS,
  GRID_ROWS,
  InspectableObject,
  LevelDef,
} from '../types/game';
import { findPath } from './pathfinding';
import { createInitialWorld } from './simulation';

const BASE_COLS: typeof GRID_COLS = 12;
const BASE_ROWS: typeof GRID_ROWS = 10;

export function createDefaultMazeConfig(): CustomMazeConfig {
  return {
    title: 'Мой Сейф-Лабиринт',
    rows: [
      '############',
      '#T##T##T##T#',
      '#..........#',
      '#..###.###.#',
      '#..#.....#.#',
      '#..#......P#',
      '#..#.....#.#',
      '#..###.###.#',
      '#T##T##T##T#',
      '############',
    ],
    heroStart: { x: 1, y: 5 },
    portalPos: { x: 10, y: 5 },
    chests: [{ x: 5, y: 4 }],
    objects: [
      { id: 'creator_guard', type: 'guard', x: 6, y: 5, password: 'Маги' },
      { id: 'creator_boulder', type: 'boulder', x: 3, y: 5, initialWeight: 200 },
    ],
  };
}

export function normalizeMazeConfig(raw: Partial<CustomMazeConfig> | null | undefined): CustomMazeConfig {
  const def = createDefaultMazeConfig();
  if (!raw || !Array.isArray(raw.rows) || raw.rows.length !== BASE_ROWS) return def;

  const rows = raw.rows.map((r, y) => {
    const str = typeof r === 'string' ? r.padEnd(BASE_COLS, '#').slice(0, BASE_COLS) : def.rows[y];
    return str;
  });

  const clampPos = (p: { x: number; y: number } | undefined, fallback: { x: number; y: number }) => {
    if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return fallback;
    return {
      x: Math.max(1, Math.min(BASE_COLS - 2, Math.floor(p.x))),
      y: Math.max(1, Math.min(BASE_ROWS - 2, Math.floor(p.y))),
    };
  };

  const portalPos = clampPos(raw.portalPos, def.portalPos);
  const heroStart = clampPos(raw.heroStart, def.heroStart);

  const rebuiltRows = rows.map((row, y) => {
    const chars = row.split('');
    if (y === 0 || y === BASE_ROWS - 1) return '#'.repeat(BASE_COLS);
    chars[0] = '#';
    chars[BASE_COLS - 1] = '#';
    for (let x = 1; x < BASE_COLS - 1; x++) {
      if (chars[x] === 'P' && (x !== portalPos.x || y !== portalPos.y)) {
        chars[x] = '.';
      }
    }
    if (y === portalPos.y) chars[portalPos.x] = 'P';
    if (y === heroStart.y && (heroStart.x !== portalPos.x || heroStart.y !== portalPos.y)) {
      chars[heroStart.x] = '.';
    }
    return chars.join('');
  });

  return {
    title: (raw.title ?? def.title).slice(0, 48) || def.title,
    rows: rebuiltRows,
    heroStart,
    portalPos,
    chests: Array.isArray(raw.chests) ? raw.chests.slice(0, 3) : def.chests,
    objects: Array.isArray(raw.objects) ? raw.objects.slice(0, 4) : def.objects,
  };
}

export function compileCustomMazeToLevel(
  inputConfig: CustomMazeConfig,
  playMode = false,
): LevelDef {
  const cfg = normalizeMazeConfig(inputConfig);
  const objects: InspectableObject[] = cfg.objects.map((o, idx) => {
    if (o.type === 'boulder') {
      return {
        id: o.id || `creator_boulder_${idx}`,
        name: 'Валун_Сейфа',
        displayName: 'Валун Лабиринта',
        visualType: 'boulder',
        x: o.x,
        y: o.y,
        mode: playMode ? 'modify' : 'creator',
        loreDesc: 'Пользовательский валун из твоего Сейфа-Лабиринта.',
        passportFacts: [
          'Чтобы сдвинуть валун, уменьши вес до 50 или меньше и включи `can_push = True`.',
          'При `weight = 0` валун пробивает треснувшие стены!',
        ],
        runeIds: [],
        readOnlyHeader: ['# Твой объект: Валун'],
        slots: [
          {
            key: 'weight',
            type: 'int',
            label: 'Вес (int)',
            ruMeaning: 'вес камня',
            defaultValue: String(o.initialWeight ?? 200),
            min: 0,
            max: 1000,
          },
          {
            key: 'can_push',
            type: 'bool',
            label: 'Можно толкать (bool)',
            ruMeaning: 'разрешить сдвиг',
            defaultValue: 'False',
          },
        ],
      };
    }

    const pwd = o.password?.trim() || 'Маги';
    return {
      id: o.id || `creator_guard_${idx}`,
      name: 'Страж_Сейфа',
      displayName: 'Страж Сейфа',
      visualType: 'guard',
      x: o.x,
      y: o.y,
      mode: playMode ? 'modify' : 'creator',
      loreDesc: `Авторский страж. Ожидает пароль "${pwd}" и выключенную тревогу.`,
      passportFacts: [
        `Секретное слово автора: "${pwd}" (в кавычках!).`,
        'Убери тревогу `alarm_active = False`.',
      ],
      runeIds: [],
      readOnlyHeader: [`# Авторский страж · пароль: "${pwd}"`],
      slots: [
        {
          key: 'allowed_guild',
          type: 'str',
          label: 'Пароль (str)',
          ruMeaning: `строка "${pwd}"`,
          defaultValue: '404',
        },
        {
          key: 'alarm_active',
          type: 'bool',
          label: 'Тревога (bool)',
          ruMeaning: 'сирена выключена',
          defaultValue: 'True',
        },
      ],
    };
  });

  if (objects.length === 0) {
    objects.push({
      id: 'creator_terminal',
      name: 'Пульт_Лабиринта',
      displayName: 'Пульт Лабиринта',
      visualType: 'golem_key',
      x: Math.min(10, cfg.heroStart.x + 1),
      y: cfg.heroStart.y,
      mode: playMode ? 'modify' : 'creator',
      loreDesc: 'Терминал управления авторской комнатой.',
      passportFacts: ['Переключи `ready = True`, если нужно открыть проход.'],
      runeIds: [],
      slots: [{ key: 'ready', type: 'bool', label: 'Готово (bool)', ruMeaning: 'пуск', defaultValue: 'True' }],
    });
  }

  return {
    id: '1.10',
    chapter: 1,
    kind: 'product',
    productKind: 'maze_safe',
    numberLabel: '1.10',
    title: cfg.title || 'Мой Сейф-Лабиринт',
    subtitle: playMode ? 'Авторское испытание (1.10)' : 'Конструктор Сейфа-Лабиринта',
    conceptTag: 'Продукт Главы 1',
    storyIntro: playMode
      ? 'Пройди собственный лабиринт от старта до портала!'
      : 'Спроектируй лабиринт, расставь препятствия, проверь проходимость BFS и сыграй!',
    objectiveText: playMode
      ? 'Преодолей свои ловушки, забери сундуки и войди в портал!'
      : 'Собери свою карту 12×10, проверь путь алгоритмом BFS и испытай уровень.',
    map: parseMap(cfg.rows),
    heroStart: cfg.heroStart,
    portalPos: cfg.portalPos,
    chests: cfg.chests.map((c, idx) => ({
      id: `custom_chest_${idx}`,
      x: c.x,
      y: c.y,
      shards: 15,
      label: 'Авторский сундук',
    })),
    npcs: [],
    objects,
    initialRavenGreeting: 'Режим конструктора открыт! Расставь тайлы и проверь проходимость.',
    socraticHints: [
      'Проверь, что герой и портал не замурованы стенами.',
      'Страж и валун должны стоять на проходимых клетках, а после их настройки путь к порталу должен открываться.',
    ],
    bestiaryUnlockIds: ['maze_creator'],
    parCompiles: 1,
    showCoordinates: true,
  };
}

export function validateCustomMaze(inputConfig: CustomMazeConfig): {
  ok: boolean;
  reason: string;
  pathLength?: number;
} {
  const cfg = normalizeMazeConfig(inputConfig);
  if (cfg.heroStart.x === cfg.portalPos.x && cfg.heroStart.y === cfg.portalPos.y) {
    return { ok: false, reason: 'Старт героя и Портал стоят на одной и той же клетке — разнеси их!' };
  }

  const levelDef = compileCustomMazeToLevel(cfg, true);
  const startTile = levelDef.map[cfg.heroStart.y]?.[cfg.heroStart.x];
  if (startTile !== 'floor') {
    return { ok: false, reason: 'Старт героя должен стоять на обычной клетке пола.' };
  }

  const world = createInitialWorld(levelDef);
  // Assume author's guards & boulders are fixed cleanly (guards step out of the way, boulders become pushable/bypassable if floor beside)
  for (const obj of Object.values(world.objects)) {
    const def = levelDef.objects.find((d) => d.id === obj.id);
    obj.isFixed = true;
    obj.hasGlitch = false;
    if (def?.visualType === 'boulder') {
      // Simulate pushed boulder off its starting cell when testing reachability across open paths
      obj.x = -1;
      obj.y = -1;
    }
  }

  const path = findPath(world, levelDef, cfg.heroStart, cfg.portalPos);
  if (!path) {
    return {
      ok: false,
      reason: 'Путь BFS не найден! От героя к синему порталу стена или лава полностью перекрыли дорогу.',
    };
  }

  return {
    ok: true,
    reason: `Проходимость подтверждена BFS! Длина пути до портала: ${path.length} шагов.`,
    pathLength: path.length,
  };
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeCreationShare(config: CustomMazeConfig): string {
  return `#play=${toBase64Url(JSON.stringify(normalizeMazeConfig(config)))}`;
}

export function decodeCreationShare(hashOrPayload: string): CustomMazeConfig | null {
  try {
    const raw = hashOrPayload.startsWith('#play=')
      ? hashOrPayload.slice('#play='.length)
      : hashOrPayload.startsWith('play=')
        ? hashOrPayload.slice('play='.length)
        : hashOrPayload;
    if (!raw) return null;
    const json = fromBase64Url(raw.trim());
    const parsed = JSON.parse(json) as Partial<CustomMazeConfig>;
    return normalizeMazeConfig(parsed);
  } catch {
    return null;
  }
}
