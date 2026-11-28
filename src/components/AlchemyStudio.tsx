import { useState } from 'react';
import { synth8bit } from '../audio/synth8bit';
import { ALCHEMY_ORDERS, AlchemySimResult, simulateAlchemyShop } from '../engine/alchemySim';
import { TokenCodeEditor } from './TokenCodeEditor';

interface AlchemyStudioProps {
  code: string;
  initialCode?: string;
  onChangeCode: (next: string) => void;
  onSaveProject: (code: string, won: boolean, gold: number) => void;
  onWinProduct: () => void;
}

export function AlchemyStudio({
  code,
  initialCode,
  onChangeCode,
  onSaveProject,
  onWinProduct,
}: AlchemyStudioProps) {
  const [result, setResult] = useState<AlchemySimResult | null>(null);
  const [wonSent, setWonSent] = useState(false);

  const brewAll = () => {
    const sim = simulateAlchemyShop(code);
    setResult(sim);
    onSaveProject(code, sim.success, sim.totalGold);
    if (sim.success) {
      synth8bit.compileWave();
      if (!wonSent) {
        setWonSent(true);
        onWinProduct();
      }
    } else {
      synth8bit.glitch();
    }
  };

  return (
    <div className="grm-shooter">
      <h3 className="grm-question">Алхимический Крафтер и Торговец (4.10)</h3>
      <p className="grm-intro">Объедини списки ингредиентов и функцию `craft_potion(bag)`, чтобы выполнить 3 заказа жителей!</p>

      <div className="grm-alchemy-orders">
        {ALCHEMY_ORDERS.map((order, idx) => {
          const fulfilled = result?.fulfilledOrders[idx];
          return (
            <div key={order.id} className="grm-alchemy-card" data-ok={fulfilled?.matched}>
              <strong>{order.npcName}</strong>
              <small>Рюкзак: <code>[{order.bag.map((s) => `"${s}"`).join(', ')}]</code></small>
              <small>Ждёт: <code>"{order.expectedPotion}"</code> (+{order.goldReward} з.)</small>
              {fulfilled && (
                <span>Сварено: <code>"{fulfilled.brewed}"</code> {fulfilled.matched ? '✓' : '✗'}</span>
              )}
            </div>
          );
        })}
      </div>

      <TokenCodeEditor
        code={code}
        initialCode={initialCode}
        onChange={onChangeCode}
        tokens={[
          { id: 'al_rm', label: 'bag.remove("slime")', insertText: '    if "slime" in bag:\n        bag.remove("slime")' },
          { id: 'al_m', label: 'elif "crystal" in bag:', insertText: '    elif "crystal" in bag and "berry" in bag:\n        return "mana"' },
          { id: 'al_a', label: 'return "antidote"', insertText: '        return "antidote"' },
        ]}
      />

      <button type="button" className="grm-primary" onClick={brewAll}>
        Сварить зелья и сдать заказы!
      </button>

      {result && (
        <div className="grm-feedback" data-mood={result.success ? 'happy' : 'warning'} role="status">
          <strong>{result.success ? `Все заказы сданы! Выручка: ${result.totalGold} з.` : result.errorMessage ? 'Ошибка рецепта' : `Выручка: ${result.totalGold} з. (нужно 90)`}</strong>
          <p>{result.errorMessage ?? (result.success ? 'Твоя лавка зелий работает без сбоев!' : 'Проверь ветки рецептов для healing, mana и antidote.')}</p>
        </div>
      )}
    </div>
  );
}
