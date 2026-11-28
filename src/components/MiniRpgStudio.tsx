import { useState } from 'react';
import { synth8bit } from '../audio/synth8bit';
import { createDefaultMiniRpg, MiniRpgConfig, validateMiniRpgWorld } from '../engine/rpgCreator';
import { TokenCodeEditor } from './TokenCodeEditor';

interface MiniRpgStudioProps {
  onSaveProject: (config: MiniRpgConfig, validated: boolean) => void;
  onWinProduct: () => void;
  onOpenPatent: () => void;
}

export function MiniRpgStudio({ onSaveProject, onWinProduct, onOpenPatent }: MiniRpgStudioProps) {
  const [config, setConfig] = useState<MiniRpgConfig>(() => createDefaultMiniRpg());
  const [activeRoomIdx, setActiveRoomIdx] = useState<0 | 1 | 2>(0);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [wonSent, setWonSent] = useState(false);

  const room = config.rooms[activeRoomIdx];

  const updateRoom = (patch: Partial<MiniRpgConfig['rooms'][number]>) => {
    setConfig((prev) => {
      const nextRooms = [...prev.rooms] as MiniRpgConfig['rooms'];
      nextRooms[activeRoomIdx] = { ...nextRooms[activeRoomIdx], ...patch };
      return { ...prev, rooms: nextRooms };
    });
  };

  const toggleWallTile = (x: number, y: number) => {
    if (x <= 0 || x >= 11 || y <= 0 || y >= 9) return;
    if ((x === room.heroStart.x && y === room.heroStart.y) || (x === room.doorPos.x && y === room.doorPos.y)) return;
    const rows = room.rows.map((r) => r.split(''));
    rows[y][x] = rows[y][x] === '#' ? '.' : '#';
    updateRoom({ rows: rows.map((r) => r.join('')) });
    synth8bit.runeClick();
  };

  const verifyAndPublish = () => {
    const check = validateMiniRpgWorld(config);
    onSaveProject(config, check.ok);
    if (!check.ok) {
      synth8bit.glitch();
      setStatus({ ok: false, text: check.errors.join(' ') });
      return;
    }
    synth8bit.compileWave();
    setStatus({
      ok: true,
      text: `Все 3 комнаты игры «${config.gameTitle}» прошли BFS-проверку и тесты Python-реплик! Теперь открой Патент Архимага.`,
    });
    if (!wonSent) {
      setWonSent(true);
      onWinProduct();
    }
  };

  return (
    <div className="grm-shooter">
      <h3 className="grm-question">Моя Мини-RPG: 3 Комнаты (6.10)</h3>
      <p className="grm-intro">Настрой 3 связанных комнаты, реплики персонажей на Python и получи Королевский Патент!</p>

      <label className="grm-creator-title">
        <span>Название игры</span>
        <input
          type="text"
          value={config.gameTitle}
          maxLength={40}
          onChange={(e) => setConfig((c) => ({ ...c, gameTitle: e.target.value }))}
        />
      </label>

      <div className="grm-objects" role="group" aria-label="Комнаты RPG">
        {config.rooms.map((rm, idx) => (
          <button
            key={rm.id}
            type="button"
            aria-pressed={activeRoomIdx === idx}
            onClick={() => setActiveRoomIdx(idx as 0 | 1 | 2)}
          >
            {rm.title}
          </button>
        ))}
      </div>

      <label className="grm-creator-title">
        <span>Персонаж комнаты: {room.npcName}</span>
        <input
          type="text"
          value={room.npcName}
          maxLength={32}
          onChange={(e) => updateRoom({ npcName: e.target.value })}
        />
      </label>

      <canvas
        width={240}
        height={200}
        className="grm-minimap-canvas"
        aria-label={`Схема комнаты ${room.title}. Нажми на клетку, чтобы поставить или убрать стену.`}
        ref={(canvas) => {
          if (!canvas) return;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          for (let y = 0; y < 10; y += 1) {
            for (let x = 0; x < 12; x += 1) {
              const ch = room.rows[y]?.[x] ?? '#';
              ctx.fillStyle =
                x === room.heroStart.x && y === room.heroStart.y
                  ? '#10b981'
                  : x === room.doorPos.x && y === room.doorPos.y
                    ? '#38bdf8'
                    : x === room.npcPos.x && y === room.npcPos.y
                      ? '#fbbf24'
                      : ch === '#'
                        ? '#3e3656'
                        : '#e6dcc8';
              ctx.fillRect(x * 20, y * 20, 19, 19);
            }
          }
        }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const tx = Math.floor((((e.clientX - rect.left) / rect.width) * 240) / 20);
          const ty = Math.floor((((e.clientY - rect.top) / rect.height) * 200) / 20);
          toggleWallTile(tx, ty);
        }}
      />

      <TokenCodeEditor
        code={room.questCode}
        onChange={(next) => updateRoom({ questCode: next })}
      />

      <div className="grm-creator-actions">
        <button type="button" className="grm-primary" onClick={verifyAndPublish}>
          Проверить 3 комнаты и выпустить RPG
        </button>
        <button type="button" className="grm-link" onClick={onOpenPatent}>
          Открыть Королевский Патент Архимага
        </button>
      </div>

      {status && (
        <div className="grm-feedback" data-mood={status.ok ? 'happy' : 'warning'} role="status">
          <strong>{status.ok ? 'Мини-RPG собрана!' : 'Нужна поправка'}</strong>
          <p>{status.text}</p>
        </div>
      )}
    </div>
  );
}
