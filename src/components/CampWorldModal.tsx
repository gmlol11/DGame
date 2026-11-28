import { useEffect, useRef, useState } from 'react';
import { synth8bit } from '../audio/synth8bit';
import { SHOP_ITEMS } from '../data/meta';
import {
  CAMP_BASE_MAP,
  canPlaceCampItem,
  findCampPath,
  getOwnedCampProps,
  getPropActionDescription,
  isCampWalkableTile,
} from '../engine/campWorld';
import { buildSpriteCache, drawHeroFacing } from '../engine/sprites';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_COLS,
  GRID_ROWS,
  Position,
  SaveData,
  TILE_SIZE,
} from '../types/game';
import { GameDialog } from './GameDialog';

interface CampWorldModalProps {
  save: SaveData;
  onSavePlacements: (next: SaveData['campPlacements']) => void;
  onTriggerPropAction: (target: 'codex' | 'shop' | 'arena' | 'achievements') => void;
  onClose: () => void;
}

export function CampWorldModal({
  save,
  onSavePlacements,
  onTriggerPropAction,
  onClose,
}: CampWorldModalProps) {
  const [heroPos, setHeroPos] = useState<Position & { facing: 'left' | 'right' }>({ x: 5, y: 7, facing: 'right' });
  const [selectedPropId, setSelectedPropId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('Ходи по Лагерю стрелками или нажми на мебель, чтобы взаимодействовать.');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const walkQueueRef = useRef<Array<{ dx: number; dy: number }>>([]);

  const ownedProps = getOwnedCampProps(save);
  const cloak = SHOP_ITEMS.find((i) => i.id === save.equippedCloak) ?? SHOP_ITEMS[0];
  const gauntlet = SHOP_ITEMS.find((i) => i.id === save.equippedGauntlet) ?? SHOP_ITEMS[4];
  const hat = SHOP_ITEMS.find((i) => i.id === save.equippedHat);

  const interactWithPlacement = (itemId: string) => {
    const info = getPropActionDescription(itemId);
    synth8bit.beamScan();
    onTriggerPropAction(info.targetModal);
  };

  const tryStep = (dx: number, dy: number) => {
    setHeroPos((prev) => {
      const nx = prev.x + dx;
      const ny = prev.y + dy;
      const facing = dx < 0 ? 'left' : dx > 0 ? 'right' : prev.facing;
      const hitProp = save.campPlacements.find((p) => p.x === nx && p.y === ny);
      if (hitProp) {
        const info = getPropActionDescription(hitProp.itemId);
        setStatusMsg(`Рядом «${info.title}». Нажми кнопку ниже: ${info.actionLabel}.`);
        return { ...prev, facing };
      }
      if (!isCampWalkableTile(nx, ny, save.campPlacements)) return { ...prev, facing };
      synth8bit.step();
      return { x: nx, y: ny, facing };
    });
  };

  useEffect(() => {
    if (walkQueueRef.current.length === 0) return;
    const t = window.setInterval(() => {
      const step = walkQueueRef.current.shift();
      if (!step) return;
      tryStep(step.dx, step.dy);
    }, 115);
    return () => window.clearInterval(t);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const sprites = buildSpriteCache(cloak, gauntlet, hat);
    let raf = 0;

    const render = (time: number) => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      const torchIdx = Math.floor(time / 240) % sprites.torchFrames.length;
      for (let y = 0; y < GRID_ROWS; y += 1) {
        for (let x = 0; x < GRID_COLS; x += 1) {
          const tile = CAMP_BASE_MAP[y][x];
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;
          if (tile === 'wall') ctx.drawImage(sprites.wall, px, py);
          else if (tile === 'torch_wall') ctx.drawImage(sprites.torchFrames[torchIdx], px, py);
          else ctx.drawImage((x + y) % 2 === 0 ? sprites.floorA : sprites.floorB, px, py);
        }
      }

      // Draw placed Camp Props
      for (const p of save.campPlacements) {
        const item = SHOP_ITEMS.find((s) => s.id === p.itemId);
        const px = p.x * TILE_SIZE;
        const py = p.y * TILE_SIZE;
        ctx.fillStyle = '#0f0a19';
        ctx.fillRect(px + 6, py + 8, 36, 32);
        ctx.fillStyle = item?.primaryColor ?? '#d97706';
        ctx.fillRect(px + 9, py + 11, 30, 14);
        ctx.fillStyle = item?.secondaryColor ?? '#78350f';
        ctx.fillRect(px + 11, py + 25, 26, 13);
        ctx.fillStyle = item?.accentColor ?? '#38bdf8';
        ctx.fillRect(px + 18, py + 13, 12, 8);
      }

      const bob = Math.round(Math.sin(time * 0.006) * 1);
      drawHeroFacing(ctx, sprites, heroPos.x * TILE_SIZE, heroPos.y * TILE_SIZE, heroPos.facing, bob);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [cloak, gauntlet, hat, heroPos, save.campPlacements]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const tx = Math.floor((((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH) / TILE_SIZE);
    const ty = Math.floor((((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT) / TILE_SIZE);
    if (tx < 0 || tx >= GRID_COLS || ty < 0 || ty >= GRID_ROWS) return;

    if (selectedPropId) {
      if (!canPlaceCampItem(tx, ty, heroPos, save.campPlacements.filter((p) => p.itemId !== selectedPropId))) {
        synth8bit.glitch();
        setStatusMsg('Сюда нельзя поставить предмет: выбери свободную клетку пола!');
        return;
      }
      const def = SHOP_ITEMS.find((i) => i.id === selectedPropId);
      const next = [
        ...save.campPlacements.filter((p) => p.itemId !== selectedPropId),
        { itemId: selectedPropId, x: tx, y: ty, label: def?.name ?? selectedPropId },
      ];
      onSavePlacements(next);
      synth8bit.compileWave();
      setSelectedPropId(null);
      setStatusMsg(`Установлено: «${def?.name ?? selectedPropId}» в клетке (${tx}, ${ty})!`);
      return;
    }

    const clickedProp = save.campPlacements.find((p) => p.x === tx && p.y === ty);
    if (clickedProp) {
      const dist = Math.abs(clickedProp.x - heroPos.x) + Math.abs(clickedProp.y - heroPos.y);
      if (dist <= 1) {
        interactWithPlacement(clickedProp.itemId);
      } else {
        setStatusMsg(`Выбрано: «${clickedProp.label}». Подойди вплотную или нажми кнопку ниже.`);
      }
      return;
    }

    const path = findCampPath(heroPos, { x: tx, y: ty }, save.campPlacements);
    if (path && path.length > 0) {
      walkQueueRef.current = path;
    }
  };

  const nearbyProp = save.campPlacements.find(
    (p) => Math.abs(p.x - heroPos.x) + Math.abs(p.y - heroPos.y) <= 1,
  );
  const nearbyInfo = nearbyProp ? getPropActionDescription(nearbyProp.itemId) : null;

  return (
    <GameDialog
      title="2D-Лагерь Мага"
      subtitle={`Звание: ${save.guildRank}`}
      onClose={onClose}
    >
      <div className="nav-stack" onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') { e.preventDefault(); tryStep(0, -1); }
        else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') { e.preventDefault(); tryStep(0, 1); }
        else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') { e.preventDefault(); tryStep(-1, 0); }
        else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { e.preventDefault(); tryStep(1, 0); }
      }}>
        <p className="nav-subtitle">{statusMsg}</p>

        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          tabIndex={0}
          className="nav-camp-canvas"
          aria-label={`2D Лагерь. Герой в клетке ${heroPos.x}, ${heroPos.y}`}
          onClick={handleCanvasClick}
        />

        <div className="nav-camp-controls">
          <div className="nav-actions" role="group" aria-label="Управление в Лагере">
            <button type="button" className="nav-btn" onClick={() => tryStep(-1, 0)} aria-label="Шаг влево">←</button>
            <button type="button" className="nav-btn" onClick={() => tryStep(0, -1)} aria-label="Шаг вверх">↑</button>
            <button type="button" className="nav-btn" onClick={() => tryStep(0, 1)} aria-label="Шаг вниз">↓</button>
            <button type="button" className="nav-btn" onClick={() => tryStep(1, 0)} aria-label="Шаг вправо">→</button>
          </div>
          {nearbyProp && nearbyInfo && (
            <button
              type="button"
              className="nav-btn"
              onClick={() => interactWithPlacement(nearbyProp.itemId)}
            >
              {nearbyInfo.actionLabel}
            </button>
          )}
        </div>

        <div className="nav-card nav-stack">
          <strong>Расставить мебель ({ownedProps.length} куплено):</strong>
          <div className="nav-tabs">
            {ownedProps.map((prop) => (
              <button
                key={prop.id}
                type="button"
                className="nav-btn"
                aria-pressed={selectedPropId === prop.id}
                onClick={() => {
                  const next = selectedPropId === prop.id ? null : prop.id;
                  setSelectedPropId(next);
                  setStatusMsg(next ? `Кликни свободную клетку на карте, чтобы поставить «${prop.name}».` : 'Режим расстановки выключен.');
                }}
              >
                {prop.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </GameDialog>
  );
}
