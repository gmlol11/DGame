import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CanvasVfx,
  Direction,
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  TileType,
} from '../types/game';

/**
 * Draws an entity sprite with a purple-red chromatic aberration & scanline slice glitch effect
 */
export function drawGlitchSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  px: number,
  py: number,
  timeMs: number,
) {
  const pulse = Math.sin(timeMs * 0.008);
  const glitchSpike = Math.sin(timeMs * 0.023) > 0.72;

  ctx.save();

  // Chromatic ghost copies (crimson left, violet right)
  const shift = glitchSpike ? 4 : 2;
  ctx.globalAlpha = 0.36 + 0.14 * Math.abs(pulse);
  ctx.drawImage(sprite, px - shift, py);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
  ctx.fillRect(px - shift + 6, py + 8, TILE_SIZE - 12, 4);

  ctx.drawImage(sprite, px + shift, py);
  ctx.fillStyle = 'rgba(168, 85, 247, 0.32)';
  ctx.fillRect(px + shift + 6, py + 24, TILE_SIZE - 12, 4);

  // Main sprite with occasional scanline slicing
  ctx.globalAlpha = 1;
  if (glitchSpike) {
    const sliceH = 12;
    for (let sy = 0; sy < TILE_SIZE; sy += sliceH) {
      const dx = ((sy / sliceH + Math.floor(timeMs / 80)) % 2 === 0 ? 1 : -1) * 3;
      ctx.drawImage(sprite, 0, sy, TILE_SIZE, sliceH, px + dx, py + sy, TILE_SIZE, sliceH);
    }
  } else {
    ctx.drawImage(sprite, px, py);
  }

  // Glitch pixel sparks around broken object
  const seed = Math.floor(timeMs / 140);
  for (let i = 0; i < 3; i++) {
    const ox = ((seed * 17 + i * 29) % 36) + 6;
    const oy = ((seed * 23 + i * 19) % 36) + 6;
    ctx.fillStyle = i % 2 === 0 ? '#f43f5e' : '#c084fc';
    ctx.fillRect(px + ox, py + oy, 3, 3);
  }

  ctx.restore();
}

/**
 * Draws the Debug Gauntlet scan laser beam from Hero's hand to target object
 */
export function drawScanBeam(
  ctx: CanvasRenderingContext2D,
  heroX: number,
  heroY: number,
  facing: Direction,
  targetX: number,
  targetY: number,
  beamColor: string,
  accentColor: string,
  timeMs: number,
) {
  const startPx = heroX * TILE_SIZE + (facing === 'left' ? 8 : 40);
  const startPy = heroY * TILE_SIZE + 26;
  const endPx = targetX * TILE_SIZE + TILE_SIZE / 2;
  const endPy = targetY * TILE_SIZE + TILE_SIZE / 2;

  ctx.save();
  // Outer beam glow
  ctx.strokeStyle = beamColor;
  ctx.globalAlpha = 0.25 + 0.1 * Math.sin(timeMs * 0.01);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(startPx, startPy);
  ctx.lineTo(endPx, endPy);
  ctx.stroke();

  // Inner dashed rune beam
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = -(timeMs * 0.04);
  ctx.beginPath();
  ctx.moveTo(startPx, startPy);
  ctx.lineTo(endPx, endPy);
  ctx.stroke();
  ctx.setLineDash([]);

  // Target bracket corners around inspected object
  const bx = targetX * TILE_SIZE;
  const by = targetY * TILE_SIZE;
  const pad = Math.round(Math.sin(timeMs * 0.008) * 2);
  const cLen = 10;
  ctx.strokeStyle = beamColor;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.95;

  const corners = [
    [bx + 2 - pad, by + 2 - pad, 1, 1],
    [bx + TILE_SIZE - 2 + pad, by + 2 - pad, -1, 1],
    [bx + 2 - pad, by + TILE_SIZE - 2 + pad, 1, -1],
    [bx + TILE_SIZE - 2 + pad, by + TILE_SIZE - 2 + pad, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * cLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * cLen, cy);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws transient canvas VFX (gold/cyan stabilization wave, boulder smash, bolt shots, chest sparks)
 */
export function drawVfxLayer(
  ctx: CanvasRenderingContext2D,
  vfxList: CanvasVfx[],
  nowMs: number,
) {
  for (const vfx of vfxList) {
    const elapsed = nowMs - vfx.createdAt;
    if (elapsed < 0 || elapsed > vfx.durationMs) continue;
    const t = elapsed / vfx.durationMs; // 0..1
    const cx = vfx.x * TILE_SIZE + TILE_SIZE / 2;
    const cy = vfx.y * TILE_SIZE + TILE_SIZE / 2;

    ctx.save();
    if (vfx.type === 'stabilize_wave') {
      // Gold/cyan expanding pixel-stepped ring
      const radius = 12 + t * 92;
      ctx.strokeStyle = vfx.color;
      ctx.lineWidth = Math.max(2, 6 * (1 - t));
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary inner cyan pulse
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // Rising pixel sparkles
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8 + t * 1.4;
        const dist = 16 + t * 52;
        const sx = Math.round(cx + Math.cos(ang) * dist);
        const sy = Math.round(cy + Math.sin(ang) * dist - t * 14);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
        ctx.globalAlpha = 1 - t;
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
    } else if (vfx.type === 'glitch_burst') {
      ctx.globalAlpha = (1 - t) * 0.9;
      for (let i = 0; i < 10; i++) {
        const ang = i * 0.628 + t * 3;
        const r = 8 + t * 34;
        ctx.fillStyle = i % 2 === 0 ? '#f43f5e' : '#a855f7';
        ctx.fillRect(
          Math.round(cx + Math.cos(ang) * r),
          Math.round(cy + Math.sin(ang) * r),
          4,
          4,
        );
      }
    } else if (vfx.type === 'boulder_smash') {
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12;
        const dist = t * 64;
        ctx.fillStyle = i % 3 === 0 ? '#fbbf24' : '#94a3b8';
        ctx.fillRect(
          Math.round(cx + Math.cos(ang) * dist - 3),
          Math.round(cy + Math.sin(ang) * dist - 3),
          6,
          6,
        );
      }
    } else if (vfx.type === 'bolt_shot' && vfx.targetX !== undefined && vfx.targetY !== undefined) {
      const tx = vfx.targetX * TILE_SIZE + TILE_SIZE / 2;
      const ty = vfx.targetY * TILE_SIZE + TILE_SIZE / 2;
      const bx = cx + (tx - cx) * t;
      const by = cy + (ty - cy) * t;
      ctx.strokeStyle = vfx.color;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 1 - t * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(bx - 4), Math.round(by - 4), 8, 8);
    } else if (vfx.type === 'chest_spark') {
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < 8; i++) {
        const ox = Math.sin(i * 1.3 + t * 5) * 20;
        const oy = -t * 36 - (i % 3) * 6;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
        ctx.fillRect(Math.round(cx + ox - 2), Math.round(cy + oy), 4, 4);
      }
    } else if (vfx.type === 'step_dust') {
      ctx.globalAlpha = (1 - t) * 0.45;
      ctx.fillStyle = vfx.color;
      ctx.fillRect(Math.round(cx - 8 - t * 6), Math.round(cy + 14), 4, 4);
      ctx.fillRect(Math.round(cx + 4 + t * 6), Math.round(cy + 14), 4, 4);
    }
    ctx.restore();
  }
}

/**
 * Dynamic atmospheric dungeon lighting pass (torch flicker, lava glow, hero gauntlet lantern, alarm tint)
 */
const glowStampCache = new Map<string, HTMLCanvasElement>();

function getGlowStamp(
  key: string,
  baseRadius: number,
  stops: Array<[number, string]>,
): HTMLCanvasElement {
  const cached = glowStampCache.get(key);
  if (cached) return cached;

  const size = baseRadius * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const gctx = canvas.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(
      baseRadius,
      baseRadius,
      Math.max(2, Math.round(baseRadius * 0.06)),
      baseRadius,
      baseRadius,
      baseRadius,
    );
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
  }
  glowStampCache.set(key, canvas);
  return canvas;
}

/**
 * Dynamic atmospheric dungeon lighting pass using cached glow stamps (torch flicker, lava glow, hero lantern, alarm tint)
 */
export function drawDynamicLighting(
  ctx: CanvasRenderingContext2D,
  tiles: TileType[][],
  heroX: number,
  heroY: number,
  gauntletColor: string,
  portalPos: { x: number; y: number },
  alarmActive: boolean,
  timeMs: number,
) {
  ctx.save();

  // Subtle ambient darkness vignette around center
  const vignette = getGlowStamp('ambient_vignette', 280, [
    [0, 'rgba(10, 6, 20, 0.04)'],
    [1, 'rgba(8, 5, 16, 0.34)'],
  ]);
  ctx.fillStyle = 'rgba(8, 5, 16, 0.24)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const heroCenterX = heroX * TILE_SIZE + 24;
  const heroCenterY = heroY * TILE_SIZE + 24;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 0.28;
  ctx.drawImage(vignette, heroCenterX - 180, heroCenterY - 180, 360, 360);

  // Additive warm light halos for torches, lava, portal, hero gauntlet
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1;

  const torchStamp = getGlowStamp('torch_74', 74, [
    [0, 'rgba(251, 146, 60, 0.24)'],
    [0.5, 'rgba(245, 158, 11, 0.09)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const lavaStamp = getGlowStamp('lava_62', 62, [
    [0, 'rgba(239, 68, 68, 0.19)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const portalStamp = getGlowStamp('portal_62', 62, [
    [0, 'rgba(56, 189, 248, 0.24)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const heroStamp = getGlowStamp(`hero_${gauntletColor}`, 54, [
    [0, `${gauntletColor}28`],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);

  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const tile = tiles[y][x];
      const cx = x * TILE_SIZE + TILE_SIZE / 2;
      const cy = y * TILE_SIZE + TILE_SIZE / 2;

      if (tile === 'torch_wall') {
        const flicker = Math.sin(timeMs * 0.011 + x * 2.1 + y * 1.7) * 6;
        const r = 68 + flicker;
        ctx.drawImage(torchStamp, cx - r, cy - 6 - r, r * 2, r * 2);
      } else if (tile === 'lava') {
        const pulse = Math.sin(timeMs * 0.005 + y) * 5;
        const r = 56 + pulse;
        ctx.drawImage(lavaStamp, cx - r, cy - r, r * 2, r * 2);
      }
    }
  }

  // Portal glow
  const px = portalPos.x * TILE_SIZE + 24;
  const py = portalPos.y * TILE_SIZE + 24;
  const pr = 56 + Math.sin(timeMs * 0.006) * 6;
  ctx.drawImage(portalStamp, px - pr, py - pr, pr * 2, pr * 2);

  // Hero Gauntlet glow
  ctx.drawImage(heroStamp, heroCenterX - 54, heroCenterY - 54, 108, 108);

  // Level 1.3 Red Alarm pulse
  if (alarmActive) {
    const alarmAlpha = 0.04 + 0.06 * Math.abs(Math.sin(timeMs * 0.006));
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(239, 68, 68, ${alarmAlpha})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  ctx.restore();
}
