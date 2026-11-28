import { runPythonCode } from '../pyRunner';
import type { CompileContext } from './types';
import type { CompileResult, ErrorStats, LevelDef, PyRunResult, RuntimeWorldState } from '../../types/game';

export function applyLavaBridgesRow5(world: RuntimeWorldState, level: LevelDef, bridges: number[]): void {
  for (let col = 1; col <= 10; col += 1) {
    if (level.map[5]?.[col] === 'lava') {
      world.tiles[5][col] = 'lava';
    }
  }
  for (const bx of bridges) {
    if (bx >= 1 && bx <= 10 && world.tiles[5]?.[bx] === 'lava') {
      world.tiles[5][bx] = 'rune_track';
    }
  }
}

export function makePyFailResult(
  ctx: CompileContext,
  run: PyRunResult,
): CompileResult {
  const { world, obj, makeVfx } = ctx;
  world.errorsCount += 1;
  obj.isFixed = false;
  obj.hasGlitch = true;
  world.pyTraceSteps = run.steps;
  const errorCategory: keyof ErrorStats =
    run.errorType === 'IndentationError'
      ? 'indentError'
      : run.errorType === 'InfiniteLoopError'
        ? 'infiniteLoop'
        : run.errorType === 'NameError'
          ? 'nameError'
          : 'logicError';
  return {
    success: false,
    world,
    isErrorInterception: true,
    errorCategory,
    vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
    sound: 'glitch',
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'alert',
      title: `${run.errorType ?? 'SyntaxError'}${run.errorLine ? ` (строка ${run.errorLine})` : ''}`,
      text: run.errorMessage ?? 'Проверь синтаксис и отступы в 4 пробела.',
    },
  };
}

export function checkPythonTask(
  ctx: CompileContext,
  validate: (run: PyRunResult, code: string) => { ok: true; title: string; text: string } | { ok: false; title: string; text: string },
  runOptions?: Parameters<typeof runPythonCode>[1],
): CompileResult {
  const { world, obj, draftSlots, gauntletAccentColor, makeVfx } = ctx;
  const code = draftSlots['code'] ?? '';
  const run = runPythonCode(code, runOptions);
  obj.pythonCode = code;
  obj.slots = { ...obj.slots, code };
  world.pyTraceSteps = run.steps;
  if (!run.success) return makePyFailResult(ctx, run);

  const verdict = validate(run, code);
  if (!verdict.ok) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      errorCategory: 'logicError',
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
      sound: 'glitch',
      newlyUnlockedAchievements: [],
      raven: { id: `msg_${Date.now()}`, mood: 'thinking', title: verdict.title, text: verdict.text },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 950)],
    sound: 'compileWave',
    newlyUnlockedAchievements: [],
    raven: { id: `msg_${Date.now()}`, mood: 'happy', title: verdict.title, text: verdict.text },
  };
}
