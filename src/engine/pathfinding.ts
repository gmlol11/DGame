import {
  GRID_COLS,
  GRID_ROWS,
  LevelDef,
  Position,
  RuntimeWorldState,
} from '../types/game';

export function isTileWalkable(
  world: RuntimeWorldState,
  level: LevelDef,
  x: number,
  y: number,
  options?: { allowBallistaDanger?: boolean },
): boolean {
  if (x < 0 || x >= GRID_COLS || y < 0 || y >= GRID_ROWS) return false;

  const tile = world.tiles[y]?.[x];
  if (!tile) return false;
  if (tile === 'wall' || tile === 'torch_wall' || tile === 'cracked_wall' || tile === 'pit') {
    return false;
  }

  // Lava is impassable unless a fixed bridge spans that tile
  if (tile === 'lava') {
    const bridge = Object.values(world.objects).find(
      (obj) =>
        level.objects.find((d) => d.id === obj.id)?.visualType === 'bridge' &&
        obj.x === x &&
        obj.y === y &&
        obj.isFixed,
    );
    if (!bridge) return false;
  }

  // Check active objects blocking tiles
  for (const objState of Object.values(world.objects)) {
    const def = level.objects.find((d) => d.id === objState.id);
    if (!def) continue;

    if (def.visualType === 'boulder' && objState.x === x && objState.y === y) {
      return false;
    }
    if (def.visualType === 'guard' && objState.x === x && objState.y === y && !objState.isFixed) {
      return false;
    }
    if (def.visualType === 'ballista' && objState.x === x && objState.y === y) {
      return false;
    }
    if (def.visualType === 'barrier' && objState.x === x && objState.y === y && !objState.isFixed) {
      return false;
    }
    if (def.visualType === 'golem_key' && objState.x === x && objState.y === y && !objState.isFixed) {
      return false;
    }
  }

  // Goblins block their tiles while undefeated
  for (const npc of level.npcs) {
    if (!world.defeatedNpcs.includes(npc.id) && npc.x === x && npc.y === y) {
      return false;
    }
  }

  // Optional ballista danger check for pathfinding preview
  if (!options?.allowBallistaDanger && level.id === '1.5') {
    const ballista = world.objects['ballista_1'];
    if (ballista && !ballista.isFixed && x >= 3) {
      return false;
    }
  }

  return true;
}

export function findPath(
  world: RuntimeWorldState,
  level: LevelDef,
  start: Position,
  goal: Position,
): Position[] | null {
  if (start.x === goal.x && start.y === goal.y) return [];

  const targetIsWalkable = isTileWalkable(world, level, goal.x, goal.y, {
    allowBallistaDanger: true,
  });

  if (!targetIsWalkable) return null;

  const queue: Position[] = [start];
  const visited = new Set<string>([`${start.x},${start.y}`]);
  const parent = new Map<string, Position>();

  const dirs: Position[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.x === goal.x && curr.y === goal.y) {
      const path: Position[] = [];
      let trace: Position | undefined = goal;
      while (trace && !(trace.x === start.x && trace.y === start.y)) {
        path.unshift(trace);
        trace = parent.get(`${trace.x},${trace.y}`);
      }
      return path;
    }

    // Entering the portal ends the level, so a route can end here but never pass through.
    if (curr.x === level.portalPos.x && curr.y === level.portalPos.y) continue;

    for (const d of dirs) {
      const nx = curr.x + d.x;
      const ny = curr.y + d.y;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (!isTileWalkable(world, level, nx, ny, { allowBallistaDanger: true })) continue;

      visited.add(key);
      parent.set(key, curr);
      queue.push({ x: nx, y: ny });
    }
  }

  return null;
}
