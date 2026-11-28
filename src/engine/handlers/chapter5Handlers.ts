import { checkPythonTask } from './pyHelpers';
import type { LevelHandlerRegistry } from './types';

export const CHAPTER_5_HANDLERS: LevelHandlerRegistry = {
  '5.1': {
    vel_cannon: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['x'] !== 9) {
          return {
            ok: false,
            title: `x = ${String(run.finalVariables['x'])} (нужно 9)`,
            text: 'В цикле из 4 кадров прибавляй скорость `vx` к позиции `x` (`x += vx`, `vx = 2`).',
          };
        }
        return { ok: true, title: 'Импульс скорости задан!', text: 'Снаряд ровно за 4 кадра достиг клетки X = 9.' };
      }),
  },

  '5.2': {
    bounce_wall: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['vx'] !== -2) {
          return {
            ok: false,
            title: `vx = ${String(run.finalVariables['vx'])} (нужно -2)`,
            text: 'При ударе о правую стенку (`x >= 10`) разверни вектор скорости: `vx = -vx`!',
          };
        }
        return { ok: true, title: 'Идеальный отскок!', text: 'Скорость сменила знак и шар отлетел назад.' };
      }),
  },

  '5.3': {
    gravity_drop: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['y'] !== 6) {
          return {
            ok: false,
            title: `y = ${String(run.finalVariables['y'])} (нужно 6)`,
            text: 'На каждом из 3 кадров гравитации сначала `vy += 1`, затем `y += vy` (`0 -> 1 -> 3 -> 6`).',
          };
        }
        return { ok: true, title: 'Гравитация включена!', text: 'Платформа ускоряется вниз по законам физики.' };
      }),
  },

  '5.4': {
    timer_door: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['cd'] !== 0 || run.finalVariables['open'] !== true) {
          return {
            ok: false,
            title: `cd = ${String(run.finalVariables['cd'])}, open = ${String(run.finalVariables['open'])}`,
            text: 'Уменьшай `cd -= 1` 3 раза, а когда `cd == 0:`, ставь `open = True`.',
          };
        }
        return { ok: true, title: 'Таймер сработал точно в ноль!', text: 'Временной шлюз Обсерватории открыт!' };
      }),
  },

  '5.5': {
    event_bell: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['s'] !== 25) {
          return {
            ok: false,
            title: `s = ${String(run.finalVariables['s'])} (нужно 25)`,
            text: 'В обработчике `def on_press(score):` верни `return score + 10`, чтобы `15 -> 25`.',
          };
        }
        return { ok: true, title: 'Событие нажатия поймано!', text: 'Колбэк `on_press` мгновенно начислил +10 очков.' };
      }),
  },

  '5.6': {
    hitbox_sensor: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['hit'] !== true) {
          return {
            ok: false,
            title: `hit = ${String(run.finalVariables['hit'])}`,
            text: 'Проверь дистанцию по обеим осям через `abs(px - tx) <= 1 and abs(py - ty) <= 1`.',
          };
        }
        return { ok: true, title: 'Столкновение зафиксировано!', text: 'Хитбокс `abs(...) <= 1` сработал безошибочно.' };
      }),
  },

  '5.7': {
    random_drop: (ctx) =>
      checkPythonTask(ctx, (run, code) => {
        const drops = run.finalVariables['drops'];
        if (!code.includes('randint') || !Array.isArray(drops) || drops.length !== 4) {
          return {
            ok: false,
            title: `Список drops длины ${Array.isArray(drops) ? drops.length : 0} (нужно 4)`,
            text: 'Повтори цикл 4 раза (`range(4)`) и добавляй `drops.append(randint(1, 3))`.',
          };
        }
        return { ok: true, title: 'Генератор случайного лута работает!', text: 'Четыре случайных награды появились по всем правилам.' };
      }),
  },

  '5.8': {
    score_lives: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['score'] !== 20 || run.finalVariables['lives'] !== 2) {
          return {
            ok: false,
            title: `score = ${String(run.finalVariables['score'])}, lives = ${String(run.finalVariables['lives'])}`,
            text: 'За `"coin"` прибавь `score += 10`, а за `"trap"` отними `lives -= 1`.',
          };
        }
        return { ok: true, title: 'Счёт и жизни синхронизированы!', text: '20 очков набрано и осталась верная 2-я жизнь.' };
      }),
  },

  '5.9': {
    exam5_bounce: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['vx'] !== -4) {
          return {
            ok: false,
            title: `vx = ${String(run.finalVariables['vx'])} (нужно -4)`,
            text: 'Когда `x >= 10`, разверни скорость: `vx = -vx`.',
          };
        }
        return { ok: true, title: 'Первая печать физики сдана!', text: 'Переходи ко второму экзамену событий.' };
      }),

    exam5_tick: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['score'] !== 30) {
          return {
            ok: false,
            title: `score = ${String(run.finalVariables['score'])} (нужно 30)`,
            text: 'Сделай 3 тика в цикле `for _ in range(3): score += 10`.',
          };
        }
        return { ok: true, title: 'Экзамен Обсерватории сдан!', text: 'Перед тобой твоя Мини-Аркада (5.10) и финальная Глава 6!' };
      }),
  },
};
