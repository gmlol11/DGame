import { checkPythonTask } from './pyHelpers';
import type { LevelHandlerRegistry } from './types';

export const CHAPTER_4_HANDLERS: LevelHandlerRegistry = {
  '4.1': {
    list_bag: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const bag = run.finalVariables['bag'];
        if (!Array.isArray(bag) || bag.length !== 3 || bag[2] !== 'crystal') {
          return {
            ok: false,
            title: `В рюкзаке сейчас: ${JSON.stringify(bag)}`,
            text: 'Добавь третий элемент `"crystal"` в список `bag = ["herb", "water", "crystal"]`.',
          };
        }
        return { ok: true, title: 'Список собран (3 элемента)!', text: 'Инвентарь готов к походу в Кузницу.' };
      }),
  },

  '4.2': {
    list_index: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['chosen'] !== 'fire' || run.finalVariables['total'] !== 4) {
          return {
            ok: false,
            title: `chosen = ${String(run.finalVariables['chosen'])}, total = ${String(run.finalVariables['total'])}`,
            text: 'Помни: первый индекс — `0`! Значит `"fire"` лежит в `runes[2]`, а длину вернёт `len(runes)`.',
          };
        }
        return { ok: true, title: 'Точный индекс найден!', text: '`runes[2]` достал `"fire"`, а `len(runes)` выдал `4`.' };
      }),
  },

  '4.3': {
    bag_editor: (ctx) =>
      checkPythonTask(ctx, (run, code) => {
        const loot = run.finalVariables['loot'];
        if (!code.includes('.append') || !code.includes('.remove')) {
          return {
            ok: false,
            title: 'Нужны методы .append() и .remove()',
            text: 'Вызови `loot.remove("rock")` и `loot.append("gem")`, а не переписывай список вручную.',
          };
        }
        if (!Array.isArray(loot) || loot.length !== 2 || loot[0] !== 'coin' || loot[1] !== 'gem') {
          return {
            ok: false,
            title: `Сейчас loot = ${JSON.stringify(loot)}`,
            text: 'Нужно убрать `"rock"` и добавить `"gem"`, чтобы осталось `["coin", "gem"]`.',
          };
        }
        return { ok: true, title: 'Рюкзак очищен от камней!', text: '`.remove()` выкинул лишнее, `.append()` добавил самоцвет!' };
      }),
  },

  '4.4': {
    loot_sorter: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const good = run.finalVariables['good'];
        if (!Array.isArray(good) || good.length !== 2 || good[0] !== 12 || good[1] !== 18) {
          return {
            ok: false,
            title: `Сейчас good = ${JSON.stringify(good)}`,
            text: 'Внутри цикла `for x in items:` проверяй `if x >= 10:` и вызывай `good.append(x)`.',
          };
        }
        return { ok: true, title: 'Добыча отсортирована!', text: 'В списке остались только ценные артефакты `[12, 18]`.' };
      }),
  },

  '4.5': {
    spell_forge: (ctx) =>
      checkPythonTask(ctx, (run, code) => {
        if (!code.includes('return')) {
          return {
            ok: false,
            title: 'Функция ничего не вернула (None)!',
            text: 'Замени `x = p * 2` внутри функции на `return p * 2`, иначе `res` будет `None`.',
          };
        }
        if (run.finalVariables['res'] !== 14) {
          return {
            ok: false,
            title: `res = ${String(run.finalVariables['res'])} (нужно 14)`,
            text: 'Напиши `return p * 2` и вызови `res = double_power(7)`.',
          };
        }
        return { ok: true, title: 'Заклинание def работает!', text: '`double_power(7)` честно вернуло `14` через `return`.' };
      }),
  },

  '4.6': {
    spell_guard: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['potion'] !== 'elixir') {
          return {
            ok: false,
            title: `potion = ${String(run.finalVariables['potion'])}`,
            text: 'При `a == "herb" and b == "water"` функция `brew` должна возвращать `"elixir"`.',
          };
        }
        return { ok: true, title: 'Рецепт сработал!', text: 'Функция с двумя параметрами сварила чистый эликсир!' };
      }),
  },

  '4.7': {
    dict_book: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const total = run.finalVariables['total'];
        const prices = run.finalVariables['prices'] as Record<string, unknown> | undefined;
        if (!prices || prices['potion'] !== 25 || total !== 30) {
          return {
            ok: false,
            title: `total = ${String(total)} (нужно 30)`,
            text: 'Установи `prices["potion"] = 25` и сложи `total = prices["apple"] + prices["potion"]`.',
          };
        }
        return { ok: true, title: 'Книга цен обновлена!', text: 'Словарь `dict` хранит пары ключ → цена.' };
      }),
  },

  '4.8': {
    combo_cauldron: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['gold'] !== 15) {
          return {
            ok: false,
            title: `gold = ${String(run.finalVariables['gold'])} (нужно 15)`,
            text: 'Внутри цикла суммируй стоимость каждого предмета: `gold += cost[item]`.',
          };
        }
        return { ok: true, title: 'Инвентарь оценён ровно в 15 монет!', text: 'Цикл + список + словарь отработали вместе!' };
      }),
  },

  '4.9': {
    exam4_list: (ctx) =>
      checkPythonTask(ctx, (run) => {
        const res = run.finalVariables['gems'];
        if (!Array.isArray(res) || res.length !== 2 || res[0] !== 'ruby' || res[1] !== 'jade') {
          return {
            ok: false,
            title: `gems = ${JSON.stringify(res)}`,
            text: 'Удали `"mud"` через `gems.remove("mud")` и добавь `"jade"` через `gems.append("jade")`.',
          };
        }
        return { ok: true, title: 'Первая печать (list) пройдена!', text: 'Переходи ко второй печати — функции `def`.' };
      }),

    exam4_def: (ctx) =>
      checkPythonTask(ctx, (run) => {
        if (run.finalVariables['answer'] !== 15) {
          return {
            ok: false,
            title: `answer = ${String(run.finalVariables['answer'])} (нужно 15)`,
            text: 'Функция `def calc(x):` должна возвращать `x + 5`, чтобы `calc(10)` дало `15`.',
          };
        }
        return { ok: true, title: 'Экзамен Кузницы Списков сдан!', text: 'Впереди Алхимический Крафтер (4.10) и Глава 5!' };
      }),
  },
};
