import { useEffect, useState } from 'react';
import type { PyStepSnapshot } from '../types/game';

interface ChronoTracerPanelProps {
  steps: PyStepSnapshot[];
  onHighlightLine?: (lineNumber: number | undefined) => void;
}

export function ChronoTracerPanel({ steps, onHighlightLine }: ChronoTracerPanelProps) {
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  useEffect(() => {
    setCursor(steps.length > 0 ? steps.length - 1 : 0);
    setPlaying(false);
  }, [steps]);

  useEffect(() => {
    onHighlightLine?.(steps[cursor]?.lineNumber);
  }, [cursor, steps, onHighlightLine]);

  useEffect(() => {
    if (!playing || steps.length === 0) return;
    const ms = speed === 2 ? 220 : 480;
    const id = window.setInterval(() => {
      setCursor((prev) => {
        if (prev + 1 >= steps.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed, steps.length]);

  if (steps.length === 0) return null;
  const current = steps[Math.min(cursor, steps.length - 1)];
  const entries = Object.entries(current.variables);

  return (
    <details className="grm-details grm-tracer" open>
      <summary>Хроно-трассировщик ({cursor + 1} / {steps.length} шагов)</summary>
      <div className="grm-tracer-body">
        <div className="grm-line-tools" role="group" aria-label="Управление трассировкой">
          <button
            type="button"
            disabled={cursor <= 0}
            onClick={() => {
              setPlaying(false);
              setCursor((c) => Math.max(0, c - 1));
            }}
          >
            ← Шаг
          </button>
          <button
            type="button"
            onClick={() => {
              if (!playing && cursor >= steps.length - 1) setCursor(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? 'Пауза' : 'Пуск ▶'}
          </button>
          <button
            type="button"
            disabled={cursor >= steps.length - 1}
            onClick={() => {
              setPlaying(false);
              setCursor((c) => Math.min(steps.length - 1, c + 1));
            }}
          >
            Шаг →
          </button>
          <button type="button" onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}>
            Скорость ×{speed}
          </button>
        </div>

        <pre className="grm-code" style={{ marginTop: 8 }}>
          Строка {current.lineNumber}: {current.codeLine}
        </pre>

        {entries.length > 0 && (
          <dl className="grm-tracer-vars">
            {entries.map(([name, val]) => (
              <div key={name}>
                <dt><code>{name}</code></dt>
                <dd><code>{val}</code></dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </details>
  );
}
