import { useEffect, useRef, useState } from 'react';
import { speakEnglish } from '../audio/speech';
import { synth8bit } from '../audio/synth8bit';
import { ENGLISH_RUNES } from '../data/englishRunes';
import { LEVEL_ORDER } from '../data/levels';
import { ACHIEVEMENTS, BESTIARY_CARDS, GUILD_RANKS } from '../data/meta';
import { DAILY_CONTRACTS, getTodaysContractId } from '../engine/dailyContracts';
import {
  buildQuizRunes,
  getDueRuneIds,
  getRuneMasteryLabel,
} from '../engine/englishEngine';
import type { EnglishRuneDef, SaveData } from '../types/game';
import { GameDialog } from './GameDialog';
import { PixelShard, pluralShards } from './PixelIcons';
import { TokenCodeEditor } from './TokenCodeEditor';

interface CodexModalProps {
  save: SaveData;
  mentorMode?: boolean;
  onToggleMentorMode?: () => void;
  onToggleAi?: () => void;
  onCompleteContract?: (contractId: string, rewardShards: number) => void;
  onOpenSphinx?: () => void;
  onOpenPatent?: () => void;
  onClose: () => void;
  onCompleteQuizWord: (runeId: string) => void;
  onRecordRuneSrs?: (runeId: string, correct: boolean) => void;
  onResetAllProgress: () => void;
}

function PythonCards({ save }: { save: SaveData }) {
  const unlocked = BESTIARY_CARDS.filter((card) => !card.locked && save.unlockedBestiaryIds.includes(card.id));
  const upcoming = BESTIARY_CARDS.filter((card) => !unlocked.includes(card));

  return (
    <div className="nav-stack">
      {unlocked.map((card) => (
        <details className="nav-card" key={card.id}>
          <summary className="min-h-11 content-center cursor-pointer font-semibold">{card.title}</summary>
          <div className="nav-stack pb-1">
            <p>{card.shortRule}</p>
            <pre className="nav-code"><code>{card.exampleCode}</code></pre>
            <p className="nav-muted">{card.exampleNote}</p>
          </div>
        </details>
      ))}
      {upcoming.length > 0 && (
        <details className="nav-card">
          <summary className="min-h-11 content-center cursor-pointer">Темы следующих уровней ({upcoming.length})</summary>
          <ul className="nav-list">
            {upcoming.map((card) => (
              <li key={card.id} className="py-2.5">
                <strong>{card.locked ? card.title : card.syntaxTag}</strong>
                <p className="nav-muted">{card.locked ? card.shortRule : 'Откроется по ходу кампании.'}</p>
                {card.locked && <p className="nav-muted">{card.exampleNote}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

type EnglishProps = Pick<CodexModalProps, 'save' | 'onCompleteQuizWord' | 'onRecordRuneSrs'>;

function EnglishDictionary({ save, onCompleteQuizWord, onRecordRuneSrs }: EnglishProps) {
  const words = ENGLISH_RUNES.filter((rune) => save.unlockedEnglishIds.includes(rune.id));
  const dueIds = getDueRuneIds(save.unlockedEnglishIds, save.englishSrs);
  const newWords = words.filter((rune) => !save.quizzedEnglishIds.includes(rune.id));
  const [quiz, setQuiz] = useState<EnglishRuneDef[]>([]);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string; rewardShards?: number } | null>(null);
  const [focusQuiz, setFocusQuiz] = useState(false);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const quizButtonRef = useRef<HTMLButtonElement>(null);
  const current = quiz[index];

  useEffect(() => {
    if (!focusQuiz) return;
    if (current) questionRef.current?.focus();
    else quizButtonRef.current?.focus();
  }, [current, focusQuiz]);

  function beginQuiz() {
    setQuiz(buildQuizRunes(ENGLISH_RUNES, save.unlockedEnglishIds, save.englishSrs, save.quizzedEnglishIds));
    setIndex(0);
    setFeedback(null);
    setFocusQuiz(true);
  }

  function stopQuiz() {
    setQuiz([]);
    setIndex(0);
    setFeedback(null);
  }

  function answer(option: number) {
    if (feedback?.correct || !current) return;
    if (option !== current.correctIndex) {
      synth8bit.firewallFail();
      onRecordRuneSrs?.(current.id, false);
      setFeedback({ correct: false, text: current.mnemonic });
      return;
    }

    synth8bit.firewallOk();
    const earned = !save.quizzedEnglishIds.includes(current.id);
    if (earned) onCompleteQuizWord(current.id);
    onRecordRuneSrs?.(current.id, true);
    setFeedback({
      correct: true,
      text: `Верно! «${current.word}» — «${current.translation}».`,
      rewardShards: earned ? 5 : undefined,
    });
  }

  if (!words.length) {
    return <p className="nav-question">Здесь появятся английские слова, которые ты переведёшь в игре.</p>;
  }

  if (current) {
    return (
      <section className="nav-stack" aria-label="Экзамен рун">
        <div className="nav-row">
          <span className="nav-muted">Слово {index + 1} из {quiz.length}</span>
          <button type="button" className="nav-btn" onClick={stopQuiz}>К словарю</button>
        </div>
        <div className="nav-question">
          <span>Как переводится это слово?</span>
          <h3 ref={questionRef} tabIndex={-1} className="nav-word" lang="en">{current.word}</h3>
          <p className="nav-muted">{current.transcription}</p>
          <button type="button" className="nav-btn mt-2" onClick={() => speakEnglish(current.speakText)}>Послушать</button>
        </div>
        <div className="nav-options">
          {current.options.map((option, i) => (
            <button key={option} type="button" className="nav-btn" disabled={feedback?.correct}
              onClick={() => answer(i)}>{option}</button>
          ))}
        </div>
        <p role="status" className="text-center" aria-live="polite">
          {feedback?.text}
          {feedback?.rewardShards ? (
            <>
              {' '}Награда:{' '}
              <strong className="nav-shard-inline">
                <PixelShard /> +{feedback.rewardShards} {pluralShards(feedback.rewardShards)}
              </strong>
            </>
          ) : null}
        </p>
        {feedback?.correct && (
          <div className="nav-actions">
            <button type="button" className="nav-primary" onClick={() => {
              if (index + 1 === quiz.length) stopQuiz();
              else {
                setFeedback(null);
                setIndex(index + 1);
              }
            }}>{index + 1 === quiz.length ? 'Завершить экзамен' : 'Следующее слово'}</button>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="nav-stack">
      <div className="nav-row">
        <span className="nav-muted">
          Изучено {words.length} из {ENGLISH_RUNES.length} · Закреплено {words.length - newWords.length}
          {dueIds.length > 0 ? ` · Тускнеют: ${dueIds.length}` : ''}
        </span>
        <button ref={quizButtonRef} type="button" className="nav-btn" onClick={beginQuiz}>
          {dueIds.length > 0 ? `Блиц-повтор (${dueIds.length})` : 'Экзамен рун'}
        </button>
      </div>
      {words.map((rune) => {
        const mastery = getRuneMasteryLabel(save.englishSrs[rune.id]);
        return (
          <details key={rune.id} className="nav-card">
            <summary className="min-h-11 content-center cursor-pointer">
              <strong lang="en">{rune.word}</strong> — {rune.translation}{' '}
              <span className="nav-srs-badge" data-due={mastery.due}>{mastery.label}</span>
            </summary>
            <div className="nav-stack pb-1">
              <div className="nav-row">
                <span className="nav-muted">{rune.transcription}</span>
                <button type="button" className="nav-btn" aria-label={`Послушать ${rune.word}`}
                  onClick={() => speakEnglish(rune.speakText)}>Послушать</button>
              </div>
              <p>{rune.mnemonic}</p>
              <pre className="nav-code"><code>{rune.codeExample}</code></pre>
              <p className="nav-muted">{save.quizzedEnglishIds.includes(rune.id) ? 'Закреплено в экзамене (SRS обновляется при повторении).' : 'Первый верный ответ в экзамене принесёт 5 осколков.'}</p>
            </div>
          </details>
        );
      })}
    </div>
  );
}

function MentorPanel({
  save,
  mentorMode,
  onToggleMentorMode,
  onToggleAi,
}: Pick<CodexModalProps, 'save' | 'mentorMode' | 'onToggleMentorMode' | 'onToggleAi'>) {
  const completedCount = LEVEL_ORDER.filter((id) => save.levelProgress[id]?.completed).length;
  const totalStars = LEVEL_ORDER.reduce((sum, id) => sum + (save.levelProgress[id]?.stars ?? 0), 0);
  const dueCount = getDueRuneIds(save.unlockedEnglishIds, save.englishSrs).length;
  const err = save.statsForParent;

  return (
    <div className="nav-stack">
      <div className="nav-card nav-stack">
        <strong>Сводка прогресса (Отчёт наставника)</strong>
        <p className="nav-muted">Ранг гильдии: <strong style={{ color: 'var(--nav-ivory)' }}>{save.guildRank}</strong></p>
        <p className="nav-muted">Пройдено миссий: {completedCount} из {LEVEL_ORDER.length} · Звёзд: {totalStars}</p>
        <p className="nav-muted">Слов открыто: {save.unlockedEnglishIds.length} · Пора повторить (SRS): {dueCount}</p>
        <p className="nav-muted">Создано проектов в Конструкторе: {save.creations.length}</p>
      </div>

      <div className="nav-card nav-stack">
        <strong>Профиль типичных ошибок отладки</strong>
        <ul className="nav-list">
          <li>Кавычки и имена (NameError): <strong>{err.nameError}</strong></li>
          <li>Числа и типы (ValueError / TypeError): <strong>{err.valueError + err.typeError}</strong></li>
          <li>Отступы Python (IndentationError): <strong>{err.indentError}</strong></li>
          <li>Логика и формулы (LogicError): <strong>{err.logicError}</strong></li>
          <li>Бесконечные циклы (InfiniteLoopError): <strong>{err.infiniteLoop}</strong></li>
        </ul>
      </div>

      <div className="nav-card nav-stack">
        <strong>Настройки доступа</strong>
        {onToggleMentorMode && (
          <label className="nav-check">
            <input type="checkbox" checked={Boolean(mentorMode)} onChange={onToggleMentorMode} />
            Открыть все уровни (Режим наставника)
          </label>
        )}
        {onToggleAi && (
          <label className="nav-check">
            <input type="checkbox" checked={save.aiEnabled} onChange={onToggleAi} />
            AI-помощник (серверный прокси /api/ai/*, без интернета — локальный фолбэк)
          </label>
        )}
      </div>
    </div>
  );
}

function ContractsPanel({
  save,
  onCompleteContract,
}: Pick<CodexModalProps, 'save' | 'onCompleteContract'>) {
  const todayId = getTodaysContractId();
  const [selectedId, setSelectedId] = useState<string>(todayId);
  const contract = DAILY_CONTRACTS.find((c) => c.id === selectedId) ?? DAILY_CONTRACTS[0];
  const [code, setCode] = useState<string>(contract.starterCode);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setCode(contract.starterCode);
    setFeedback(null);
  }, [contract.id, contract.starterCode]);

  const completed = save.dailyContractsCompleted.includes(contract.id);

  return (
    <div className="nav-stack">
      <div className="nav-card nav-stack">
        <strong>Контракт дня и доска заказов Гильдии</strong>
        <p className="nav-muted">Почини небольшой сломанный скрипт и получи бонусные осколки.</p>
        <div className="nav-tabs">
          {DAILY_CONTRACTS.map((item) => {
            const done = save.dailyContractsCompleted.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className="nav-btn"
                aria-pressed={item.id === contract.id}
                onClick={() => setSelectedId(item.id)}
              >
                {item.id === todayId ? '★ ' : ''}
                {item.difficulty}
                {done ? ' ✓' : ''}
              </button>
            );
          })}
        </div>
      </div>

      <div className="nav-card nav-stack">
        <div className="nav-row">
          <strong>{contract.title}</strong>
          <span className="nav-shard-inline">
            <PixelShard /> +{contract.rewardShards} {pluralShards(contract.rewardShards)}
          </span>
        </div>
        <p>{contract.brief}</p>
        <TokenCodeEditor code={code} initialCode={contract.starterCode} onChange={setCode} />
        <button
          type="button"
          className="nav-btn"
          onClick={() => {
            const res = contract.verify(code);
            setFeedback({ ok: res.ok, text: res.feedback });
            if (res.ok) {
              synth8bit.compileWave();
              onCompleteContract?.(contract.id, contract.rewardShards);
            } else {
              synth8bit.glitch();
            }
          }}
        >
          {completed ? 'Проверить ещё раз' : 'Сдать Баг-Контракт'}
        </button>
        {feedback && (
          <div className="nav-quiz-feedback" data-correct={feedback.ok} role="status">
            <strong>{feedback.ok ? (completed ? 'Контракт подтверждён!' : 'Контракт сдан!') : 'Пока не сходится'}</strong>
            <p>{feedback.text}</p>
          </div>
        )}
      </div>
    </div>
  );
}

const SECTIONS = {
  python: 'Python',
  english: 'Английский',
  contracts: 'Контракты',
  achievements: 'Достижения',
  mentor: 'Наставник',
} as const;

type Section = keyof typeof SECTIONS;

export function CodexModal({
  save,
  mentorMode,
  onToggleMentorMode,
  onToggleAi,
  onCompleteContract,
  onOpenSphinx,
  onOpenPatent,
  onClose,
  onCompleteQuizWord,
  onRecordRuneSrs,
  onResetAllProgress,
}: CodexModalProps) {
  const [section, setSection] = useState<Section>('python');
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <GameDialog title="Кодекс" onClose={onClose}>
      <div className="nav-stack">
        <div className="nav-tabs" role="group" aria-label="Разделы Кодекса">
          {(Object.keys(SECTIONS) as Section[]).map((key) => (
            <button key={key} type="button" className="nav-btn" aria-pressed={key === section}
              onClick={() => {
                setSection(key);
                setConfirmReset(false);
              }}>{SECTIONS[key]}</button>
          ))}
        </div>
        {section === 'python' && <PythonCards save={save} />}
        <div hidden={section !== 'english'}>
          <EnglishDictionary
            save={save}
            onCompleteQuizWord={onCompleteQuizWord}
            onRecordRuneSrs={onRecordRuneSrs}
          />
        </div>
        {section === 'contracts' && (
          <ContractsPanel save={save} onCompleteContract={onCompleteContract} />
        )}
        {section === 'achievements' && (
          <div className="nav-stack">
            <div className="nav-card nav-stack">
              <strong>Текущий ранг гильдии: {save.guildRank}</strong>
              <p className="nav-muted">
                Ступени:{' '}
                {GUILD_RANKS.map((r) => `${r.title} (${r.minStars}★)`).join(' → ')}
              </p>
              <div className="nav-actions">
                {onOpenPatent && (
                  <button type="button" className="nav-btn" onClick={onOpenPatent}>
                    Открыть Патент Архимага
                  </button>
                )}
                {onOpenSphinx && (
                  <button type="button" className="nav-btn" onClick={onOpenSphinx}>
                    Таверна Сфинкса и Разлом
                  </button>
                )}
              </div>
            </div>
            <p className="nav-muted">Открыто {save.unlockedAchievements.length} из {ACHIEVEMENTS.length}</p>
            <ul className="nav-list">
              {ACHIEVEMENTS.map((achievement) => (
                <li key={achievement.id} className="nav-card">
                  <strong>{achievement.title}</strong>
                  <p className="nav-muted">{achievement.desc}</p>
                  <small>
                    {save.unlockedAchievements.includes(achievement.id) ? 'Получено: ' : 'Награда: '}
                    <span className="nav-shard-inline">
                      <PixelShard /> +{achievement.rewardShards} {pluralShards(achievement.rewardShards)}
                    </span>
                  </small>
                </li>
              ))}
            </ul>
            {confirmReset ? (
              <div className="nav-card nav-stack">
                <p role="alert">Удалить с этого устройства пройденные уровни, слова, покупки и все награды?</p>
                <div className="nav-actions">
                  <button type="button" className="nav-btn" onClick={() => setConfirmReset(false)}>Отмена</button>
                  <button type="button" className="nav-btn" onClick={onResetAllProgress}>Удалить прогресс</button>
                </div>
              </div>
            ) : (
              <div className="nav-actions">
                <button type="button" className="nav-btn" onClick={() => setConfirmReset(true)}>Сбросить прогресс</button>
              </div>
            )}
          </div>
        )}
        {section === 'mentor' && (
          <MentorPanel
            save={save}
            mentorMode={mentorMode}
            onToggleMentorMode={onToggleMentorMode}
            onToggleAi={onToggleAi}
          />
        )}
      </div>
    </GameDialog>
  );
}
