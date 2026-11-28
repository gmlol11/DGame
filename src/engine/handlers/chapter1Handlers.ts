import type { CompileResult, DoubleRunTrace, LevelDef, ParsonsActiveItem, RavenMood } from '../../types/game';
import type { CompileContext, LevelHandlerRegistry } from './types';

export function parseQuotedString(raw: string): { isQuoted: boolean; unquoted: string; quoteChar?: string } {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return {
      isQuoted: true,
      unquoted: trimmed.slice(1, -1),
      quoteChar: trimmed[0],
    };
  }
  return { isQuoted: false, unquoted: trimmed };
}

export function looksLikeBareIdentifier(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed === 'True' || trimmed === 'False' || trimmed === 'None') return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return false;
  return !parseQuotedString(trimmed).isQuoted;
}

export function runParsonsDoubleSimulation(
  poolBlocks: NonNullable<LevelDef['objects'][0]['parsonsPool']>,
  activeItems: ParsonsActiveItem[],
): {
  success: boolean;
  traces: DoubleRunTrace[];
  errorType?: 'empty' | 'distractor' | 'indent' | 'name' | 'logic';
  errorMsg: string;
} {
  if (activeItems.length === 0) {
    return {
      success: false,
      traces: [],
      errorType: 'empty',
      errorMsg: 'Свиток пуст. Выбери первую строку для своей программы.',
    };
  }

  const blockMap = new Map(poolBlocks.map((b) => [b.id, b]));
  const items = activeItems
    .map((it) => ({ ...it, block: blockMap.get(it.blockId)! }))
    .filter((x) => Boolean(x.block));

  const distractor = items.find((x) => x.block.isDistractor);
  if (distractor) {
    return {
      success: false,
      traces: [],
      errorType: 'distractor',
      errorMsg:
        distractor.block.distractorHint ??
        'В свитке осталась плашка-ловушка с багом! Верни её обратно в банк.',
    };
  }

  let insideIf = false;
  let hasIfWithBody = false;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const code = item.block.code;
    if (code.startsWith('if ')) {
      if (item.indent !== 0) {
        return {
          success: false,
          traces: [],
          errorType: 'indent',
          errorMsg: `IndentationError на строке ${i + 1}: условие \`if x == 6:\` должно начинаться без отступа!`,
        };
      }
      if (insideIf) {
        return {
          success: false,
          traces: [],
          errorType: 'indent',
          errorMsg: `IndentationError после строки ${i}: условие \`if\` не может оставаться с пустым телом!`,
        };
      }
      insideIf = true;
      continue;
    }

    if (insideIf) {
      if (item.indent !== 1) {
        return {
          success: false,
          traces: [],
          errorType: 'indent',
          errorMsg:
            'IndentationError: после `if x == 6:` сдвинь строку тела (например, `open_gate = True`) вправо на один отступ (4 пробела).',
        };
      }
      hasIfWithBody = true;
      insideIf = false;
      continue;
    }

    if (item.indent !== 0) {
      return {
        success: false,
        traces: [],
        errorType: 'indent',
        errorMsg: `IndentationError на строке ${i + 1}: лишний отступ! В Python отступ ставится только внутри условия после двоеточия ":".`,
      };
    }
  }

  if (insideIf) {
    return {
      success: false,
      traces: [],
      errorType: 'indent',
      errorMsg:
        'IndentationError: после условия `if x == 6:` в конце свитка должна идти хотя бы одна строка с отступом (4 пробела).',
    };
  }

  const hasIfCheck = items.some((it) => it.block.code === 'if x == 6:');
  if (!hasIfCheck || !hasIfWithBody) {
    return {
      success: false,
      traces: [],
      errorType: 'logic',
      errorMsg:
        'Свиток не проверяет условие алтаря! Добавь строку `if x == 6:` и вложи внутрь неё `open_gate = True` с отступом.',
    };
  }

  const traces: DoubleRunTrace[] = [];
  let persistentWorldX = 2;

  for (const runNumber of [1, 2] as const) {
    const runStartX = persistentWorldX;
    let x = persistentWorldX;
    let startX: number | undefined;
    let openGate = false;
    let openInsideIf = false;
    let skipNextIndented = false;
    const steps: number[] = [x];
    let errorInRun: string | null = null;

    for (const item of items) {
      const code = item.block.code;
      if (item.indent === 1 && skipNextIndented) {
        continue;
      }
      const executedUnderIf = item.indent === 1 && !skipNextIndented;
      skipNextIndented = false;

      if (code === 'start_x = 2') {
        startX = 2;
      } else if (code === 'start_x = 999') {
        startX = 999;
      } else if (code === 'x = start_x') {
        if (startX === undefined) {
          errorInRun = 'NameError: переменная `start_x` использована раньше, чем задана (`start_x = 2`)!';
          break;
        }
        x = startX;
        steps.push(x);
      } else if (code === 'x = x + 2') {
        x = x + 2;
        steps.push(x);
      } else if (code === 'if x == 6:') {
        skipNextIndented = x !== 6;
      } else if (code === 'open_gate = True') {
        openGate = true;
        if (executedUnderIf) openInsideIf = true;
      } else if (code === 'open_gate = False') {
        openGate = false;
      }
    }

    if (errorInRun) {
      return {
        success: false,
        traces: [
          ...traces,
          {
            runNumber,
            startX: runStartX,
            steps,
            finalX: x,
            success: false,
            reason: errorInRun,
          },
        ],
        errorType: 'name',
        errorMsg: errorInRun,
      };
    }

    persistentWorldX = x;
    const runSuccess = x === 6 && openGate && openInsideIf;
    let reason = '';
    if (runSuccess) {
      reason = `Успех! Хроно-Ключ дошёл до алтаря X = ${x} и открыл путь.`;
    } else if (x !== 6) {
      reason =
        runNumber === 2 && traces[0]?.success
          ? `Прогон 2 сломался! Старое значение X=${runStartX} не сбросилось через \`x = start_x\`, и голем ушёл в X=${x}!`
          : `Голем остановился на X = ${x} вместо алтаря X = 6.`;
    } else {
      reason = 'Голем дошёл до X = 6, но команда `open_gate = True` должна сработать внутри `if x == 6:`.';
    }

    traces.push({
      runNumber,
      startX: runStartX,
      steps,
      finalX: x,
      success: runSuccess,
      reason,
    });
  }

  const allOk = traces.length === 2 && traces[0].success && traces[1].success;
  return {
    success: allOk,
    traces,
    errorType: allOk ? undefined : 'logic',
    errorMsg: allOk
      ? 'Двойная проверка петли времени пройдена! Инициализация `start_x = 2` и сброс `x = start_x` работают безупречно!'
      : traces.find((t) => !t.success)?.reason ?? 'Что-то пошло не так в двойном прогоне.',
  };
}

function handleBoulder11({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawWeight = (draftSlots['weight'] ?? '').trim();
  const canPush = draftSlots['can_push'] === 'True';

  if (!/^-?\d+$/.test(rawWeight)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'ValueError: ожидалось целое число (int)!',
        text: `В слот \`weight\` ты ввёл "${rawWeight}", но вес должен быть целым числом без кавычек и букв — например, \`25\` или \`0\`.`,
      },
    };
  }

  const weight = Number.parseInt(rawWeight, 10);
  if (weight < 0) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning' as const,
        title: 'Антигравитация?!',
        text: 'При отрицательном весе валун улетит в потолок! Попробуй `weight = 0` (для супер-секрета) или от `1` до `50`.',
      },
    };
  }

  obj.slots = { ...obj.slots, weight: String(weight), can_push: canPush ? 'True' : 'False' };

  if (!canPush || weight > 50) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'thinking' as const,
        title: 'Свиток обновлён, но камень держится крепко',
        text: !canPush
          ? 'Не забудь переключить `can_push` в `True`!'
          : 'Вес больше `50` пудов — следопыт не сдвинет его с места. Попробуй `25` или `0`!',
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 900)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: weight === 0 ? 'Невесомый Валун заряжен!' : 'Валун поддаётся!',
      text:
        weight === 0
          ? 'Вес равен 0! Подойди к валуну и толкни его вправо — посмотрим, выдержит ли треснувшая стена!'
          : 'Руны стабилизированы! Подойди к валуну и толкни его вправо, чтобы освободить путь вниз к порталу.',
    },
  };
}

function handleBridge12({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawX = (draftSlots['bridge_x'] ?? '').trim();
  const isSolid = draftSlots['is_solid'] === 'True';

  if (!/^-?\d+$/.test(rawX)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'TypeError: координата X должна быть числом!',
        text: 'В `bridge_x` нужно указать целое число от `1` до `10` (без кавычек).',
      },
    };
  }

  const bx = Math.max(1, Math.min(10, Number.parseInt(rawX, 10)));
  obj.slots = { ...obj.slots, bridge_x: String(bx), is_solid: isSolid ? 'True' : 'False' };
  obj.x = bx;
  obj.y = 5;

  if (bx !== 5 || !isSolid) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#c084fc', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'thinking' as const,
        title: bx === 5 ? 'Мост над лавой, но всё ещё призрачный!' : `Мост переместился на X = ${bx}`,
        text:
          bx !== 5
            ? `Река лавы течёт на колонке \`X = 5\`, а ты поставил мост на \`X = ${bx}\`! Подвинь его ровно на \`5\`.`
            : 'Координата `5` верная! Теперь переключи `is_solid` в `True`, чтобы мост стал твёрдым.',
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', 5, 5, gauntletAccentColor, 950)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Переправа материализована!',
      text: 'Блестяще! Твёрдый рунный мост встал точно над лавой на `X = 5`. Переходи на правый берег к сундуку и порталу!',
    },
  };
}

function resetGuardToGate(world: CompileContext['world'], obj: CompileContext['obj']) {
  obj.x = 5;
  obj.y = 5;
  obj.isFixed = false;
  obj.hasGlitch = true;
  if (world.hero.x === 5 && world.hero.y === 5) {
    world.hero.x = 4;
    world.hero.y = 5;
  }
}

function handleGuard13({ world, obj, draftSlots, save, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawGuild = (draftSlots['allowed_guild'] ?? '').trim();
  const alarmActive = draftSlots['alarm_active'] === 'True';
  const newlyUnlockedAchievements: string[] = [];

  if (!rawGuild) {
    world.errorsCount += 1;
    resetGuardToGate(world, obj);
    world.alarmActive = alarmActive;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 700)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning' as const,
        title: 'Пустая строка пароля',
        text: 'Заполни `allowed_guild` строкой в кавычках, например `"Маги"`.',
      },
    };
  }

  if (looksLikeBareIdentifier(rawGuild)) {
    world.errorsCount += 1;
    resetGuardToGate(world, obj);
    world.alarmActive = alarmActive;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 700)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: `NameError: name '${rawGuild}' is not defined`,
        text: `Карр! Поймана классическая ошибка! Без кавычек Python считает \`${rawGuild}\` именем переменной, а не словом. Оберни его в кавычки: \`"${rawGuild}"\`!`,
        codeHint: `allowed_guild = "${rawGuild}"`,
      },
    };
  }

  obj.slots = {
    ...obj.slots,
    allowed_guild: rawGuild,
    alarm_active: alarmActive ? 'True' : 'False',
  };

  const parsed = parseQuotedString(rawGuild);
  const guildValid = parsed.isQuoted && parsed.unquoted.toLowerCase() === 'маги';

  if (!guildValid) {
    world.errorsCount += 1;
    resetGuardToGate(world, obj);
    world.alarmActive = alarmActive;
    return {
      success: false,
      world,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning' as const,
        title: 'Страж не узнаёт эту гильдию!',
        text:
          parsed.isQuoted && parsed.unquoted.toLowerCase() === 'гоблины'
            ? 'Гоблины?! Страж в ярости — мы же из гильдии Магов! Впиши `"Маги"`.'
            : 'Нужна строка `"Маги"` (обязательно в кавычках!), чтобы голем пропустил ученика гильдии Магов.',
      },
    };
  }

  if (alarmActive) {
    world.errorsCount += 1;
    world.alarmActive = true;
    resetGuardToGate(world, obj);
    return {
      success: false,
      world,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'thinking' as const,
        title: 'Пароль «Маги» принят, но сирена орёт!',
        text: 'Отличный `str`! Теперь выключи красный сигнал тревоги: переключи `alarm_active` в `False`.',
      },
    };
  }

  world.alarmActive = false;
  obj.isFixed = true;
  obj.hasGlitch = false;
  obj.x = 4;
  obj.y = world.hero.x === 4 && world.hero.y === 4 ? 6 : 4;
  if (!save.unlockedAchievements.includes('quote_master')) {
    newlyUnlockedAchievements.push('quote_master');
  }

  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', 5, 5, gauntletAccentColor, 950)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements,
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Страж поклонился и отступил!',
      text: 'Сирена отключена, гильдия `"Маги"` подтверждена! Проход к сундуку и порталу открыт.',
    },
  };
}

function handleGolem14({ world, level, obj, draftParsons, save, gauntletAccentColor, makeVfx }: CompileContext) {
  const def = level.objects.find((o) => o.id === 'chrono_golem');
  const pool = def?.parsonsPool ?? [];
  const sim = runParsonsDoubleSimulation(pool, draftParsons);
  world.doubleRunTraces = sim.traces;
  obj.parsonsActive = [...draftParsons];

  const finalRunTrace = sim.traces[sim.traces.length - 1];
  if (finalRunTrace) {
    const clampedX = Math.max(1, Math.min(10, finalRunTrace.finalX));
    world.golemDisplayPos = { x: clampedX, y: 5 };
  } else {
    world.golemDisplayPos = { x: obj.x, y: obj.y };
  }

  if (!sim.success) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    world.golemDisplayPos = { x: obj.x, y: obj.y };
    const mood: RavenMood =
      sim.errorType === 'indent' || sim.errorType === 'name' ? 'alert' : 'warning';
    return {
      success: false,
      world,
      isErrorInterception: sim.errorType === 'indent' || sim.errorType === 'name',
      vfx: [makeVfx('glitch_burst', 2, 5, '#a855f7', 700)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood,
        title:
          sim.errorType === 'indent'
            ? 'IndentationError — ошибка отступа!'
            : sim.errorType === 'distractor'
              ? 'Поймана плашка-ловушка!'
              : 'Петля времени не сошлась!',
        text: sim.errorMsg,
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  obj.x = 6;
  obj.y = 4;
  world.golemDisplayPos = { x: 6, y: 5 };
  const newlyUnlockedAchievements: string[] = [];
  if (!save.unlockedAchievements.includes('groundhog_tamer')) {
    newlyUnlockedAchievements.push('groundhog_tamer');
  }

  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', 6, 5, gauntletAccentColor, 1050)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements,
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Прогон 1/2 и Прогон 2/2 — ИДЕАЛЬНО!',
      text: 'Проклятие Дня Сурка снято! Потому что ты явно сбросил `start_x = 2` и `x = start_x`, Хроно-Ключ оба раза попал ровно на алтарь X = 6!',
    },
  };
}

function handleBallista15({ world, obj, draftSlots, save, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawTarget = (draftSlots['target'] ?? '').trim();
  const rawAmmo = (draftSlots['ammo'] ?? '').trim();
  const newlyUnlockedAchievements: string[] = [];

  if (!rawTarget) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning' as const,
        title: 'Пустая цель у Баллисты',
        text: 'Укажи строку в кавычках, например `"hero"` или `"goblin"`.',
      },
    };
  }

  if (looksLikeBareIdentifier(rawTarget)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: `NameError: name '${rawTarget}' is not defined`,
        text: `Снова хитрые кавычки! Чтобы указать цель текстом, напиши \`"${rawTarget}"\` в кавычках.`,
      },
    };
  }

  if (!/^-?\d+$/.test(rawAmmo)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'ValueError: ammo должно быть числом (int)!',
        text: 'Боезапас `ammo` задаётся целым числом, например `0` или `10`.',
      },
    };
  }

  const ammo = Number.parseInt(rawAmmo, 10);
  if (ammo < 0) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning' as const,
        title: 'Отрицательный боезапас?',
        text: 'Количество болтов `ammo` не может быть меньше `0`! Для стелс-прохода поставь ровно `0`.',
      },
    };
  }

  const parsedTarget = parseQuotedString(rawTarget);
  if (!parsedTarget.isQuoted) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'TypeError: target должен быть строкой в кавычках!',
        text: 'В Python текстовое имя цели пишется в кавычках, например `"goblin"` или `"hero"`.',
      },
    };
  }

  obj.slots = { ...obj.slots, target: rawTarget, ammo: String(ammo) };
  const targetClean = parsedTarget.unquoted.toLowerCase();

  if (ammo === 0) {
    obj.isFixed = true;
    obj.hasGlitch = false;
    world.solutionVariant = 'stealth';
    if (!save.unlockedAchievements.includes('silent_sapper')) {
      newlyUnlockedAchievements.push('silent_sapper');
    }
    return {
      success: true,
      world,
      vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 900)],
      sound: 'compileWave' as const,
      newlyUnlockedAchievements,
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'happy' as const,
        title: 'Стелс-решение: Баллиста обесточена!',
        text: 'Боезапас `ammo = 0`! Баллиста больше не опасна. Крадись по верхнему тоннелю (`y = 2`) за спинами гоблинов к сундуку и Магическому Барьеру!',
      },
    };
  }

  if (targetClean === 'goblin' || targetClean === 'гоблин') {
    obj.isFixed = true;
    obj.hasGlitch = false;
    world.defeatedNpcs = ['goblin_1', 'goblin_2'];
    world.solutionVariant = 'retarget';
    if (!save.unlockedAchievements.includes('tactical_intercept')) {
      newlyUnlockedAchievements.push('tactical_intercept');
    }
    return {
      success: true,
      world,
      vfx: [
        makeVfx('bolt_shot', obj.x, obj.y, gauntletAccentColor, 550, 5, 5),
        makeVfx('bolt_shot', obj.x, obj.y, gauntletAccentColor, 650, 6, 5),
        makeVfx('stabilize_wave', 6, 5, gauntletAccentColor, 900),
      ],
      sound: 'arrowShot' as const,
      newlyUnlockedAchievements,
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'happy' as const,
        title: 'Тактический Перехват!',
        text: 'Баллиста развернулась и разогнала обоих гоблинов! Путь по центру свободен — осталось выключить `Магический_Барьер` у выхода.',
      },
    };
  }

  world.errorsCount += 1;
  obj.isFixed = false;
  obj.hasGlitch = true;
  return {
    success: false,
    world,
    vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#ef4444', 600)],
    sound: 'glitch' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'warning' as const,
      title: 'Баллиста всё ещё опасна для героя!',
      text: 'Либо смени `target` на `"goblin"` (с кавычками!), либо поставь `ammo = 0` для скрытного прохода.',
    },
  };
}

function handleBarrier15({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  const active = draftSlots['barrier_active'] === 'True';
  obj.slots = { ...obj.slots, barrier_active: active ? 'True' : 'False' };

  if (active) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#c084fc', 600)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'thinking' as const,
        title: 'Барьер всё ещё держит поле!',
        text: 'Переключи `barrier_active` в `False`, чтобы отключить щит перед порталом.',
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 1000)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Магический Барьер снят!',
      text: 'Финальный портал открыт! Шагай в него, чтобы завершить Главу 1!',
    },
  };
}

function handleOrb16({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawBonus = (draftSlots['bonus'] ?? '').trim();
  if (!/^-?\d+$/.test(rawBonus)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      errorCategory: 'valueError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'ValueError: ожидалось целое число!',
        text: 'В `bonus` нужно вписать целое число без кавычек.',
      },
    };
  }
  const bonus = Number.parseInt(rawBonus, 10);
  const mana = 10 + 3 * bonus;
  obj.slots = { ...obj.slots, bonus: String(bonus) };

  if (mana !== 22) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      errorCategory: 'logicError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#c084fc', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'thinking' as const,
        title: `Получилось mana = ${mana}, а нужно 22!`,
        text: `Сейчас \`10 + 3 * ${bonus} = ${mana}\`. Подбери число для \`bonus\`, чтобы формула дала ровно \`22\`.`,
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 950)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Сфера Маны заряжена (22)!',
      text: 'Точный расчёт: `10 + 3 * 4 = 22`! Путь к порталу и тайнику свободен.',
    },
  };
}

function handleCounter17({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawPower = (draftSlots['step_power'] ?? '').trim();
  const rawRepeats = (draftSlots['repeats'] ?? '').trim();
  if (!/^-?\d+$/.test(rawPower) || !/^-?\d+$/.test(rawRepeats)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      errorCategory: 'valueError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'ValueError: нужны целые числа!',
        text: 'И `step_power`, и `repeats` должны быть целыми числами.',
      },
    };
  }
  const stepPower = Number.parseInt(rawPower, 10);
  const repeats = Number.parseInt(rawRepeats, 10);
  obj.slots = { ...obj.slots, step_power: String(stepPower), repeats: String(repeats) };

  const totalCharge = 2 + stepPower * repeats;
  if (repeats < 1 || stepPower <= 0 || totalCharge !== 8) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      errorCategory: 'logicError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#c084fc', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'thinking' as const,
        title: `Итоговый заряд равен ${totalCharge} (нужно 8)`,
        text:
          repeats < 1 || stepPower <= 0
            ? 'Повторы и сила импульса должны быть больше 0.'
            : `Стартовое значение \`charge = 2\`, прибавилось \`${stepPower} * ${repeats} = ${stepPower * repeats}\`. Нужно, чтобы сумма стала ровно \`8\`.`,
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 950)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Рунный Замок накопил заряд 8!',
      text: `Счётчик сработал: \`2 + ${stepPower} * ${repeats} = 8\`. Путь дальше открыт!`,
    },
  };
}

function handleSignalGate18({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawWord = (draftSlots['signal_word'] ?? '').trim();
  const rawKey = (draftSlots['key_id'] ?? '').trim();

  if (looksLikeBareIdentifier(rawWord)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      errorCategory: 'nameError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: `NameError: name '${rawWord}' is not defined`,
        text: `Слово сигнала должно быть в кавычках: \`"${rawWord}"\`!`,
      },
    };
  }
  if (!/^-?\d+$/.test(rawKey)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      errorCategory: 'valueError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'ValueError: key_id должен быть числом!',
        text: 'Впиши целое число в `key_id`.',
      },
    };
  }

  const parsed = parseQuotedString(rawWord);
  const keyId = Number.parseInt(rawKey, 10);
  obj.slots = { ...obj.slots, signal_word: rawWord, key_id: String(keyId) };

  if (!parsed.isQuoted || parsed.unquoted.toLowerCase() !== 'open' || keyId !== 4) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      errorCategory: 'logicError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning' as const,
        title: 'Сигнальный Страж не пропускает',
        text: 'Открой «Как устроен объект» — там слово сигнала `"open"` и номер ключа `4`.',
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 900)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Первый ключ принят!',
      text: 'Теперь открой `Шлюз Казны` справа и вычисли `vault_code = 12`.',
    },
  };
}

function handleVaultSeal18({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  const rawBonus = (draftSlots['bonus_num'] ?? '').trim();
  const sealOpen = draftSlots['seal_open'] === 'True';
  if (!/^-?\d+$/.test(rawBonus)) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      isErrorInterception: true,
      errorCategory: 'valueError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'alert' as const,
        title: 'ValueError: ожидалось целое число!',
        text: 'Поле `bonus_num` должно содержать целое число.',
      },
    };
  }

  const bonusNum = Number.parseInt(rawBonus, 10);
  const vaultCode = 7 + bonusNum;
  obj.slots = { ...obj.slots, bonus_num: String(bonusNum), seal_open: sealOpen ? 'True' : 'False' };

  if (vaultCode !== 12 || !sealOpen) {
    world.errorsCount += 1;
    obj.isFixed = false;
    obj.hasGlitch = true;
    return {
      success: false,
      world,
      errorCategory: 'logicError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#c084fc', 650)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'thinking' as const,
        title: `Код сейфа: ${vaultCode} (нужно 12)`,
        text: !sealOpen
          ? 'Переключи `seal_open` в `True` и проверь сумму `7 + bonus_num == 12`.'
          : 'Для `7 + bonus_num == 12` добавка `bonus_num` должна быть равна `5`.',
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 950)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Шлюз Казны открыт!',
      text: 'Все замки сняты! Забирай сундук вверху и шагай в портал.',
    },
  };
}

function handleExam19({ world, obj, draftSlots, gauntletAccentColor, makeVfx }: CompileContext) {
  if (obj.id === 'exam_str') {
    const rawStr = (draftSlots['seal_str'] ?? '').trim();
    const rawNum = (draftSlots['level_num'] ?? '').trim();
    if (looksLikeBareIdentifier(rawStr)) {
      world.errorsCount += 1;
      return {
        success: false,
        world,
        isErrorInterception: true,
        errorCategory: 'nameError' as const,
        vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
        sound: 'glitch' as const,
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'alert' as const,
          title: `NameError: name '${rawStr}' is not defined`,
          text: `На экзамене кавычки тоже обязательны: \`"${rawStr}"\`!`,
        },
      };
    }
    if (!/^-?\d+$/.test(rawNum)) {
      world.errorsCount += 1;
      return {
        success: false,
        world,
        isErrorInterception: true,
        errorCategory: 'valueError' as const,
        vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
        sound: 'glitch' as const,
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'alert' as const,
          title: 'ValueError: ожидалось число `1`!',
          text: 'Укажи `level_num = 1` без кавычек.',
        },
      };
    }
    const parsed = parseQuotedString(rawStr);
    const num = Number.parseInt(rawNum, 10);
    obj.slots = { ...obj.slots, seal_str: rawStr, level_num: String(num) };
    if (!parsed.isQuoted || parsed.unquoted.toLowerCase() !== 'code' || num !== 1) {
      world.errorsCount += 1;
      return {
        success: false,
        world,
        errorCategory: 'logicError' as const,
        vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
        sound: 'glitch' as const,
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'warning' as const,
          title: 'Первая печать не сошлась',
          text: 'Нужны `seal_str = "code"` и `level_num = 1`.',
        },
      };
    }
    obj.isFixed = true;
    obj.hasGlitch = false;
    return {
      success: true,
      world,
      vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 900)],
      sound: 'compileWave' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'happy' as const,
        title: 'Печать Типов пройдена!',
        text: 'Открой «2. Печать Памяти» в Гримуаре.',
      },
    };
  }

  if (obj.id === 'exam_trace') {
    const rawRes = (draftSlots['result'] ?? '').trim();
    const verified = draftSlots['verified'] === 'True';
    if (!/^-?\d+$/.test(rawRes)) {
      world.errorsCount += 1;
      return {
        success: false,
        world,
        isErrorInterception: true,
        errorCategory: 'valueError' as const,
        vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
        sound: 'glitch' as const,
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'alert' as const,
          title: 'ValueError: ожидалось число!',
          text: 'Впиши целое число для `result`.',
        },
      };
    }
    const res = Number.parseInt(rawRes, 10);
    obj.slots = { ...obj.slots, result: String(res), verified: verified ? 'True' : 'False' };
    if (res !== 8 || !verified) {
      world.errorsCount += 1;
      return {
        success: false,
        world,
        errorCategory: 'logicError' as const,
        vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
        sound: 'glitch' as const,
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'thinking' as const,
          title: 'Проверь вычисление b = a + 3',
          text: 'Если `a = 5`, то `a + 3 = 8`, и включи `verified = True`.',
        },
      };
    }
    obj.isFixed = true;
    obj.hasGlitch = false;
    return {
      success: true,
      world,
      vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 900)],
      sound: 'compileWave' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'happy' as const,
        title: 'Печать Памяти пройдена!',
        text: 'Осталась последняя печать — «3. Финальный Шлюз».',
      },
    };
  }

  const alarm = draftSlots['alarm'] === 'True';
  const canExit = draftSlots['can_exit'] === 'True';
  obj.slots = { ...obj.slots, alarm: alarm ? 'True' : 'False', can_exit: canExit ? 'True' : 'False' };
  if (alarm || !canExit) {
    world.errorsCount += 1;
    return {
      success: false,
      world,
      errorCategory: 'logicError' as const,
      vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
      sound: 'glitch' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'warning' as const,
        title: 'Финальный шлюз ждёт!',
        text: 'Поставь `alarm = False` и `can_exit = True`.',
      },
    };
  }
  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 1000)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Экзамен Катакомб сдан!',
      text: 'Все три печати сняты! Входи в синий портал!',
    },
  };
}

export function handleCustomCreatorObject(ctx: CompileContext): CompileResult {
  const { obj, level, draftSlots, world, gauntletAccentColor, makeVfx } = ctx;
  const def = level.objects.find((o) => o.id === obj.id);
  if (!def) {
    return handleBarrier15(ctx);
  }
  if (def.visualType === 'boulder') {
    return handleBoulder11(ctx);
  }
  if (def.visualType === 'guard') {
    const rawGuild = (draftSlots['allowed_guild'] ?? '').trim();
    const alarmActive = draftSlots['alarm_active'] === 'True';
    const expectedMatch = def.loreDesc.match(/"([^"]+)"/);
    const expectedPwd = (expectedMatch?.[1] ?? 'Маги').toLowerCase();

    if (!rawGuild || looksLikeBareIdentifier(rawGuild)) {
      world.errorsCount += 1;
      obj.isFixed = false;
      obj.hasGlitch = true;
      return {
        success: false,
        world,
        isErrorInterception: true,
        errorCategory: 'nameError' as const,
        vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#f43f5e', 650)],
        sound: 'glitch' as const,
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'alert' as const,
          title: rawGuild ? `NameError: name '${rawGuild}' is not defined` : 'Пустой пароль стража',
          text: `Оберни слово в кавычки: \`"${rawGuild || expectedPwd}"\`!`,
        },
      };
    }

    const parsed = parseQuotedString(rawGuild);
    obj.slots = {
      ...obj.slots,
      allowed_guild: rawGuild,
      alarm_active: alarmActive ? 'True' : 'False',
    };
    if (!parsed.isQuoted || parsed.unquoted.toLowerCase() !== expectedPwd || alarmActive) {
      world.errorsCount += 1;
      obj.isFixed = false;
      obj.hasGlitch = true;
      return {
        success: false,
        world,
        errorCategory: 'logicError' as const,
        vfx: [makeVfx('glitch_burst', obj.x, obj.y, '#fb7185', 600)],
        sound: 'glitch' as const,
        newlyUnlockedAchievements: [],
        raven: {
          id: `msg_${Date.now()}`,
          mood: 'warning' as const,
          title: 'Страж Сейфа не пропускает',
          text: `Ожидается пароль \`"${expectedMatch?.[1] ?? 'Маги'}"\` и \`alarm_active = False\`.`,
        },
      };
    }

    obj.isFixed = true;
    obj.hasGlitch = false;
    return {
      success: true,
      world,
      vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 950)],
      sound: 'compileWave' as const,
      newlyUnlockedAchievements: [],
      raven: {
        id: `msg_${Date.now()}`,
        mood: 'happy' as const,
        title: 'Страж Сейфа пропустил тебя!',
        text: 'Проход открыт — двигайся к порталу!',
      },
    };
  }

  obj.isFixed = true;
  obj.hasGlitch = false;
  return {
    success: true,
    world,
    vfx: [makeVfx('stabilize_wave', obj.x, obj.y, gauntletAccentColor, 900)],
    sound: 'compileWave' as const,
    newlyUnlockedAchievements: [],
    raven: {
      id: `msg_${Date.now()}`,
      mood: 'happy' as const,
      title: 'Пульт активирован!',
      text: 'Все цепи авторского уровня работают!',
    },
  };
}

export const CHAPTER_1_HANDLERS: LevelHandlerRegistry = {
  '1.1': { boulder_1: handleBoulder11 },
  '1.2': { bridge_1: handleBridge12 },
  '1.3': { guard_1: handleGuard13 },
  '1.4': { chrono_golem: handleGolem14 },
  '1.5': { ballista_1: handleBallista15, barrier_1: handleBarrier15 },
  '1.6': { alchemy_orb: handleOrb16 },
  '1.7': { counter_seal: handleCounter17 },
  '1.8': { signal_gate: handleSignalGate18, vault_seal: handleVaultSeal18 },
  '1.9': { exam_str: handleExam19, exam_trace: handleExam19, exam_vault: handleExam19 },
};
