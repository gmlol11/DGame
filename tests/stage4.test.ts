import { describe, expect, it } from 'vitest';
import { LEVEL_ORDER, LEVELS } from '../src/data/levels';
import { requestRavenReview, requestSphinxDialog, generateRiftRoom } from '../src/engine/aiClient';
import { simulateAlchemyShop } from '../src/engine/alchemySim';
import { createInitialArcadeState, stepArcadeWithPython, validateArcadeScript } from '../src/engine/arcadeSim';
import { validateCustomMaze } from '../src/engine/creator';
import { findPath } from '../src/engine/pathfinding';
import { runPythonCode } from '../src/engine/pyRunner';
import { createDefaultMiniRpg, validateMiniRpgWorld } from '../src/engine/rpgCreator';
import { compileObject, createInitialWorld } from '../src/engine/simulation';
import { createDefaultSave, isLevelUnlocked } from '../src/engine/storage';

describe('Stage 4: Chapters 4–6 (4.1–6.10), Products, Final Boss & AI Offline Fallback', () => {
  it('supports lists, dicts, def/return, pop & randint in bounded pyRunner', () => {
    const res = runPythonCode(
      `
inv = {"herb": 2}
inv["gem"] = 5
items = [1, 2, 3]
items.pop()
items.append(randint(4, 4))
def calc(x):
    return x + inv["gem"]
total = calc(10)
`,
    );
    expect(res.success).toBe(true);
    expect(res.finalVariables['items']).toEqual([1, 2, 4]);
    expect(res.finalVariables['total']).toBe(15);
  });

  it('contains all 60 levels (1.1–6.10) across 6 chapters with valid unlock progression', () => {
    expect(LEVEL_ORDER.length).toBe(60);
    for (const id of LEVEL_ORDER) {
      expect(LEVELS[id]).toBeDefined();
    }
    const save = createDefaultSave();
    expect(isLevelUnlocked('4.1', save)).toBe(false);
    save.levelProgress['3.9'] = { completed: true, stars: 3, bestCompiles: 1, secretFound: false };
    expect(isLevelUnlocked('4.1', save)).toBe(true);
    save.levelProgress['4.10'] = { completed: true, stars: 3, bestCompiles: 1, secretFound: false };
    expect(isLevelUnlocked('5.1', save)).toBe(true);
    save.levelProgress['5.9'] = { completed: true, stars: 3, bestCompiles: 1, secretFound: false };
    expect(isLevelUnlocked('6.1', save)).toBe(true);
  });

  it('solves Chapters 4, 5, and 6 puzzles, exams & Final Boss 6.9', () => {
    const save = createDefaultSave();

    // Chapter 4 highlights (4.1–4.9)
    expect(compileObject(createInitialWorld(LEVELS['4.1']), LEVELS['4.1'], 'list_bag', {
      code: 'bag = ["herb", "water", "crystal"]\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['4.2']), LEVELS['4.2'], 'list_index', {
      code: 'runes = ["ice", "wind", "fire", "earth"]\nchosen = runes[2]\ntotal = len(runes)\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['4.3']), LEVELS['4.3'], 'bag_editor', {
      code: 'loot = ["coin", "rock"]\nloot.remove("rock")\nloot.append("gem")\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['4.4']), LEVELS['4.4'], 'loot_sorter', {
      code: 'items = [4, 12, 7, 18]\ngood = []\nfor x in items:\n    if x >= 10:\n        good.append(x)\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['4.5']), LEVELS['4.5'], 'spell_forge', {
      code: 'def double_power(p):\n    return p * 2\nres = double_power(7)\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['4.6']), LEVELS['4.6'], 'spell_guard', {
      code: 'def brew(a, b):\n    if a == "herb" and b == "water":\n        return "elixir"\n    return "none"\npotion = brew("herb", "water")\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['4.7']), LEVELS['4.7'], 'dict_book', {
      code: 'prices = {"apple": 5, "potion": 25}\ntotal = prices["apple"] + prices["potion"]\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['4.8']), LEVELS['4.8'], 'combo_cauldron', {
      code: 'bag = ["herb", "gem", "dust"]\ncost = {"herb": 4, "gem": 10, "dust": 1}\ngold = 0\nfor item in bag:\n    gold += cost[item]\n',
    }, [], save).success).toBe(true);

    // 4.9 Exam
    let w49 = createInitialWorld(LEVELS['4.9']);
    w49.objects['exam4_list'].firewallPassed = true;
    w49 = compileObject(w49, LEVELS['4.9'], 'exam4_list', {
      code: 'gems = ["ruby", "mud"]\ngems.remove("mud")\ngems.append("jade")\n',
    }, [], save).world;
    w49 = compileObject(w49, LEVELS['4.9'], 'exam4_def', {
      code: 'def calc(x):\n    return x + 5\nanswer = calc(10)\n',
    }, [], save).world;
    expect(findPath(w49, LEVELS['4.9'], w49.hero, LEVELS['4.9'].portalPos)).not.toBeNull();

    // Chapter 5 highlights (5.1–5.9)
    expect(compileObject(createInitialWorld(LEVELS['5.1']), LEVELS['5.1'], 'vel_cannon', {
      code: 'x = 1\nvx = 2\nfor t in range(4):\n    x += vx\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['5.2']), LEVELS['5.2'], 'bounce_wall', {
      code: 'x = 9\nvx = 2\nx += vx\nif x >= 10:\n    vx = -vx\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['5.3']), LEVELS['5.3'], 'gravity_drop', {
      code: 'y = 0\nvy = 0\nfor frame in range(3):\n    vy += 1\n    y += vy\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['5.4']), LEVELS['5.4'], 'timer_door', {
      code: 'cd = 3\nopen = False\nfor _ in range(3):\n    cd -= 1\nif cd == 0:\n    open = True\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['5.5']), LEVELS['5.5'], 'event_bell', {
      code: 'def on_press(score):\n    return score + 10\ns = on_press(15)\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['5.6']), LEVELS['5.6'], 'hitbox_sensor', {
      code: 'px = 5\npy = 4\ntx = 6\nty = 4\nhit = abs(px - tx) <= 1 and abs(py - ty) <= 1\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['5.7']), LEVELS['5.7'], 'random_drop', {
      code: 'drops = []\nfor _ in range(4):\n    drops.append(randint(1, 3))\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['5.8']), LEVELS['5.8'], 'score_lives', {
      code: 'score = 0\nlives = 3\nfor ev in ["coin", "coin", "trap"]:\n    if ev == "coin":\n        score += 10\n    elif ev == "trap":\n        lives -= 1\n',
    }, [], save).success).toBe(true);

    // 5.9 Exam
    let w59 = createInitialWorld(LEVELS['5.9']);
    w59.objects['exam5_bounce'].firewallPassed = true;
    w59 = compileObject(w59, LEVELS['5.9'], 'exam5_bounce', {
      code: 'x = 11\nvx = 4\nif x >= 10:\n    vx = -vx\n',
    }, [], save).world;
    w59 = compileObject(w59, LEVELS['5.9'], 'exam5_tick', {
      code: 'score = 0\nfor _ in range(3):\n    score += 10\n',
    }, [], save).world;
    expect(findPath(w59, LEVELS['5.9'], w59.hero, LEVELS['5.9'].portalPos)).not.toBeNull();

    // Chapter 6 + Final Boss 6.9
    expect(compileObject(createInitialWorld(LEVELS['6.1']), LEVELS['6.1'], 'spaghetti_scroll', {
      code: 'def boost(x):\n    return x + 2\nenergy = 0\nfor _ in range(4):\n    energy = boost(energy)\n',
    }, [], save).success).toBe(true);
    const r62 = compileObject(createInitialWorld(LEVELS['6.2']), LEVELS['6.2'], 'fencepost_bridge', {
      code: 'for x in range(4, 8):\n    build_bridge(x)\n',
    }, [], save);
    expect(r62.success).toBe(true);
    expect(findPath(r62.world, LEVELS['6.2'], r62.world.hero, LEVELS['6.2'].portalPos)).not.toBeNull();
    expect(compileObject(createInitialWorld(LEVELS['6.3']), LEVELS['6.3'], 'type_mismatch', {
      code: 'text_num = "15"\ntotal = int(text_num) + 5\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['6.4']), LEVELS['6.4'], 'dict_bug', {
      code: 'inv = {"keys": 1}\ninv["keys"] = inv["keys"] + 1\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['6.5']), LEVELS['6.5'], 'scope_trap', {
      code: 'def fix(n):\n    res = n * 3\n    return res\npower = fix(4)\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['6.7']), LEVELS['6.7'], 'chaos_room', {
      code: 'raw = [-5, 10, 13, 20, 0]\nvalid = []\nfor n in raw:\n    if n > 0 and n % 10 == 0:\n        valid.append(n)\n',
    }, [], save).success).toBe(true);
    expect(compileObject(createInitialWorld(LEVELS['6.8']), LEVELS['6.8'], 'pre_throne', {
      code: 'hp = 100\nbag = ["cloak", "gauntlet"]\nready = True\nassert_ok = hp == 100 and len(bag) >= 2 and ready\n',
    }, [], save).success).toBe(true);

    // 6.9 Boss 3 Phases
    let boss = createInitialWorld(LEVELS['6.9']);
    boss = compileObject(boss, LEVELS['6.9'], 'boss_phase_data', {
      code: 'core = {"mode": "clean", "shield": 100}\n',
    }, [], save).world;
    boss = compileObject(boss, LEVELS['6.9'], 'boss_phase_loop', {
      code: 'strikes = 0\ndamage = 0\nwhile strikes < 5:\n    strikes += 1\n    damage += 10\n',
    }, [], save).world;
    boss = compileObject(boss, LEVELS['6.9'], 'boss_phase_logic', {
      code: 'def shatter(shield, bugs):\n    return shield >= 100 and bugs == 0\nfinal_win = shatter(100, 0)\n',
    }, [], save).world;
    expect(findPath(boss, LEVELS['6.9'], boss.hero, LEVELS['6.9'].portalPos)).not.toBeNull();
  });

  it('validates Products 4.10 Alchemy, 5.10 Arcade physics, 6.10 Mini-RPG BFS & offline AI fallbacks', async () => {
    // 4.10 Alchemy
    const alchOk = simulateAlchemyShop(LEVELS['4.10'].objects[0].initialPythonCode ?? '');
    expect(alchOk.success).toBe(true);
    expect(alchOk.totalGold).toBe(90);
    const alchBad = simulateAlchemyShop('def craft_potion(bag):\n    return "none"\n');
    expect(alchBad.success).toBe(false);

    // 5.10 Arcade
    const arcCode = LEVELS['5.10'].objects[0].initialPythonCode ?? '';
    expect(validateArcadeScript(arcCode).ok).toBe(true);
    let arcState = createInitialArcadeState();
    arcState = stepArcadeWithPython(arcState, arcCode).next;
    expect(arcState.ballX).toBe(163);

    // 6.10 Mini-RPG
    const rpgCfg = createDefaultMiniRpg();
    expect(validateMiniRpgWorld(rpgCfg).ok).toBe(true);
    const brokenRpg = createDefaultMiniRpg();
    brokenRpg.rooms[1].rows = brokenRpg.rooms[1].rows.map((r, y) =>
      y >= 1 && y <= 8 ? `${r.slice(0, 9)}#${r.slice(10)}` : r,
    );
    expect(validateMiniRpgWorld(brokenRpg).ok).toBe(false);

    // Offline AI fallbacks & BFS room check
    const rev = await requestRavenReview(false, {
      code: 'x = unknown',
      errorMsg: 'NameError',
      goal: 'Fix',
    });
    expect(rev.source).toBe('offline');
    expect(rev.text).toContain('оффлайн');

    const spx = await requestSphinxDialog(false, ['rune_push', 'rune_for'], 'can_push');
    expect(spx.source).toBe('offline');
    expect(spx.usedWords).toContain('can_push');

    const rift = await generateRiftRoom(false, 'Храм', 7);
    expect(rift.source).toBe('offline');
    expect(validateCustomMaze(rift.config).ok).toBe(true);
  });
});
