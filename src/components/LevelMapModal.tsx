import { useState } from 'react';
import { LEVEL_ORDER, LEVELS } from '../data/levels';
import { ROADMAP_CHAPTERS } from '../data/meta';
import { isLevelUnlocked } from '../engine/storage';
import type { LevelId, SaveData } from '../types/game';
import { GameDialog } from './GameDialog';

interface LevelMapModalProps {
  currentLevelId: LevelId;
  save: SaveData;
  mentorMode: boolean;
  onToggleMentorMode: () => void;
  onSelectLevel: (id: LevelId) => void;
  onClose: () => void;
}

export function LevelMapModal({ currentLevelId, save, mentorMode, onToggleMentorMode, onSelectLevel, onClose }: LevelMapModalProps) {
  const activeChapterFromCurrent = Number.parseInt(currentLevelId.split('.')[0], 10) || 1;
  const availableChapters = Array.from(
    new Set(LEVEL_ORDER.map((id) => LEVELS[id]?.chapter ?? (Number.parseInt(id.split('.')[0], 10) || 1))),
  ).sort((a, b) => a - b);

  const [selectedChapter, setSelectedChapter] = useState<number>(activeChapterFromCurrent);
  const chapterLevelIds = LEVEL_ORDER.filter(
    (id) => (LEVELS[id]?.chapter ?? (Number.parseInt(id.split('.')[0], 10) || 1)) === selectedChapter,
  );
  const totalStars = chapterLevelIds.reduce((sum, id) => sum + (save.levelProgress[id]?.stars ?? 0), 0);
  const chapterMeta = ROADMAP_CHAPTERS.find((c) => c.num === selectedChapter);

  return (
    <GameDialog
      title="Уровни"
      subtitle={`Глава ${selectedChapter}${chapterMeta ? ` · ${chapterMeta.title}` : ''}`}
      onClose={onClose}
    >
      {availableChapters.length > 1 && (
        <div className="nav-tabs" role="group" aria-label="Выбор главы">
          {availableChapters.map((num) => (
            <button
              key={num}
              type="button"
              className="nav-btn"
              aria-pressed={num === selectedChapter}
              onClick={() => setSelectedChapter(num)}
            >
              Глава {num}
            </button>
          ))}
        </div>
      )}
      <ol className="nav-levels">
        {chapterLevelIds.map((id) => {
          const level = LEVELS[id];
          const progress = save.levelProgress[id];
          const unlocked = mentorMode || isLevelUnlocked(id, save);
          const current = id === currentLevelId;
          return (
            <li key={id}>
              <button
                type="button"
                disabled={!unlocked}
                aria-current={current ? 'step' : undefined}
                onClick={() => { onSelectLevel(id); onClose(); }}
              >
                <span className="nav-level-number">{level.numberLabel}</span>
                <span><strong>{level.title}</strong><small>{level.subtitle}</small></span>
                <span className="nav-level-status">
                  {current ? 'Сейчас' : !unlocked ? 'Закрыт' : progress?.completed ? 'Пройден' : 'Доступен'}
                  {progress && progress.stars > 0 && <small aria-label={`Звёзд: ${progress.stars} из 3`}>{'★'.repeat(progress.stars)}</small>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="nav-level-tools">
        <span>Звёзды главы <strong>{totalStars} / {chapterLevelIds.length * 3}</strong></span>
        <label className="nav-check" title="Позволяет выбрать любой уровень"><input type="checkbox" checked={mentorMode} onChange={onToggleMentorMode} /> Открыть все уровни</label>
      </div>
      <details className="nav-details">
        <summary>Главы кампании</summary>
        <ul className="nav-chapters">
          {ROADMAP_CHAPTERS.map(chapter => {
            const hasLevels = availableChapters.includes(chapter.num);
            return (
              <li key={chapter.num}>
                <strong>{chapter.num}. {chapter.title}</strong>
                <span>{chapter.topics}{hasLevels ? '' : ' · Готовится'}</span>
              </li>
            );
          })}
        </ul>
      </details>
    </GameDialog>
  );
}
