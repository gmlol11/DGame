import { describe, expect, it } from 'vitest';
import { ENGLISH_RUNES } from '../src/data/englishRunes';
import { LEVELS } from '../src/data/levels';
import {
  compileCustomMazeToLevel,
  createDefaultMazeConfig,
  decodeCreationShare,
  encodeCreationShare,
  validateCustomMaze,
} from '../src/engine/creator';
import { getDueRuneIds, recordRuneReview } from '../src/engine/englishEngine';
import { findPath } from '../src/engine/pathfinding';
import { compileObject, createInitialWorld } from '../src/engine/simulation';
import { createDefaultSave, isLevelUnlocked, migrateV1ToV2 } from '../src/engine/storage';

describe('Stage 1: Chapter 1 Expansion (1.6–1.10), Creator, EnglishEngine v2 & SaveData v2', () => {
  it('migrates v1 save safely to SaveData v2 without losing shards, words or level progress', () => {
    const v1Save = {
      version: 1,
      shards: 95,
      levelProgress: {
        '1.1': { completed: true, stars: 3, bestCompiles: 1, secretFound: true },
        '1.2': { completed: true, stars: 2, bestCompiles: 2, secretFound: false },
      },
      equippedCloak: 'cloak_archmage',
      equippedGauntlet: 'gauntlet_brass',
      equippedFamiliar: 'familiar_raven',
      unlockedShopIds: ['cloak_ranger', 'cloak_archmage'],
      unlockedBestiaryIds: ['var_int', 'var_bool', 'coords_xy'],
      unlockedAchievements: ['magic_kick'],
      unlockedEnglishIds: ['rune_weight', 'rune_push'],
      quizzedEnglishIds: ['rune_weight'],
      muted: true,
      showTouchControls: true,
      onboardingSeen: true,
    };

    const migrated = migrateV1ToV2(v1Save);
    expect(migrated.version).toBe(2);
    expect(migrated.shards).toBe(95);
    expect(migrated.equippedCloak).toBe('cloak_archmage');
    expect(migrated.equippedHat).toBe('hat_none');
    expect(migrated.equippedTrail).toBe('trail_dust');
    expect(migrated.levelProgress['1.1'].stars).toBe(3);
    expect(migrated.unlockedEnglishIds).toEqual(['rune_weight', 'rune_push']);
    expect(migrated.englishSrs['rune_weight'].strength).toBe(2);
    expect(migrated.englishSrs['rune_push'].strength).toBe(1);
    expect(migrated.statsForParent.nameError).toBe(0);
    expect(migrated.creations).toEqual([]);
  });

  it('1.6–1.9 levels compile solutions and unlock paths across all objects', () => {
    const save = createDefaultSave();

    // 1.6 Алхимия Маны: 10 + 3 * 4 == 22
    const lvl16 = LEVELS['1.6'];
    let w16 = createInitialWorld(lvl16);
    expect(findPath(w16, lvl16, w16.hero, lvl16.portalPos)).toBeNull();
    const fail16 = compileObject(w16, lvl16, 'alchemy_orb', { bonus: '2' }, [], save);
    expect(fail16.success).toBe(false);
    const ok16 = compileObject(fail16.world, lvl16, 'alchemy_orb', { bonus: '4' }, [], save);
    expect(ok16.success).toBe(true);
    expect(findPath(ok16.world, lvl16, ok16.world.hero, lvl16.portalPos)).not.toBeNull();

    // 1.7 Счётчик Рунного Замка: 2 + 3 * 2 == 8
    const lvl17 = LEVELS['1.7'];
    let w17 = createInitialWorld(lvl17);
    const ok17 = compileObject(w17, lvl17, 'counter_seal', { step_power: '3', repeats: '2' }, [], save);
    expect(ok17.success).toBe(true);
    expect(findPath(ok17.world, lvl17, ok17.world.hero, lvl17.portalPos)).not.toBeNull();

    // 1.8 Два Ключа и Ложный След
    const lvl18 = LEVELS['1.8'];
    let w18 = createInitialWorld(lvl18);
    w18 = compileObject(w18, lvl18, 'signal_gate', { signal_word: '"open"', key_id: '4' }, [], save).world;
    expect(w18.objects['signal_gate'].isFixed).toBe(true);
    w18 = compileObject(w18, lvl18, 'vault_seal', { bonus_num: '5', seal_open: 'True' }, [], save).world;
    expect(w18.objects['vault_seal'].isFixed).toBe(true);
    expect(findPath(w18, lvl18, w18.hero, lvl18.portalPos)).not.toBeNull();

    // 1.9 Экзамен Катакомб
    const lvl19 = LEVELS['1.9'];
    let w19 = createInitialWorld(lvl19);
    w19.objects['exam_str'].firewallPassed = true;
    w19.objects['exam_trace'].firewallPassed = true;
    w19 = compileObject(w19, lvl19, 'exam_str', { seal_str: '"code"', level_num: '1' }, [], save).world;
    w19 = compileObject(w19, lvl19, 'exam_trace', { result: '8', verified: 'True' }, [], save).world;
    w19 = compileObject(w19, lvl19, 'exam_vault', { alarm: 'False', can_exit: 'True' }, [], save).world;
    expect(findPath(w19, lvl19, w19.hero, lvl19.portalPos)).not.toBeNull();
  });

  it('Creator 1.10 validates BFS reachability and preserves shareable #play= URL payloads', () => {
    const defCfg = createDefaultMazeConfig();
    const valid = validateCustomMaze(defCfg);
    expect(valid.ok).toBe(true);
    expect(valid.pathLength).toBeGreaterThan(0);

    // Block portal completely with walls -> BFS validator must catch unreachable portal
    const blockedRows = defCfg.rows.map((r, y) => (y >= 1 && y <= 8 ? `${r.slice(0, 9)}#${r.slice(10)}` : r));
    const blockedCfg = { ...defCfg, rows: blockedRows };
    const invalid = validateCustomMaze(blockedCfg);
    expect(invalid.ok).toBe(false);

    // Encode/decode share roundtrip
    const hash = encodeCreationShare(defCfg);
    expect(hash.startsWith('#play=')).toBe(true);
    const decoded = decodeCreationShare(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.title).toBe(defCfg.title);
    expect(compileCustomMazeToLevel(decoded!, true).objects.length).toBe(2);
  });

  it('EnglishEngine v2 SRS schedules due reviews and supports listen, spell and match formats', () => {
    const t0 = 1_000_000;
    const s1 = recordRuneReview(undefined, true, t0);
    expect(s1.strength).toBe(1);
    expect(getDueRuneIds(['rune_mana'], { rune_mana: s1 }, t0 + 1000)).toEqual([]);
    expect(getDueRuneIds(['rune_mana'], { rune_mana: s1 }, s1.nextDueAt + 1)).toEqual(['rune_mana']);

    const sFail = recordRuneReview(s1, false, t0 + 5000);
    expect(sFail.streak).toBe(0);

    const spellRune = ENGLISH_RUNES.find((r) => r.modeType === 'spell');
    const listenRune = ENGLISH_RUNES.find((r) => r.modeType === 'listen');
    const matchRune = ENGLISH_RUNES.find((r) => r.modeType === 'match');
    expect(spellRune?.spellMissing).toBeDefined();
    expect(listenRune).toBeDefined();
    expect(matchRune?.matchPrompt).toBeDefined();

    // Progression unlocks 1.6..1.10 cleanly
    const pSave = createDefaultSave();
    pSave.levelProgress['1.5'] = { completed: true, stars: 2, bestCompiles: 2, secretFound: false };
    expect(isLevelUnlocked('1.6', pSave)).toBe(true);
    expect(isLevelUnlocked('1.10', pSave)).toBe(false);
    pSave.levelProgress['1.9'] = { completed: true, stars: 3, bestCompiles: 3, secretFound: false };
    expect(isLevelUnlocked('1.10', pSave)).toBe(true);
  });
});
