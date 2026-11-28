import { ACHIEVEMENTS, BESTIARY_CARDS } from '../data/meta';
import type { LevelDef } from '../types/game';
import { GameDialog } from './GameDialog';
import { PixelShard, pluralShards } from './PixelIcons';

interface VictoryModalProps {
  level: LevelDef;
  starsEarned: number;
  shardsEarned: number;
  totalShards: number;
  secretFound: boolean;
  solutionVariant: string | null;
  newAchievements: string[];
  newBestiary: string[];
  nextLevelLabel: string | null;
  onNextLevel: () => void;
  onReplay: () => void;
  onClose: () => void;
}

export function VictoryModal({ level, starsEarned, shardsEarned, totalShards, secretFound, solutionVariant,
  newAchievements, newBestiary, nextLevelLabel, onNextLevel, onReplay, onClose }: VictoryModalProps) {
  return (
    <GameDialog title={`Уровень ${level.numberLabel} пройден`} subtitle={level.title} onClose={onClose} compact>
      <div className="nav-result">
        <div className="nav-stars" aria-label={`Звёзд: ${starsEarned} из 3`}>
          <span aria-hidden="true">{'★'.repeat(starsEarned)}<i>{'☆'.repeat(3 - starsEarned)}</i></span>
        </div>
        <p>
          Награда за уровень:{' '}
          <strong className="nav-shard-inline">
            <PixelShard /> +{shardsEarned} {pluralShards(shardsEarned)}
          </strong>
        </p>
        {secretFound && <p>Ты нашёл секрет уровня.</p>}
        {solutionVariant === 'retarget' && <p>Ты перенаправил баллисту на гоблинов.</p>}
        {solutionVariant === 'stealth' && <p>Ты обошёл гоблинов и обесточил баллисту.</p>}
        {newAchievements.map(id => {
          const achievement = ACHIEVEMENTS.find(item => item.id === id);
          return achievement && (
            <p key={id}>
              Награда за достижение «{achievement.title}»:{' '}
              <strong className="nav-shard-inline">
                <PixelShard /> +{achievement.rewardShards} {pluralShards(achievement.rewardShards)}
              </strong>
            </p>
          );
        })}
        <p className="nav-victory-balance">
          Текущий баланс:{' '}
          <strong className="nav-shard-inline">
            <PixelShard /> {totalShards} {pluralShards(totalShards)}
          </strong>
        </p>
        {newBestiary.length > 0 && <p>В Кодексе теперь можно прочитать про {newBestiary.map(id => BESTIARY_CARDS.find(item => item.id === id)?.title ?? id).map(title => '«' + title + '»').join(', ')}.</p>}
        {!nextLevelLabel && <p><strong>Ты прошёл все доступные испытания кампании!</strong></p>}
      </div>
      <div className="nav-actions nav-centered">
        <button type="button" className="nav-btn" onClick={onReplay}>Переиграть</button>
        <button type="button" className="nav-primary" onClick={nextLevelLabel ? onNextLevel : onClose}>
          {nextLevelLabel ? `К уровню ${nextLevelLabel}` : 'Готово'}
        </button>
      </div>
    </GameDialog>
  );
}
