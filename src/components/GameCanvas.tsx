import React, { useEffect, useId, useMemo, useRef } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CanvasVfx,
  GRID_COLS,
  GRID_ROWS,
  LevelDef,
  Position,
  RuntimeWorldState,
  ShopItem,
  TILE_SIZE,
} from '../types/game';
import { buildSpriteCache, drawHeroFacing } from '../engine/sprites';
import { drawDynamicLighting, drawVfxLayer } from '../engine/lighting';
import './scene.css';

interface GameCanvasProps {
  level: LevelDef;
  world: RuntimeWorldState;
  selectedObjectId: string | null;
  vfxList: CanvasVfx[];
  cloak: ShopItem;
  gauntlet: ShopItem;
  familiar: ShopItem;
  hat?: ShopItem;
  totalStars?: number;
  showTouchControls: boolean;
  paused?: boolean;
  onToggleTouchControls: () => void;
  onTileClick: (x: number, y: number) => void;
  onStepDirection: (dx: number, dy: number) => void;
}

function drawSelection(ctx: CanvasRenderingContext2D, px: number, py: number) {
  const left = px + 2;
  const right = px + TILE_SIZE - 4;
  const top = py + 2;
  const bottom = py + TILE_SIZE - 4;
  ctx.fillStyle = '#f0c988';
  for (const y of [top, bottom]) {
    ctx.fillRect(left, y, 9, 2);
    ctx.fillRect(right - 7, y, 9, 2);
  }
  for (const x of [left, right]) {
    ctx.fillRect(x, top + 2, 2, 7);
    ctx.fillRect(x, bottom - 7, 2, 7);
  }
}

const directions = [
  { name: 'Вверх', glyph: '↑', dx: 0, dy: -1 },
  { name: 'Влево', glyph: '←', dx: -1, dy: 0 },
  { name: 'Вниз', glyph: '↓', dx: 0, dy: 1 },
  { name: 'Вправо', glyph: '→', dx: 1, dy: 0 },
];

export const GameCanvas: React.FC<GameCanvasProps> = ({
  level,
  world,
  selectedObjectId,
  vfxList,
  cloak,
  gauntlet,
  familiar,
  hat,
  totalStars = 0,
  showTouchControls,
  paused = false,
  onToggleTouchControls,
  onTileClick,
  onStepDirection,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverRef = useRef<Position | null>(null);
  const hintId = useId();
  const controlsId = useId();

  const sprites = useMemo(() => buildSpriteCache(cloak, gauntlet, hat), [cloak, gauntlet, hat]);

  const stateRef = useRef({
    level,
    world,
    selectedObjectId,
    vfxList,
    gauntlet,
    familiar,
    sprites,
    totalStars,
  });
  stateRef.current = {
    level,
    world,
    selectedObjectId,
    vfxList,
    gauntlet,
    familiar,
    sprites,
    totalStars,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let rafId = 0;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const staticCanvas = document.createElement('canvas');
    staticCanvas.width = CANVAS_WIDTH;
    staticCanvas.height = CANVAS_HEIGHT;
    const staticCtx = staticCanvas.getContext('2d')!;
    let cachedTileSig = '';
    let cachedSpritesRef: typeof sprites | null = null;

    const ensureStaticTiles = (tiles: typeof world.tiles, curSprites: typeof sprites) => {
      const sig = tiles.map((row) => row.join(',')).join('|');
      if (sig === cachedTileSig && curSprites === cachedSpritesRef) return;
      cachedTileSig = sig;
      cachedSpritesRef = curSprites;
      staticCtx.imageSmoothingEnabled = false;
      staticCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      for (let y = 0; y < GRID_ROWS; y++) {
        for (let x = 0; x < GRID_COLS; x++) {
          const tile = tiles[y][x];
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;
          if (tile === 'wall' || tile === 'torch_wall') {
            staticCtx.drawImage(curSprites.wall, px, py);
          } else if (tile === 'cracked_wall') {
            staticCtx.drawImage(curSprites.crackedWall, px, py);
          } else if (tile === 'rune_track') {
            staticCtx.drawImage(curSprites.track, px, py);
          } else if (tile !== 'lava') {
            staticCtx.drawImage((x + y) % 2 === 0 ? curSprites.floorA : curSprites.floorB, px, py);
          }
        }
      }
    };

    const render = (frameTime: number) => {
      const timeMs = motionPreference.matches ? 0 : frameTime;
      const curHover = hoverRef.current;
      const {
        level: curLevel,
        world: curWorld,
        selectedObjectId: curSelected,
        vfxList: curVfx,
        gauntlet: curGauntlet,
        familiar: curFamiliar,
        sprites: curSprites,
        totalStars: curStars,
      } = stateRef.current;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const torchFrameIdx = Math.floor(timeMs / 170) % curSprites.torchFrames.length;
      const lavaFrameIdx = Math.floor(timeMs / 380) % curSprites.lavaFrames.length;

      // 1. Cached Static Base Tiles + Animated Overlay Tiles
      ensureStaticTiles(curWorld.tiles, curSprites);
      ctx.drawImage(staticCanvas, 0, 0);

      for (let y = 0; y < GRID_ROWS; y++) {
        for (let x = 0; x < GRID_COLS; x++) {
          const tile = curWorld.tiles[y][x];
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;

          if (tile === 'torch_wall') {
            ctx.drawImage(curSprites.torchFrames[torchFrameIdx], px, py);
          } else if (tile === 'lava') {
            ctx.drawImage(curSprites.lavaFrames[lavaFrameIdx], px, py);
          } else if (tile === 'portal') {
            const portalPulse = Math.sin(timeMs * 0.006) * 2;
            ctx.drawImage(curSprites.portal, px, py + Math.round(portalPulse));
          }
        }
      }

      // 2. Chests
      for (const chest of curLevel.chests) {
        const isOpen = curWorld.openedChests.includes(chest.id);
        ctx.drawImage(
          isOpen ? curSprites.chestOpen : curSprites.chestClosed,
          chest.x * TILE_SIZE,
          chest.y * TILE_SIZE,
        );
      }

      // 3. NPCs (Goblins)
      for (const npc of curLevel.npcs) {
        if (curWorld.defeatedNpcs.includes(npc.id)) continue;
        const bob = Math.round(Math.sin(timeMs * 0.007 + npc.x) * 1.5);
        ctx.drawImage(curSprites.goblin, npc.x * TILE_SIZE, npc.y * TILE_SIZE + bob);
      }

      // 4. Inspectable / Buggy Objects
      for (const objState of Object.values(curWorld.objects)) {
        const objDef = curLevel.objects.find((d) => d.id === objState.id);
        if (!objDef) continue;
        const position = objDef.visualType === 'golem_key' && curWorld.golemDisplayPos
          ? curWorld.golemDisplayPos
          : objState;
        const ox = position.x * TILE_SIZE;
        const oy = position.y * TILE_SIZE;

        if (objDef.visualType === 'bridge') {
          if (objState.isFixed) {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(ox + 2, oy + 6, TILE_SIZE - 4, TILE_SIZE - 12);
            ctx.fillStyle = '#d97706';
            ctx.fillRect(ox + 4, oy + 9, TILE_SIZE - 8, TILE_SIZE - 18);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(ox + 10, oy + 12, 6, TILE_SIZE - 24);
            ctx.fillRect(ox + 32, oy + 12, 6, TILE_SIZE - 24);
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2;
            ctx.strokeRect(ox + 3, oy + 7, TILE_SIZE - 6, TILE_SIZE - 14);
          } else {
            ctx.save();
            ctx.globalAlpha = 0.8;
            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(ox + 5, oy + 9, TILE_SIZE - 10, TILE_SIZE - 18);
            ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
            ctx.fillRect(ox + 7, oy + 11, TILE_SIZE - 14, TILE_SIZE - 22);
            ctx.restore();
          }
        } else if (objDef.visualType === 'barrier') {
          if (!objState.isFixed) {
            ctx.drawImage(curSprites.barrierActive, ox, oy);
          } else {
            ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
            ctx.fillRect(ox + 8, oy + 8, TILE_SIZE - 16, TILE_SIZE - 16);
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 2;
            ctx.strokeRect(ox + 10, oy + 10, TILE_SIZE - 20, TILE_SIZE - 20);
          }
        } else if (objDef.visualType === 'boulder') {
          const spr = objState.isFixed ? curSprites.boulderFixed : curSprites.boulderGlitch;
          ctx.drawImage(spr, ox, oy);
        } else if (objDef.visualType === 'guard') {
          const spr = objState.isFixed ? curSprites.guardFixed : curSprites.guardGlitch;
          ctx.drawImage(spr, ox, oy);
        } else if (objDef.visualType === 'ballista') {
          const spr = objState.isFixed ? curSprites.ballistaFixed : curSprites.ballistaGlitch;
          ctx.drawImage(spr, ox, oy);
        } else if (objDef.visualType === 'golem_key' || objDef.visualType === 'terminal' || objDef.visualType === 'boss_core') {
          const bob = Math.round(Math.sin(timeMs * 0.008) * 3);
          const spr = objState.isFixed ? curSprites.chronoFixed : curSprites.chronoGlitch;
          ctx.drawImage(spr, ox, oy + bob);
        }

        if (objState.id === curSelected) {
          drawSelection(ctx, ox, oy);
        } else if (!objState.isFixed) {
          ctx.fillStyle = '#f0c988';
          ctx.fillRect(ox + TILE_SIZE - 8, oy + 4, 4, 4);
        }
      }

      // 4b. Lit braziers from Python commands (Stage 2+)
      if (curWorld.litCoords?.length) {
        for (const pt of curWorld.litCoords) {
          ctx.drawImage(
            curSprites.torchFrames[torchFrameIdx],
            pt.x * TILE_SIZE,
            pt.y * TILE_SIZE,
          );
        }
      }

      // 5. Companion Mini-Pet
      const petOffsetX = curWorld.hero.facing === 'right' ? -18 : 34;
      const petBob = Math.round(Math.sin(timeMs * 0.009) * 3);
      const petPx = curWorld.hero.x * TILE_SIZE + petOffsetX;
      const petPy = curWorld.hero.y * TILE_SIZE + 8 + petBob;
      ctx.save();
      if (curFamiliar.id === 'familiar_golem') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(petPx, petPy, 12, 12);
        ctx.fillStyle = curFamiliar.primaryColor;
        ctx.fillRect(petPx + 2, petPy + 2, 8, 6);
        ctx.fillStyle = curFamiliar.accentColor;
        ctx.fillRect(petPx + 3, petPy + 4, 2, 2);
        ctx.fillRect(petPx + 7, petPy + 4, 2, 2);
      } else {
        ctx.fillStyle = curFamiliar.primaryColor;
        ctx.fillRect(petPx + 2, petPy + 3, 9, 6);
        ctx.fillStyle = curFamiliar.accentColor;
        ctx.fillRect(petPx + (curWorld.hero.facing === 'right' ? 11 : 0), petPy + 4, 3, 2);
        ctx.fillStyle = '#fff';
        ctx.fillRect(petPx + 6, petPy + 4, 2, 2);
      }
      if (curStars >= 10) {
        // Stage 3 familiar evolution crest
        ctx.fillStyle = '#fde047';
        ctx.fillRect(petPx + 3, petPy - 3, 2, 2);
        ctx.fillRect(petPx + 7, petPy - 3, 2, 2);
      }
      if (curStars >= 25) {
        const orbitX = Math.round(Math.cos(timeMs * 0.008) * 8);
        const orbitY = Math.round(Math.sin(timeMs * 0.008) * 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(petPx + 5 + orbitX, petPy + 2 + orbitY, 3, 3);
      }
      ctx.restore();

      // 6. Hero Sprite
      const heroBob = Math.round(Math.sin(timeMs * 0.006) * 1);
      drawHeroFacing(
        ctx,
        curSprites,
        curWorld.hero.x * TILE_SIZE,
        curWorld.hero.y * TILE_SIZE,
        curWorld.hero.facing,
        heroBob,
      );

      if (curHover) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(
          curHover.x * TILE_SIZE + 2,
          curHover.y * TILE_SIZE + 2,
          TILE_SIZE - 4,
          TILE_SIZE - 4,
        );
        ctx.restore();
      }

      // Light the map beneath transient action feedback.
      drawDynamicLighting(
        ctx,
        curWorld.tiles,
        curWorld.hero.x,
        curWorld.hero.y,
        curGauntlet.primaryColor,
        curLevel.portalPos,
        curWorld.alarmActive,
        timeMs,
      );

      if (!motionPreference.matches) drawVfxLayer(ctx, curVfx, frameTime);

      if (curLevel.showCoordinates) {
        ctx.save();
        ctx.font = 'bold 14px monospace';
        for (let x = 0; x < GRID_COLS; x++) {
          ctx.fillStyle = 'rgba(13, 10, 20, 0.72)';
          ctx.fillRect(x * TILE_SIZE + 12, 2, 24, 19);
          ctx.fillStyle = '#e9e5db';
          ctx.textAlign = 'center';
          ctx.fillText(`${x}`, x * TILE_SIZE + TILE_SIZE / 2, 16);
        }
        ctx.restore();
      }

      if (!paused) rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  const getTileFromPointer = (clientX: number, clientY: number): Position | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const tx = Math.floor(((clientX - rect.left) * scaleX) / TILE_SIZE);
    const ty = Math.floor(((clientY - rect.top) * scaleY) / TILE_SIZE);
    if (tx < 0 || tx >= GRID_COLS || ty < 0 || ty >= GRID_ROWS) return null;
    return { x: tx, y: ty };
  };

  const boulder = world.objects['boulder_1'];
  const start = level.objects.find((object) => object.id === 'boulder_1');
  const nextObject = level.objects.find((object) => !world.objects[object.id]?.isFixed);
  let hint = 'Нажми на портал, чтобы пройти дальше.';
  if (nextObject) {
    hint = 'Нажми на предмет, чтобы открыть задание. Нажми на свободную клетку, чтобы пойти.';
  } else if (boulder?.isFixed && start && boulder.x === start.x && boulder.y === start.y) {
    hint = 'Нажми на валун — герой подойдёт и толкнёт его. Стрелками можно толкнуть камень, шагнув в его сторону.';
  }

  return (
    <div className="dungeon-scene">
      <div className="dungeon-stage">
        <span aria-hidden="true" className="dungeon-caps" />
        <span aria-hidden="true" className="dungeon-caps dungeon-caps-bottom" />
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          tabIndex={0}
          aria-label={`Игровое поле. Герой в клетке X ${world.hero.x}, Y ${world.hero.y}. Для хода используй стрелки.`}
          aria-describedby={hintId}
          onClick={(e) => {
            const tile = getTileFromPointer(e.clientX, e.clientY);
            if (tile) onTileClick(tile.x, tile.y);
          }}
          onPointerMove={(e) => {
            hoverRef.current = e.pointerType === 'mouse' ? getTileFromPointer(e.clientX, e.clientY) : null;
          }}
          onPointerLeave={() => { hoverRef.current = null; }}
        />
      </div>
      <div className="dungeon-controls">
        <p id={hintId} className="dungeon-guidance">{hint}</p>
        <div className="dungeon-inputs">
          <span className="dungeon-keyboard">Ход с клавиатуры <kbd>WASD</kbd> / <kbd>↑ ← ↓ →</kbd></span>
          <button
            type="button"
            className="dungeon-pad-toggle"
            aria-expanded={showTouchControls}
            aria-controls={controlsId}
            onClick={onToggleTouchControls}
          >
            Экранные стрелки <span aria-hidden="true">{showTouchControls ? '−' : '+'}</span>
          </button>
        </div>
        <div id={controlsId} className="dungeon-pad" role="group" aria-label="Ход на одну клетку" hidden={!showTouchControls}>
          {directions.map(({ name, glyph, dx, dy }) => (
            <button
              type="button"
              key={name}
              onClick={() => onStepDirection(dx, dy)}
              aria-label={name}
            >
              {glyph}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
