import { parseMap } from '../data/mapHelper';
import { LevelDef, Position, RuntimeWorldState } from '../types/game';
import { findPath } from './pathfinding';
import { runPythonCode } from './pyRunner';
import { createInitialWorld } from './simulation';

export interface RpgRoomDef {
  id: 'hall' | 'lab' | 'throne';
  title: string;
  rows: string[];
  heroStart: Position;
  doorPos: Position;
  npcPos: Position;
  npcName: string;
  npcGreeting: string;
  questCode: string;
}

export interface MiniRpgConfig {
  gameTitle: string;
  rooms: [RpgRoomDef, RpgRoomDef, RpgRoomDef];
}

export function createDefaultMiniRpg(): MiniRpgConfig {
  return {
    gameTitle: 'Хроники Третьего Зала',
    rooms: [
      {
        id: 'hall',
        title: '1. Входной Зал',
        rows: [
          '############',
          '#T..####..T#',
          '#..........#',
          '#..........#',
          '#..........#',
          '#.........P#',
          '#..........#',
          '#..........#',
          '#T..####..T#',
          '############',
        ],
        heroStart: { x: 1, y: 5 },
        doorPos: { x: 10, y: 5 },
        npcPos: { x: 5, y: 3 },
        npcName: 'Хранитель Входа',
        npcGreeting: 'Найди Ключ Памяти, чтобы пройти в Лабораторию!',
        questCode: 'def on_talk():\n    return "Добро пожаловать, Архимаг!"\n',
      },
      {
        id: 'lab',
        title: '2. Зал Алхимии',
        rows: [
          '############',
          '#T...##...T#',
          '#..........#',
          '#..#....#..#',
          '#..........#',
          '#.........P#',
          '#..........#',
          '#..#....#..#',
          '#T...##...T#',
          '############',
        ],
        heroStart: { x: 1, y: 5 },
        doorPos: { x: 10, y: 5 },
        npcPos: { x: 6, y: 3 },
        npcName: 'Мастер Зелий',
        npcGreeting: 'Рецепт готов — впереди Тронный Зал!',
        questCode: 'def on_talk():\n    return "Зелье готово!"\n',
      },
      {
        id: 'throne',
        title: '3. Тронный Зал',
        rows: [
          '############',
          '#T..####..T#',
          '#..........#',
          '#..........#',
          '#..........#',
          '#.........P#',
          '#..........#',
          '#..........#',
          '#T..####..T#',
          '############',
        ],
        heroStart: { x: 1, y: 5 },
        doorPos: { x: 10, y: 5 },
        npcPos: { x: 6, y: 5 },
        npcName: 'Король Кода',
        npcGreeting: 'Твоя собственная RPG из 3 комнат работает безупречно!',
        questCode: 'def on_talk():\n    return "Патент Архимага твой!"\n',
      },
    ],
  };
}

export function validateMiniRpgWorld(config: MiniRpgConfig): {
  ok: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  for (const room of config.rooms) {
    const level: LevelDef = {
      id: '6.10',
      chapter: 6,
      kind: 'product',
      productKind: 'mini_rpg',
      numberLabel: '6.10',
      title: room.title,
      subtitle: config.gameTitle,
      conceptTag: 'Мини-RPG',
      storyIntro: room.npcGreeting,
      objectiveText: room.title,
      map: parseMap(room.rows),
      heroStart: room.heroStart,
      portalPos: room.doorPos,
      chests: [],
      npcs: [],
      objects: [],
      initialRavenGreeting: room.npcGreeting,
      socraticHints: [],
      bestiaryUnlockIds: [],
      parCompiles: 1,
    };
    const world: RuntimeWorldState = createInitialWorld(level);
    const path = findPath(world, level, room.heroStart, room.doorPos);
    if (!path || path.length === 0) {
      errors.push(`Комната «${room.title}» непроходима от старта до выхода (проверка BFS).`);
    }

    const scriptCheck = runPythonCode(room.questCode, {
      invokeFunction: { name: 'on_talk', args: [] },
    });
    if (!scriptCheck.success || typeof scriptCheck.returnValue !== 'string') {
      errors.push(`Комната «${room.title}»: функция def on_talk(): должна возвращать строку реплики (return "...").`);
    }
  }

  return { ok: errors.length === 0, errors };
}
