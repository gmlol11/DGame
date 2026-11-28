import { describe, expect, it } from 'vitest';
import { LEVEL_ORDER, LEVELS } from '../src/data/levels';
import { isTileWalkable } from '../src/engine/pathfinding';
import { compileObject, createInitialWorld, stepHero } from '../src/engine/simulation';
import {
  clearSaveData,
  createDefaultSave,
  loadSaveData,
  persistSaveData,
} from '../src/engine/storage';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('Stage 0 Regression Suite (P1/P2 fixes & Map Invariants)', () => {
  it('P1: 1.1 invalid weight "0kg" rejects compilation without mutating boulder physics', () => {
    const lvl = LEVELS['1.1'];
    const save = createDefaultSave();
    let world = createInitialWorld(lvl);

    world = stepHero(world, lvl, 1, 0, save).world;
    world = stepHero(world, lvl, 1, 0, save).world;
    expect(world.hero).toMatchObject({ x: 3, y: 5 });

    const invalid = compileObject(
      world,
      lvl,
      'boulder_1',
      { weight: '0kg', can_push: 'True' },
      [],
      save,
    );
    expect(invalid.success).toBe(false);
    expect(invalid.isErrorInterception).toBe(true);
    expect(invalid.world.objects['boulder_1'].slots['weight']).toBe('1000');

    const pushAttempt = stepHero(invalid.world, lvl, 1, 0, save);
    expect(pushAttempt.moved).toBe(false);
    expect(pushAttempt.world.secretTriggered).toBe(false);
    expect(pushAttempt.world.tiles[5][7]).toBe('cracked_wall');
  });

  it('P1: 1.4 rejects empty if-body at end and rejects unconditional gate opening', () => {
    const lvl = LEVELS['1.4'];
    const save = createDefaultSave();
    const world = createInitialWorld(lvl);

    const trailingIf = compileObject(
      world,
      lvl,
      'chrono_golem',
      {},
      [
        { blockId: 'p_init', indent: 0 },
        { blockId: 'p_reset', indent: 0 },
        { blockId: 'p_step1', indent: 0 },
        { blockId: 'p_step2', indent: 0 },
        { blockId: 'p_open', indent: 0 },
        { blockId: 'p_check', indent: 0 },
      ],
      save,
    );
    expect(trailingIf.success).toBe(false);
    expect(trailingIf.raven.title).toContain('IndentationError');

    const unconditional = compileObject(
      world,
      lvl,
      'chrono_golem',
      {},
      [
        { blockId: 'p_init', indent: 0 },
        { blockId: 'p_reset', indent: 0 },
        { blockId: 'p_step1', indent: 0 },
        { blockId: 'p_step2', indent: 0 },
        { blockId: 'p_open', indent: 0 },
      ],
      save,
    );
    expect(unconditional.success).toBe(false);
  });

  it('P1: cross-tab storage merge preserves progress when another tab toggles mute', () => {
    const storage = makeMemoryStorage();
    const initialA = loadSaveData(storage);
    const initialB = loadSaveData(storage);

    const nextA = {
      ...initialA,
      shards: initialA.shards + 45,
      unlockedEnglishIds: ['rune_weight', 'rune_push'],
      levelProgress: {
        ...initialA.levelProgress,
        '1.1': { completed: true, stars: 3, bestCompiles: 1, secretFound: false },
      },
    };
    persistSaveData(nextA, initialA, storage);

    const nextB = { ...initialB, muted: true };
    const merged = persistSaveData(nextB, initialB, storage);

    expect(merged.muted).toBe(true);
    expect(merged.shards).toBe(65);
    expect(merged.levelProgress['1.1'].completed).toBe(true);
    expect(merged.levelProgress['1.1'].stars).toBe(3);
    expect(merged.unlockedEnglishIds).toEqual(['rune_weight', 'rune_push']);

    const wiped = clearSaveData(merged, storage);
    expect(wiped.shards).toBe(20);
    expect(wiped.levelProgress['1.1'].completed).toBe(false);
  });

  it('P2: map invariants verify all NPCs/chests/portal start on walkable tiles', () => {
    for (const lvlId of LEVEL_ORDER) {
      const lvl = LEVELS[lvlId];
      const startTile = lvl.map[lvl.heroStart.y]?.[lvl.heroStart.x];
      expect(startTile).toBe('floor');

      const portalTile = lvl.map[lvl.portalPos.y]?.[lvl.portalPos.x];
      expect(portalTile).toBe('portal');

      for (const chest of lvl.chests) {
        const chestTile = lvl.map[chest.y]?.[chest.x];
        expect(chestTile).toBe('floor');
      }

      for (const npc of lvl.npcs) {
        const npcTile = lvl.map[npc.y]?.[npc.x];
        expect(npcTile).toBe('floor');
      }
    }

    const lvl15 = LEVELS['1.5'];
    expect(isTileWalkable(createInitialWorld(lvl15), lvl15, 5, 5, { allowBallistaDanger: true })).toBe(false);
  });

  it('P2: 1.3 re-enabling alarm returns guard to gate; 1.4 lava does not select bridge_1; 1.5 validates empty target & negative ammo', () => {
    const save = createDefaultSave();

    // 1.3 Guard reset
    const lvl13 = LEVELS['1.3'];
    let world13 = createInitialWorld(lvl13);
    world13 = compileObject(world13, lvl13, 'guard_1', { allowed_guild: '"Маги"', alarm_active: 'False' }, [], save).world;
    expect(world13.objects['guard_1'].y).not.toBe(5);
    const reAlarmed = compileObject(world13, lvl13, 'guard_1', { allowed_guild: '"Маги"', alarm_active: 'True' }, [], save);
    expect(reAlarmed.success).toBe(false);
    expect(reAlarmed.world.objects['guard_1']).toMatchObject({ x: 5, y: 5, isFixed: false });

    // 1.4 Lava check (solve chrono_golem -> walk to (4, 5) -> step up into lava at (4, 4))
    const lvl14 = LEVELS['1.4'];
    let world14 = createInitialWorld(lvl14);
    world14 = compileObject(
      world14,
      lvl14,
      'chrono_golem',
      {},
      [
        { blockId: 'p_init', indent: 0 },
        { blockId: 'p_reset', indent: 0 },
        { blockId: 'p_step1', indent: 0 },
        { blockId: 'p_step2', indent: 0 },
        { blockId: 'p_check', indent: 0 },
        { blockId: 'p_open', indent: 1 },
      ],
      save,
    ).world;
    world14 = stepHero(world14, lvl14, 1, 0, save).world;
    world14 = stepHero(world14, lvl14, 1, 0, save).world;
    world14 = stepHero(world14, lvl14, 1, 0, save).world;
    expect(world14.hero).toMatchObject({ x: 4, y: 5 });
    const lavaStep = stepHero(world14, lvl14, 0, -1, save);
    expect(lavaStep.moved).toBe(false);
    expect(lavaStep.selectObjectId).toBeUndefined();

    // 1.5 empty target & negative ammo
    const lvl15 = LEVELS['1.5'];
    const world15 = createInitialWorld(lvl15);
    const negAmmo = compileObject(world15, lvl15, 'ballista_1', { target: '"hero"', ammo: '-1' }, [], save);
    expect(negAmmo.success).toBe(false);
    expect(negAmmo.isErrorInterception).toBe(true);

    const emptyTarget = compileObject(world15, lvl15, 'ballista_1', { target: '', ammo: '0' }, [], save);
    expect(emptyTarget.success).toBe(false);
  });
});
