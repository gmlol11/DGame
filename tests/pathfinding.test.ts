import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/data/levels';
import { findPath } from '../src/engine/pathfinding';
import { createInitialWorld, stepHero } from '../src/engine/simulation';
import { createDefaultSave } from '../src/engine/storage';

describe('Карта и выбор цели', () => {
  it('доходит до Хроно-сундука без преждевременной победы, затем позволяет войти в портал', () => {
    const level = LEVELS['1.4'];
    const save = createDefaultSave();
    let world = createInitialWorld(level);
    world.objects.chrono_golem.isFixed = true;

    const chest = level.chests[0];
    const route = findPath(world, level, world.hero, { x: chest.x, y: chest.y });
    expect(route).not.toBeNull();
    for (const tile of route!) {
      const step = stepHero(world, level, tile.x - world.hero.x, tile.y - world.hero.y, save);
      expect(step.moved).toBe(true);
      expect(step.world.won).toBe(false);
      world = step.world;
    }
    expect(world.openedChests).toContain(chest.id);

    const exit = findPath(world, level, world.hero, level.portalPos);
    expect(exit).not.toBeNull();
    for (const tile of exit!) {
      world = stepHero(world, level, tile.x - world.hero.x, tile.y - world.hero.y, save).world;
    }
    expect(world.won).toBe(true);
  });

  it('предлагает мост только в комнате с мостом', () => {
    const save = createDefaultSave();
    for (const id of ['1.2', '1.4'] as const) {
      const level = LEVELS[id];
      const world = createInitialWorld(level);
      world.hero = { x: 4, y: 5, facing: 'right' };
      const step = id === '1.2'
        ? stepHero(world, level, 1, 0, save)
        : stepHero(world, level, 0, -1, save);
      expect(step.moved).toBe(false);
      expect(step.raven).toBeDefined();
      expect(step.selectObjectId).toBe(id === '1.2' ? 'bridge_1' : undefined);
    }
  });
});
