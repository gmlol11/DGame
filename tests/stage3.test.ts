import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/data/levels';
import { calculateGuildRank } from '../src/data/meta';
import { simulateGolemArena } from '../src/engine/arenaSim';
import { canPlaceCampItem, findCampPath, getOwnedCampProps } from '../src/engine/campWorld';
import { DAILY_CONTRACTS } from '../src/engine/dailyContracts';
import { findPath } from '../src/engine/pathfinding';
import { compileObject, createInitialWorld } from '../src/engine/simulation';
import { createDefaultSave, isLevelUnlocked } from '../src/engine/storage';

describe('Stage 3: 2D Camp Hub, Golem Arena Simulator, Contracts & Chapter 3 (3.1–3.10)', () => {
  it('supports 2D Camp pathfinding, furniture placement bounds and owned props', () => {
    const save = createDefaultSave();
    const owned = getOwnedCampProps(save);
    expect(owned.some((i) => i.id === 'camp_codex_table')).toBe(true);

    expect(canPlaceCampItem(5, 7, { x: 5, y: 7 }, save.campPlacements)).toBe(false);
    expect(canPlaceCampItem(5, 8, { x: 5, y: 7 }, save.campPlacements)).toBe(false);
    expect(canPlaceCampItem(0, 0, { x: 5, y: 7 }, save.campPlacements)).toBe(false);
    expect(canPlaceCampItem(8, 4, { x: 5, y: 7 }, save.campPlacements)).toBe(true);

    const path = findCampPath({ x: 5, y: 7 }, { x: 8, y: 4 }, save.campPlacements);
    expect(path).not.toBeNull();
    expect(path!.length).toBe(6);
  });

  it('solves all Chapter 3 levels 3.1–3.9 including anti-trap-bypass check in 3.5', () => {
    const save = createDefaultSave();

    // 3.1 if/else
    const l31 = LEVELS['3.1'];
    const r31 = compileObject(createInitialWorld(l31), l31, 'branch_gate_1', {
      code: 'crystal = "blue"\nif crystal == "blue":\n    gate_open = True\n    alarm = False\nelse:\n    gate_open = False\n    alarm = True\n',
    }, [], save);
    expect(r31.success).toBe(true);
    expect(findPath(r31.world, l31, r31.world.hero, l31.portalPos)).not.toBeNull();

    // 3.2 elif
    const l32 = LEVELS['3.2'];
    const r32 = compileObject(createInitialWorld(l32), l32, 'elif_sorter', {
      code: 'ore = "ruby"\nif ore == "gold":\n    reward = 50\nelif ore == "ruby":\n    reward = 30\nelse:\n    reward = 5\n',
    }, [], save);
    expect(r32.success).toBe(true);
    expect(findPath(r32.world, l32, r32.world.hero, l32.portalPos)).not.toBeNull();

    // 3.3 comparisons
    const l33 = LEVELS['3.3'];
    const w33 = createInitialWorld(l33);
    w33.objects['pressure_valve'].firewallPassed = true;
    const r33 = compileObject(w33, l33, 'pressure_valve', {
      code: 'pressure = 80\nif pressure >= 80:\n    valve = "open"\nelse:\n    valve = "locked"\n',
    }, [], save);
    expect(r33.success).toBe(true);
    expect(findPath(r33.world, l33, r33.world.hero, l33.portalPos)).not.toBeNull();

    // 3.4 and
    const l34 = LEVELS['3.4'];
    const r34 = compileObject(createInitialWorld(l34), l34, 'double_lock', {
      code: 'keys = 2\nseal_ready = True\nif keys >= 2 and seal_ready:\n    unlocked = True\nelse:\n    unlocked = False\n',
    }, [], save);
    expect(r34.success).toBe(true);

    // 3.5 or + not (cheesy logic ignoring trap must fail!)
    const l35 = LEVELS['3.5'];
    const cheat35 = compileObject(createInitialWorld(l35), l35, 'vip_gate', {
      code: 'has_pass = False\nis_vip = True\ntrap_armed = False\nif (has_pass or is_vip) or not trap_armed:\n    can_enter = True\nelse:\n    can_enter = False\n',
    }, [], save);
    expect(cheat35.success).toBe(false);

    const ok35 = compileObject(createInitialWorld(l35), l35, 'vip_gate', {
      code: 'has_pass = False\nis_vip = True\ntrap_armed = False\nif (has_pass or is_vip) and not trap_armed:\n    can_enter = True\nelse:\n    can_enter = False\n',
    }, [], save);
    expect(ok35.success).toBe(true);

    // 3.6–3.8
    const l36 = LEVELS['3.6'];
    expect(compileObject(createInitialWorld(l36), l36, 'scout_guard', {
      code: 'alarm = False\nclear_path = True\nis_safe = not alarm\nif is_safe and clear_path:\n    route = "safe_bridge"\nelse:\n    route = "wait"\n',
    }, [], save).success).toBe(true);

    const l37 = LEVELS['3.7'];
    expect(compileObject(createInitialWorld(l37), l37, 'priority_core', {
      code: 'hp = 12\nif hp < 20:\n    mode = "emergency_shield"\nelif hp < 50:\n    mode = "small_potion"\nelse:\n    mode = "full"\n',
    }, [], save).success).toBe(true);

    const l38 = LEVELS['3.8'];
    expect(compileObject(createInitialWorld(l38), l38, 'sensor_panel', {
      code: 'hits = 0\nfor d in [4, 2, 1]:\n    if d <= 2:\n        hits += 1\n',
    }, [], save).success).toBe(true);

    // 3.9 Exam
    const l39 = LEVELS['3.9'];
    let w39 = createInitialWorld(l39);
    w39.objects['exam3_elif'].firewallPassed = true;
    w39 = compileObject(w39, l39, 'exam3_elif', {
      code: 'power = 75\nif power >= 90:\n    tier = "gold"\nelif power >= 60:\n    tier = "silver"\nelse:\n    tier = "bronze"\n',
    }, [], save).world;
    w39 = compileObject(w39, l39, 'exam3_logic', {
      code: 'mana = 3\nenemy_shield = False\ncan_finish = mana >= 2 and not enemy_shield\n',
    }, [], save).world;
    expect(findPath(w39, l39, w39.hero, l39.portalPos)).not.toBeNull();

    // Unlock transition from Ch2 -> Ch3
    save.levelProgress['2.9'] = { completed: true, stars: 3, bestCompiles: 2, secretFound: false };
    expect(isLevelUnlocked('3.1', save)).toBe(true);
  });

  it('simulates Golem Arena tactical AI win/loss, Daily Bug Contracts and Guild Ranks', () => {
    const winRes = simulateGolemArena(LEVELS['3.10'].objects[0].initialPythonCode ?? '');
    expect(winRes.won).toBe(true);
    expect(winRes.frames.length).toBeGreaterThan(2);

    const passiveRes = simulateGolemArena('if False:\n    attack()\n');
    expect(passiveRes.won).toBe(false);

    // Daily contracts fail on starter & pass on fixed
    const c1 = DAILY_CONTRACTS[0];
    expect(c1.verify(c1.starterCode).ok).toBe(false);
    expect(c1.verify('energy = 0\nfor i in range(1, 6):\n    energy += i\n').ok).toBe(true);

    const c4 = DAILY_CONTRACTS[3];
    expect(c4.verify(c4.starterCode).ok).toBe(false);
    expect(c4.verify('score = 95\nif score >= 90:\n    rank = "gold"\nelif score >= 50:\n    rank = "bronze"\n').ok).toBe(true);

    // Guild ranks escalate smoothly with stars
    const rankedSave = createDefaultSave();
    expect(calculateGuildRank(rankedSave)).toBe('Ученик Перчатки');
    rankedSave.levelProgress['1.1'] = { completed: true, stars: 12, bestCompiles: 1, secretFound: false };
    expect(calculateGuildRank(rankedSave)).toBe('Подмастерье Кода');
    rankedSave.levelProgress['2.1'] = { completed: true, stars: 35, bestCompiles: 1, secretFound: false };
    expect(calculateGuildRank(rankedSave)).toBe('Страж Логики');
  });
});
