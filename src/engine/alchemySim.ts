import { runPythonCode } from './pyRunner';

export interface AlchemyCustomerOrder {
  id: string;
  npcName: string;
  bag: string[];
  expectedPotion: 'healing' | 'mana' | 'antidote';
  goldReward: number;
}

export interface AlchemySimResult {
  success: boolean;
  totalGold: number;
  fulfilledOrders: Array<{
    npcName: string;
    brewed: string;
    matched: boolean;
    earned: number;
  }>;
  errorMessage?: string;
}

export const ALCHEMY_ORDERS: AlchemyCustomerOrder[] = [
  {
    id: 'order_1',
    npcName: 'Рыцарь Эдвард',
    bag: ['herb', 'water', 'slime'],
    expectedPotion: 'healing',
    goldReward: 25,
  },
  {
    id: 'order_2',
    npcName: 'Чародей Лиам',
    bag: ['crystal', 'berry'],
    expectedPotion: 'mana',
    goldReward: 30,
  },
  {
    id: 'order_3',
    npcName: 'Стражник Торн',
    bag: ['herb', 'berry', 'dust'],
    expectedPotion: 'antidote',
    goldReward: 35,
  },
];

export function simulateAlchemyShop(code: string): AlchemySimResult {
  const fulfilledOrders: AlchemySimResult['fulfilledOrders'] = [];
  let totalGold = 0;

  for (const order of ALCHEMY_ORDERS) {
    const res = runPythonCode(code, {
      invokeFunction: {
        name: 'craft_potion',
        args: [[...order.bag]],
      },
    });
    if (!res.success) {
      return {
        success: false,
        totalGold: 0,
        fulfilledOrders: [],
        errorMessage: res.errorMessage ?? 'Проверь синтаксис функции def craft_potion(bag):',
      };
    }

    const brewed = String(res.returnValue ?? 'none');
    const matched = brewed === order.expectedPotion;
    const earned = matched ? order.goldReward : 0;
    totalGold += earned;
    fulfilledOrders.push({
      npcName: order.npcName,
      brewed,
      matched,
      earned,
    });
  }

  return {
    success: fulfilledOrders.every((o) => o.matched) && totalGold >= 90,
    totalGold,
    fulfilledOrders,
  };
}
