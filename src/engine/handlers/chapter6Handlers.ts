import { applyLavaBridgesRow5, checkPythonTask } from './pyHelpers';
import type { LevelHandlerRegistry } from './types';

export const CHAPTER_6_HANDLERS: LevelHandlerRegistry = {
  '6.1': {
    spaghetti_scroll: (ctx) =>
      checkPythonTask(ctx, (run, code) => {
        if (!code.includes('def ') || !code.includes('for ')) {
          return {
            ok: false,
            title: 'Нужен чистый рефакторинг: def + for!',
            text: 'Определи функцию `def boost(x): return x + 2` и вызови её в цикле `for _ in range(4):`.',
          };
        }
        if (run.finalVariables['energy'] !== 8) {
          return {
            ok: false,
            title: `energy = ${String(run.finalVariables['energy'])} (нужно 8)`,
            text: '4 раза примени `energy = boost(energy)`, чтобы довести энергию с 0 до 8.',
          };
        }
        return { ok: true, title: 'Спагетти-код очищен!', text: 'Повторяющиеся строки заменены элегантной функцией и циклом.' };
      }),
  },

  '6.2': {
    fencepost_bridge: (ctx) => {
      const bridges: number[] = [];
      const res = checkPythonTask(
        ctx,
        () => {
          applyLavaBridgesRow5(ctx.world, ctx.level, bridges);
          if (![4, 5, 6, 7].every((c) => bridges.includes(c))) {
            return {
              ok: false,
              title: `Мост сейчас: [${bridges.join(', ')}]`,
              text: 'Классическая ошибка границ! `range(4, 7)` не включает `7` — поменяй на `range(4, 8)`.',
            };
          }
          return { ok: true, title: 'Ошибка на один шаг исправлена!', text: 'Мост полностью перекрыл лаву (4..7).' };
        },
        {
          api: {
            build_bridge: (x: unknown) => {
              bridges.push(Number(x));
              return { kind: 'bridge', args: [Number(x)], lineNumber: 0 };
            },
          },
        },
      );
      if (!res.success) applyLavaBridgesRow5(ctx.world, ctx.level, []);
      return res;
    },
  },

  '6.3': {
    type_mismatch: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['total'] !== 20) {
          return {
            ok: false,
            title: `total = ${String(run.finalVariables['total'])} (нужно число 20)`,
            text: 'Преврати строку `"15"` в число с помощью `int(text_num) + 5`.',
          };
        }
        return { ok: true, title: 'Типы приведены cleanly!', text: '`int("15") + 5` дал точное число `20`.' };
      }),
  },

  '6.4': {
    dict_bug: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const inv = run.finalVariables['inv'] as Record<string, unknown> | undefined;
        if (!inv || inv['keys'] !== 2) {
          return {
            ok: false,
            title: `inv["keys"] = ${String(inv?.['keys'])} (нужно 2)`,
            text: 'Исправь ключ словаря `"key"` на `"keys"` и прибавь `inv["keys"] += 1`.',
          };
        }
        return { ok: true, title: 'Словарь ключей синхронизирован!', text: 'Два ключа учтены без единого сбоя.' };
      }),
  },

  '6.5': {
    scope_trap: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['power'] !== 12) {
          return {
            ok: false,
            title: `power = ${String(run.finalVariables['power'])} (нужно 12)`,
            text: 'Добавь `return res` внутрь функции `def fix(n):`, чтобы результат не потерялся!',
          };
        }
        return { ok: true, title: 'Ловушка области видимости пройдена!', text: '`return` вернул локальный результат `12` наружу.' };
      }),
  },

  '6.6': {
    multi_guard_data: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const arr = run.finalVariables['codes'];
        if (!Array.isArray(arr) || arr.length !== 3 || arr[2] !== 30) {
          return {
            ok: false,
            title: `codes = ${JSON.stringify(arr)}`,
            text: 'Наполни список `codes = [10, 20, 30]`.',
          };
        }
        return { ok: true, title: 'Данные готовы!', text: 'Теперь проверь вторую печать — валидатор кода.' };
      }),

    multi_guard_check: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['ok'] !== true) {
          return {
            ok: false,
            title: `ok = ${String(run.finalVariables['ok'])}`,
            text: 'Поставь `if len(codes) == 3 and codes[2] == 30: ok = True`.',
          };
        }
        return { ok: true, title: 'Второй замок открыт!', text: 'Модули данных и проверки полностью согласованы.' };
      }),
  },

  '6.7': {
    chaos_room: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const valid = run.finalVariables['valid'];
        if (!Array.isArray(valid) || valid.length !== 2 || valid[0] !== 10 || valid[1] !== 20) {
          return {
            ok: false,
            title: `valid = ${JSON.stringify(valid)}`,
            text: 'Собирай только положительные кратные 10: `if n > 0 and n % 10 == 0:`.',
          };
        }
        return { ok: true, title: 'Фильтр хаоса настроен!', text: 'Чистый список `[10, 20]` освободил путь.' };
      }),
  },

  '6.8': {
    pre_throne: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['assert_ok'] !== true) {
          return {
            ok: false,
            title: `assert_ok = ${String(run.finalVariables['assert_ok'])}`,
            text: 'Проверь, чтобы `hp == 100 and len(bag) >= 2 and ready`, тогда `assert_ok = True`!',
          };
        }
        return { ok: true, title: 'Все предполётные тесты зелёные!', text: 'Впереди Финальный Босс — Проклятый Архи-Компилятор!' };
      }),
  },

  '6.9': {
    boss_phase_data: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const cfg = run.finalVariables['core'] as Record<string, unknown> | undefined;
        if (!cfg || cfg['mode'] !== 'clean' || cfg['shield'] !== 100) {
          return {
            ok: false,
            title: `Фаза 1 (Данные): ${JSON.stringify(cfg)}`,
            text: 'Перепиши словарь ядра: `core["mode"] = "clean"` и `core["shield"] = 100`.',
          };
        }
        return { ok: true, title: 'Ядро Данных Архи-Компилятора очищено!', text: 'Фаза 1 из 3 пройдена — атакуй Ядро Циклов!' };
      }),

    boss_phase_loop: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['strikes'] !== 5 || run.finalVariables['damage'] !== 50) {
          return {
            ok: false,
            title: `strikes = ${String(run.finalVariables['strikes'])}, damage = ${String(run.finalVariables['damage'])}`,
            text: 'В цикле из 5 ударов (`while strikes < 5:`) делай `strikes += 1` и `damage += 10`.',
          };
        }
        return { ok: true, title: 'Ядро Циклов пробито!', text: 'Фаза 2 из 3 пройдена — порази финальный щит Логики!' };
      }),

    boss_phase_logic: (ctx) =>
      checkPythonTask(ctx, (run, code) => {
        if (!code.includes('def ') || run.finalVariables['final_win'] !== true) {
          return {
            ok: false,
            title: `final_win = ${String(run.finalVariables['final_win'])}`,
            text: 'Напиши `def shatter(shield, bugs):` возвращающую `shield >= 100 and bugs == 0` и получи `final_win = True`!',
          };
        }
        return { ok: true, title: 'АРХИ-КОМПИЛЯТОР ПОВЕРЖЕН!', text: 'Королевство Дебага спасено! Иди в портал к Мастерской 6.10 и Патенту Архимага!' };
      }),
  },
};
