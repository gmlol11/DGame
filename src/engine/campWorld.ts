import { CampPlacement, GRID_COLS, GRID_ROWS, LevelDef, Position, SaveData, ShopItem } from '../types/game';
import { SHOP_ITEMS } from '../data/meta';
import { parseMap } from '../data/mapHelper';

export const CAMP_BASE_MAP = parseMap([
  '############',
  '#T..TTTT..T#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#T........T#',
  '#####..#####',
]);

export function buildCampLevelDef(): LevelDef {
  return {
    id: 'camp_hub',
    chapter: 3,
    kind: 'puzzle',
    numberLabel: 'Лагерь',
    title: 'Убежище Мага (2D-Лагерь)',
    subtitle: 'Твоя личная мастерская и витрина артефактов',
    conceptTag: '2D Хаб',
    storyIntro: 'Добро пожаловать в личный Лагерь! Подойди к любому предмету мебели или расставь купленный декор.',
    objectiveText: 'Нажми на предмет на карте или кликни клетку для установки декора.',
    map: CAMP_BASE_MAP.map((r) => [...r]),
    heroStart: { x: 5, y: 7 },
    portalPos: { x: 6, y: 8 },
    chests: [],
    npcs: [],
    objects: [],
    initialRavenGreeting: 'Здесь живут твои трофеи, наковальня рун и манекен арены!',
    socraticHints: [],
    bestiaryUnlockIds: [],
    parCompiles: 1,
  };
}

export function isCampWalkableTile(x: number, y: number, placements: CampPlacement[]): boolean {
  if (x < 0 || x >= GRID_COLS || y < 0 || y >= GRID_ROWS) return false;
  const tile = CAMP_BASE_MAP[y]?.[x];
  if (tile !== 'floor') return false;
  return !placements.some((p) => p.x === x && p.y === y);
}

export function canPlaceCampItem(x: number, y: number, heroPos: Position, placements: CampPlacement[]): boolean {
  if (x === heroPos.x && y === heroPos.y) return false;
  if (y >= 8 && (x === 5 || x === 6)) return false; // Keep entrance clear
  return isCampWalkableTile(x, y, placements);
}

export function getOwnedCampProps(save: SaveData): ShopItem[] {
  return SHOP_ITEMS.filter(
    (item) => item.category === 'camp_prop' && (item.cost === 0 || save.unlockedShopIds.includes(item.id)),
  );
}

export function findCampPath(
  start: Position,
  goal: Position,
  placements: CampPlacement[],
): Array<{ dx: number; dy: number }> | null {
  if (start.x === goal.x && start.y === goal.y) return [];
  if (!isCampWalkableTile(goal.x, goal.y, placements)) return null;

  const visited = Array.from({ length: GRID_ROWS }, () => Array<boolean>(GRID_COLS).fill(false));
  const parent = new Map<string, { prev: Position; dx: number; dy: number }>();
  const key = (p: Position) => `${p.x},${p.y}`;
  const queue: Position[] = [start];
  visited[start.y][start.x] = true;

  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === goal.x && cur.y === goal.y) {
      const steps: Array<{ dx: number; dy: number }> = [];
      let trace = cur;
      while (trace.x !== start.x || trace.y !== start.y) {
        const edge = parent.get(key(trace));
        if (!edge) break;
        steps.push({ dx: edge.dx, dy: edge.dy });
        trace = edge.prev;
      }
      steps.reverse();
      return steps;
    }
    for (const d of dirs) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS || visited[ny][nx]) continue;
      if (!isCampWalkableTile(nx, ny, placements)) continue;
      visited[ny][nx] = true;
      parent.set(`${nx},${ny}`, { prev: cur, dx: d.dx, dy: d.dy });
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function getPropActionDescription(itemId: string): { title: string; actionLabel: string; targetModal: 'codex' | 'shop' | 'arena' | 'achievements' } {
  switch (itemId) {
    case 'camp_anvil':
      return {
        title: 'Наковальня Рун',
        actionLabel: 'Тренировать слова в Кодексе',
        targetModal: 'codex',
      };
    case 'camp_dummy':
      return {
        title: 'Боевой Манекен Голема',
        actionLabel: 'Открыть достижения Арены',
        targetModal: 'arena',
      };
    case 'camp_trophy':
      return {
        title: 'Стенд Трофеев Гильдии',
        actionLabel: 'Смотреть ранги и достижения',
        targetModal: 'achievements',
      };
    default:
      return {
        title: 'Стол Архивариуса',
        actionLabel: 'Открыть Кодекс Архимага',
        targetModal: 'codex',
      };
  }
}
