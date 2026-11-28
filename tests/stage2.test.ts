import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/data/levels';
import { MAX_EXECUTION_STEPS, runPythonCode } from '../src/engine/pyRunner';
import { findPath } from '../src/engine/pathfinding';
import { compileObject, createInitialWorld } from '../src/engine/simulation';
import { createDefaultSave, isLevelUnlocked } from '../src/engine/storage';

describe('Stage 2: Bounded Python Runner, Chrono-Tracer & Chapter 2 (2.1–2.10)', () => {
  it('executes for/while/break/nested loops, captures step snapshots & guards infinite loops', () => {
    const loopRes = runPythonCode(
      `
total = 0
for i in range(1, 5):
    if i == 3:
        continue
    total += i
`,
    );
    expect(loopRes.success).toBe(true);
    expect(loopRes.finalVariables['total']).toBe(1 + 2 + 4);
    expect(loopRes.steps.length).toBeGreaterThan(3);

    const nestedRes = runPythonCode(
      `
grid = 0
for r in range(2):
    for c in range(3):
        grid += 1
        if grid == 5:
            break
`,
    );
    expect(nestedRes.success).toBe(true);
    expect(nestedRes.finalVariables['grid']).toBe(5);

    const infRes = runPythonCode(
      `
x = 0
while True:
    x += 1
`,
    );
    expect(infRes.success).toBe(false);
    expect(infRes.errorType).toBe('InfiniteLoopError');
    expect(infRes.steps.length).toBe(MAX_EXECUTION_STEPS);

    const indentErr = runPythonCode('for i in range(2):\nprint(i)\n');
    expect(indentErr.success).toBe(false);
    expect(indentErr.errorType).toBe('IndentationError');
    expect(indentErr.errorLine).toBe(1);

    const nameErr = runPythonCode('x = unknown_var + 1\n');
    expect(nameErr.success).toBe(false);
    expect(nameErr.errorType).toBe('NameError');
  });

  it('2.1 & 2.6 bridge handlers build lava bridges on valid loops and reset lava on regression', () => {
    const save = createDefaultSave();
    const lvl21 = LEVELS['2.1'];
    let w21 = createInitialWorld(lvl21);
    expect(findPath(w21, lvl21, w21.hero, lvl21.portalPos)).toBeNull();

    // Fail with range(1)
    const fail21 = compileObject(w21, lvl21, 'loop_bridge_1', {
      code: 'for step in range(1):\n    build_bridge(4 + step)\n',
    }, [], save);
    expect(fail21.success).toBe(false);
    expect(findPath(fail21.world, lvl21, fail21.world.hero, lvl21.portalPos)).toBeNull();

    // Solve with range(4)
    const ok21 = compileObject(fail21.world, lvl21, 'loop_bridge_1', {
      code: 'for step in range(4):\n    build_bridge(4 + step)\n',
    }, [], save);
    expect(ok21.success).toBe(true);
    expect(ok21.world.pyTraceSteps?.length).toBeGreaterThan(0);
    expect(findPath(ok21.world, lvl21, ok21.world.hero, lvl21.portalPos)).not.toBeNull();

    // Recompile broken code -> previously built bridge must reset cleanly back to lava
    const reg21 = compileObject(ok21.world, lvl21, 'loop_bridge_1', {
      code: 'for step in range(2):\n    build_bridge(4 + step)\n',
    }, [], save);
    expect(reg21.success).toBe(false);
    expect(reg21.world.tiles[5][6]).toBe('lava');
    expect(reg21.world.tiles[5][7]).toBe('lava');
    expect(findPath(reg21.world, lvl21, reg21.world.hero, lvl21.portalPos)).toBeNull();
  });

  it('solves all Chapter 2 levels 2.2–2.9 and validates Chapter 2 unlock progression', () => {
    const save = createDefaultSave();

    // 2.2
    const l22 = LEVELS['2.2'];
    const r22 = compileObject(createInitialWorld(l22), l22, 'torch_altar_2', {
      code: 'for col in range(3, 8):\n    light_torch(col, 3)\n',
    }, [], save);
    expect(r22.success).toBe(true);
    expect(r22.world.litCoords?.length).toBe(5);
    expect(findPath(r22.world, l22, r22.world.hero, l22.portalPos)).not.toBeNull();

    // 2.3
    const l23 = LEVELS['2.3'];
    const w23 = createInitialWorld(l23);
    w23.objects['coin_vault'].firewallPassed = true;
    const r23 = compileObject(w23, l23, 'coin_vault', {
      code: 'total = 0\nfor i in range(4):\n    total += 5\n',
    }, [], save);
    expect(r23.success).toBe(true);
    expect(findPath(r23.world, l23, r23.world.hero, l23.portalPos)).not.toBeNull();

    // 2.4
    const l24 = LEVELS['2.4'];
    const r24 = compileObject(createInitialWorld(l24), l24, 'pendulum_core', {
      code: 'ticks = 0\nwhile ticks < 5:\n    tick_pendulum()\n    ticks += 1\n',
    }, [], save);
    expect(r24.success).toBe(true);
    expect(findPath(r24.world, l24, r24.world.hero, l24.portalPos)).not.toBeNull();

    // 2.5
    const l25 = LEVELS['2.5'];
    const r25 = compileObject(createInitialWorld(l25), l25, 'countdown_gate', {
      code: 'power = 12\nwhile power > 0:\n    drain_pulse()\n    power -= 3\n',
    }, [], save);
    expect(r25.success).toBe(true);
    expect(findPath(r25.world, l25, r25.world.hero, l25.portalPos)).not.toBeNull();

    // 2.6
    const l26 = LEVELS['2.6'];
    const r26 = compileObject(createInitialWorld(l26), l26, 'while_bridge', {
      code: 'x = 4\nwhile x < 8:\n    build_bridge(x)\n    x += 1\n',
    }, [], save);
    expect(r26.success).toBe(true);
    expect(findPath(r26.world, l26, r26.world.hero, l26.portalPos)).not.toBeNull();

    // 2.7
    const l27 = LEVELS['2.7'];
    const r27 = compileObject(createInitialWorld(l27), l27, 'matrix_altar', {
      code: 'for r in range(2):\n    for c in range(3):\n        light_torch(4 + c, 3 + r)\n',
    }, [], save);
    expect(r27.success).toBe(true);
    expect(r27.world.litCoords?.length).toBe(6);
    expect(findPath(r27.world, l27, r27.world.hero, l27.portalPos)).not.toBeNull();

    // 2.8
    const l28 = LEVELS['2.8'];
    const r28 = compileObject(createInitialWorld(l28), l28, 'conveyor_terminal', {
      code: 'sparks = 0\nfor col in range(4, 7):\n    build_bridge(col)\n    sparks += 5\n',
    }, [], save);
    expect(r28.success).toBe(true);
    expect(findPath(r28.world, l28, r28.world.hero, l28.portalPos)).not.toBeNull();

    // 2.9 Exam
    const l29 = LEVELS['2.9'];
    let w29 = createInitialWorld(l29);
    w29.objects['exam2_for'].firewallPassed = true;
    w29 = compileObject(w29, l29, 'exam2_for', {
      code: 'sum_val = 0\nfor k in range(2, 5):\n    sum_val += k\n',
    }, [], save).world;
    expect(w29.objects['exam2_for'].isFixed).toBe(true);
    w29 = compileObject(w29, l29, 'exam2_while', {
      code: 'count = 0\nwhile count < 4:\n    count += 1\n',
    }, [], save).world;
    expect(w29.objects['exam2_while'].isFixed).toBe(true);
    expect(findPath(w29, l29, w29.hero, l29.portalPos)).not.toBeNull();

    // 2.10 Shooter loop generator API
    const l210 = LEVELS['2.10'];
    const spawned: number[] = [];
    const shield: number[][] = [];
    const sRun = runPythonCode(l210.objects[0].initialPythonCode ?? '', {
      api: {
        spawn_target: (row: unknown) => {
          spawned.push(Number(row));
          return { kind: 'spawn' as const, args: [Number(row)], lineNumber: 0 };
        },
        draw_shield: (r: unknown, c: unknown) => {
          shield.push([Number(r), Number(c)]);
          return { kind: 'log' as const, args: [Number(r), Number(c)], lineNumber: 0 };
        },
      },
    });
    expect(sRun.success).toBe(true);
    expect(spawned.length).toBeGreaterThanOrEqual(3);
    expect(shield.length).toBe(4);

    // Chapter unlock chain checks
    expect(isLevelUnlocked('2.1', save)).toBe(false);
    save.levelProgress['1.9'] = { completed: true, stars: 3, bestCompiles: 2, secretFound: false };
    expect(isLevelUnlocked('2.1', save)).toBe(true);
  });
});
