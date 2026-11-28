import { LevelId } from '../types/game';

export interface LiveSlotExplanation {
  text: string;
  tone: 'ok' | 'warn' | 'bad' | 'info';
}

export const SYNTAX_LEGEND = [
  {
    token: 'имя = значение',
    meaning: 'Знак «=» кладёт новое значение в ячейку памяти (переменную).',
  },
  {
    token: '1000  (int)',
    meaning: 'Целое число. Пишется без кавычек.',
  },
  {
    token: 'True / False  (bool)',
    meaning: 'Переключатель: True — Да (вкл), False — Нет (выкл).',
  },
  {
    token: '"Маги"  (str)',
    meaning: 'Любое слово (текст) всегда обнимается кавычками "...".',
  },
  {
    token: '# заметка',
    meaning: 'Комментарий для людей — компьютер его пропускает.',
  },
];

function stripQuotes(raw: string): { quoted: boolean; inner: string } {
  const t = raw.trim();
  if (
    (t.startsWith('"') && t.endsWith('"') && t.length >= 2) ||
    (t.startsWith("'") && t.endsWith("'") && t.length >= 2)
  ) {
    return { quoted: true, inner: t.slice(1, -1) };
  }
  return { quoted: false, inner: t };
}

export function describeSlotLiveState(
  levelId: LevelId,
  objectId: string,
  slotKey: string,
  rawValue: string,
): LiveSlotExplanation {
  const val = rawValue.trim();

  if (levelId === '1.1' && objectId === 'boulder_1') {
    if (slotKey === 'weight') {
      if (!/^-?\d+$/.test(val)) {
        return { text: 'Ожидается целое число (int), без букв и кавычек.', tone: 'bad' };
      }
      const n = Number.parseInt(val, 10);
      if (n < 0) return { text: 'Отрицательный вес заставит валун улететь вверх!', tone: 'bad' };
      if (n === 0) return { text: 'Сейчас: вес 0 — невесомый! При толчке полетит без тормозов.', tone: 'ok' };
      if (n <= 50) return { text: `Сейчас: вес ${n} пудов — герой сможет сдвинуть.`, tone: 'ok' };
      return { text: `Сейчас: вес ${n} пудов — это слишком тяжело (силы хватит до 50).`, tone: 'warn' };
    }
    if (slotKey === 'can_push') {
      return val === 'True'
        ? { text: 'Сейчас: толкать МОЖНО (True = да).', tone: 'ok' }
        : { text: 'Сейчас: толкать НЕЛЬЗЯ (False = нет).', tone: 'warn' };
    }
  }

  if (levelId === '1.2' && objectId === 'bridge_1') {
    if (slotKey === 'is_solid') {
      return val === 'True'
        ? { text: 'Сейчас: мост ТВЁРДЫЙ (True) — удержит следопыта.', tone: 'ok' }
        : { text: 'Сейчас: мост ПРИЗРАЧНЫЙ (False) — ноги провалятся в лаву.', tone: 'warn' };
    }
    if (slotKey === 'bridge_x') {
      if (!/^-?\d+$/.test(val)) {
        return { text: 'Координата X должна быть целым числом от 1 до 10.', tone: 'bad' };
      }
      const n = Number.parseInt(val, 10);
      return {
        text: `Сейчас: мост будет стоять в колонке X = ${n}.`,
        tone: n === 5 ? 'ok' : 'info',
      };
    }
  }

  if (levelId === '1.3' && objectId === 'guard_1') {
    if (slotKey === 'allowed_guild') {
      if (!val) return { text: 'Впиши название гильдии в кавычках, например "Маги".', tone: 'warn' };
      if (/^-?\d+$/.test(val)) {
        return { text: `Сейчас: записано число ${val}, а страж ждёт слово-текст в кавычках.`, tone: 'warn' };
      }
      const q = stripQuotes(val);
      if (!q.quoted) {
        return {
          text: `Осторожно: без кавычек Python будет искать переменную ${val}, а не слово!`,
          tone: 'warn',
        };
      }
      return {
        text: `Сейчас: страж пропускает гильдию «${q.inner}».`,
        tone: q.inner.toLowerCase() === 'маги' ? 'ok' : 'info',
      };
    }
    if (slotKey === 'alarm_active') {
      return val === 'True'
        ? { text: 'Сейчас: сирена ТРЕВОГИ включена (True) — врата закрыты.', tone: 'warn' }
        : { text: 'Сейчас: сирена отключена (False).', tone: 'ok' };
    }
  }

  if (levelId === '1.5' && objectId === 'ballista_1') {
    if (slotKey === 'target') {
      if (!val) return { text: 'Укажи цель в кавычках.', tone: 'warn' };
      if (/^-?\d+$/.test(val)) {
        return { text: 'Цель задаётся словом в кавычках, а не числом.', tone: 'bad' };
      }
      const q = stripQuotes(val);
      if (!q.quoted) {
        return {
          text: `Без кавычек Python подумает, что ${val} — имя переменной, а не текст!`,
          tone: 'warn',
        };
      }
      return {
        text: `Сейчас: баллиста нацелена на «${q.inner}».`,
        tone: q.inner.toLowerCase() === 'goblin' ? 'ok' : 'info',
      };
    }
    if (slotKey === 'ammo') {
      if (!/^-?\d+$/.test(val)) {
        return { text: 'Боезапас должен быть целым числом.', tone: 'bad' };
      }
      const n = Number.parseInt(val, 10);
      if (n <= 0) {
        return { text: 'Сейчас: 0 снарядов — баллиста затихнет (стелс-путь!).', tone: 'ok' };
      }
      return { text: `Сейчас: заряжено ${n} болтов — баллиста стреляет в цель.`, tone: 'info' };
    }
  }

  if (levelId === '1.5' && objectId === 'barrier_1') {
    if (slotKey === 'barrier_active') {
      return val === 'True'
        ? { text: 'Сейчас: силовой щит ВКЛЮЧЁН (True) — портал закрыт.', tone: 'warn' }
        : { text: 'Сейчас: силовой щит ВЫКЛЮЧЕН (False) — можно входить!', tone: 'ok' };
    }
  }

  if (levelId === '1.6' && slotKey === 'bonus') {
    if (!/^-?\d+$/.test(val)) return { text: 'Бонус должен быть целым числом.', tone: 'bad' };
    const n = Number.parseInt(val, 10);
    const total = 10 + 3 * n;
    return {
      text: `Сейчас: 10 + 3 * ${n} = ${total} маны (нужно 22).`,
      tone: total === 22 ? 'ok' : 'info',
    };
  }

  if (levelId === '1.7') {
    if (slotKey === 'step_power' || slotKey === 'repeats') {
      if (!/^-?\d+$/.test(val)) return { text: 'Ожидается целое число.', tone: 'bad' };
      const n = Number.parseInt(val, 10);
      return n <= 0
        ? { text: 'Значение должно быть больше 0.', tone: 'warn' }
        : { text: `Сейчас: ${slotKey === 'step_power' ? 'сила шага' : 'число повторов'} = ${n}.`, tone: 'info' };
    }
  }

  if (levelId === '1.8' && slotKey === 'bonus_num') {
    if (!/^-?\d+$/.test(val)) return { text: 'Введи целое число.', tone: 'bad' };
    const n = Number.parseInt(val, 10);
    return { text: `Сейчас: 7 + ${n} = ${7 + n} (нужно 12).`, tone: 7 + n === 12 ? 'ok' : 'info' };
  }

  if (levelId === '1.8' && slotKey === 'seal_open') {
    return val === 'True'
      ? { text: 'Шлюз готов к открытию (True).', tone: 'ok' }
      : { text: 'Шлюз пока закрыт (False).', tone: 'warn' };
  }

  if (levelId === '1.9') {
    if (slotKey === 'seal_str') {
      const q = stripQuotes(val);
      return q.quoted
        ? { text: `Строка принята: "${q.inner}".`, tone: q.inner.toLowerCase() === 'code' ? 'ok' : 'info' }
        : { text: 'Без кавычек Python воспримет это как переменную, а не текст!', tone: 'warn' };
    }
    if (slotKey === 'alarm') {
      return val === 'False' ? { text: 'Тревога снята (False).', tone: 'ok' } : { text: 'Сирена ещё включена (True).', tone: 'warn' };
    }
    if (slotKey === 'can_exit') {
      return val === 'True' ? { text: 'Выход разрешён (True).', tone: 'ok' } : { text: 'Выход запрещён (False).', tone: 'warn' };
    }
  }

  return { text: '', tone: 'info' };
}
