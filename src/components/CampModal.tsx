import { useState } from 'react';
import { SHOP_ITEMS } from '../data/meta';
import type { SaveData, ShopCategory, ShopItem } from '../types/game';
import { GameDialog } from './GameDialog';
import { EquipmentSprite, PixelShard, pluralShards } from './PixelIcons';

interface CampModalProps {
  save: SaveData;
  onClose: () => void;
  onOpenCampWorld?: () => void;
  onBuyOrEquip: (item: ShopItem) => void;
}

const categories = [
  { id: 'cloak', label: 'Плащи' },
  { id: 'gauntlet', label: 'Перчатки' },
  { id: 'familiar', label: 'Спутники' },
  { id: 'hat', label: 'Шляпы' },
  { id: 'trail', label: 'Следы' },
  { id: 'camp_prop', label: 'Декор' },
] as const;

export function CampModal({ save, onClose, onOpenCampWorld, onBuyOrEquip }: CampModalProps) {
  const [category, setCategory] = useState<ShopCategory>('cloak');
  const equippedByCategory: Partial<Record<ShopCategory, string>> = {
    cloak: save.equippedCloak,
    gauntlet: save.equippedGauntlet,
    familiar: save.equippedFamiliar,
    hat: save.equippedHat,
    trail: save.equippedTrail,
  };
  const equippedId = equippedByCategory[category] ?? '';

  return (
    <GameDialog title="Лагерь" subtitle={`Звание: ${save.guildRank}`} onClose={onClose}>
      <div className="nav-row">
        <p className="nav-subtitle" aria-live="polite">
          Баланс:{' '}
          <strong className="nav-shard-inline">
            <PixelShard /> {save.shards} {pluralShards(save.shards)}
          </strong>
        </p>
        {onOpenCampWorld && (
          <button type="button" className="nav-btn" onClick={onOpenCampWorld}>
            Войти в 2D-Лагерь
          </button>
        )}
      </div>
      <div className="nav-tabs" role="group" aria-label="Тип экипировки">
        {categories.map(({ id, label }) => (
          <button key={id} className="nav-btn" type="button" onClick={() => setCategory(id)} aria-pressed={category === id}>{label}</button>
        ))}
      </div>
      <ul className="nav-shop">
        {SHOP_ITEMS.filter(item => item.category === category).map(item => {
          const equipped = category !== 'camp_prop' && equippedId === item.id;
          const owned = save.unlockedShopIds.includes(item.id) || item.cost === 0;
          return (
            <li key={item.id}>
              <span className="nav-item-icon" aria-hidden="true">
                <EquipmentSprite item={item} />
              </span>
              <div className="nav-shop-copy"><strong>{item.name}</strong><p>{item.desc}</p></div>
              <button
                type="button"
                className="nav-btn nav-buy"
                disabled={equipped || (category === 'camp_prop' && owned) || (!owned && item.cost > save.shards)}
                onClick={() => onBuyOrEquip(item)}
                aria-label={equipped ? `Выбрано: ${item.name}` : owned ? `В коллекции: ${item.name}` : `Купить: ${item.name} за ${item.cost} ${pluralShards(item.cost)}`}
              >
                {equipped ? (
                  'Выбрано'
                ) : category === 'camp_prop' && owned ? (
                  'Куплено'
                ) : owned ? (
                  'Выбрать'
                ) : (
                  <span className="nav-shard-inline">
                    Купить · <PixelShard /> {item.cost}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </GameDialog>
  );
}
