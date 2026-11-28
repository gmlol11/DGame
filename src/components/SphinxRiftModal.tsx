import { useState } from 'react';
import { synth8bit } from '../audio/synth8bit';
import { generateRiftRoom, requestSphinxDialog } from '../engine/aiClient';
import type { CustomMazeConfig, SaveData } from '../types/game';
import { GameDialog } from './GameDialog';

interface SphinxRiftModalProps {
  save: SaveData;
  onPlayGeneratedRoom: (cfg: CustomMazeConfig) => void;
  onClose: () => void;
}

export function SphinxRiftModal({ save, onPlayGeneratedRoom, onClose }: SphinxRiftModalProps) {
  const [tab, setTab] = useState<'sphinx' | 'rift'>('sphinx');
  const [inputWord, setInputWord] = useState('');
  const [sphinxReply, setSphinxReply] = useState<string>('Сфинкс ждёт любого изученного английского слова!');
  const [theme, setTheme] = useState('Лабиринт Времени');
  const [seed, setSeed] = useState(1);
  const [generated, setGenerated] = useState<CustomMazeConfig | null>(null);
  const [busy, setBusy] = useState(false);

  const sendToSphinx = async () => {
    setBusy(true);
    const res = await requestSphinxDialog(save.aiEnabled, save.unlockedEnglishIds, inputWord || 'hello');
    setBusy(false);
    setSphinxReply(`${res.reply} [${res.source === 'gemini' ? 'Gemini AI' : 'Локальный режим'}]`);
    synth8bit.runeClick();
  };

  const makeRift = async () => {
    setBusy(true);
    const res = await generateRiftRoom(save.aiEnabled, theme, seed);
    setBusy(false);
    setSeed((s) => s + 1);
    setGenerated(res.config);
    synth8bit.compileWave();
  };

  return (
    <GameDialog
      title="Таверна Сфинкса и Разлом"
      subtitle={save.aiEnabled ? 'AI-слой активен (с локальным фолбэком)' : 'Автономный локальный режим'}
      onClose={onClose}
    >
      <div className="nav-stack">
        <div className="nav-tabs">
          <button type="button" className="nav-btn" aria-pressed={tab === 'sphinx'} onClick={() => setTab('sphinx')}>
            Таверна Сфинкса
          </button>
          <button type="button" className="nav-btn" aria-pressed={tab === 'rift'} onClick={() => setTab('rift')}>
            Бесконечный Разлом
          </button>
        </div>

        {tab === 'sphinx' ? (
          <div className="nav-card nav-stack">
            <strong>Диалог на изученных словах ({save.unlockedEnglishIds.length} слов)</strong>
            <p>{sphinxReply}</p>
            <input
              type="text"
              value={inputWord}
              placeholder="Напиши английскую руну (например, push, for, shield)"
              onChange={(e) => setInputWord(e.target.value)}
            />
            <button type="button" className="nav-btn" disabled={busy} onClick={sendToSphinx}>
              {busy ? 'Сфинкс думает...' : 'Ответить Сфинксу'}
            </button>
          </div>
        ) : (
          <div className="nav-card nav-stack">
            <strong>Генератор проходных комнат (BFS-проверка)</strong>
            <input
              type="text"
              value={theme}
              maxLength={40}
              onChange={(e) => setTheme(e.target.value)}
            />
            <button type="button" className="nav-btn" disabled={busy} onClick={makeRift}>
              {busy ? 'Создаём комнату...' : 'Сгенерировать комнату Разлома'}
            </button>
            {generated && (
              <div className="nav-stack">
                <p className="nav-muted">Сгенерировано: <strong>{generated.title}</strong> (путь подтверждён BFS)</p>
                <button
                  type="button"
                  className="nav-btn"
                  onClick={() => {
                    onPlayGeneratedRoom(generated);
                    onClose();
                  }}
                >
                  Играть в эту комнату
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </GameDialog>
  );
}
