import { useEffect, useRef, useState } from 'react';
import {
  createDefaultMazeConfig,
  encodeCreationShare,
  validateCustomMaze,
} from '../engine/creator';
import type { CustomCreationV1, CustomMazeConfig } from '../types/game';

export type CreatorBrush =
  | 'floor'
  | 'wall'
  | 'cracked_wall'
  | 'lava'
  | 'hero'
  | 'portal'
  | 'chest'
  | 'boulder'
  | 'guard';

const BRUSH_OPTIONS: Array<{ id: CreatorBrush; label: string }> = [
  { id: 'floor', label: 'Пол' },
  { id: 'wall', label: 'Стена' },
  { id: 'cracked_wall', label: 'Трещина' },
  { id: 'lava', label: 'Лава' },
  { id: 'hero', label: 'Старт' },
  { id: 'portal', label: 'Портал' },
  { id: 'chest', label: 'Сундук' },
  { id: 'boulder', label: 'Валун' },
  { id: 'guard', label: 'Страж' },
];

export function applyCreatorBrush(
  config: CustomMazeConfig,
  brush: CreatorBrush,
  x: number,
  y: number,
): CustomMazeConfig {
  if (x <= 0 || x >= 11 || y <= 0 || y >= 9) return config;

  const rows = config.rows.map((r) => r.split(''));
  let heroStart = { ...config.heroStart };
  let portalPos = { ...config.portalPos };
  let chests = [...config.chests];
  let objects = [...config.objects];

  const clearCellFeatures = (cx: number, cy: number) => {
    chests = chests.filter((c) => c.x !== cx || c.y !== cy);
    objects = objects.filter((o) => o.x !== cx || o.y !== cy);
  };

  if (brush === 'floor' || brush === 'wall' || brush === 'cracked_wall' || brush === 'lava') {
    const char =
      brush === 'wall' ? '#' : brush === 'cracked_wall' ? 'C' : brush === 'lava' ? '~' : '.';
    if ((heroStart.x !== x || heroStart.y !== y) && (portalPos.x !== x || portalPos.y !== y)) {
      rows[y][x] = char;
      if (char !== '.') clearCellFeatures(x, y);
    }
  } else if (brush === 'hero') {
    if (portalPos.x !== x || portalPos.y !== y) {
      rows[y][x] = '.';
      clearCellFeatures(x, y);
      heroStart = { x, y };
    }
  } else if (brush === 'portal') {
    if (heroStart.x !== x || heroStart.y !== y) {
      rows[portalPos.y][portalPos.x] = '.';
      rows[y][x] = 'P';
      clearCellFeatures(x, y);
      portalPos = { x, y };
    }
  } else if (brush === 'chest') {
    rows[y][x] = '.';
    clearCellFeatures(x, y);
    chests.push({ x, y });
  } else if (brush === 'boulder') {
    rows[y][x] = '.';
    clearCellFeatures(x, y);
    objects = objects.filter((o) => o.type !== 'boulder');
    objects.push({ id: 'creator_boulder', type: 'boulder', x, y, initialWeight: 200 });
  } else if (brush === 'guard') {
    rows[y][x] = '.';
    const existingPwd = objects.find((o) => o.type === 'guard')?.password ?? 'Маги';
    clearCellFeatures(x, y);
    objects = objects.filter((o) => o.type !== 'guard');
    objects.push({ id: 'creator_guard', type: 'guard', x, y, password: existingPwd });
  }

  return {
    ...config,
    rows: rows.map((r) => r.join('')),
    heroStart,
    portalPos,
    chests,
    objects,
  };
}

interface CreatorStudioProps {
  config: CustomMazeConfig;
  brush: CreatorBrush;
  playActive: boolean;
  creations: CustomCreationV1[];
  onChangeBrush: (brush: CreatorBrush) => void;
  onChangeConfig: (next: CustomMazeConfig) => void;
  onSaveCreation: (config: CustomMazeConfig, validated: boolean) => void;
  onTogglePlay: (play: boolean) => void;
  onReturnToMap?: () => void;
}

export function CreatorStudio({
  config,
  brush,
  playActive,
  creations,
  onChangeBrush,
  onChangeConfig,
  onSaveCreation,
  onTogglePlay,
  onReturnToMap,
}: CreatorStudioProps) {
  const [checkResult, setCheckResult] = useState<{ ok: boolean; reason: string } | null>(null);
  const [shareHash, setShareHash] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const guardObj = config.objects.find((o) => o.type === 'guard');
  const guardPassword = guardObj?.password ?? 'Маги';

  useEffect(() => {
    const canvas = miniCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const tile = 24;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 12 * tile, 10 * tile);

    for (let y = 0; y < 10; y++) {
      const row = config.rows[y] ?? '############';
      for (let x = 0; x < 12; x++) {
        const ch = row[x] ?? '#';
        ctx.fillStyle =
          ch === '#' || ch === 'T'
            ? '#3e3656'
            : ch === 'C'
              ? '#854d0e'
              : ch === '~'
                ? '#ea580c'
                : ch === 'P'
                  ? '#1d4ed8'
                  : '#242038';
        ctx.fillRect(x * tile, y * tile, tile, tile);
        ctx.strokeStyle = '#151324';
        ctx.strokeRect(x * tile + 0.5, y * tile + 0.5, tile - 1, tile - 1);
      }
    }

    // Chests, objects, portal, hero
    for (const c of config.chests) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(c.x * tile + 5, c.y * tile + 6, tile - 10, tile - 12);
    }
    for (const o of config.objects) {
      ctx.fillStyle = o.type === 'boulder' ? '#94a3b8' : '#a855f7';
      ctx.fillRect(o.x * tile + 4, o.y * tile + 4, tile - 8, tile - 8);
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(config.portalPos.x * tile + 4, config.portalPos.y * tile + 4, tile - 8, tile - 8);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(config.heroStart.x * tile + 5, config.heroStart.y * tile + 5, tile - 10, tile - 10);
  }, [config, playActive]);

  const handleMiniCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * 12);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * 10);
    onChangeConfig(applyCreatorBrush(config, brush, x, y));
  };

  const runValidation = () => {
    const res = validateCustomMaze(config);
    setCheckResult(res);
    return res;
  };

  const handleSave = () => {
    const res = runValidation();
    onSaveCreation(config, res.ok);
    const hash = encodeCreationShare(config);
    setShareHash(hash);
  };

  const handleShareCopy = () => {
    const hash = encodeCreationShare(config);
    setShareHash(hash);
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}${hash}` : hash;
    navigator.clipboard?.writeText?.(fullUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const savedMazes = creations.filter((c) => c.kind === 'maze_safe');

  return (
    <div className="grm-creator">
      <h3 className="grm-question">{config.title}</h3>
      <p className="grm-intro">
        {playActive
          ? 'Режим испытания: открой свои препятствия на карте и дойди до портала!'
          : 'Выбери кисть и нажимай на клетки карты слева или на мини-карту ниже.'}
      </p>

      <div className="grm-creator-actions">
        <button
          type="button"
          className="grm-primary"
          onClick={() => {
            if (!playActive) {
              const res = runValidation();
              if (!res.ok) return;
              onTogglePlay(true);
              onReturnToMap?.();
            } else {
              onTogglePlay(false);
            }
          }}
        >
          {playActive ? 'Вернуться к редактированию' : 'Играть в свой уровень'}
        </button>
      </div>

      {!playActive && (
        <>
          <div className="grm-fields" style={{ marginTop: 12 }}>
            <label className="grm-variable">
              <span className="grm-var-name">Название лабиринта</span>
              <div className="grm-string" style={{ marginTop: 4 }}>
                <input
                  type="text"
                  value={config.title}
                  onChange={(e) => onChangeConfig({ ...config, title: e.target.value })}
                  aria-label="Название лабиринта"
                />
              </div>
            </label>

            {guardObj && (
              <label className="grm-variable">
                <span className="grm-var-name">Пароль Стража Сейфа</span>
                <div className="grm-string" style={{ marginTop: 4 }}>
                  <input
                    type="text"
                    value={guardPassword}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        objects: config.objects.map((o) =>
                          o.type === 'guard' ? { ...o, password: e.target.value } : o,
                        ),
                      })
                    }
                    aria-label="Пароль Стража Сейфа"
                  />
                </div>
              </label>
            )}
          </div>

          <div className="grm-creator-brushes" role="group" aria-label="Инструмент рисования карты">
            {BRUSH_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="grm-creator-brush"
                aria-pressed={brush === opt.id}
                onClick={() => onChangeBrush(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grm-creator-mini-wrap">
            <p className="grm-line-note">Мини-карта (тап/клик ставит выбранную кисть):</p>
            <canvas
              ref={miniCanvasRef}
              width={288}
              height={240}
              className="grm-creator-canvas"
              aria-label="Мини-карта конструктора лабиринта 12 на 10"
              onClick={handleMiniCanvasClick}
            />
          </div>

          <div className="grm-line-tools" style={{ marginTop: 12 }}>
            <button type="button" onClick={runValidation}>Проверить (BFS)</button>
            <button type="button" onClick={handleSave}>Сохранить</button>
            <button type="button" onClick={handleShareCopy}>
              {copied ? 'Скопировано!' : 'Ссылка #play'}
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeConfig(createDefaultMazeConfig());
                setCheckResult(null);
              }}
            >
              Шаблон
            </button>
          </div>

          {checkResult && (
            <div className="grm-feedback" data-mood={checkResult.ok ? 'happy' : 'warning'} role="status">
              <strong>{checkResult.ok ? 'Уровень готов!' : 'Нужна доработка'}</strong>
              <p>{checkResult.reason}</p>
            </div>
          )}

          {shareHash && (
            <pre className="grm-code" style={{ marginTop: 8, wordBreak: 'break-all' }}>
              {shareHash}
            </pre>
          )}

          {savedMazes.length > 0 && (
            <details className="grm-details" style={{ marginTop: 12 }}>
              <summary>Галерея творений ({savedMazes.length})</summary>
              <ul className="grm-answers" style={{ listStyle: 'none', padding: '0 0 10px' }}>
                {savedMazes.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      style={{ width: '100%' }}
                      onClick={() => {
                        onChangeConfig(item.config as CustomMazeConfig);
                        setCheckResult(null);
                      }}
                    >
                      {item.title} {item.validated ? '✓ BFS' : ''}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
