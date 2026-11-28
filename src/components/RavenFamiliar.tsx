import React, { useEffect, useRef } from 'react';
import { RavenMessage, ShopItem } from '../types/game';
import { PixelShard, pluralShards } from './PixelIcons';

interface RavenFamiliarProps {
  message: RavenMessage;
  hideMessage?: boolean;
  familiarSkin: ShopItem;
  hintIndex: number;
  totalHints: number;
  onRequestHint: () => void;
}

export const PixelRavenAvatar: React.FC<{ skin: ShopItem; mood: RavenMessage['mood'] }> = ({
  skin,
  mood,
}) => {
  const eyeColor =
    mood === 'alert'
      ? '#f43f5e'
      : mood === 'warning'
        ? '#fb923c'
        : mood === 'happy'
          ? '#34d399'
          : '#38bdf8';

  const isGolem = skin.id === 'familiar_golem';

  return (
    <svg
      viewBox="0 0 16 16"
      className="grm-raven-avatar"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {isGolem ? (
        <>
          <rect x="4" y="2" width="8" height="2" fill={skin.secondaryColor} />
          <rect x="3" y="4" width="10" height="7" fill={skin.secondaryColor} />
          <rect x="4" y="5" width="8" height="4" fill="#1e293b" />
          <rect x="5" y="6" width="2" height="2" fill={eyeColor} />
          <rect x="9" y="6" width="2" height="2" fill={eyeColor} />
          <rect x="6" y="10" width="4" height="2" fill={skin.primaryColor} />
          <rect x="2" y="6" width="1" height="5" fill={skin.accentColor} />
          <rect x="13" y="6" width="1" height="5" fill={skin.accentColor} />
          <rect x="4" y="11" width="3" height="3" fill={skin.secondaryColor} />
          <rect x="9" y="11" width="3" height="3" fill={skin.secondaryColor} />
        </>
      ) : (
        <>
          <rect x="5" y="2" width="6" height="2" fill={skin.primaryColor} />
          <rect x="4" y="4" width="7" height="4" fill={skin.primaryColor} />
          <rect x="3" y="8" width="8" height="4" fill={skin.secondaryColor} />
          <rect x="2" y="10" width="3" height="3" fill={skin.primaryColor} />
          <rect x="11" y="5" width="3" height="2" fill={skin.accentColor} />
          <rect x="11" y="7" width="2" height="1" fill="#d97706" />
          <rect x="8" y="4" width="2" height="2" fill="#0f172a" />
          <rect x="8" y="5" width="2" height="1" fill={eyeColor} />
          <rect x="5" y="8" width="4" height="2" fill={skin.accentColor} opacity="0.55" />
          <rect x="5" y="12" width="1" height="2" fill={skin.accentColor} />
          <rect x="8" y="12" width="1" height="2" fill={skin.accentColor} />
        </>
      )}
    </svg>
  );
};

export const LessonText: React.FC<{ text: string }> = ({ text }) => (
  <>{text.split(/(`[^`]+`)/g).map((part, index) =>
    part.startsWith('`') && part.endsWith('`')
      ? <code key={index}>{part.slice(1, -1)}</code>
      : part
  )}</>
);

export const RavenFamiliar: React.FC<RavenFamiliarProps> = ({
  message, hideMessage, familiarSkin, hintIndex, totalHints, onRequestHint,
}) => {
  const feedbackRef = useRef<HTMLDivElement>(null);
  const showMessage = !hideMessage && message.id !== 'init' && !message.id.startsWith('init_');
  const lastHint = message.id.startsWith('hint_') && hintIndex >= totalHints;

  useEffect(() => {
    if (!showMessage) return;
    feedbackRef.current?.scrollIntoView({ block: 'nearest' });
  }, [message.id, showMessage]);

  return (
    <div className="grm-raven">
      <div role="status" aria-atomic="true">
        {showMessage && (
          <div className="grm-feedback" data-mood={message.mood} ref={feedbackRef}>
            <strong><LessonText text={message.title} /></strong>
            <p><LessonText text={message.text} /></p>
            {message.codeHint && <pre className="grm-code">{message.codeHint}</pre>}
            {message.rewardShards !== undefined && message.rewardShards > 0 && (
              <p className="grm-reward">
                {message.rewardLabel ?? 'Награда'}:{' '}
                <strong className="grm-shard-inline">
                  <PixelShard /> +{message.rewardShards} {pluralShards(message.rewardShards)}
                </strong>
              </p>
            )}
          </div>
        )}
      </div>
      {totalHints > 0 && (
        <button type="button" className="grm-hint" disabled={lastHint} onClick={onRequestHint}>
          <PixelRavenAvatar skin={familiarSkin} mood={message.mood} />
          {lastHint ? 'Все подсказки показаны' : message.id.startsWith('hint_') ? 'Следующая подсказка' : 'Попросить подсказку'}
        </button>
      )}
    </div>
  );
};
