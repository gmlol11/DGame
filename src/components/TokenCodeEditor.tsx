import { useRef } from 'react';
import type { PythonTokenPaletteItem } from '../types/game';

interface TokenCodeEditorProps {
  code: string;
  initialCode?: string;
  tokens?: PythonTokenPaletteItem[];
  activeLine?: number;
  onChange: (next: string) => void;
}

export function TokenCodeEditor({
  code,
  initialCode,
  tokens = [],
  activeLine,
  onChange,
}: TokenCodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(code.endsWith('\n') || !code ? `${code}${snippet}\n` : `${code}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? code.length;
    const end = el.selectionEnd ?? code.length;
    const needsNewline = start > 0 && code[start - 1] !== '\n' && snippet.includes('    ');
    const insertion = `${needsNewline ? '\n' : ''}${snippet}`;
    const next = code.slice(0, start) + insertion + code.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + insertion.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const adjustIndent = (delta: 4 | -4) => {
    const el = textareaRef.current;
    const cursor = el?.selectionStart ?? code.length;
    const before = code.slice(0, cursor);
    const lineStart = before.lastIndexOf('\n') + 1;
    const lineEndIdx = code.indexOf('\n', cursor);
    const lineEnd = lineEndIdx < 0 ? code.length : lineEndIdx;
    const line = code.slice(lineStart, lineEnd);

    const updated =
      delta > 0 ? `    ${line}` : line.startsWith('    ') ? line.slice(4) : line.replace(/^ +/, '');
    onChange(code.slice(0, lineStart) + updated + code.slice(lineEnd));
  };

  const lines = code.split('\n');

  return (
    <div className="grm-py-editor">
      <div className="grm-py-box">
        <div className="grm-py-gutter" aria-hidden="true">
          {lines.map((_, i) => (
            <span key={i} data-active={activeLine === i + 1}>
              {i + 1}
            </span>
          ))}
        </div>
        <textarea
          ref={textareaRef}
          className="grm-py-textarea"
          value={code}
          rows={Math.max(5, Math.min(11, lines.length + 1))}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          aria-label="Редактор Python-кода"
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              insertSnippet('    ');
            }
          }}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>

      <div className="grm-line-tools" role="group" aria-label="Отступы и сброс кода">
        <button type="button" onClick={() => adjustIndent(4)}>Отступ +4</button>
        <button type="button" onClick={() => adjustIndent(-4)}>Убрать −4</button>
        {initialCode !== undefined && (
          <button type="button" onClick={() => onChange(initialCode)}>Сбросить код</button>
        )}
      </div>

      {tokens.length > 0 && (
        <div className="grm-token-palette" role="group" aria-label="Быстрые блоки Python">
          <small>Быстрая вставка (удобно с планшета):</small>
          <div className="grm-token-list">
            {tokens.map((tok) => (
              <button
                key={tok.id}
                type="button"
                className="grm-token-btn"
                onClick={() => insertSnippet(tok.insertText)}
              >
                <code>{tok.label}</code>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
