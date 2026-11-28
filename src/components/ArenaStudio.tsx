import { useEffect, useRef, useState } from 'react';
import { synth8bit } from '../audio/synth8bit';
import { ArenaRoundFrame, simulateGolemArena } from '../engine/arenaSim';
import { TokenCodeEditor } from './TokenCodeEditor';

interface ArenaStudioProps {
  code: string;
  initialCode?: string;
  onChangeCode: (next: string) => void;
  onSaveProject: (code: string, won: boolean, roundsCount: number) => void;
  onWinProduct: () => void;
}

export function ArenaStudio({
  code,
  initialCode,
  onChangeCode,
  onSaveProject,
  onWinProduct,
}: ArenaStudioProps) {
  const [frames, setFrames] = useState<ArenaRoundFrame[]>([]);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [summary, setSummary] = useState<{ won: boolean; text: string } | null>(null);
  const [wonSent, setWonSent] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const runDuel = () => {
    const res = simulateGolemArena(code);
    onSaveProject(code, res.won, res.frames.length);
    setFrames(res.frames);
    setCursor(0);
    setPlaying(res.frames.length > 0);
    setSummary({ won: res.won, text: res.reason });
    if (res.won) {
      synth8bit.compileWave();
      if (!wonSent) {
        setWonSent(true);
      }
    } else {
      synth8bit.glitch();
    }
  };

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    const t = window.setInterval(() => {
      setCursor((prev) => {
        if (prev + 1 >= frames.length) {
          setPlaying(false);
          if (summary?.won) {
            onWinProduct();
          }
          return prev;
        }
        return prev + 1;
      });
    }, 520);
    return () => window.clearInterval(t);
  }, [playing, frames.length, summary, onWinProduct]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const frame = frames[Math.min(cursor, frames.length - 1)] ?? {
      round: 0,
      heroX: 1,
      enemyX: 5,
      heroHp: 40,
      enemyHp: 45,
      mana: 4,
      heroAction: 'idle',
      enemyAction: 'guard',
      log: 'Запусти бой, чтобы увидеть работу своего ИИ Голема!',
    };

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#18142a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 7 arena cells
    for (let x = 0; x < 7; x += 1) {
      ctx.fillStyle = x % 2 === 0 ? '#272042' : '#2e274e';
      ctx.fillRect(18 + x * 42, 92, 38, 44);
    }

    // Player Golem
    const hx = 22 + frame.heroX * 42;
    ctx.fillStyle = frame.heroAction === 'defend' ? '#38bdf8' : '#1e293b';
    ctx.fillRect(hx - 2, 46, 34, 48);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(hx + 2, 52, 26, 38);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(hx + 16, 60, 6, 4);

    // Enemy Golem
    const ex = 22 + frame.enemyX * 42;
    ctx.fillStyle = frame.enemyAction === 'charge' ? '#fbbf24' : '#3b0764';
    ctx.fillRect(ex - 2, 44, 36, 50);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(ex + 2, 48, 28, 42);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex + 6, 58, 6, 4);

    // HP bars
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(14, 12, 120, 12);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(16, 14, Math.max(0, Math.round((frame.heroHp / 40) * 116)), 8);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(186, 12, 120, 12);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(188, 14, Math.max(0, Math.round((frame.enemyHp / 45) * 116)), 8);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`Твой HP:${frame.heroHp} MP:${frame.mana}`, 14, 36);
    ctx.fillText(`Страж HP:${frame.enemyHp}`, 196, 36);
  }, [frames, cursor]);

  const currentFrame = frames[Math.min(cursor, frames.length - 1)];

  return (
    <div className="grm-shooter">
      <h3 className="grm-question">Арена Боевых Големов (3.10)</h3>
      <p className="grm-intro">Запрограммируй тактику Голема через `if / elif / else` и побеждай в пошаговой дуэли!</p>

      <TokenCodeEditor
        code={code}
        initialCode={initialCode}
        onChange={onChangeCode}
        tokens={[
          { id: 'ar_def', label: 'if enemy_charge and dist <= 1:\n    defend()', insertText: 'if enemy_charge and dist <= 1:\n    defend()' },
          { id: 'ar_heal', label: 'elif hp < 20 and mana >= 2:\n    heal()', insertText: 'elif hp < 20 and mana >= 2:\n    heal()' },
          { id: 'ar_dash', label: 'elif dist > 1:\n    dash()', insertText: 'elif dist > 1:\n    dash()' },
          { id: 'ar_hvy', label: 'heavy_strike()', insertText: '    heavy_strike()' },
        ]}
      />

      <button type="button" className="grm-primary" onClick={runDuel}>
        В бой на Арену!
      </button>

      <div className="grm-shooter-arena">
        <canvas
          ref={canvasRef}
          width={320}
          height={150}
          className="grm-shooter-canvas"
          aria-label="Арена дуэли боевых големов"
        />
        {frames.length > 0 && (
          <div className="grm-line-tools" role="group" aria-label="Воспроизведение дуэли">
            <button type="button" onClick={() => { setPlaying(false); setCursor((c) => Math.max(0, c - 1)); }}>‹ Раунд</button>
            <button type="button" onClick={() => setPlaying((p) => !p)}>{playing ? 'Пауза' : 'Пуск'}</button>
            <button type="button" onClick={() => { setPlaying(false); setCursor((c) => Math.min(frames.length - 1, c + 1)); }}>Раунд ›</button>
          </div>
        )}
        {currentFrame && <p className="grm-note">{currentFrame.log}</p>}
      </div>

      {summary && (
        <div className="grm-feedback" data-mood={summary.won ? 'happy' : 'warning'} role="status">
          <strong>{summary.won ? 'Победа на Арене!' : 'Дуэль проиграна'}</strong>
          <p>{summary.text}</p>
        </div>
      )}
    </div>
  );
}
