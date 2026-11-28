import React, { useEffect, useRef, useState } from 'react';
import { speakEnglish } from '../audio/speech';
import { ENGLISH_RUNE_MAP } from '../data/englishRunes';
import { describeSlotLiveState, SYNTAX_LEGEND } from '../engine/explain';
import {
  CustomCreationV1, CustomMazeConfig, EnglishRuneDef, InspectableObject,
  LevelDef, ParsonsActiveItem, ParsonsBlock, RavenMessage, RuntimeWorldState,
  ShopItem, SlotDefinition,
} from '../types/game';
import { AlchemyStudio } from './AlchemyStudio';
import { ArcadeStudio } from './ArcadeStudio';
import { ArenaStudio } from './ArenaStudio';
import { ChronoTracerPanel } from './ChronoTracerPanel';
import { CreatorBrush, CreatorStudio } from './CreatorStudio';
import { MiniRpgStudio } from './MiniRpgStudio';
import { LessonText, RavenFamiliar } from './RavenFamiliar';
import { ShooterStudio } from './ShooterStudio';
import { TokenCodeEditor } from './TokenCodeEditor';
import './grimoire.css';

export interface CreatorStudioBridge {
  config: CustomMazeConfig;
  brush: CreatorBrush;
  playActive: boolean;
  creations: CustomCreationV1[];
  onChangeBrush: (brush: CreatorBrush) => void;
  onChangeConfig: (next: CustomMazeConfig) => void;
  onSaveCreation: (config: CustomMazeConfig, validated: boolean) => void;
  onTogglePlay: (play: boolean) => void;
}

export interface ShooterStudioBridge {
  onSaveProject: (code: string, shieldCount: number, targetCount: number) => void;
  onWinProduct: () => void;
}

export interface ArenaStudioBridge {
  onSaveProject: (code: string, won: boolean, roundsCount: number) => void;
  onWinProduct: () => void;
}

export interface AlchemyStudioBridge {
  onSaveProject: (code: string, won: boolean, gold: number) => void;
  onWinProduct: () => void;
}

export interface ArcadeStudioBridge {
  onSaveProject: (code: string, won: boolean, score: number) => void;
  onWinProduct: () => void;
}

export interface RpgStudioBridge {
  onSaveProject: (config: import('../engine/rpgCreator').MiniRpgConfig, validated: boolean) => void;
  onWinProduct: () => void;
  onOpenPatent: () => void;
}

interface GrimoirePanelProps {
  level: LevelDef;
  world: RuntimeWorldState;
  selectedObjectId: string | null;
  draftSlots: Record<string, string>;
  draftParsons: ParsonsActiveItem[];
  unlockedEnglishIds: string[];
  ravenMessage: RavenMessage;
  familiarSkin: ShopItem;
  gauntletSkin: ShopItem;
  hintIndex: number;
  creatorBridge?: CreatorStudioBridge;
  shooterBridge?: ShooterStudioBridge;
  arenaBridge?: ArenaStudioBridge;
  alchemyBridge?: AlchemyStudioBridge;
  arcadeBridge?: ArcadeStudioBridge;
  rpgBridge?: RpgStudioBridge;
  onSelectObject: (objectId: string) => void;
  onUnlockEnglishRune: (rune: EnglishRuneDef, firstTry: boolean) => void;
  onEnglishMistake: (rune: EnglishRuneDef) => void;
  onAnswerFirewall: (objectId: string, optionId: string) => void;
  onUpdateSlot: (key: string, value: string) => void;
  onUpdateParsons: (next: ParsonsActiveItem[]) => void;
  onScan: () => void;
  onCompile: () => boolean | void;
  onReset: () => void;
  onRequestHint: () => void;
  onReturnToMap?: () => void;
}

function VariableInput({ slot, value, onChange, level, object }: {
  slot: SlotDefinition;
  value: string;
  onChange: (next: string) => void;
  level: LevelDef;
  object: InspectableObject;
}) {
  const live = describeSlotLiveState(level.id, object.id, slot.key, value);
  const inputId = `grimoire-${object.id}-${slot.key}`;
  const noteId = inputId + '-note';

  function increment(direction: number) {
    const current = Number.parseInt(value, 10) || 0;
    const largeStep = direction > 0 ? current >= 100 : current > 100;
    const step = slot.key === 'weight' ? (largeStep ? 100 : 10) : slot.step ?? 1;
    const next = Math.max(slot.min ?? -Infinity, Math.min(slot.max ?? Infinity, current + step * direction));
    onChange(String(next));
  }

  function toggleQuotes() {
    const trimmed = value.trim();
    const quoted = trimmed.length >= 2 && ['"', "'"].includes(trimmed[0]) && trimmed.endsWith(trimmed[0]);
    onChange(quoted ? trimmed.slice(1, -1) : '"' + trimmed + '"');
  }

  return (
    <fieldset className="grm-variable">
      <legend>{slot.ruMeaning || slot.label}</legend>
      <div className="grm-code-row">
        <span className="grm-var-name">{slot.key} <span>=</span></span>
        {slot.type === 'bool' ? (
          <div className="grm-switch" role="group" aria-label={slot.key} aria-describedby={noteId}>
            {['True', 'False'].map((literal) => (
              <button type="button" key={literal} aria-pressed={value === literal} onClick={() => onChange(literal)}>
                {literal}
              </button>
            ))}
          </div>
        ) : (
          <div className={slot.type === 'int' ? 'grm-number' : 'grm-string'}>
            {slot.type === 'int' && (
              <button type="button" aria-label={`Уменьшить ${slot.key}`} onClick={() => increment(-1)}>−</button>
            )}
            <input
              id={inputId}
              aria-label={`${slot.key} — ${slot.ruMeaning}`}
              aria-describedby={noteId}
              aria-invalid={live.tone === 'bad'}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="none"
              inputMode={slot.type === 'int' ? 'numeric' : 'text'}
              value={value}
              placeholder={slot.placeholder}
              onChange={(event) => onChange(event.target.value)}
            />
            {slot.type === 'int' ? (
              <button type="button" aria-label={`Увеличить ${slot.key}`} onClick={() => increment(1)}>+</button>
            ) : (
              <button type="button" aria-label={`Добавить или убрать кавычки у ${slot.key}`} onClick={toggleQuotes}>"…"</button>
            )}
          </div>
        )}
      </div>
      <p id={noteId} className="grm-note" data-tone={live.tone}>{live.text}</p>
    </fieldset>
  );
}

function ParsonsEditor({ pool, lines, onChange }: {
  pool: ParsonsBlock[];
  lines: ParsonsActiveItem[];
  onChange: (next: ParsonsActiveItem[]) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = lines.findIndex((line) => line.blockId === selectedId);
  const current = selected >= 0 ? selected : lines.length - 1;
  const selectedBlock = pool.find((block) => block.id === lines[current]?.blockId);
  const available = pool.filter((block) => !lines.some((line) => line.blockId === block.id));

  function add(blockId: string, index = lines.length) {
    if (!available.some((block) => block.id === blockId)) return;
    const next = [...lines];
    next.splice(index, 0, { blockId, indent: 0 });
    onChange(next);
    setSelectedId(blockId);
  }

  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= lines.length || from === to) return;
    const next = [...lines];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
    setSelectedId(item.blockId);
  }

  function drop(event: React.DragEvent, index = lines.length) {
    event.preventDefault();
    event.stopPropagation();
    const blockId = event.dataTransfer.getData('application/x-grimoire-line');
    if (!blockId) return;
    const from = lines.findIndex((line) => line.blockId === blockId);
    if (from < 0) add(blockId, index);
    else move(from, Math.min(index, lines.length - 1));
  }

  return (
    <div className="grm-parsons">
      <div className="grm-script" onDragOver={(event) => event.preventDefault()} onDrop={(event) => drop(event)}>
        <div className="grm-script-head">
          <h4>Твоя программа</h4>
          {lines.length > 0 && <button className="grm-link" type="button" onClick={() => onChange([])}>Очистить</button>}
        </div>
        {lines.length === 0 ? (
          <p className="grm-empty">Нажми на первую команду из списка ниже.</p>
        ) : (
          <>
            <ol className="grm-lines" aria-label="Строки программы">
              {lines.map((line, index) => {
                const block = pool.find((item) => item.id === line.blockId);
                if (!block) return null;
                return (
                  <li key={line.blockId}>
                    <button
                      type="button" draggable aria-pressed={index === current}
                      aria-label={`Строка ${index + 1}: ${block.code}${line.indent ? ', отступ 4 пробела' : ''}`}
                      onDragStart={(event) => event.dataTransfer.setData('application/x-grimoire-line', line.blockId)}
                      onDrop={(event) => drop(event, index)}
                      onClick={() => setSelectedId(line.blockId)}
                    >
                      <span aria-hidden="true">{index + 1}</span>
                      <code>{'    '.repeat(line.indent)}{block.code}</code>
                    </button>
                  </li>
                );
              })}
            </ol>
            {selectedBlock && <p className="grm-line-note">Строка {current + 1} · {selectedBlock.ruHint}</p>}
            <div className="grm-line-tools" role="group" aria-label={`Действия со строкой ${current + 1}`}>
              <button type="button" disabled={current <= 0} onClick={() => move(current, current - 1)}>↑ Выше</button>
              <button type="button" disabled={current >= lines.length - 1} onClick={() => move(current, current + 1)}>↓ Ниже</button>
              <button
                type="button" aria-pressed={Boolean(lines[current]?.indent)} title="Отступ в четыре пробела"
                onClick={() => onChange(lines.map((line, i) => i === current ? { ...line, indent: line.indent ? 0 : 1 } : line))}
              >Отступ</button>
              <button type="button" onClick={() => {
                const next = lines.filter((_, i) => i !== current);
                onChange(next);
                setSelectedId(next[Math.min(current, next.length - 1)]?.blockId ?? null);
              }}>Убрать</button>
            </div>
          </>
        )}
      </div>
      {available.length > 0 && (
        <div className="grm-bank" aria-label="Команды для добавления">
          <h4>Добавить команду</h4>
          {available.map((block) => (
            <button
              type="button" key={block.id} draggable
              onDragStart={(event) => event.dataTransfer.setData('application/x-grimoire-line', block.id)}
              onClick={() => add(block.id)}
            >
              <code>{block.code}</code><small>{block.ruHint}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const GrimoirePanel: React.FC<GrimoirePanelProps> = ({
  level, world, selectedObjectId, draftSlots, draftParsons, unlockedEnglishIds,
  ravenMessage, familiarSkin, gauntletSkin, hintIndex, creatorBridge, shooterBridge, arenaBridge, alchemyBridge, arcadeBridge, rpgBridge, onSelectObject,
  onUnlockEnglishRune, onEnglishMistake, onAnswerFirewall, onUpdateSlot,
  onUpdateParsons, onScan, onCompile, onReset, onRequestHint, onReturnToMap,
}) => {
  const [missedRunes, setMissedRunes] = useState<Set<string>>(() => new Set());
  const [rejectedObjects, setRejectedObjects] = useState<Set<string>>(() => new Set());
  const [silentRune, setSilentRune] = useState<string | null>(null);
  const [revealListenWord, setRevealListenWord] = useState<string | null>(null);
  const [dismissedMessage, setDismissedMessage] = useState<string | null>(null);
  const [activePyLine, setActivePyLine] = useState<number | undefined>(undefined);
  const focusAfterAnswer = useRef(false);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const object = level.objects.find((obj) => obj.id === selectedObjectId) ?? level.objects[0];
  const state = object && world.objects[object.id];
  const locked = object?.runeIds.filter((id) => !unlockedEnglishIds.includes(id) && ENGLISH_RUNE_MAP[id]) ?? [];
  const rune = ENGLISH_RUNE_MAP[locked[0]];
  const prediction = !rune && !state?.firewallPassed ? object?.firewall : undefined;
  const nextObject = level.objects.find((obj) => !world.objects[obj.id]?.isFixed || rejectedObjects.has(obj.id));
  const editing = !rune && !prediction;
  const isInteractiveProduct =
    object.mode === 'shooter' ||
    object.mode === 'arena' ||
    object.mode === 'alchemy' ||
    object.mode === 'arcade' ||
    object.mode === 'rpg';
  const unchanged = state && (object.mode === 'parsons'
    ? draftParsons.length === state.parsonsActive.length && draftParsons.every((line, index) => {
        const applied = state.parsonsActive[index];
        return line.blockId === applied.blockId && line.indent === applied.indent;
      })
    : object.mode === 'python' || isInteractiveProduct
      ? (draftSlots['code'] ?? object.initialPythonCode ?? '') === (state.pythonCode ?? object.initialPythonCode ?? '')
      : (object.slots ?? []).every((slot) => (draftSlots[slot.key] ?? slot.defaultValue) === state.slots[slot.key]));
  const readyForMap = editing && !nextObject && unchanged;
  const step = editing ? (readyForMap ? 3 : 2) : 1;

  useEffect(() => {
    setActivePyLine(undefined);
  }, [object?.id]);

  useEffect(() => {
    if (focusAfterAnswer.current) {
      promptRef.current?.focus({ preventScroll: true });
      focusAfterAnswer.current = false;
    }
  }, [rune?.id, prediction?.id]);

  if (!object || !state) return null;

  function runCode() {
    const success = onCompile();
    if (success === undefined) return;
    setRejectedObjects((previous) => {
      const next = new Set(previous);
      if (success) next.delete(object.id);
      else next.add(object.id);
      return next;
    });
  }

  function selectObject(id: string) {
    setDismissedMessage(ravenMessage.id);
    onSelectObject(id);
  }

  function answerRune(index: number, button: HTMLButtonElement) {
    if (!rune) return;
    if (index === rune.correctIndex) {
      focusAfterAnswer.current = document.activeElement === button;
      onUnlockEnglishRune(rune, !missedRunes.has(rune.id));
    } else {
      setMissedRunes((previous) => new Set(previous).add(rune.id));
      onEnglishMistake(rune);
    }
  }

  function answerSpellLetter(letter: string, button: HTMLButtonElement) {
    if (!rune) return;
    if (letter === rune.spellMissing) {
      focusAfterAnswer.current = document.activeElement === button;
      onUnlockEnglishRune(rune, !missedRunes.has(rune.id));
    } else {
      setMissedRunes((previous) => new Set(previous).add(rune.id));
      onEnglishMistake(rune);
    }
  }

  const isCreatorMode = level.id === '1.10' && creatorBridge;

  return (
    <div className="grimoire" style={{ '--grm-skin': gauntletSkin.primaryColor } as React.CSSProperties}>
      <div className="grm-head">
        <h2>
          <svg className="grm-book-mark" viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
            <path fill="currentColor" d="M2 1h11v1h1v11h-1v2H3v-1H1V2h1z" />
            <path fill="#af8962" d="M3 2h1v9H3z" />
            <path fill="#edc887" d="M8 3h1v2h2v1H9v2H8V6H6V5h2z" />
            <path fill="#f6e8cb" d="M3 12h9v1H3z" />
            <path fill="var(--grm-skin)" d="M9 12h2v3l-1-1-1 1z" />
          </svg>
          Гримуар
        </h2>
        <span>{isCreatorMode && !creatorBridge.playActive ? 'Конструктор' : `Шаг ${step} из 3`}</span>
      </div>
      {isCreatorMode && creatorBridge.playActive && (
        <div className="grm-objects">
          <button type="button" onClick={() => creatorBridge.onTogglePlay(false)}>
            ← Вернуться в Конструктор
          </button>
        </div>
      )}
      {(!isCreatorMode || creatorBridge.playActive) && level.objects.length > 1 && (
        <div className="grm-objects" role="group" aria-label="Выбрать объект">
          {level.objects.map((obj) => (
            <button type="button" key={obj.id} aria-pressed={obj.id === object.id} onClick={() => selectObject(obj.id)}>
              {obj.displayName}{world.objects[obj.id]?.isFixed && !rejectedObjects.has(obj.id) ? ' ✓' : ''}
            </button>
          ))}
        </div>
      )}
      <div className="grm-task" key={isCreatorMode && !creatorBridge.playActive ? 'creator' : object.id}>
        {isCreatorMode && !creatorBridge.playActive ? (
          <CreatorStudio
            config={creatorBridge.config}
            brush={creatorBridge.brush}
            playActive={creatorBridge.playActive}
            creations={creatorBridge.creations}
            onChangeBrush={creatorBridge.onChangeBrush}
            onChangeConfig={creatorBridge.onChangeConfig}
            onSaveCreation={creatorBridge.onSaveCreation}
            onTogglePlay={creatorBridge.onTogglePlay}
            onReturnToMap={onReturnToMap}
          />
        ) : rune ? (
          rune.modeType === 'spell' && rune.spellMask && rune.spellChoices ? (
            <>
              <div className="grm-context">{object.displayName} · Кузница Букв</div>
              <h3 className="grm-question" ref={promptRef} tabIndex={-1}>
                <span className="grm-prompt-label">Вставь пропущенную букву («{rune.translation}»):</span>
                <span className="grm-word" lang="en">{rune.spellMask}</span>
              </h3>
              <div className="grm-pronunciation">
                <span>{rune.transcription}</span>
                <button
                  type="button" className="grm-link" aria-label={`Послушать произношение ${rune.word}`}
                  onClick={() => { if (!speakEnglish(rune.speakText)) setSilentRune(rune.id); }}
                >Послушать</button>
              </div>
              {silentRune === rune.id && <p className="grm-note grm-center" role="status">Озвучка недоступна в этом браузере.</p>}
              <div className="grm-spell-grid" role="group" aria-label="Выбор буквы">
                {rune.spellChoices.map((letter) => (
                  <button type="button" key={letter} onClick={(e) => answerSpellLetter(letter, e.currentTarget)}>
                    {letter}
                  </button>
                ))}
              </div>
            </>
          ) : rune.modeType === 'match' ? (
            <>
              <div className="grm-context">{object.displayName} · Связка «Код ↔ Действие»</div>
              <h3 className="grm-question" ref={promptRef} tabIndex={-1}>
                <LessonText text={rune.matchPrompt ?? `Что означает команда с «${rune.word}»?`} />
              </h3>
              <pre className="grm-code">{rune.codeExample}</pre>
              <div className="grm-answers">
                {rune.options.map((option, index) => (
                  <button type="button" key={option} onClick={(event) => answerRune(index, event.currentTarget)}>{option}</button>
                ))}
              </div>
            </>
          ) : rune.modeType === 'listen' ? (
            <>
              <div className="grm-context">{object.displayName} · Аудио-перехват</div>
              <h3 className="grm-question" ref={promptRef} tabIndex={-1}>
                <span className="grm-prompt-label">Послушай руну и выбери смысл:</span>
                <span className="grm-word" lang="en">
                  {revealListenWord === rune.id || missedRunes.has(rune.id) ? rune.word : '???'}
                </span>
              </h3>
              <div className="grm-pronunciation">
                <span>{rune.transcription}</span>
                <button
                  type="button" className="grm-link" aria-label={`Послушать произношение ${rune.word}`}
                  onClick={() => { if (!speakEnglish(rune.speakText)) setSilentRune(rune.id); }}
                >Послушать</button>
                <button
                  type="button" className="grm-link"
                  onClick={() => setRevealListenWord(rune.id)}
                >Показать буквы</button>
              </div>
              {silentRune === rune.id && <p className="grm-note grm-center" role="status">Озвучка недоступна — посмотри на транскрипцию или нажми «Показать буквы».</p>}
              <div className="grm-answers">
                {rune.options.map((option, index) => (
                  <button type="button" key={option} onClick={(event) => answerRune(index, event.currentTarget)}>{option}</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="grm-context">{object.displayName} · слово {object.runeIds.length - locked.length + 1} из {object.runeIds.length}</div>
              <h3 className="grm-question" ref={promptRef} tabIndex={-1}><span className="grm-prompt-label">Как переводится слово?</span><span className="grm-word" lang="en">{rune.word}</span></h3>
              <div className="grm-pronunciation">
                <span>{rune.transcription}</span>
                <button
                  type="button" className="grm-link" aria-label={`Послушать произношение ${rune.word}`}
                  onClick={() => { if (!speakEnglish(rune.speakText)) setSilentRune(rune.id); }}
                >Послушать</button>
              </div>
              {silentRune === rune.id && <p className="grm-note grm-center" role="status">Озвучка недоступна в этом браузере.</p>}
              <div className="grm-answers">
                {rune.options.map((option, index) => (
                  <button type="button" key={option} onClick={(event) => answerRune(index, event.currentTarget)}>{option}</button>
                ))}
              </div>
            </>
          )
        ) : prediction ? (
          <>
            <div className="grm-context">{object.displayName} · прогноз</div>
            <h3 className="grm-question" ref={promptRef} tabIndex={-1}>{prediction.prompt}</h3>
            <pre className="grm-code">{prediction.codeSnippet.join('\n')}</pre>
            <div className="grm-answers">
              {prediction.options.map((option) => (
                <button type="button" key={option.id} onClick={(event) => {
                  focusAfterAnswer.current = option.isCorrect && document.activeElement === event.currentTarget;
                  onAnswerFirewall(object.id, option.id);
                }}>{option.text}</button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3 className="grm-question" ref={promptRef} tabIndex={-1}>{object.displayName}</h3>
            <p className="grm-intro">{readyForMap
              ? 'Код применён. Продолжи путь на карте.'
              : object.mode === 'parsons'
                ? 'Собери программу по порядку. Внутри условия нужен отступ.'
                : object.mode === 'python'
                  ? object.pythonTaskGoal ?? 'Напиши или собери код Python и запусти.'
                  : object.mode === 'shooter'
                    ? object.pythonTaskGoal ?? 'Настрой цикл тира и порази движущиеся мишени.'
                    : object.mode === 'arena'
                      ? object.pythonTaskGoal ?? 'Настрой ИИ Голема и выиграй дуэль!'
                      : object.mode === 'alchemy'
                        ? object.pythonTaskGoal ?? 'Настрой рецепты `craft_potion(bag)` и выполни 3 заказа!'
                        : object.mode === 'arcade'
                          ? object.pythonTaskGoal ?? 'Настрой физику отскоков и набери 20 очков!'
                          : object.mode === 'rpg'
                            ? 'Собери 3-комнатную RPG, проверь мир и открой Патент Архимага!'
                            : 'Измени значения и запусти код.'}</p>
            <details className="grm-details">
              <summary>Как устроен объект</summary>
              <ul>{object.passportFacts.map((fact) => <li key={fact}><LessonText text={fact} /></li>)}</ul>
            </details>
            {object.mode === 'modify' ? (
              <div className="grm-fields">
                {object.readOnlyHeader?.filter((line) => !line.startsWith('# Свиток объекта:')).map((line) => (
                  <pre className="grm-code" key={line}>{line}</pre>
                ))}
                {object.slots?.map((slot) => (
                  <VariableInput key={slot.key} slot={slot} level={level} object={object}
                    value={draftSlots[slot.key] ?? slot.defaultValue} onChange={(value) => onUpdateSlot(slot.key, value)} />
                ))}
                {object.readOnlyFooter?.map((line) => <pre className="grm-code" key={line}>{line}</pre>)}
              </div>
            ) : object.mode === 'python' ? (
              <TokenCodeEditor
                code={draftSlots['code'] ?? object.initialPythonCode ?? ''}
                initialCode={object.initialPythonCode}
                tokens={object.pythonTokens}
                activeLine={activePyLine}
                onChange={(next) => onUpdateSlot('code', next)}
              />
            ) : object.mode === 'shooter' && shooterBridge ? (
              <ShooterStudio
                code={draftSlots['code'] ?? object.initialPythonCode ?? ''}
                initialCode={object.initialPythonCode}
                onChangeCode={(next) => onUpdateSlot('code', next)}
                onSaveProject={shooterBridge.onSaveProject}
                onWinProduct={shooterBridge.onWinProduct}
              />
            ) : object.mode === 'arena' && arenaBridge ? (
              <ArenaStudio
                code={draftSlots['code'] ?? object.initialPythonCode ?? ''}
                initialCode={object.initialPythonCode}
                onChangeCode={(next) => onUpdateSlot('code', next)}
                onSaveProject={arenaBridge.onSaveProject}
                onWinProduct={arenaBridge.onWinProduct}
              />
            ) : object.mode === 'alchemy' && alchemyBridge ? (
              <AlchemyStudio
                code={draftSlots['code'] ?? object.initialPythonCode ?? ''}
                initialCode={object.initialPythonCode}
                onChangeCode={(next) => onUpdateSlot('code', next)}
                onSaveProject={alchemyBridge.onSaveProject}
                onWinProduct={alchemyBridge.onWinProduct}
              />
            ) : object.mode === 'arcade' && arcadeBridge ? (
              <ArcadeStudio
                code={draftSlots['code'] ?? object.initialPythonCode ?? ''}
                initialCode={object.initialPythonCode}
                onChangeCode={(next) => onUpdateSlot('code', next)}
                onSaveProject={arcadeBridge.onSaveProject}
                onWinProduct={arcadeBridge.onWinProduct}
              />
            ) : object.mode === 'rpg' && rpgBridge ? (
              <MiniRpgStudio
                onSaveProject={rpgBridge.onSaveProject}
                onWinProduct={rpgBridge.onWinProduct}
                onOpenPatent={rpgBridge.onOpenPatent}
              />
            ) : (
              <ParsonsEditor pool={object.parsonsPool ?? []} lines={draftParsons} onChange={onUpdateParsons} />
            )}
            {!isInteractiveProduct && (readyForMap ? (
              onReturnToMap && <button type="button" className="grm-primary" onClick={onReturnToMap}>Вернуться на карту</button>
            ) : state.isFixed && unchanged && nextObject && nextObject.id !== object.id ? (
              <button type="button" className="grm-primary" onClick={() => selectObject(nextObject.id)}>Открыть «{nextObject.displayName}»</button>
            ) : (
              <button type="button" className="grm-primary" onClick={runCode}>Запустить код</button>
            ))}
          </>
        )}
      </div>
      <RavenFamiliar message={ravenMessage} hideMessage={dismissedMessage === ravenMessage.id}
        familiarSkin={familiarSkin} hintIndex={hintIndex} totalHints={level.socraticHints.length} onRequestHint={onRequestHint} />
      {editing && object.mode === 'python' && Boolean(world.pyTraceSteps?.length) && (
        <ChronoTracerPanel steps={world.pyTraceSteps ?? []} onHighlightLine={setActivePyLine} />
      )}
      {editing && object.mode === 'parsons' && Boolean(world.doubleRunTraces?.length) && (
        <ol className="grm-traces" aria-label="Результаты двух запусков">
          {world.doubleRunTraces?.map((trace) => (
            <li key={trace.runNumber}>
              <strong>Прогон {trace.runNumber} · {trace.success ? 'готово' : 'ошибка'}</strong>
              <code>{trace.steps.join(' → ')}</code>
              <p><LessonText text={trace.reason} /></p>
            </li>
          ))}
        </ol>
      )}
      {editing && <details className="grm-details grm-reference">
        <summary>Как читать Python</summary>
        <dl>{SYNTAX_LEGEND.map((entry) => (
          <div key={entry.token}><dt><code>{entry.token}</code></dt><dd>{entry.meaning}</dd></div>
        ))}</dl>
      </details>}
      <details className="grm-details grm-more">
        <summary>Действия с уровнем</summary>
        <div>
          <button type="button" className="grm-link" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); onScan(); }}>Осмотреть объект</button>
          <button type="button" className="grm-link" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); onReset(); }}>Начать уровень заново</button>
        </div>
      </details>
    </div>
  );
};
