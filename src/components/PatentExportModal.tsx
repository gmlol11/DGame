import { useEffect, useRef, useState } from 'react';
import { LEVEL_ORDER } from '../data/levels';
import type { SaveData } from '../types/game';
import { GameDialog } from './GameDialog';

interface PatentExportModalProps {
  save: SaveData;
  onClose: () => void;
}

export function PatentExportModal({ save, onClose }: PatentExportModalProps) {
  const [studentName, setStudentName] = useState('Архимаг Дебага');
  const [downloadHref, setDownloadHref] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const completedCount = LEVEL_ORDER.filter((id) => save.levelProgress[id]?.completed).length;
  const totalStars = Object.values(save.levelProgress).reduce((sum, e) => sum + (e?.stars ?? 0), 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.fillStyle = '#191429';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px serif';
    ctx.fillText('КОРОЛЕВСКИЙ ПАТЕНТ АРХИМАГА КОДА', canvas.width / 2, 50);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(studentName.trim() || 'Юный Архимаг', canvas.width / 2, 92);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px monospace';
    ctx.fillText(`Звание: ${save.guildRank}`, canvas.width / 2, 126);
    ctx.fillText(
      `Миссий: ${completedCount}/${LEVEL_ORDER.length} · Звёзд: ${totalStars} ★ · Слов: ${save.unlockedEnglishIds.length}`,
      canvas.width / 2,
      152,
    );
    ctx.fillText(
      `Проектов создано: ${save.creations.length} · Экзаменов сдано: ${Object.values(save.chapterExams).filter(Boolean).length}`,
      canvas.width / 2,
      176,
    );

    // Golden wax seal pixel crest
    ctx.fillStyle = '#b45309';
    ctx.fillRect(canvas.width / 2 - 22, 198, 44, 44);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(canvas.width / 2 - 16, 204, 32, 32);
    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('PY', canvas.width / 2, 225);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.fillText('Гильдия Дебагперчатки · Автономный диплом выпускника', canvas.width / 2, 268);

    try {
      setDownloadHref(canvas.toDataURL('image/png'));
    } catch {
      setDownloadHref(null);
    }
  }, [studentName, save, completedCount, totalStars]);

  return (
    <GameDialog
      title="Королевский Патент Архимага"
      subtitle="Выпускной диплом курса «Дебагперчатка: Python & English»"
      onClose={onClose}
    >
      <div className="nav-stack">
        <label className="grm-creator-title">
          <span>Имя на дипломе</span>
          <input
            type="text"
            value={studentName}
            maxLength={36}
            onChange={(e) => setStudentName(e.target.value)}
          />
        </label>

        <canvas
          ref={canvasRef}
          width={520}
          height={290}
          className="nav-camp-canvas"
          aria-label="Изображение Королевского Патента Архимага"
        />

        <div className="nav-actions">
          {downloadHref && (
            <a className="nav-btn" href={downloadHref} download="debug-gauntlet-patent.png">
              Скачать Патент PNG
            </a>
          )}
          <button type="button" className="nav-btn" onClick={() => window.print()}>
            Распечатать
          </button>
        </div>
      </div>
    </GameDialog>
  );
}
