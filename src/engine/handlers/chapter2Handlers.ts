import { runPythonCode } from '../pyRunner';
import type { LevelHandlerRegistry } from './types';
import type { LevelDef, RuntimeWorldState } from '../../types/game';

function applyBridgesRow5(world: RuntimeWorldState, level: LevelDef, bridges: number[]) {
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

function collectPyApi(calls: { bridges: number[]; torches: Array<[number, number]>; ticks: number; pulses: number }) {
  return {
    build_bridge: (x: unknown) => {
      const col = Number(x);
      calls.bridges.push(col);
      return { kind: 'bridge' as const, args: [col], lineNumber: 0 };
    },
    light_torch: (x: unknown, y: unknown) => {
      const cx = Number(x);
      const cy = Number(y);
      calls.torches.push([cx, cy]);
      return { kind: 'torch' as const, args: [cx, cy], lineNumber: 0 };
    },
    tick_pendulum: () => {
      calls.ticks += 1;
      return { kind: 'log' as const, args: ['tick'], lineNumber: 0 };
    },
    drain_pulse: () => {
      calls.pulses += 1;
      return { kind: 'log' as const, args: ['drain'], lineNumber: 0 };
    },
  };
}

function makePyErrorResult(
  world: import('../../types/game').RuntimeWorldState,
  obj: import('../../types/game').ObjectRuntimeState,
  run: import('../../types/game').PyRunResult,
  makeVfx: import('./types').CompileContext['makeVfx'],
): import('../../types/game').CompileResult {
  world.errorsCount += 1;
  obj.isFixed = false;
  obj.hasGlitch = true;
  world.pyTraceSteps = run.steps;
  const errorCategory: keyof import('../../types/game').ErrorStats =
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
    vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 700)],
    sound: 'glitch' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'alert' as const,
      title: `${run.errorType ?? 'SyntaxError'}${run.errorLine ? ` (строка ${run.errorLine})` : ''}`,
      text: run.errorMessage ?? 'Проверь синтаксис и отступы программы.',
    },
  };
}

export const CHAPTER_2_HANDLERS: LevelHandlerRegistry = {
  '2.1': {
    loop_bridge_1: ({ world, level, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const calls = { bridges: [] as number[], torches: [] as Array<[number, number]>, ticks: 0, pulses: 0 };
      const run = runPythonCode(code, { api: collectPyApi(calls) });
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;

      if (!run.success) {
        applyBridgesRow5(world, level, []);
        return makePyErrorResult(world, obj, run, makeVfx);
      }

      applyBridgesRow5(world, level, calls.bridges);
      const hasAllFour = [4, 5, 6, 7].every((c) => calls.bridges.includes(c));
      if (!hasAllFour) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', 5, 5, '#fb7185', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `Построены колонки: [${calls.bridges.join(', ') || 'пусто'}]`,
            text: 'Для перехода через реку лавы нужны плиты на всех четырёх колонках `4, 5, 6, 7`. Поставь `range(4)`.',
          },
        };
      }

      obj.isFixed = true;
      obj.hasGlitch = false;
      return {
        success: true,
        world,
        vfx: [makeVfx('stabilize_wave', 5, 5, gauntletAccentColor, 1000)],
        sound: 'compileWave',
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Рунный Мост собран циклом!',
          text: 'Цикл за раз построил все 4 плиты (X = 4..7)! Смотри пошаговый разбор в Хроно-трассировщике или иди по мосту!',
        },
      };
    },
  },

  '2.2': {
    torch_altar_2: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const calls = { bridges: [] as number[], torches: [] as Array<[number, number]>, ticks: 0, pulses: 0 };
      const run = runPythonCode(code, { api: collectPyApi(calls) });
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyErrorResult(world, obj, run, makeVfx);

      world.litCoords = calls.torches.map(([x, y]) => ({ x, y }));
      const required = [3, 4, 5, 6, 7].every((cx) =>
        calls.torches.some(([x, y]) => x === cx && y === 3),
      );
      if (!required) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `Зажжено жаровен: ${calls.torches.length} из 5`,
            text: 'Помни: `range(3, 8)` остановится перед 8 и зажжёт `3, 4, 5, 6, 7`!',
          },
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
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Все 5 жаровен пылают!',
          text: 'Отлично! Шлюз открыт — проходи к порталу и сундуку.',
        },
      };
    },
  },

  '2.3': {
    coin_vault: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyErrorResult(world, obj, run, makeVfx);

      const totalVal = run.finalVariables['total'];
      if (totalVal !== 20) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fbbf24', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `Сейчас total = ${String(totalVal ?? 'не задано')} (нужно 20)`,
            text: 'Чтобы накопить ровно 20, нужно `for i in range(4):` и `total += 5`.',
          },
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
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Ровно 20 монет в казне!',
          text: 'Сейф открылся! Шагай дальше к выходу.',
        },
      };
    },
  },

  '2.4': {
    pendulum_core: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const calls = { bridges: [] as number[], torches: [] as Array<[number, number]>, ticks: 0, pulses: 0 };
      const run = runPythonCode(code, { api: collectPyApi(calls) });
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyErrorResult(world, obj, run, makeVfx);

      if (calls.ticks !== 5) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#a855f7', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `Маятник тикнул ${calls.ticks} раз (нужно ровно 5)`,
            text: 'Добавь `ticks += 1` в тело цикла `while ticks < 5:`.',
          },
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
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Маятник стабилизирован (5 шагов)!',
          text: 'Бесконечная петля побеждена — путь к порталу открыт.',
        },
      };
    },
  },

  '2.5': {
    countdown_gate: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const calls = { bridges: [] as number[], torches: [] as Array<[number, number]>, ticks: 0, pulses: 0 };
      const run = runPythonCode(code, { api: collectPyApi(calls) });
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyErrorResult(world, obj, run, makeVfx);

      if (calls.pulses !== 4 || run.finalVariables['power'] !== 0) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `Сделано импульсов: ${calls.pulses}, остаток power: ${String(run.finalVariables['power'])}`,
            text: 'Нужно ровно 4 импульса и `power == 0` — отнимай по `3` (`power -= 3`).',
          },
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
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Шлюз точно разряжен за 4 шага!',
          text: 'Можно проходить дальше к порталу.',
        },
      };
    },
  },

  '2.6': {
    while_bridge: ({ world, level, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const calls = { bridges: [] as number[], torches: [] as Array<[number, number]>, ticks: 0, pulses: 0 };
      const run = runPythonCode(code, { api: collectPyApi(calls) });
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) {
        applyBridgesRow5(world, level, []);
        return makePyErrorResult(world, obj, run, makeVfx);
      }

      applyBridgesRow5(world, level, calls.bridges);
      if (![4, 5, 6, 7].every((c) => calls.bridges.includes(c))) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', 5, 5, '#fb7185', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `Мост дошёл только до [${calls.bridges.join(', ')}]`,
            text: 'Поставь условие `while x < 8:`, чтобы мост закрыл и X = 7!',
          },
        };
      }

      obj.isFixed = true;
      obj.hasGlitch = false;
      return {
        success: true,
        world,
        vfx: [makeVfx('stabilize_wave', 5, 5, gauntletAccentColor, 950)],
        sound: 'compileWave',
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Мост while достроен!',
          text: 'Отлично, переходи реку лавы!',
        },
      };
    },
  },

  '2.7': {
    matrix_altar: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const calls = { bridges: [] as number[], torches: [] as Array<[number, number]>, ticks: 0, pulses: 0 };
      const run = runPythonCode(code, { api: collectPyApi(calls) });
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyErrorResult(world, obj, run, makeVfx);

      world.litCoords = calls.torches.map(([x, y]) => ({ x, y }));
      const allSix =
        [3, 4].every((ry) => [4, 5, 6].every((cx) => calls.torches.some(([x, y]) => x === cx && y === ry)));
      if (!allSix) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `Зажжено жаровен: ${calls.torches.length} (нужно 2×3 = 6)`,
            text: 'Нужно 2 ряда (`range(2)`) и 3 колонки (`range(3)`).',
          },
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
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Матрица 2×3 сияет!',
          text: 'Вложенный цикл зажёг все 6 жаровен за секунду! Путь открыт.',
        },
      };
    },
  },

  '2.8': {
    conveyor_terminal: ({ world, level, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const calls = { bridges: [] as number[], torches: [] as Array<[number, number]>, ticks: 0, pulses: 0 };
      const run = runPythonCode(code, { api: collectPyApi(calls) });
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) {
        applyBridgesRow5(world, level, []);
        return makePyErrorResult(world, obj, run, makeVfx);
      }

      applyBridgesRow5(world, level, calls.bridges);
      const bridgeOk = [4, 5, 6].every((c) => calls.bridges.includes(c));
      const sparksOk = run.finalVariables['sparks'] === 15;
      if (!bridgeOk || !sparksOk) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', 5, 5, '#fb7185', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `sparks = ${String(run.finalVariables['sparks'])} (нужно 15)`,
            text: !bridgeOk
              ? 'Проверь диапазон `range(4, 7)` для моста!'
              : 'За 3 итерации цикла переменная `sparks` должна вырасти на `15` (`sparks += 5`).',
          },
        };
      }

      obj.isFixed = true;
      obj.hasGlitch = false;
      return {
        success: true,
        world,
        vfx: [makeVfx('stabilize_wave', 5, 5, gauntletAccentColor, 950)],
        sound: 'compileWave',
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Двойной конвейер запущен!',
          text: 'И мост через лаву, и 15 единиц энергии готовы!',
        },
      };
    },
  },

  '2.9': {
    exam2_for: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyErrorResult(world, obj, run, makeVfx);

      if (run.finalVariables['sum_val'] !== 9) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `sum_val = ${String(run.finalVariables['sum_val'])} (нужно 9)`,
            text: 'Для суммы `2 + 3 + 4 = 9` верхняя граница должна быть `range(2, 5)`.',
          },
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
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Экзамен for сдан!',
          text: 'Переходи ко второй печати: `2. Экзамен Цикла while`.',
        },
      };
    },

    exam2_while: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyErrorResult(world, obj, run, makeVfx);

      if (run.finalVariables['count'] !== 4) {
        world.errorsCount += 1;
        obj.isFixed = false;
        obj.hasGlitch = true;
        return {
          success: false,
          world,
          vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
          sound: 'glitch',
          newlyUnlockedAchievements: [],
          raven: {
            id: `msg_${Date.now()}`,
            mood: 'thinking',
            title: `count = ${String(run.finalVariables['count'])} (нужно 4)`,
            text: 'Поставь `count += 1` внутри `while count < 4:`.',
          },
        };
      }

      obj.isFixed = true;
      obj.hasGlitch = false;
      return {
        success: true,
        world,
        vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 1000)],
        sound: 'compileWave',
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'happy',
          title: 'Экзамен Часовой Башни сдан!',
          text: 'Все циклы укрощены — входи в портал!',
        },
      };
    },
  },
};
