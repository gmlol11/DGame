import { runPythonCode } from './pyRunner';

export interface ArcadeSimState {
  ballX: number;
  ballY: number;
  vx: number;
  vy: number;
  paddleX: number;
  coins: Array<{ x: number; y: number; collected: boolean }>;
  score: number;
  lives: number;
  bounces: number;
}

export function createInitialArcadeState(): ArcadeSimState {
  return {
    ballX: 160,
    ballY: 70,
    vx: 3,
    vy: 2,
    paddleX: 130,
    coins: [
      { x: 90, y: 40, collected: false },
      { x: 160, y: 36, collected: false },
      { x: 230, y: 44, collected: false },
      { x: 130, y: 95, collected: false },
    ],
    score: 0,
    lives: 3,
    bounces: 0,
  };
}

export function stepArcadeWithPython(
  state: ArcadeSimState,
  code: string,
  width = 320,
  height = 176,
): { next: ArcadeSimState; ok: boolean; error?: string } {
  const res = runPythonCode(code, {
    maxSteps: 120,
    initialVars: {
      x: state.ballX,
      y: state.ballY,
      vx: state.vx,
      vy: state.vy,
      width,
      height,
      score: state.score,
    },
  });

  if (!res.success) {
    return { next: state, ok: false, error: res.errorMessage ?? 'Ошибка в on_tick!' };
  }

  let nx = Number(res.finalVariables['x']);
  let ny = Number(res.finalVariables['y']);
  let nvx = Number(res.finalVariables['vx']);
  let nvy = Number(res.finalVariables['vy']);
  if (!Number.isFinite(nx)) nx = state.ballX;
  if (!Number.isFinite(ny)) ny = state.ballY;
  if (!Number.isFinite(nvx)) nvx = state.vx;
  if (!Number.isFinite(nvy)) nvy = state.vy;

  let bounces = state.bounces;
  if (nx <= 6 || nx >= width - 6) bounces += 1;
  if (ny <= 6 || ny >= height - 16) bounces += 1;

  // Paddle bounce helper so student sees interactive arcade play
  if (ny >= height - 22 && nx >= state.paddleX - 8 && nx <= state.paddleX + 68 && nvy > 0) {
    nvy = -Math.abs(nvy);
    ny = height - 23;
    bounces += 1;
  }

  let gained = 0;
  const coins = state.coins.map((c) => {
    if (!c.collected && Math.hypot(nx - c.x, ny - c.y) <= 18) {
      gained += 10;
      return { ...c, collected: true };
    }
    return c;
  });

  return {
    ok: true,
    next: {
      ...state,
      ballX: Math.max(4, Math.min(width - 4, nx)),
      ballY: Math.max(4, Math.min(height - 4, ny)),
      vx: nvx,
      vy: nvy,
      coins,
      score: state.score + gained,
      bounces,
    },
  };
}

export function validateArcadeScript(code: string): { ok: boolean; error?: string; bounces: number; movedDistance: number } {
  let sim = createInitialArcadeState();
  const startX = sim.ballX;
  for (let i = 0; i < 45; i += 1) {
    const step = stepArcadeWithPython(sim, code);
    if (!step.ok) {
      return { ok: false, error: step.error, bounces: 0, movedDistance: 0 };
    }
    sim = step.next;
  }
  const movedDistance = Math.abs(sim.ballX - startX);
  const ok = movedDistance >= 10 && sim.bounces >= 1;
  return {
    ok,
    bounces: sim.bounces,
    movedDistance,
    error: ok
      ? undefined
      : 'Шар должен двигаться (`x += vx`, `y += vy`) и отскакивать от стен (`if x >= 310 or x <= 10: vx = -vx`)!',
  };
}
