import type { LevelId, SaveData } from '../types/game';
import './navigation.css';

interface HeaderBarProps {
  currentLevelId: LevelId;
  save: SaveData;
  onOpenLevelMap: () => void;
  onOpenCamp: () => void;
  onOpenCodex: () => void;
  onOpenOnboarding: () => void;
  onToggleMute: () => void;
}

const navigationIcons = {
  levels: 'M1 4h2V3h2V2h2v1h2v1h2V3h2V2h2v11h-2v1h-2v1H9v-1H7v-1H5v1H3v1H1Zm2 2v6h2v-1h1V5H5V4H4v2Zm5 0v6h2V6Zm4-1v7h1V5Z',
  camp: 'M5 2h2v2h2V2h2v2H9v2h1v2h2v2h1v2h2v2H1v-2h2v-2h1V8h2V6h1V4H5Zm2 7v2H6v2h4v-2H9V9Z',
  codex: 'M1 3h5v1h1v1h2V4h1V3h5v10h-4v1H9v1H7v-1H5v-1H1Zm2 2v6h3v1h1V6H6V5Zm7 0v1H9v6h1v-1h3V5Z',
} as const;

function NavIcon({ name }: { name: keyof typeof navigationIcons }) {
  return (
    <svg className="game-nav-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d={navigationIcons[name]} fillRule="evenodd" />
    </svg>
  );
}

export function HeaderBar({ save, onOpenLevelMap, onOpenCamp, onOpenCodex, onOpenOnboarding, onToggleMute }: HeaderBarProps) {
  return (
    <header className="game-topbar">
      <div className="game-brand">
        <span className="game-brand-mark" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 16 16" shapeRendering="crispEdges">
            <path fill="#815a40" d="M2 6h2v1h1V3h2V2h2V1h2v1h2v2h2v6h-1v2h-1v3H5v-3H4v-2H3V9H2Z" />
            <path fill="#e8bb73" d="M2 5h2v1h1v2h1V3h1v4h1V2h1v5h1V1h1v6h1V3h1v5h1v2h-1v1h-1v1H6v-1H5V9H4V8H3V7H2Z" />
            <path fill="#f3e6ca" d="M2 5h2v1H2Zm4-2h1v2H6Zm2-1h1v2H8Zm2-1h1v2h-1Zm2 2h1v2h-1Z" />
            <path fill="#a2734b" d="M7 8h5v1h-1v1H8V9H7Z" />
            <path fill="#e8bb73" d="M5 12h8v2H5Z" />
            <path fill="#f3e6ca" d="M6 12h2v1H6Z" />
          </svg>
        </span>
        <span>Дебагперчатка</span>
      </div>
      <nav className="game-main-nav" aria-label="Меню игры">
        <button type="button" onClick={onOpenLevelMap} aria-haspopup="dialog"><NavIcon name="levels" />Уровни</button>
        <button type="button" onClick={onOpenCamp} aria-haspopup="dialog"><NavIcon name="camp" />Лагерь</button>
        <button type="button" onClick={onOpenCodex} aria-haspopup="dialog"><NavIcon name="codex" />Кодекс</button>
      </nav>
      <div className="game-utility-nav">
        <button type="button" onClick={onOpenOnboarding} aria-label="Как играть" title="Как играть" aria-haspopup="dialog">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M5 1h6v1h2v2h1v3h-1v1h-2v1H9v2H7V8h2V7h2V6h1V4h-1V3H5v1H4v2H2V4h1V2h2Zm2 12h2v2H7Z" />
          </svg>
        </button>
        <button type="button" onClick={onToggleMute} aria-label="Звук" aria-pressed={!save.muted} title={save.muted ? 'Включить звук' : 'Выключить звук'}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1Z" />
            {save.muted
              ? <path d="M10 5h2v2h1V5h2v2h-1v2h1v2h-2V9h-1v2h-2V9h1V7h-1Z" />
              : <path d="M10 5h1v1h1v4h-1v1h-1Zm2-3h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1v-2h1V6h-1V4h-1Z" />}
          </svg>
        </button>
      </div>
    </header>
  );
}
