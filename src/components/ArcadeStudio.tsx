import { useEffect, useRef, useState } from 'react';
import { synth8bit } from '../audio/synth8bit';
import {
  ArcadeSimState,
  createInitialArcadeState,
  stepArcadeWithPython,
  validateArcadeScript,
} from '../engine/arcadeSim';
import { TokenCodeEditor } from './TokenCodeEditor';

interface ArcadeStudioProps {
  code: string;
  initialCode?: string;
  onChangeCode: (next: string) => void;
  onSaveProject: (code: string, won: boolean, score: number) => void;
  onWinProduct: () => void;
}

export function ArcadeStudio({
  code,
  initialCode,
  onChangeCode,
  onSaveProject,
  onWinProduct,
}: ArcadeStudioProps) {
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [wonSent, setWonSent] = useState(false);
  const simRef = useRef<ArcadeSimState>(createInitialArcadeState());
  const codeRef = useRef(code);
  codeRef.current = code;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const launchArcade = () => {
    const check = validateArcadeScript(code);
    if (!check.ok) {
      synth8bit.glitch();
      setErrorMsg(check.error ?? 'Проверь движение шара x += vx и отскок!');
      setRunning(false);
      return;
    }
    synth8bit.compileWave();
    setErrorMsg(null);
    simRef.current = createInitialArcadeState();
    setScore(0);
    setWonSent(false);
    setRunning(true);
    onSaveProject(code, false, 0);
  };

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        if (running && now - last >= 33) {
          last = now;
          const res = stepArcadeWithPython(simRef.current, codeRef.current, canvas.width, canvas.height);
          if (!res.ok) {
            setRunning(false);
            setErrorMsg(res.error ?? 'Ошибка физики!');
          } else {
            simRef.current = res.next;
            if (res.next.score !== score) {
              setScore(res.next.score);
              synth8bit.chestOpen();
              if (res.next.score >= 20 && !wonSent) {
                setWonSent(true);
                onSaveProject(codeRef.current, true, res.next.score);
                onWinProduct();
              }
            }
          }
        }

        const st = simRef.current;
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Coins
        for (const coin of st.coins) {
          if (coin.collected) continue;
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(coin.x - 6, coin.y - 6, 12, 12);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(coin.x - 3, coin.y - 3, 6, 6);
        }

        // Ball
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(st.ballX - 6, st.ballY - 6, 12, 12);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(st.ballX - 3, st.ballY - 3, 5, 5);

        // Paddle
        ctx.fillStyle = '#10b981';
        ctx.fillRect(st.paddleX, canvas.height - 16, 64, 10);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, score, wonSent, onSaveProject, onWinProduct]);

  const movePaddle = (dx: number) => {
    simRef.current = {
      ...simRef.current,
      paddleX: Math.max(8, Math.min(248, simRef.current.paddleX + dx)),
    };
  };

  return (
    <div className="grm-shooter">
      <h3 className="grm-question">Своя Мини-Аркада (5.10)</h3>
      <p className="grm-intro">Напиши физический тик шара, запусти игру и собери минимум 20 очков (2 золотые монеты)!</p>

      <TokenCodeEditor
        code={code}
        initialCode={initialCode}
        onChange={onChangeCode}
        tokens={[
          { id: 'ar_m', label: 'x += vx\ny += vy', insertText: 'x += vx\ny += vy' },
          { id: 'ar_w', label: 'if x >= 312 or x <= 8:\n    vx = -vx', insertText: 'if x >= 312 or x <= 8:\n    vx = -vx' },
        ]}
      />

      <button type="button" className="grm-primary" onClick={launchArcade}>
        {running ? 'Перезапустить Аркаду' : 'Запустить Аркаду'}
      </button>

      {errorMsg && (
        <div className="grm-feedback" data-mood="warning" role="status">
          <strong>Сбой физики</strong>
          <p>{errorMsg}</p>
        </div>
      )}

      <div className="grm-shooter-arena">
        <div className="grm-shooter-hud">
          <span>Счёт Аркады: <strong>{score} / 20</strong></span>
          <div className="nav-camp-controls">
            <button type="button" className="nav-btn" onClick={() => movePaddle(-28)}>← Платформа</button>
            <button type="button" className="nav-btn" onClick={() => movePaddle(28)}>Платформа →</button>
          </div>
        </div>
        <canvas
          ref={canvasRef}
          width={320}
          height={176}
          className="grm-shooter-canvas"
          aria-label="Живая Мини-Аркада — кликай по полю для перемещения платформы"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const cx = ((e.clientX - rect.left) / rect.width) * 320;
            simRef.current = { ...simRef.current, paddleX: Math.max(8, Math.min(248, cx - 32)) };
          }}
        />
      </div>
    </div>
  );
}
