import { describe, expect, it } from 'vitest';
import { ENGLISH_RUNE_MAP, ENGLISH_RUNES } from '../src/data/englishRunes';
import { LEVEL_ORDER, LEVELS } from '../src/data/levels';
import { describeSlotLiveState } from '../src/engine/explain';
import { findPath } from '../src/engine/pathfinding';
import { compileObject, createInitialWorld, stepHero } from '../src/engine/simulation';
import { createDefaultSave } from '../src/engine/storage';

describe('Chapter 1 Simulation & Level Progression (1.1–1.5)', () => {
  it('1.1 Тяжелое наследие: blocks heavy boulder, pushes normal weight, smashes cracked wall at weight=0', () => {
    const lvl = LEVELS['1.1'];
    const save = createDefaultSave();
    let world = createInitialWorld(lvl);

    world = stepHero(world, lvl, 1, 0, save).world;
    world = stepHero(world, lvl, 1, 0, save).world;
    expect(world.hero).toMatchObject({ x: 3, y: 5 });

    const failPush = stepHero(world, lvl, 1, 0, save);
    expect(failPush.moved).toBe(false);

    const compiled = compileObject(
      world,
      lvl,
      'boulder_1',
      { weight: '0', can_push: 'True' },
      [],
      save,
    );
    expect(compiled.success).toBe(true);
    world = compiled.world;

    const smash = stepHero(world, lvl, 1, 0, save);
    expect(smash.moved).toBe(true);
    expect(smash.world.secretTriggered).toBe(true);
    expect(smash.world.tiles[5][7]).toBe('floor');
    expect(smash.newlyUnlockedAchievements).toContain('magic_kick');

    expect(findPath(smash.world, lvl, smash.world.hero, { x: 8, y: 5 })).not.toBeNull();
    expect(findPath(smash.world, lvl, smash.world.hero, lvl.portalPos)).not.toBeNull();
  });

  it('1.2 Призрачная переправа: enforces PRIMM Predict firewall, then solid bridge at X=5 unlocks path across lava', () => {
    const lvl = LEVELS['1.2'];
    const save = createDefaultSave();
    let world = createInitialWorld(lvl);

    expect(findPath(world, lvl, world.hero, lvl.portalPos)).toBeNull();

    const blocked = compileObject(
      world,
      lvl,
      'bridge_1',
      { is_solid: 'True', bridge_x: '5' },
      [],
      save,
    );
    expect(blocked.success).toBe(false);

    world.objects['bridge_1'].firewallPassed = true;
    const fixed = compileObject(
      world,
      lvl,
      'bridge_1',
      { is_solid: 'True', bridge_x: '5' },
      [],
      save,
    );
    expect(fixed.success).toBe(true);
    expect(fixed.world.objects['bridge_1'].x).toBe(5);

    const path = findPath(fixed.world, lvl, fixed.world.hero, lvl.portalPos);
    expect(path).not.toBeNull();
    expect(path!.some((p) => p.x === 5 && p.y === 5)).toBe(true);
  });

  it('1.3 Стражник с чужим именем: intercepts missing quotes NameError, clears gate on "Маги" + alarm_active=False', () => {
    const lvl = LEVELS['1.3'];
    const save = createDefaultSave();
    const world = createInitialWorld(lvl);

    expect(findPath(world, lvl, world.hero, lvl.portalPos)).toBeNull();

    const noQuotes = compileObject(
      world,
      lvl,
      'guard_1',
      { allowed_guild: 'Маги', alarm_active: 'False' },
      [],
      save,
    );
    expect(noQuotes.success).toBe(false);
    expect(noQuotes.isErrorInterception).toBe(true);
    expect(noQuotes.raven.title).toContain('NameError');

    const ok = compileObject(
      noQuotes.world,
      lvl,
      'guard_1',
      { allowed_guild: '"Маги"', alarm_active: 'False' },
      [],
      save,
    );
    expect(ok.success).toBe(true);
    expect(ok.world.alarmActive).toBe(false);
    expect(ok.newlyUnlockedAchievements).toContain('quote_master');
    expect(findPath(ok.world, lvl, ok.world.hero, lvl.portalPos)).not.toBeNull();
  });

  it('1.4 Проклятие Дня Сурка: catches distractor start_x=999, catches missing reset on Run 2, passes double-run with proper indent', () => {
    const lvl = LEVELS['1.4'];
    const save = createDefaultSave();
    const world = createInitialWorld(lvl);

    const withDistractor = compileObject(
      world,
      lvl,
      'chrono_golem',
      {},
      [
        { blockId: 'p_distractor_999', indent: 0 },
        { blockId: 'p_reset', indent: 0 },
      ],
      save,
    );
    expect(withDistractor.success).toBe(false);

    const noReset = compileObject(
      world,
      lvl,
      'chrono_golem',
      {},
      [
        { blockId: 'p_init', indent: 0 },
        { blockId: 'p_step1', indent: 0 },
        { blockId: 'p_step2', indent: 0 },
        { blockId: 'p_check', indent: 0 },
        { blockId: 'p_open', indent: 1 },
      ],
      save,
    );
    expect(noReset.success).toBe(false);
    expect(noReset.world.doubleRunTraces?.[0].success).toBe(true);
    expect(noReset.world.doubleRunTraces?.[1].success).toBe(false);

    const badIndent = compileObject(
      world,
      lvl,
      'chrono_golem',
      {},
      [
        { blockId: 'p_init', indent: 0 },
        { blockId: 'p_reset', indent: 0 },
        { blockId: 'p_step1', indent: 0 },
        { blockId: 'p_step2', indent: 0 },
        { blockId: 'p_check', indent: 0 },
        { blockId: 'p_open', indent: 0 },
      ],
      save,
    );
    expect(badIndent.success).toBe(false);
    expect(badIndent.isErrorInterception).toBe(true);

    const valid = compileObject(
      world,
      lvl,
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
    );
    expect(valid.success).toBe(true);
    expect(valid.world.doubleRunTraces).toHaveLength(2);
    expect(valid.world.doubleRunTraces?.[0].success).toBe(true);
    expect(valid.world.doubleRunTraces?.[1].success).toBe(true);
    expect(valid.newlyUnlockedAchievements).toContain('groundhog_tamer');
    expect(findPath(valid.world, lvl, valid.world.hero, lvl.portalPos)).not.toBeNull();
  });

  it('1.5 Свихнувшийся Арбалет: supports both retarget ("goblin") and stealth (ammo=0) + barrier disable', () => {
    const lvl = LEVELS['1.5'];
    const save = createDefaultSave();

    const worldA = createInitialWorld(lvl);
    const retarget = compileObject(
      worldA,
      lvl,
      'ballista_1',
      { target: '"goblin"', ammo: '99' },
      [],
      save,
    );
    expect(retarget.success).toBe(true);
    expect(retarget.world.defeatedNpcs).toEqual(['goblin_1', 'goblin_2']);
    expect(retarget.newlyUnlockedAchievements).toContain('tactical_intercept');

    expect(findPath(retarget.world, lvl, retarget.world.hero, lvl.portalPos)).toBeNull();
    const openA = compileObject(
      retarget.world,
      lvl,
      'barrier_1',
      { barrier_active: 'False' },
      [],
      save,
    );
    expect(openA.success).toBe(true);
    expect(findPath(openA.world, lvl, openA.world.hero, lvl.portalPos)).not.toBeNull();

    const worldB = createInitialWorld(lvl);
    const stealth = compileObject(
      worldB,
      lvl,
      'ballista_1',
      { target: '"hero"', ammo: '0' },
      [],
      save,
    );
    expect(stealth.success).toBe(true);
    expect(stealth.world.defeatedNpcs).toEqual([]);
    expect(stealth.newlyUnlockedAchievements).toContain('silent_sapper');

    const openB = compileObject(
      stealth.world,
      lvl,
      'barrier_1',
      { barrier_active: 'False' },
      [],
      save,
    );
    const stealthPath = findPath(openB.world, lvl, openB.world.hero, lvl.portalPos);
    expect(stealthPath).not.toBeNull();
    expect(stealthPath!.some((p) => p.y === 2)).toBe(true);
  });

  it('English Runes & Live Explanations: all level runeIds resolve and slot explainer guides without spoilers', () => {
    for (const lvlId of LEVEL_ORDER) {
      for (const obj of LEVELS[lvlId].objects) {
        expect(obj.passportFacts.length).toBeGreaterThan(0);
        for (const rId of obj.runeIds) {
          expect(ENGLISH_RUNE_MAP[rId]).toBeDefined();
        }
      }
    }

    for (const r of ENGLISH_RUNES) {
      expect(r.options[r.correctIndex]).toBeDefined();
    }

    expect(describeSlotLiveState('1.1', 'boulder_1', 'weight', '1000').tone).toBe('warn');
    expect(describeSlotLiveState('1.1', 'boulder_1', 'weight', '35').tone).toBe('ok');
    expect(describeSlotLiveState('1.3', 'guard_1', 'allowed_guild', 'Маги').tone).toBe('warn');
    expect(describeSlotLiveState('1.3', 'guard_1', 'allowed_guild', '"Маги"').tone).toBe('ok');
  });
});
