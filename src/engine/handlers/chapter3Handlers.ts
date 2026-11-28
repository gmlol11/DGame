import { runPythonCode } from '../pyRunner';
import type { LevelHandlerRegistry } from './types';

function makePyFail(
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
    vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
    sound: 'glitch',
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'alert',
      title: `${run.errorType ?? 'SyntaxError'}${run.errorLine ? ` (строка ${run.errorLine})` : ''}`,
      text: run.errorMessage ?? 'Проверь синтаксис условия и отступы в 4 пробела.',
    },
  };
}

function failLogic(
  world: import('../../types/game').RuntimeWorldState,
  obj: import('../../types/game').ObjectRuntimeState,
  makeVfx: import('./types').CompileContext['makeVfx'],
  title: string,
  text: string,
): import('../../types/game').CompileResult {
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
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'thinking',
      title,
      text,
    },
  };
}

function passObj(
  world: import('../../types/game').RuntimeWorldState,
  obj: import('../../types/game').ObjectRuntimeState,
  gauntletColor: string,
  makeVfx: import('./types').CompileContext['makeVfx'],
  title: string,
  text: string,
): import('../../types/game').CompileResult {
  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletColor, 950)],
    sound: 'compileWave',
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy',
      title,
      text,
    },
  };
}

export const CHAPTER_3_HANDLERS: LevelHandlerRegistry = {
  '3.1': {
    branch_gate_1: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (run.finalVariables['gate_open'] !== true || run.finalVariables['alarm'] !== false) {
        return failLogic(
          world,
          obj,
          makeVfx,
          `gate_open = ${String(run.finalVariables['gate_open'])}, alarm = ${String(run.finalVariables['alarm'])}`,
          'Условие `if` должно сработать при `crystal == "blue"`, чтобы открыть шлюз и отключить тревогу!',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Ветка if сработала!', 'Синий кристалл опознан, тревога снята!');
    },
  },

  '3.2': {
    elif_sorter: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (!code.includes('elif') || run.finalVariables['reward'] !== 30) {
        return failLogic(
          world,
          obj,
          makeVfx,
          `reward = ${String(run.finalVariables['reward'])} (нужно 30 через elif)`,
          'Поставь `elif ore == "ruby":`, чтобы рубин получил ровно 30!',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Сортировщик откалиброван!', 'Теперь `elif` безошибочно узнаёт рубины!');
    },
  },

  '3.3': {
    pressure_valve: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (run.finalVariables['valve'] !== 'open') {
        return failLogic(
          world,
          obj,
          makeVfx,
          `valve = ${String(run.finalVariables['valve'])}`,
          'При `pressure = 80` строгое сравнение `> 80` даёт False. Поставь `>= 80`!',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Клапан открыт!', 'Оператор `>=` пропустил ровно 80 единиц давления.');
    },
  },

  '3.4': {
    double_lock: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (!code.includes('and') || run.finalVariables['unlocked'] !== true) {
        return failLogic(
          world,
          obj,
          makeVfx,
          `unlocked = ${String(run.finalVariables['unlocked'])}`,
          'Проверь `if keys >= 2 and seal_ready:` — оба условия должны соединяться через `and`.',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Двойной замок снят!', 'Логическое `and` подтвердило ключи и готовность!');
    },
  },

  '3.5': {
    vip_gate: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (!code.includes('or') || !code.includes('not') || run.finalVariables['can_enter'] !== true) {
        return failLogic(
          world,
          obj,
          makeVfx,
          `can_enter = ${String(run.finalVariables['can_enter'])}`,
          'Задай `if (has_pass or is_vip) and not trap_armed:`, используя `or` и `not`.',
        );
      }
      // Anti-cheese check when trap is armed: re-run with trap_armed = True appended? Check logic by evaluating with overridden vars cleanly
      const guardTest = runPythonCode(
        code.replace(/trap_armed\s*=\s*False/, 'trap_armed = True'),
      );
      if (guardTest.success && guardTest.finalVariables['can_enter'] === true) {
        return failLogic(
          world,
          obj,
          makeVfx,
          'Опасно: ловушка не блокирует вход!',
          'Если `trap_armed = True`, дверь НЕ должна открываться — свяжи проверку ловушки через `and not trap_armed`!',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Умный шлюз настроен!', 'И VIP пропущен, и при ловушке проход заблокируется!');
    },
  },

  '3.6': {
    scout_guard: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (!code.includes('not') || run.finalVariables['route'] !== 'safe_bridge') {
        return failLogic(
          world,
          obj,
          makeVfx,
          `route = ${String(run.finalVariables['route'])}`,
          'Поставь `is_safe = not alarm`, чтобы при отсутствии тревоги разведчик шёл по мосту.',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Безопасный путь найден!', 'Разведчик подтвердил тишину и открыл проход.');
    },
  },

  '3.7': {
    priority_core: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (run.finalVariables['mode'] !== 'emergency_shield') {
        return failLogic(
          world,
          obj,
          makeVfx,
          `mode = ${String(run.finalVariables['mode'])}`,
          'Поставь `if hp < 20:` ВЫШЕ, чем `elif hp < 50:`, чтобы при 12 HP включался `"emergency_shield"`.',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Экстренный щит включён!', 'Правильный порядок ветвей спас Голема!');
    },
  },

  '3.8': {
    sensor_panel: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (run.finalVariables['hits'] !== 2) {
        return failLogic(
          world,
          obj,
          makeVfx,
          `hits = ${String(run.finalVariables['hits'])} (нужно 2)`,
          'Среди дистанций `[4, 2, 1]` условию `d <= 2` подходят ровно 2 значения (`2` и `1`).',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Сенсоры перепрошиты!', 'Цикл + `if` точно поймали обоих ближних стражей.');
    },
  },

  '3.9': {
    exam3_elif: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (run.finalVariables['tier'] !== 'silver') {
        return failLogic(
          world,
          obj,
          makeVfx,
          `tier = ${String(run.finalVariables['tier'])} (нужно "silver")`,
          'Исправь `elif power >= 99:` на `elif power >= 60:`.',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Первая печать пройдена!', 'Теперь проверь вторую печать — логическую связку.');
    },

    exam3_logic: ({ world, obj, draftSlots, gauntletAccentColor, makeVfx }) => {
      const code = draftSlots['code'] ?? '';
      const run = runPythonCode(code);
      obj.pythonCode = code;
      obj.slots = { ...obj.slots, code };
      world.pyTraceSteps = run.steps;
      if (!run.success) return makePyFail(world, obj, run, makeVfx);

      if (!code.includes('not') || run.finalVariables['can_finish'] !== true) {
        return failLogic(
          world,
          obj,
          makeVfx,
          `can_finish = ${String(run.finalVariables['can_finish'])}`,
          'Допиши `not` перед `enemy_shield`: `can_finish = mana >= 2 and not enemy_shield`.',
        );
      }
      return passObj(world, obj, gauntletAccentColor, makeVfx, 'Экзамен Цитадели сдан!', 'Впереди — Арена Боевых Големов (3.10)!');
    },
  },
};
