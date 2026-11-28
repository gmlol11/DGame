import {
  CanvasVfx,
  CompileResult,
  Direction,
  GRID_COLS,
  LevelDef,
  ObjectRuntimeState,
  ParsonsActiveItem,
  RavenMessage,
  RuntimeWorldState,
  SaveData,
} from '../types/game';
import { CHAPTER_1_HANDLERS, handleCustomCreatorObject } from './handlers/chapter1Handlers';
import { CHAPTER_2_HANDLERS } from './handlers/chapter2Handlers';
import { CHAPTER_3_HANDLERS } from './handlers/chapter3Handlers';
import { CHAPTER_4_HANDLERS } from './handlers/chapter4Handlers';
import { CHAPTER_5_HANDLERS } from './handlers/chapter5Handlers';
import { CHAPTER_6_HANDLERS } from './handlers/chapter6Handlers';
import type { LevelHandlerRegistry } from './handlers/types';
import { isTileWalkable } from './pathfinding';

let vfxCounter = 1;
export function makeVfx(
  type: CanvasVfx['type'],
  x: number,
  y: number,
  color: string,
  durationMs = 700,
  targetX?: number,
  targetY?: number,
): CanvasVfx {
  return {
    id: `vfx_${Date.now()}_${vfxCounter++}`,
    type,
    x,
    y,
    targetX,
    targetY,
    color,
    createdAt: performance.now ? performance.now() : Date.now(),
    durationMs,
  };
}

const HANDLER_REGISTRY: LevelHandlerRegistry = {
  ...CHAPTER_1_HANDLERS,
  ...CHAPTER_2_HANDLERS,
  ...CHAPTER_3_HANDLERS,
  ...CHAPTER_4_HANDLERS,
  ...CHAPTER_5_HANDLERS,
  ...CHAPTER_6_HANDLERS,
};

export function registerLevelHandlers(entries: LevelHandlerRegistry): void {
  for (const [levelId, handlers] of Object.entries(entries)) {
    if (!handlers) continue;
    const key = levelId as keyof LevelHandlerRegistry;
    HANDLER_REGISTRY[key] = { ...(HANDLER_REGISTRY[key] ?? {}), ...handlers };
  }
}

export function createInitialWorld(level: LevelDef): RuntimeWorldState {
  const objects: Record<string, ObjectRuntimeState> = {};

  for (const obj of level.objects) {
    const slotValues: Record<string, string> = {};
    for (const s of obj.slots ?? []) {
      slotValues[s.key] = s.defaultValue;
    }
    objects[obj.id] = {
      id: obj.id,
      x: obj.x,
      y: obj.y,
      isFixed: false,
      hasGlitch: true,
      slots: slotValues,
      parsonsActive: [],
      firewallPassed: !obj.firewall,
      firewallAttempts: 0,
    };
  }

  return {
    levelId: level.id,
    tiles: level.map.map((row) => [...row]),
    hero: { x: level.heroStart.x, y: level.heroStart.y, facing: 'right' },
    objects,
    openedChests: [],
    defeatedNpcs: [],
    portalOpen: true,
    alarmActive: level.id === '1.3',
    secretTriggered: false,
    solutionVariant: null,
    compilesCount: 0,
    errorsCount: 0,
    won: false,
    golemDisplayPos: level.id === '1.4' ? { x: 2, y: 5 } : undefined,
  };
}

export interface StepOutcome {
  world: RuntimeWorldState;
  moved: boolean;
  sound: 'step' | 'bump' | 'chestOpen' | 'boulderSmash' | 'arrowShot' | 'victoryFanfare' | 'glitch';
  raven?: RavenMessage;
  vfx: CanvasVfx[];
  shardsGained: number;
  newlyUnlockedAchievements: string[];
  selectObjectId?: string;
}

function getFacing(dx: number, dy: number, fallback: Direction): Direction {
  if (dx > 0) return 'right';
  if (dx < 0) return 'left';
  if (dy > 0) return 'down';
  if (dy < 0) return 'up';
  return fallback;
}

function cloneWorld(prevWorld: RuntimeWorldState): RuntimeWorldState {
  return {
    ...prevWorld,
    tiles: prevWorld.tiles.map((r) => [...r]),
    hero: { ...prevWorld.hero },
    objects: Object.fromEntries(
      Object.entries(prevWorld.objects).map(([k, v]) => [
        k,
        {
          ...v,
          slots: { ...v.slots },
          parsonsActive: v.parsonsActive.map((item) => ({ ...item })),
        },
      ]),
    ),
    openedChests: [...prevWorld.openedChests],
    defeatedNpcs: [...prevWorld.defeatedNpcs],
  };
}

export function stepHero(
  prevWorld: RuntimeWorldState,
  level: LevelDef,
  dx: number,
  dy: number,
  save: SaveData,
  trailColor = '#94a3b8',
): StepOutcome {
  if (prevWorld.won) {
    return {
      world: prevWorld,
      moved: false,
      sound: 'step',
      vfx: [],
      shardsGained: 0,
      newlyUnlockedAchievements: [],
    };
  }

  const world = cloneWorld(prevWorld);
  world.hero.facing = getFacing(dx, dy, prevWorld.hero.facing);

  const nx = world.hero.x + dx;
  const ny = world.hero.y + dy;
  const vfx: CanvasVfx[] = [];
  const newlyUnlockedAchievements: string[] = [];

  // Pushable boulder in 1.1 or 1.10 custom mazes (validates strictly against applied valid integer state)
  const boulder = Object.values(world.objects).find(
    (o) =>
      level.objects.find((d) => d.id === o.id)?.visualType === 'boulder' &&
      o.x === nx &&
      o.y === ny,
  );
  if (boulder) {
    const rawWeight = (boulder.slots['weight'] ?? '').trim();
    const canPush = boulder.slots['can_push'] === 'True';
    const validInt = /^-?\d+$/.test(rawWeight);
    const weight = validInt ? Number.parseInt(rawWeight, 10) : Number.NaN;

    if (!boulder.isFixed || !canPush || Number.isNaN(weight) || weight > 50 || weight < 0) {
      return {
        world,
        moved: false,
        sound: 'glitch',
        vfx: [makeVfx('glitch_burst', nx, ny, '#f43f5e', 500)],
        shardsGained: 0,
        newlyUnlockedAchievements: [],
        selectObjectId: boulder.id,
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'warning',
          title: 'Валун не сдвинулся!',
          text: !canPush
            ? 'Пока `can_push = False`, камень остаётся на месте. Проверь разрешение на толчок и вес.'
            : 'Уменьши вес до 50 пудов или меньше и запусти код.',
        },
      };
    }

    if (weight === 0 && dx > 0) {
      let destX = boulder.x;
      let smashed = false;
      while (destX + 1 < GRID_COLS - 1) {
        const nextTile = world.tiles[boulder.y][destX + 1];
        if (nextTile === 'wall' || nextTile === 'torch_wall') break;
        destX += 1;
        if (nextTile === 'cracked_wall') {
          world.tiles[boulder.y][destX] = 'floor';
          smashed = true;
        }
      }
      boulder.x = destX;
      world.hero.x = nx;
      world.hero.y = ny;

      if (smashed) {
        world.secretTriggered = true;
        world.solutionVariant = 'secret';
        vfx.push(makeVfx('boulder_smash', 7, 5, '#fbbf24', 950));
        if (!save.unlockedAchievements.includes('magic_kick')) {
          newlyUnlockedAchievements.push('magic_kick');
        }
        return {
          world,
          moved: true,
          sound: 'boulderSmash',
          vfx,
          shardsGained: 0,
          newlyUnlockedAchievements,
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'happy',
            title: 'БА-БАХ! Невесомый прорыв!',
            text: 'Валун с `weight = 0` разогнался как пушечное ядро и пробил треснувшую стену! Забери Тайный Сундук справа!',
          },
        };
      }
    }

    const pushX = boulder.x + dx;
    const pushY = boulder.y + dy;
    const targetTile = world.tiles[pushY]?.[pushX];
    if (targetTile === 'floor') {
      boulder.x = pushX;
      boulder.y = pushY;
      world.hero.x = nx;
      world.hero.y = ny;
      vfx.push(makeVfx('step_dust', pushX, pushY, '#cbd5e1', 350));
      return {
        world,
        moved: true,
        sound: 'step',
        vfx,
        shardsGained: 0,
        newlyUnlockedAchievements: [],
        raven:
          world.tiles[5][7] === 'cracked_wall'
            ? {
                id: `msg_${Date.now()}`,
                mood: 'thinking',
                title: 'Проход открыт!',
                text: 'Отлично, путь вниз к порталу свободен! А если хочется найти секрет за треснувшей стеной — попробуй задать `weight = 0`.',
              }
            : undefined,
      };
    }

    return {
      world,
      moved: false,
      sound: 'bump',
      vfx: [],
      shardsGained: 0,
      newlyUnlockedAchievements: [],
      raven:
        targetTile === 'cracked_wall'
          ? {
              id: `msg_${Date.now()}`,
              mood: 'thinking',
              title: 'Треснувшая стена удержала валун',
              text: 'При обычном весе валун просто упирается в стену. Но если выставить `weight = 0`, его удар станет неудержимым!',
            }
          : undefined,
    };
  }

  // Lava hazard: select bridge only if this level actually defines a bridge object
  if (world.tiles[ny]?.[nx] === 'lava') {
    const bridge = Object.values(world.objects).find(
      (obj) => level.objects.find((d) => d.id === obj.id)?.visualType === 'bridge',
    );
    const bridged = bridge && bridge.x === nx && bridge.y === ny && bridge.isFixed;
    if (!bridged) {
      return {
        world,
        moved: false,
        sound: 'glitch',
        vfx: [makeVfx('glitch_burst', nx, ny, '#fb7185', 500)],
        shardsGained: 0,
        newlyUnlockedAchievements: [],
        selectObjectId: bridge?.id,
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'alert',
          title: 'Здесь лава',
          text: bridge
            ? 'Поставь твёрдый мост над рекой, затем перейди по нему.'
            : 'Держись дорожки с рунами. По ней можно перейти на другую сторону.',
        },
      };
    }
  }

  // Generic unfixed Guard / Golem / Goblin / Barrier blocking on target tile
  const blockingObj = Object.values(world.objects).find((o) => {
    if (o.isFixed || o.x !== nx || o.y !== ny) return false;
    const vt = level.objects.find((d) => d.id === o.id)?.visualType;
    return vt === 'guard' || vt === 'golem_key' || vt === 'barrier';
  });
  if (blockingObj) {
    const def = level.objects.find((d) => d.id === blockingObj.id);
    if (def?.visualType === 'guard') {
      return {
        world,
        moved: false,
        sound: 'glitch',
        vfx: [makeVfx('glitch_burst', nx, ny, '#f43f5e', 500)],
        shardsGained: 0,
        newlyUnlockedAchievements: [],
        selectObjectId: blockingObj.id,
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'warning',
          title: `${def.displayName} преградил путь!`,
          text:
            level.id === '1.3'
              ? 'Назови гильдию `"Маги"` (обязательно в кавычках!) и выключи тревогу `alarm_active = False`.'
              : def.loreDesc,
        },
      };
    }
    if (def?.visualType === 'golem_key') {
      return {
        world,
        moved: false,
        sound: 'glitch',
        vfx: [makeVfx('glitch_burst', nx, ny, '#a855f7', 500)],
        shardsGained: 0,
        newlyUnlockedAchievements: [],
        selectObjectId: blockingObj.id,
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'thinking',
          title: `${def.displayName} держит проход`,
          text:
            level.id === '1.4'
              ? 'Выбери Хроно-Ключ и собери его программу из строк.'
              : def.loreDesc,
        },
      };
    }
    if (def?.visualType === 'barrier') {
      return {
        world,
        moved: false,
        sound: 'glitch',
        vfx: [makeVfx('glitch_burst', nx, ny, '#c084fc', 550)],
        shardsGained: 0,
        newlyUnlockedAchievements: [],
        selectObjectId: blockingObj.id,
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'alert',
          title: `${def.displayName} закрыт!`,
          text:
            level.id === '1.5'
              ? 'Выбери барьер на карте и открой его код. Какое значение выключит щит?'
              : def.loreDesc,
        },
      };
    }
  }

  // Goblins in 1.5 or other levels
  const goblinHit = level.npcs.find(
    (n) => !world.defeatedNpcs.includes(n.id) && n.x === nx && n.y === ny,
  );
  if (goblinHit) {
    return {
      world,
      moved: false,
      sound: 'bump',
      vfx: [makeVfx('glitch_burst', nx, ny, '#ef4444', 450)],
      shardsGained: 0,
      newlyUnlockedAchievements: [],
      selectObjectId: level.id === '1.5' ? 'ballista_1' : undefined,
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning',
        title: 'Гоблины держат ворота!',
        text: 'Их не обойти в лоб. Либо перенацель Баллисту (`target = "goblin"`), либо отключи её (`ammo = 0`) и проскользни по верхнему тоннелю!',
      },
    };
  }

  if (!isTileWalkable(world, level, nx, ny, { allowBallistaDanger: true })) {
    return {
      world,
      moved: false,
      sound: 'bump',
      vfx: [],
      shardsGained: 0,
      newlyUnlockedAchievements: [],
    };
  }

  if (level.id === '1.5') {
    const ballista = world.objects['ballista_1'];
    if (ballista && !ballista.isFixed && nx >= 3) {
      world.hero.x = level.heroStart.x;
      world.hero.y = level.heroStart.y;
      world.hero.facing = 'right';
      return {
        world,
        moved: true,
        sound: 'arrowShot',
        vfx: [makeVfx('bolt_shot', ballista.x, ballista.y, '#ef4444', 500, nx, ny)],
        shardsGained: 0,
        newlyUnlockedAchievements: [],
        selectObjectId: 'ballista_1',
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'alert',
          title: 'Залп свихнувшейся Баллисты!',
          text: 'Пока `target = "hero"` и `ammo > 0`, баллиста сбивает тебя на подходе! Поменяй цель на `"goblin"` или поставь `ammo = 0`.',
        },
      };
    }
  }

  world.hero.x = nx;
  world.hero.y = ny;
  vfx.push(makeVfx('step_dust', nx, ny, trailColor, 320));

  let shardsGained = 0;
  let sound: StepOutcome['sound'] = 'step';
  let raven: RavenMessage | undefined;

  const chest = level.chests.find((c) => c.x === nx && c.y === ny && !world.openedChests.includes(c.id));
  if (chest) {
    world.openedChests.push(chest.id);
    shardsGained += chest.shards;
    sound = 'chestOpen';
    vfx.push(makeVfx('chest_spark', nx, ny, '#fbbf24', 900));
    raven = {
      id: `msg_${Date.now()}`,
      mood: 'happy',
      title: 'Сундук открыт!',
      text: chest.secret
        ? 'Настоящая находка следопыта! Тайная стена пала, а Осколки Кода пригодятся в Лагере Мага!'
        : 'Отличный улов! Загляни в Лагерь Мага — там можно купить новый плащ или Перчатку.',
      rewardShards: chest.shards,
      rewardLabel: 'Награда за сундук',
    };
  }

  if (nx === level.portalPos.x && ny === level.portalPos.y) {
    world.won = true;
    sound = 'victoryFanfare';
    vfx.push(makeVfx('stabilize_wave', nx, ny, '#38bdf8', 1100));
  }

  return {
    world,
    moved: true,
    sound,
    raven,
    vfx,
    shardsGained,
    newlyUnlockedAchievements,
  };
}

export function compileObject(
  prevWorld: RuntimeWorldState,
  level: LevelDef,
  objectId: string,
  draftSlots: Record<string, string>,
  draftParsons: ParsonsActiveItem[],
  save: SaveData,
  gauntletAccentColor = '#38bdf8',
): CompileResult {
  const world = cloneWorld(prevWorld);
  world.compilesCount += 1;

  const obj = world.objects[objectId];
  if (!obj) {
    return {
      success: false,
      world,
      vfx: [],
      sound: 'glitch',
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning',
        title: 'Объект не выбран',
        text: 'Выбери объект на карте, чтобы открыть его задание.',
      },
    };
  }

  if (!obj.firewallPassed) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#c084fc', 600)],
      sound: 'glitch',
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning',
        title: 'Сначала сделай прогноз',
        text: 'Выбери, что произойдёт с мостом при текущем коде. Затем сможешь изменить его настройки.',
      },
    };
  }

  const handler = HANDLER_REGISTRY[level.id]?.[objectId];
  const rawResult: CompileResult = handler
    ? handler({
        world,
        level,
        obj,
        draftSlots,
        draftParsons,
        save,
        gauntletAccentColor,
        makeVfx,
      })
    : level.id === '1.10' || level.kind === 'product'
      ? handleCustomCreatorObject({
          world,
          level,
          obj,
          draftSlots,
          draftParsons,
          save,
          gauntletAccentColor,
          makeVfx,
        })
      : {
          success: false,
          world,
          vfx: [],
          sound: 'glitch' as const,
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'warning' as const,
            title: 'Неизвестное состояние',
            text: 'Проверь параметры свитка и попробуй снова.',
          },
        };

  if (!rawResult.success && !rawResult.errorCategory) {
    const title = rawResult.raven.title;
    rawResult.errorCategory = title.includes('NameError')
      ? 'nameError'
      : title.includes('ValueError')
        ? 'valueError'
        : title.includes('TypeError')
          ? 'typeError'
          : title.includes('IndentationError')
            ? 'indentError'
            : title.includes('InfiniteLoopError')
              ? 'infiniteLoop'
              : 'logicError';
  }
  return rawResult;
}
