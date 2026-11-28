import { useEffect, useRef, useState } from 'react';
import { synth8bit } from '../audio/synth8bit';
import { runPythonCode } from '../engine/pyRunner';
import { TokenCodeEditor } from './TokenCodeEditor';

interface ShooterTarget {
  id: number;
  row: number;
  x: number;
  speed: number;
  dir: 1 | -1;
  alive: boolean;
}

interface ShieldPixel {
  r: number;
  c: number;
  color: string;
}

interface ShooterStudioProps {
  code: string;
  initialCode?: string;
  onChangeCode: (next: string) => void;
  onSaveProject: (code: string, shieldCount: number, targetCount: number) => void;
  onWinProduct: () => void;
}

export function ShooterStudio({
  code,
  initialCode,
  onChangeCode,
  onSaveProject,
  onWinProduct,
}: ShooterStudioProps) {
  const [targets, setTargets] = useState<ShooterTarget[]>([]);
  const [shield, setShield] = useState<ShieldPixel[]>([]);
  const [hits, setHits] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [wonSent, setWonSent] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetsRef = useRef<ShooterTarget[]>([]);
  targetsRef.current = targets;

  const compileShooter = () => {
    const spawned: ShooterTarget[] = [];
    const pixels: ShieldPixel[] = [];
    let nextId = 1;

    const run = runPythonCode(code, {
      api: {
        spawn_target: (rowArg: unknown, speedArg: unknown) => {
          const row = Math.max(0, Math.min(5, Number(rowArg) - 2));
          const speed = Math.max(0.5, Math.min(4, Number(speedArg) || 1));
          spawned.push({
            id: nextId++,
            row,
            x: 24 + (spawned.length * 40) % 240,
            speed,
            dir: spawned.length % 2 === 0 ? 1 : -1,
            alive: true,
          });
          return { kind: 'spawn' as const, args: [row, speed], lineNumber: 0 };
        },
        draw_shield: (rArg: unknown, cArg: unknown, colorArg: unknown) => {
          const r = Math.max(0, Math.min(3, Math.floor(Number(rArg))));
          const c = Math.max(0, Math.min(3, Math.floor(Number(cArg))));
          const colorStr = String(colorArg || 'gold');
          const color =
            colorStr === 'gold'
              ? '#fbbf24'
              : colorStr === 'cyan'
                ? '#38bdf8'
                : colorStr === 'emerald'
                  ? '#34d399'
                  : '#f43f5e';
          pixels.push({ r, c, color });
          return { kind: 'log' as const, args: [r, c, colorStr], lineNumber: 0 };
        },
      },
    });

    if (!run.success) {
      synth8bit.glitch();
      setErrorMsg(run.errorMessage ?? 'Проверь синтаксис Python!');
      return;
    }
    if (spawned.length < 3) {
      synth8bit.firewallFail();
      setErrorMsg(`Создано целей: ${spawned.length}. Запусти в цикле минимум 3 мишени (\`spawn_target\`)!`);
      return;
    }

    synth8bit.compileWave();
    setErrorMsg(null);
    setTargets(spawned);
    setShield(pixels);
    setHits(0);
    setWonSent(false);
    onSaveProject(code, pixels.length, spawned.length);
  };

  useEffect(() => {
    if (targets.length === 0) return;
    let raf = 0;
    const step = () => {
      const updated = targetsRef.current.map((t) => {
        if (!t.alive) return t;
        let nx = t.x + t.speed * t.dir * 1.6;
        let ndir = t.dir;
        if (nx > 296) {
          nx = 296;
          ndir = -1;
        } else if (nx < 16) {
          nx = 16;
          ndir = 1;
        }
        return { ...t, x: nx, dir: ndir };
      });
      targetsRef.current = updated;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#151326';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // Draw pixel rows
        for (let r = 0; r < 6; r++) {
          ctx.strokeStyle = '#25223d';
          ctx.strokeRect(4, r * 30 + 2, 312, 26);
        }
        for (const t of updated) {
          if (!t.alive) continue;
          const y = t.row * 30 + 6;
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(Math.round(t.x - 10), y, 20, 18);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(Math.round(t.x - 4), y + 5, 8, 8);
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [targets.length]);

  const handleShoot = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    let hitAny = false;
    const next = targetsRef.current.map((t) => {
      if (!t.alive) return t;
      const ty = t.row * 30 + 15;
      if (Math.abs(cx - t.x) <= 18 && Math.abs(cy - ty) <= 16 && !hitAny) {
        hitAny = true;
        return { ...t, alive: false };
      }
      return t;
    });
    if (hitAny) {
      synth8bit.arrowShot();
      targetsRef.current = next;
      setTargets(next);
      const nextHits = hits + 1;
      setHits(nextHits);
      if (nextHits >= 3 && !wonSent) {
        setWonSent(true);
        synth8bit.victoryFanfare();
        onWinProduct();
      }
    } else {
      synth8bit.bump();
    }
  };

  return (
    <div className="grm-shooter">
      <h3 className="grm-question">Пиксельный Тир и Щит Гильдии (2.10)</h3>
      <p className="grm-intro">Напиши цикл с `spawn_target` и `draw_shield`, запусти тир и сбей 3 мишени!</p>

      <TokenCodeEditor
        code={code}
        initialCode={initialCode}
        onChange={onChangeCode}
        tokens={[
          { id: 'sh_for', label: 'for i in range(4):', insertText: 'for i in range(4):' },
          { id: 'sh_t', label: 'spawn_target(2 + i, 2)', insertText: '    spawn_target(2 + i, 2)' },
          { id: 'sh_p', label: 'draw_shield(i, i, "cyan")', insertText: '    draw_shield(i, i, "cyan")' },
        ]}
      />

      <button type="button" className="grm-primary" onClick={compileShooter}>
        Запустить тир и щит
      </button>

      {errorMsg && (
        <div className="grm-feedback" data-mood="warning" role="status">
          <strong>Проверь код тира</strong>
          <p>{errorMsg}</p>
        </div>
      )}

      {targets.length > 0 && (
        <div className="grm-shooter-arena">
          <div className="grm-shooter-hud">
            <span>Попаданий: <strong>{hits} / 3</strong></span>
            <div className="grm-shield-preview" aria-label="Твой пиксельный щит 4×4">
              {Array.from({ length: 16 }).map((_, idx) => {
                const r = Math.floor(idx / 4);
                const c = idx % 4;
                const px = shield.find((p) => p.r === r && p.c === c);
                return <span key={idx} style={{ backgroundColor: px?.color ?? '#272238' }} />;
              })}
            </div>
          </div>
          <canvas
            ref={canvasRef}
            width={320}
            height={186}
            className="grm-shooter-canvas"
            aria-label="Поле пиксельного тира — нажимай на движущиеся мишени"
            onClick={handleShoot}
          />
        </div>
      )}
    </div>
  );
}
