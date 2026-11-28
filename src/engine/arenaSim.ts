import { runPythonCode } from './pyRunner';

export type ArenaActionType = 'attack' | 'heavy_strike' | 'heal' | 'defend' | 'dash' | 'idle';

export interface ArenaRoundFrame {
  round: number;
  heroX: number;
  enemyX: number;
  heroHp: number;
  enemyHp: number;
  mana: number;
  heroAction: ArenaActionType;
  enemyAction: 'slash' | 'charge' | 'guard';
  log: string;
}

export interface ArenaSimulationResult {
  won: boolean;
  frames: ArenaRoundFrame[];
  errorType?: string;
  errorMessage?: string;
  reason: string;
}

export function simulateGolemArena(code: string): ArenaSimulationResult {
  let heroX = 1;
  let enemyX = 5;
  let heroHp = 40;
  let enemyHp = 45;
  let mana = 4;
  let defending = false;
  const frames: ArenaRoundFrame[] = [];

  for (let round = 1; round <= 14; round += 1) {
    const dist = Math.abs(enemyX - heroX);
    const enemyCharge = round % 3 === 0;
    const actionState: { chosen: ArenaActionType } = { chosen: 'idle' };
    const choose = (act: ArenaActionType, kind: 'attack' | 'heal' | 'shield' | 'move', args: Array<number | string> = []) => {
      if (actionState.chosen === 'idle') actionState.chosen = act;
      return { kind, args, lineNumber: 0 } as const;
    };
    defending = false;

    const res = runPythonCode(code, {
      initialVars: {
        hp: heroHp,
        max_hp: 40,
        enemy_hp: enemyHp,
        dist,
        mana,
        enemy_charge: enemyCharge,
        round_num: round,
      },
      api: {
        attack: () => choose('attack', 'attack'),
        heavy_strike: () => choose('heavy_strike', 'attack', ['heavy']),
        heal: () => choose('heal', 'heal'),
        defend: () => choose('defend', 'shield'),
        dash: () => choose('dash', 'move', [1]),
      },
    });

    const chosenAction = actionState.chosen;

    if (!res.success) {
      return {
        won: false,
        frames,
        errorType: res.errorType,
        errorMessage: res.errorMessage,
        reason: res.errorMessage ?? 'Ошибка Python в скрипте Голема.',
      };
    }

    let roundLog = `Ход ${round}: `;

    // Resolve hero action
    if (chosenAction === 'dash') {
      if (heroX + 1 < enemyX) {
        heroX += 1;
        roundLog += 'Голем сделал рывок вперёд! ';
      } else {
        roundLog += 'Голем уже вплотную к сопернику. ';
      }
    } else if (chosenAction === 'defend') {
      defending = true;
      mana = Math.min(6, mana + 1);
      roundLog += 'Голем поднял щит и накопил +1 ману. ';
    } else if (chosenAction === 'heal') {
      if (mana >= 2) {
        mana -= 2;
        heroHp = Math.min(40, heroHp + 14);
        roundLog += 'Голем восстановил +14 HP! ';
      } else {
        roundLog += 'Не хватило маны для heal() (нужно 2). ';
      }
    } else if (chosenAction === 'heavy_strike') {
      if (dist <= 1 && mana >= 2) {
        mana -= 2;
        enemyHp = Math.max(0, enemyHp - 15);
        roundLog += 'Мощный удар на 15 урона! ';
      } else if (dist > 1) {
        roundLog += 'Слишком далеко для heavy_strike() — нужен dash()! ';
      } else {
        roundLog += 'Не хватило маны на heavy_strike(). ';
      }
    } else if (chosenAction === 'attack') {
      if (dist <= 1) {
        enemyHp = Math.max(0, enemyHp - 8);
        mana = Math.min(6, mana + 1);
        roundLog += 'Атака на 8 урона (+1 мана). ';
      } else {
        roundLog += 'Слишком далеко для attack() — дистанция > 1! ';
      }
    } else {
      roundLog += 'Голем простоял без команды. ';
    }

    // Check immediate enemy KO
    if (enemyHp <= 0) {
      frames.push({
        round,
        heroX,
        enemyX,
        heroHp,
        enemyHp: 0,
        mana,
        heroAction: chosenAction,
        enemyAction: 'guard',
        log: roundLog + 'Страж Арены повержен!',
      });
      return {
        won: true,
        frames,
        reason: `Победа за ${round} ходов! Остаток здоровья твоего Голема: ${heroHp} HP.`,
      };
    }

    // Enemy turn
    const postDist = Math.abs(enemyX - heroX);
    let enemyAction: 'slash' | 'charge' | 'guard' = 'guard';
    if (postDist > 1) {
      enemyX -= 1;
      enemyAction = 'guard';
      roundLog += 'Враг шагнул ближе.';
    } else if (enemyCharge) {
      const dmg = defending ? 2 : 12;
      heroHp = Math.max(0, heroHp - dmg);
      enemyAction = 'charge';
      roundLog += defending
        ? `Щит отразил суперудар (всего ${dmg} урона)!`
        : `Враг нанёс заряженный удар (−${dmg} HP)!`;
    } else {
      const dmg = defending ? 1 : 6;
      heroHp = Math.max(0, heroHp - dmg);
      enemyAction = 'slash';
      roundLog += `Враг ударил (−${dmg} HP).`;
    }

    frames.push({
      round,
      heroX,
      enemyX,
      heroHp,
      enemyHp,
      mana,
      heroAction: chosenAction,
      enemyAction,
      log: roundLog,
    });

    if (heroHp <= 0) {
      return {
        won: false,
        frames,
        reason: `Голем пал на ${round}-м ходу! Добавь защиту при enemy_charge или лечение при низком hp.`,
      };
    }
  }

  return {
    won: false,
    frames,
    reason: 'Время дуэли (14 ходов) вышло — добавь больше атак или heavy_strike(), когда dist <= 1 и mana >= 2.',
  };
}
