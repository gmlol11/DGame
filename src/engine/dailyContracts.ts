import { runPythonCode } from './pyRunner';
import type { LevelId } from '../types/game';

export interface DailyContractDef {
  id: string;
  title: string;
  difficulty: 'Базовый' | 'Средний' | 'Мастер';
  rewardShards: number;
  brief: string;
  starterCode: string;
  verify: (code: string) => { ok: boolean; feedback: string };
}

export const DAILY_CONTRACTS: DailyContractDef[] = [
  {
    id: 'contract_bridge_fencepost',
    title: 'Контракт #1: Ошибка на один шаг',
    difficulty: 'Базовый',
    rewardShards: 15,
    brief: 'Исправь цикл так, чтобы переменная `energy` стала равна ровно `15` (`3 + 4 + 5 + 3`? Нет: сумма `range(1, 6)` -> `1+2+3+4+5 = 15`).',
    starterCode: 'energy = 0\nfor i in range(1, 5):\n    energy += i\n',
    verify: (code) => {
      const res = runPythonCode(code);
      if (!res.success) return { ok: false, feedback: res.errorMessage ?? 'Ошибка синтаксиса' };
      const ok = res.finalVariables['energy'] === 15;
      return {
        ok,
        feedback: ok
          ? 'Отлично! `range(1, 6)` сложил 1+2+3+4+5 = 15!'
          : `Сейчас energy = ${String(res.finalVariables['energy'])}, а нужно 15 (` + '`range(1, 6)`' + ').',
      };
    },
  },
  {
    id: 'contract_while_guard',
    title: 'Контракт #2: Укроти Бесконечность',
    difficulty: 'Базовый',
    rewardShards: 15,
    brief: 'Почини зацикленный страж: сделай так, чтобы `steps` дошёл от `0` до `4` и цикл остановился.',
    starterCode: 'steps = 0\nwhile steps < 4:\n    steps += 0\n',
    verify: (code) => {
      const res = runPythonCode(code);
      if (!res.success) return { ok: false, feedback: res.errorMessage ?? 'Превышен лимит шагов!' };
      const ok = res.finalVariables['steps'] === 4;
      return {
        ok,
        feedback: ok
          ? 'Контракт выполнен: бесконечный цикл побеждён!'
          : `Сейчас steps = ${String(res.finalVariables['steps'])}, а нужно ровно 4.`,
      };
    },
  },
  {
    id: 'contract_logic_and',
    title: 'Контракт #3: Двойная Печать Допуска',
    difficulty: 'Средний',
    rewardShards: 20,
    brief: 'Замени `or` на `and`, чтобы `allow` стало `False`, когда тревога `alarm = True`.',
    starterCode: 'has_key = True\nalarm = True\nif has_key or not alarm:\n    allow = True\nelse:\n    allow = False\n',
    verify: (code) => {
      const res = runPythonCode(code);
      if (!res.success) return { ok: false, feedback: res.errorMessage ?? 'Ошибка синтаксиса' };
      if (!code.includes('and')) {
        return { ok: false, feedback: 'Используй оператор `and`, чтобы проверять оба условия сразу.' };
      }
      const ok = res.finalVariables['allow'] === false;
      return {
        ok,
        feedback: ok ? 'Верно! Тревога сработала, и `and` надёжно запер дверь.' : 'При `alarm = True` дверь должна остаться закрытой (`allow = False`).',
      };
    },
  },
  {
    id: 'contract_elif_order',
    title: 'Контракт #4: Перепутанные Пороги',
    difficulty: 'Средний',
    rewardShards: 20,
    brief: 'При `score = 95` код ошибочно ставит `"bronze"`, потому что `>= 50` проверяется первым! Поправь порядок условий, чтобы при 95 получилось `"gold"`.',
    starterCode: 'score = 95\nrank = "none"\nif score >= 50:\n    rank = "bronze"\nelif score >= 90:\n    rank = "gold"\n',
    verify: (code) => {
      const res = runPythonCode(code);
      if (!res.success) return { ok: false, feedback: res.errorMessage ?? 'Ошибка синтаксиса' };
      const ok = res.finalVariables['rank'] === 'gold';
      return {
        ok,
        feedback: ok
          ? 'Точно! Сначала проверяется самый высокий порог (`>= 90`), потом нижний!'
          : `Сейчас rank = ${String(res.finalVariables['rank'])}, а для score = 95 должен быть "gold".`,
      };
    },
  },
];

export function getTodaysContractId(date = new Date()): LevelId {
  const dayIndex = Math.floor(date.getTime() / (1000 * 60 * 60 * 24));
  return DAILY_CONTRACTS[Math.abs(dayIndex) % DAILY_CONTRACTS.length].id;
}
