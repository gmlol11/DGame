import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { synth8bit } from './audio/synth8bit';
import { CampModal } from './components/CampModal';
import { CampWorldModal } from './components/CampWorldModal';
import { CodexModal } from './components/CodexModal';
import { applyCreatorBrush, CreatorBrush } from './components/CreatorStudio';
import { GameCanvas } from './components/GameCanvas';
import { GrimoirePanel } from './components/GrimoirePanel';
import { HeaderBar } from './components/HeaderBar';
import { LevelMapModal } from './components/LevelMapModal';
import { OnboardingModal } from './components/OnboardingModal';
import { PatentExportModal } from './components/PatentExportModal';
import { PixelShard, pluralShards } from './components/PixelIcons';
import { LessonText } from './components/RavenFamiliar';
import { SphinxRiftModal } from './components/SphinxRiftModal';
import { VictoryModal } from './components/VictoryModal';
import { CHAPTER_1_ORDER, LEVEL_ORDER, LEVELS } from './data/levels';
import { ACHIEVEMENTS, calculateGuildRank, SHOP_ITEMS } from './data/meta';
import {
  compileCustomMazeToLevel,
  createDefaultMazeConfig,
  decodeCreationShare,
} from './engine/creator';
import { recordRuneReview } from './engine/englishEngine';
import { findPath } from './engine/pathfinding';
import { MiniRpgConfig } from './engine/rpgCreator';
import { compileObject, stepHero } from './engine/simulation';
import {
  clearSaveData,
  loadSaveData,
  persistSaveData,
  subscribeSaveStorage,
} from './engine/storage';
import { buildInitialSceneState, sceneReducer } from './state/sceneReducer';
import {
  CustomCreationV1,
  CustomMazeConfig,
  EnglishRuneDef,
  LevelDef,
  LevelId,
  Position,
  RuntimeWorldState,
  SaveData,
  ShopItem,
} from './types/game';

type ActiveModal = 'none' | 'levelMap' | 'camp' | 'campWorld' | 'codex' | 'onboarding' | 'patent' | 'sphinx';
type GamePane = 'map' | 'task';
const compactScreen = '(max-width: 959px)';

export function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [mentorMode, setMentorMode] = useState(false);
  const [compact, setCompact] = useState(() => window.matchMedia(compactScreen).matches);
  const [pane, setPane] = useState<GamePane>('map');
  const [toastText, setToastText] = useState<string | null>(null);
  const [modal, setModal] = useState<ActiveModal>('none');

  const initialSharedMaze = useMemo(() => {
    if (typeof window === 'undefined') return null;
    if (!window.location.hash.startsWith('#play=')) return null;
    return decodeCreationShare(window.location.hash);
  }, []);

  const [creatorConfig, setCreatorConfig] = useState<CustomMazeConfig>(
    () => initialSharedMaze ?? createDefaultMazeConfig(),
  );
  const [creatorBrush, setCreatorBrush] = useState<CreatorBrush>('wall');
  const [creatorPlayActive, setCreatorPlayActive] = useState<boolean>(() => Boolean(initialSharedMaze));

  const [scene, dispatch] = useReducer(sceneReducer, '1.1' as LevelId, buildInitialSceneState);
  const {
    currentLevelId,
    world,
    selectedObjectId,
    draftSlots,
    draftParsons,
    ravenMessage,
    mapMessage,
    hintIndex,
    vfxList,
    victorySummary,
  } = scene;

  const level: LevelDef = useMemo(() => {
    if (currentLevelId === '1.10') {
      return compileCustomMazeToLevel(creatorConfig, creatorPlayActive);
    }
    return LEVELS[currentLevelId];
  }, [creatorConfig, creatorPlayActive, currentLevelId]);

  const worldRef = useRef(world);
  worldRef.current = world;
  const levelRef = useRef(level);
  levelRef.current = level;
  const saveRef = useRef(save);
  const committedSaveRef = useRef(save);
  saveRef.current = save;
  const walkQueueRef = useRef<Position[]>([]);
  const dialogOpen = modal !== 'none' || Boolean(victorySummary);
  const mapPaused = dialogOpen || (compact && pane === 'task');

  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      const merged = persistSaveData(next, committedSaveRef.current);
      committedSaveRef.current = merged;
      saveRef.current = merged;
      return merged;
    });
  }, []);

  useEffect(() => {
    if (initialSharedMaze) {
      dispatch({
        type: 'INIT_LEVEL',
        levelId: '1.10',
        overrideDef: compileCustomMazeToLevel(initialSharedMaze, true),
      });
    }
  }, [initialSharedMaze]);

  useEffect(() => {
    synth8bit.setMuted(save.muted);
  }, [save.muted]);

  useEffect(() => {
    return subscribeSaveStorage((externalSave) => {
      committedSaveRef.current = externalSave;
      saveRef.current = externalSave;
      setSave(externalSave);
    });
  }, []);

  useEffect(() => {
    const media = window.matchMedia(compactScreen);
    const syncSize = () => setCompact(media.matches);
    syncSize();
    media.addEventListener('change', syncSize);
    return () => media.removeEventListener('change', syncSize);
  }, []);

  const switchPane = useCallback(
    (next: GamePane, focusPanel = false) => {
      walkQueueRef.current = [];
      setPane(next);
      if (focusPanel && compact) {
        requestAnimationFrame(() => {
          const panel = document.getElementById(`pane-${next}`);
          panel?.focus({ preventScroll: true });
          const tabs = document.getElementById('game-views');
          if (tabs && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ block: 'start' });
        });
      }
    },
    [compact],
  );

  const openModal = (next: ActiveModal) => {
    walkQueueRef.current = [];
    synth8bit.runeClick();
    setModal(next);
  };

  const cloakSkin = useMemo(
    () => SHOP_ITEMS.find((i) => i.id === save.equippedCloak) ?? SHOP_ITEMS[0],
    [save.equippedCloak],
  );
  const gauntletSkin = useMemo(
    () => SHOP_ITEMS.find((i) => i.id === save.equippedGauntlet) ?? SHOP_ITEMS[4],
    [save.equippedGauntlet],
  );
  const familiarSkin = useMemo(
    () => SHOP_ITEMS.find((i) => i.id === save.equippedFamiliar) ?? SHOP_ITEMS[7],
    [save.equippedFamiliar],
  );
  const hatSkin = useMemo(
    () => SHOP_ITEMS.find((i) => i.id === save.equippedHat) ?? SHOP_ITEMS.find((i) => i.category === 'hat'),
    [save.equippedHat],
  );
  const trailSkin = useMemo(
    () => SHOP_ITEMS.find((i) => i.id === save.equippedTrail) ?? SHOP_ITEMS.find((i) => i.category === 'trail'),
    [save.equippedTrail],
  );

  const dismissOnboarding = useCallback(() => {
    synth8bit.runeClick();
    setModal('none');
    if (!saveRef.current.onboardingSeen) {
      commitSave((cur) => ({ ...cur, onboardingSeen: true }));
    }
  }, [commitSave]);

  const showAchievementToast = useCallback((achievementIds: string[]) => {
    if (achievementIds.length === 0) return;
    const names = achievementIds
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id)
      .join(', ');
    setToastText(`Новое достижение · ${names}`);
    synth8bit.achievement();
    window.setTimeout(() => {
      setToastText(null);
    }, 3600);
  }, []);

  const applyAchievementRewards = useCallback(
    (ids: string[], baseSave: SaveData): { nextSave: SaveData; freshIds: string[] } => {
      const freshIds = ids.filter((id) => !baseSave.unlockedAchievements.includes(id));
      if (freshIds.length === 0) return { nextSave: baseSave, freshIds: [] };
      const bonusShards = freshIds.reduce(
        (sum, id) => sum + (ACHIEVEMENTS.find((a) => a.id === id)?.rewardShards ?? 0),
        0,
      );
      showAchievementToast(freshIds);
      return {
        freshIds,
        nextSave: {
          ...baseSave,
          shards: baseSave.shards + bonusShards,
          unlockedAchievements: [...baseSave.unlockedAchievements, ...freshIds],
        },
      };
    },
    [showAchievementToast],
  );

  const selectLevel = useCallback(
    (lvlId: LevelId) => {
      walkQueueRef.current = [];
      setPane('map');
      if (lvlId === '1.10') {
        setCreatorPlayActive(false);
        dispatch({
          type: 'INIT_LEVEL',
          levelId: '1.10',
          overrideDef: compileCustomMazeToLevel(creatorConfig, false),
        });
      } else {
        dispatch({ type: 'INIT_LEVEL', levelId: lvlId });
      }
    },
    [creatorConfig],
  );

  const handleRecordRuneSrs = useCallback(
    (runeId: string, correct: boolean) => {
      commitSave((cur) => ({
        ...cur,
        englishSrs: {
          ...cur.englishSrs,
          [runeId]: recordRuneReview(cur.englishSrs[runeId], correct),
        },
      }));
    },
    [commitSave],
  );

  const handleUnlockEnglishRune = useCallback(
    (rune: EnglishRuneDef, firstTry: boolean) => {
      synth8bit.firewallOk();
      let earned = 0;
      commitSave((curSave) => {
        const already = curSave.unlockedEnglishIds.includes(rune.id);
        earned = already ? 0 : firstTry ? 3 : 1;
        return {
          ...curSave,
          shards: curSave.shards + earned,
          unlockedEnglishIds: already
            ? curSave.unlockedEnglishIds
            : [...curSave.unlockedEnglishIds, rune.id],
          englishSrs: {
            ...curSave.englishSrs,
            [rune.id]: recordRuneReview(curSave.englishSrs[rune.id], true),
          },
        };
      });

      dispatch({
        type: 'SET_RAVEN',
        message: {
          id: `rune_ok_${rune.id}_${Date.now()}`,
          mood: 'happy',
          title: `Руна «${rune.word}» = «${rune.translation}»!`,
          text: rune.mnemonic,
          rewardShards: earned > 0 ? earned : undefined,
          rewardLabel: earned > 0 ? 'Награда за перевод' : undefined,
        },
      });
    },
    [commitSave],
  );

  const handleEnglishMistake = useCallback(
    (rune: EnglishRuneDef) => {
      synth8bit.firewallFail();
      handleRecordRuneSrs(rune.id, false);
      dispatch({
        type: 'SET_RAVEN',
        message: {
          id: `rune_fail_${rune.id}_${Date.now()}`,
          mood: 'warning',
          title: `Подсказка по слову «${rune.word}»`,
          text: rune.mnemonic,
        },
      });
    },
    [handleRecordRuneSrs],
  );

  const handleCompleteQuizWord = useCallback(
    (runeId: string) => {
      commitSave((curSave) => {
        if (curSave.quizzedEnglishIds.includes(runeId)) return curSave;
        return {
          ...curSave,
          shards: curSave.shards + 5,
          quizzedEnglishIds: [...curSave.quizzedEnglishIds, runeId],
        };
      });
    },
    [commitSave],
  );

  const handleLevelWin = useCallback(
    (wonWorld: RuntimeWorldState) => {
      const lvl = levelRef.current;
      const existing = saveRef.current.levelProgress[lvl.id] ?? {
        completed: false,
        stars: 0,
        bestCompiles: 0,
        secretFound: false,
      };

      let stars = 1;
      if (wonWorld.errorsCount <= 1) stars += 1;
      if (wonWorld.compilesCount <= lvl.parCompiles || wonWorld.secretTriggered) {
        stars = 3;
      }

      const firstClearBonus = existing.completed ? 0 : 25;
      const starBonus = Math.max(0, stars - existing.stars) * 10;
      const shardsEarned = firstClearBonus + starBonus + (existing.completed ? 5 : 0);

      const newBestiary = lvl.bestiaryUnlockIds.filter(
        (id) => !saveRef.current.unlockedBestiaryIds.includes(id),
      );

      let freshAchievementIds: string[] = [];
      commitSave((baseSave) => {
        const prev = baseSave.levelProgress[lvl.id] ?? {
          completed: false,
          stars: 0,
          bestCompiles: 0,
          secretFound: false,
        };
        let nextSave: SaveData = {
          ...baseSave,
          shards: baseSave.shards + shardsEarned,
          unlockedBestiaryIds: Array.from(
            new Set([...baseSave.unlockedBestiaryIds, ...lvl.bestiaryUnlockIds]),
          ),
          chapterExams:
            lvl.id === '1.9'
              ? { ...baseSave.chapterExams, '1': true }
              : lvl.id === '2.9'
                ? { ...baseSave.chapterExams, '2': true }
                : lvl.id === '3.9'
                  ? { ...baseSave.chapterExams, '3': true }
                  : lvl.id === '4.9'
                    ? { ...baseSave.chapterExams, '4': true }
                    : lvl.id === '5.9'
                      ? { ...baseSave.chapterExams, '5': true }
                      : lvl.id === '6.9'
                        ? { ...baseSave.chapterExams, '6': true }
                        : baseSave.chapterExams,
          levelProgress: {
            ...baseSave.levelProgress,
            [lvl.id]: {
              completed: true,
              stars: Math.max(prev.stars, stars),
              bestCompiles:
                prev.bestCompiles === 0
                  ? wonWorld.compilesCount
                  : Math.min(prev.bestCompiles, wonWorld.compilesCount),
              secretFound: prev.secretFound || wonWorld.secretTriggered,
              solutionVariant: wonWorld.solutionVariant ?? prev.solutionVariant,
            },
          },
        };

        nextSave.guildRank = calculateGuildRank(nextSave);
        if (lvl.id === '3.10') nextSave.guildRank = 'Страж Логики';
        if (lvl.id === '4.10') nextSave.guildRank = 'Мастер Алхимии Данных';
        if (lvl.id === '5.10') nextSave.guildRank = 'Творец Игровых Миров';
        if (lvl.id === '6.9' || lvl.id === '6.10') nextSave.guildRank = 'Архимаг Дебага';

        const starterLevels: LevelId[] = ['1.1', '1.2', '1.3', '1.4', '1.5'];
        const allThreeStars = starterLevels.every(
          (id) => nextSave.levelProgress[id]?.stars === 3,
        );
        const achCandidates: string[] = [];
        if (allThreeStars && !nextSave.unlockedAchievements.includes('clean_architect')) {
          achCandidates.push('clean_architect');
        }
        if (lvl.id === '1.9' && !nextSave.unlockedAchievements.includes('catacomb_scholar')) {
          achCandidates.push('catacomb_scholar');
        }
        if (lvl.id === '1.10' && !nextSave.unlockedAchievements.includes('maze_architect')) {
          achCandidates.push('maze_architect');
        }
        if (lvl.id === '2.9' && !nextSave.unlockedAchievements.includes('chrono_master')) {
          achCandidates.push('chrono_master');
        }
        if (lvl.id === '2.10' && !nextSave.unlockedAchievements.includes('shield_shooter')) {
          achCandidates.push('shield_shooter');
        }
        if (lvl.id === '3.9' && !nextSave.unlockedAchievements.includes('branch_tactician')) {
          achCandidates.push('branch_tactician');
        }
        if (lvl.id === '3.10' && !nextSave.unlockedAchievements.includes('golem_champion')) {
          achCandidates.push('golem_champion');
        }
        if (lvl.id === '4.10' && !nextSave.unlockedAchievements.includes('potion_merchant')) {
          achCandidates.push('potion_merchant');
        }
        if (lvl.id === '5.10' && !nextSave.unlockedAchievements.includes('arcade_creator')) {
          achCandidates.push('arcade_creator');
        }
        if (lvl.id === '6.9' && !nextSave.unlockedAchievements.includes('archmage_debugger')) {
          achCandidates.push('archmage_debugger');
        }
        if (lvl.id === '6.10' && !nextSave.unlockedAchievements.includes('patent_holder')) {
          achCandidates.push('patent_holder');
        }

        const achRes = applyAchievementRewards(achCandidates, nextSave);
        nextSave = achRes.nextSave;
        freshAchievementIds = achRes.freshIds;
        return nextSave;
      });

      dispatch({
        type: 'SET_VICTORY',
        summary: {
          starsEarned: stars,
          shardsEarned,
          secretFound: wonWorld.secretTriggered,
          solutionVariant: wonWorld.solutionVariant,
          newAchievements: freshAchievementIds,
          newBestiary,
        },
      });
    },
    [applyAchievementRewards, commitSave],
  );

  const performStep = useCallback(
    (dx: number, dy: number): boolean => {
      const curWorld = worldRef.current;
      if (curWorld.won) return false;
      if (currentLevelId === '1.10' && !creatorPlayActive) return false;

      const outcome = stepHero(
        curWorld,
        levelRef.current,
        dx,
        dy,
        saveRef.current,
        trailSkin?.primaryColor ?? '#94a3b8',
      );
      worldRef.current = outcome.world;
      dispatch({ type: 'SET_WORLD', world: outcome.world });

      if (outcome.sound === 'step') synth8bit.step();
      else if (outcome.sound === 'bump') synth8bit.bump();
      else if (outcome.sound === 'chestOpen') synth8bit.chestOpen();
      else if (outcome.sound === 'boulderSmash') synth8bit.boulderSmash();
      else if (outcome.sound === 'arrowShot') {
        synth8bit.arrowShot();
        walkQueueRef.current = [];
      } else if (outcome.sound === 'victoryFanfare') {
        synth8bit.victoryFanfare();
        walkQueueRef.current = [];
      } else if (outcome.sound === 'glitch') {
        synth8bit.glitch();
        walkQueueRef.current = [];
      }

      if (outcome.vfx.length > 0) dispatch({ type: 'PUSH_VFX', items: outcome.vfx });
      if (outcome.raven) {
        dispatch({ type: 'SET_RAVEN', message: outcome.raven });
        dispatch({ type: 'SET_MAP_MESSAGE', message: outcome.raven });
      }
      if (outcome.selectObjectId && outcome.world.objects[outcome.selectObjectId]) {
        dispatch({ type: 'SELECT_OBJECT', objectId: outcome.selectObjectId });
      }

      if (outcome.shardsGained > 0 || outcome.newlyUnlockedAchievements.length > 0) {
        commitSave((curSave) => {
          const withShards = { ...curSave, shards: curSave.shards + outcome.shardsGained };
          return applyAchievementRewards(outcome.newlyUnlockedAchievements, withShards).nextSave;
        });
      }

      if (outcome.world.won && !curWorld.won) {
        handleLevelWin(outcome.world);
      }

      return outcome.moved;
    },
    [
      applyAchievementRewards,
      commitSave,
      creatorPlayActive,
      currentLevelId,
      handleLevelWin,
      trailSkin?.primaryColor,
    ],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (mapPaused || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.activeElement?.closest('input, textarea, select, [contenteditable="true"], [role="tablist"], #pane-task')) return;

      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'ц' || e.key === 'Ц') {
        dy = -1;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S' || e.key === 'ы' || e.key === 'Ы') {
        dy = 1;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') {
        dx = -1;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В') {
        dx = 1;
      }

      if (dx !== 0 || dy !== 0) {
        e.preventDefault();
        walkQueueRef.current = [];
        performStep(dx, dy);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mapPaused, performStep]);

  useEffect(() => {
    if (mapPaused) {
      walkQueueRef.current = [];
      return;
    }
    const id = window.setInterval(() => {
      if (walkQueueRef.current.length === 0) return;
      const next = walkQueueRef.current.shift()!;
      const cur = worldRef.current;
      const dx = next.x - cur.hero.x;
      const dy = next.y - cur.hero.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1) {
        walkQueueRef.current = [];
        return;
      }
      const moved = performStep(dx, dy);
      if (!moved) {
        walkQueueRef.current = [];
      }
    }, 115);

    return () => window.clearInterval(id);
  }, [mapPaused, performStep]);

  const updateCreatorConfigLive = useCallback((nextCfg: CustomMazeConfig) => {
    setCreatorConfig(nextCfg);
    dispatch({
      type: 'INIT_LEVEL',
      levelId: '1.10',
      overrideDef: compileCustomMazeToLevel(nextCfg, false),
    });
  }, []);

  const handleTileClick = (tx: number, ty: number) => {
    walkQueueRef.current = [];

    if (currentLevelId === '1.10' && !creatorPlayActive) {
      synth8bit.runeClick();
      updateCreatorConfigLive(applyCreatorBrush(creatorConfig, creatorBrush, tx, ty));
      return;
    }

    const clickedObj = Object.values(world.objects).find((obj) => {
      const displayPos =
        level.id === '1.4' && obj.id === 'chrono_golem' && world.golemDisplayPos
          ? world.golemDisplayPos
          : obj;
      return displayPos.x === tx && displayPos.y === ty;
    });

    if (clickedObj) {
      const def = level.objects.find((d) => d.id === clickedObj.id);
      if (def?.visualType === 'boulder' && clickedObj.isFixed) {
        const dx = tx - world.hero.x;
        const dy = ty - world.hero.y;
        if (Math.abs(dx) + Math.abs(dy) === 1) {
          performStep(dx, dy);
          return;
        }

        const approach = findPath(world, level, world.hero, { x: tx - 1, y: ty });
        if (approach) {
          walkQueueRef.current = [...approach, { x: tx, y: ty }];
          return;
        }
      }

      if (
        clickedObj.isFixed &&
        (def?.visualType === 'bridge' || def?.visualType === 'barrier' || def?.visualType === 'golem_key')
      ) {
        const path = findPath(world, level, world.hero, { x: tx, y: ty });
        if (path && path.length > 0) {
          walkQueueRef.current = path;
          return;
        }
      }

      synth8bit.beamScan();
      dispatch({ type: 'SELECT_OBJECT', objectId: clickedObj.id });
      dispatch({ type: 'SET_MAP_MESSAGE', message: null });
      switchPane('task', true);
      dispatch({
        type: 'SET_RAVEN',
        message: {
          id: `scan_${Date.now()}`,
          mood: 'thinking',
          title: `Окуляр: ${def?.displayName ?? clickedObj.id}`,
          text: def?.loreDesc ?? 'Открой задание и изучи переменные объекта.',
        },
      });
      return;
    }

    const path = findPath(world, level, world.hero, { x: tx, y: ty });
    if (path && path.length > 0) {
      walkQueueRef.current = path;
    }
  };

  const handleScan = () => {
    walkQueueRef.current = [];
    dispatch({ type: 'SET_MAP_MESSAGE', message: null });
    synth8bit.beamScan();
    const objs = level.objects;
    if (objs.length === 0) return;

    const unfixed = objs.find((o) => !world.objects[o.id]?.isFixed && o.id !== selectedObjectId);
    const currentIdx = objs.findIndex((o) => o.id === selectedObjectId);
    const targetObj = unfixed ?? objs[(currentIdx + 1) % objs.length];

    dispatch({ type: 'SELECT_OBJECT', objectId: targetObj.id });
    dispatch({
      type: 'SET_RAVEN',
      message: {
        id: `scan_btn_${Date.now()}`,
        mood: 'thinking',
        title: `Сканирование: ${targetObj.name}`,
        text: targetObj.loreDesc,
      },
    });
  };

  const handleAnswerFirewall = (objectId: string, optionId: string) => {
    const objDef = level.objects.find((o) => o.id === objectId);
    const option = objDef?.firewall?.options.find((opt) => opt.id === optionId);
    const curWorld = worldRef.current;
    const objState = curWorld.objects[objectId];
    if (!option || !objState) return;

    const attempts = objState.firewallAttempts + 1;

    if (option.isCorrect) {
      synth8bit.firewallOk();
      const nextWorld: RuntimeWorldState = {
        ...curWorld,
        objects: {
          ...curWorld.objects,
          [objectId]: { ...objState, firewallPassed: true, firewallAttempts: attempts },
        },
      };
      worldRef.current = nextWorld;
      dispatch({ type: 'SET_WORLD', world: nextWorld });

      if (attempts === 1) {
        commitSave((cur) => applyAchievementRewards(['firewall_prophet'], cur).nextSave);
      }

      dispatch({
        type: 'SET_RAVEN',
        message: {
          id: `fw_ok_${Date.now()}`,
          mood: 'happy',
          title: 'Файрвол Перчатки пройден!',
          text: 'Отличный прогноз! Теперь открой код и настрой значения.',
        },
      });
      return;
    }

    synth8bit.firewallFail();
    const nextWorld: RuntimeWorldState = {
      ...curWorld,
      errorsCount: curWorld.errorsCount + 1,
      objects: {
        ...curWorld.objects,
        [objectId]: { ...objState, firewallAttempts: attempts },
      },
    };
    worldRef.current = nextWorld;
    dispatch({ type: 'SET_WORLD', world: nextWorld });
    commitSave((cur) => ({
      ...cur,
      statsForParent: {
        ...cur.statsForParent,
        logicError: cur.statsForParent.logicError + 1,
      },
    }));
    dispatch({
      type: 'SET_RAVEN',
      message: {
        id: `fw_fail_${Date.now()}`,
        mood: 'warning',
        title: 'Файрвол заблокировал запуск',
        text: option.feedback,
      },
    });
  };

  const handleCompile = () => {
    const targetId = selectedObjectId ?? level.objects[0]?.id;
    if (!targetId) return;

    walkQueueRef.current = [];
    const result = compileObject(
      worldRef.current,
      level,
      targetId,
      draftSlots[targetId] ?? {},
      draftParsons[targetId] ?? [],
      saveRef.current,
      gauntletSkin.primaryColor,
    );

    worldRef.current = result.world;
    dispatch({ type: 'SET_WORLD', world: result.world });
    dispatch({ type: 'SET_RAVEN', message: result.raven });
    dispatch({ type: 'SET_MAP_MESSAGE', message: result.success ? result.raven : null });
    dispatch({ type: 'PUSH_VFX', items: result.vfx });

    if (result.sound === 'compileWave') synth8bit.compileWave();
    else if (result.sound === 'arrowShot') synth8bit.arrowShot();
    else if (result.sound === 'boulderSmash') synth8bit.boulderSmash();
    else synth8bit.glitch();

    if (!result.success && result.errorCategory) {
      const cat = result.errorCategory;
      commitSave((cur) => ({
        ...cur,
        statsForParent: {
          ...cur.statsForParent,
          [cat]: cur.statsForParent[cat] + 1,
        },
      }));
    }

    if (result.newlyUnlockedAchievements.length > 0) {
      commitSave((cur) => applyAchievementRewards(result.newlyUnlockedAchievements, cur).nextSave);
    }
    return result.success;
  };

  const handleRequestHint = () => {
    synth8bit.runeClick();
    const hints = level.socraticHints;
    const idx = Math.min(hintIndex, hints.length - 1);
    dispatch({
      type: 'NEXT_HINT',
      maxHints: hints.length,
      message: {
        id: `hint_${Date.now()}`,
        mood: 'thinking',
        title: `Подсказка Ворона #${idx + 1}`,
        text: hints[idx],
      },
    });
  };

  const handleBuyOrEquip = (item: ShopItem) => {
    const curSave = saveRef.current;
    const owned = curSave.unlockedShopIds.includes(item.id);
    if (!owned) {
      if (curSave.shards < item.cost) return;
      synth8bit.chestOpen();
    } else {
      synth8bit.runeClick();
    }

    commitSave((cur) => {
      const owns = cur.unlockedShopIds.includes(item.id);
      if (!owns && cur.shards < item.cost) return cur;
      return {
        ...cur,
        shards: owns ? cur.shards : cur.shards - item.cost,
        unlockedShopIds: owns ? cur.unlockedShopIds : [...cur.unlockedShopIds, item.id],
        equippedCloak: item.category === 'cloak' ? item.id : cur.equippedCloak,
        equippedGauntlet: item.category === 'gauntlet' ? item.id : cur.equippedGauntlet,
        equippedFamiliar: item.category === 'familiar' ? item.id : cur.equippedFamiliar,
        equippedHat: item.category === 'hat' ? item.id : cur.equippedHat,
        equippedTrail: item.category === 'trail' ? item.id : cur.equippedTrail,
      };
    });
  };

  const upsertCreation = useCallback(
    (entry: CustomCreationV1) => {
      commitSave((cur) => ({
        ...cur,
        creations: [entry, ...cur.creations.filter((c) => c.id !== entry.id)],
      }));
    },
    [commitSave],
  );

  const saveProject = useCallback(
    (
      id: string,
      title: string,
      kind: CustomCreationV1['kind'],
      validated: boolean,
      config: CustomCreationV1['config'],
    ) => {
      const now = Date.now();
      upsertCreation({ id, title, kind, createdAt: now, updatedAt: now, validated, config });
    },
    [upsertCreation],
  );

  const handleSaveCreation = useCallback(
    (cfg: CustomMazeConfig, validated: boolean) => {
      saveProject(
        `maze_${cfg.title.toLowerCase().replace(/\s+/g, '_')}`,
        cfg.title,
        'maze_safe',
        validated,
        cfg,
      );
      synth8bit.chestOpen();
    },
    [saveProject],
  );

  const handleSaveShooterProject = useCallback(
    (code: string, shieldCount: number, targetCount: number) => {
      saveProject(
        'shooter_ch2_project',
        `Пиксельный Тир (${targetCount} цел., щит ${shieldCount} пкс.)`,
        'shooter',
        targetCount >= 3,
        { code, shieldCount, targetCount },
      );
    },
    [saveProject],
  );

  const handleSaveArenaProject = useCallback(
    (code: string, won: boolean, roundsCount: number) => {
      saveProject('arena_ch3_project', `ИИ Боевого Голема (${roundsCount} ходов)`, 'arena', won, {
        code,
        roundsCount,
      });
    },
    [saveProject],
  );

  const handleSaveAlchemyProject = useCallback(
    (code: string, won: boolean, gold: number) => {
      saveProject('alchemy_ch4_project', `Алхимическая Лавка (${gold} з.)`, 'alchemy', won, {
        code,
        gold,
      });
    },
    [saveProject],
  );

  const handleSaveArcadeProject = useCallback(
    (code: string, won: boolean, score: number) => {
      saveProject('arcade_ch5_project', `Мини-Аркада (${score} очк.)`, 'arcade', won, {
        code,
        score,
      });
    },
    [saveProject],
  );

  const handleSaveRpgProject = useCallback(
    (cfg: MiniRpgConfig, validated: boolean) => {
      saveProject('rpg_ch6_project', cfg.gameTitle, 'mini_rpg', validated, { ...cfg });
    },
    [saveProject],
  );

  const handleCompleteContract = useCallback(
    (contractId: string, rewardShards: number) => {
      commitSave((cur) => {
        if (cur.dailyContractsCompleted.includes(contractId)) return cur;
        const base: SaveData = {
          ...cur,
          shards: cur.shards + rewardShards,
          dailyContractsCompleted: [...cur.dailyContractsCompleted, contractId],
        };
        return applyAchievementRewards(['contract_hunter'], base).nextSave;
      });
    },
    [applyAchievementRewards, commitSave],
  );

  const handleSavePlacements = useCallback(
    (nextPlacements: SaveData['campPlacements']) => {
      commitSave((cur) => {
        const base: SaveData = { ...cur, campPlacements: nextPlacements };
        return applyAchievementRewards(['camp_decorator'], base).nextSave;
      });
    },
    [applyAchievementRewards, commitSave],
  );

  const handleWinProduct = useCallback(() => {
    const cur = worldRef.current;
    if (cur.won) return;
    const targetId = Object.keys(cur.objects)[0];
    const nextObjects = { ...cur.objects };
    if (targetId && nextObjects[targetId]) {
      nextObjects[targetId] = { ...nextObjects[targetId], isFixed: true, hasGlitch: false };
    }
    const wonWorld: RuntimeWorldState = {
      ...cur,
      objects: nextObjects,
      won: true,
      compilesCount: Math.max(1, cur.compilesCount),
      solutionVariant: 'standard',
    };
    worldRef.current = wonWorld;
    dispatch({ type: 'SET_WORLD', world: wonWorld });
    synth8bit.victoryFanfare();
    handleLevelWin(wonWorld);
  }, [handleLevelWin]);

  const activeObjectId = selectedObjectId ?? level.objects[0]?.id ?? '';
  const currentIdx = LEVEL_ORDER.indexOf(currentLevelId);
  const nextLevelId =
    currentIdx >= 0 && currentIdx + 1 < LEVEL_ORDER.length ? LEVEL_ORDER[currentIdx + 1] : null;
  const effectiveChapter = CHAPTER_1_ORDER.includes(currentLevelId) ? 1 : (level.chapter ?? 1);
  const totalStars = useMemo(
    () => Object.values(save.levelProgress).reduce((sum, entry) => sum + (entry?.stars ?? 0), 0),
    [save.levelProgress],
  );

  return (
    <>
      <div className="game-shell">
        <HeaderBar
          currentLevelId={currentLevelId}
          save={save}
          onOpenLevelMap={() => openModal('levelMap')}
          onOpenCamp={() => openModal('camp')}
          onOpenCodex={() => openModal('codex')}
          onOpenOnboarding={() => openModal('onboarding')}
          onToggleMute={() => commitSave((s) => ({ ...s, muted: !s.muted }))}
        />

        <main>
          <div className="level-intro" data-chapter={effectiveChapter}>
            <p className="level-number">Уровень {level.numberLabel}</p>
            <h1>{level.title}</h1>
            <p className="level-goal">{world.won ? 'Уровень пройден.' : level.objectiveText}</p>
            {world.won && !victorySummary && (
              <button
                type="button"
                className="level-continue"
                onClick={() => (nextLevelId ? selectLevel(nextLevelId) : openModal('levelMap'))}
              >
                {nextLevelId ? `Перейти к уровню ${nextLevelId}` : 'Выбрать уровень'}
              </button>
            )}
          </div>
          {compact && (
            <div
              className="pane-nav"
              id="game-views"
              role="tablist"
              aria-label="Игровой экран"
              onKeyDown={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                const next =
                  event.key === 'Home'
                    ? 'map'
                    : event.key === 'End'
                      ? 'task'
                      : pane === 'map'
                        ? 'task'
                        : 'map';
                switchPane(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {(['map', 'task'] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  id={`tab-${view}`}
                  role="tab"
                  aria-controls={`pane-${view}`}
                  aria-selected={pane === view}
                  tabIndex={pane === view ? 0 : -1}
                  onClick={() => switchPane(view)}
                >
                  {view === 'map' ? 'Карта' : 'Задание'}
                </button>
              ))}
            </div>
          )}
          <div className="game-workspace">
            <section
              id="pane-map"
              className="map-pane"
              role={compact ? 'tabpanel' : undefined}
              aria-label={compact ? undefined : 'Карта'}
              aria-labelledby={compact ? 'tab-map' : undefined}
              hidden={compact && pane !== 'map'}
              tabIndex={-1}
            >
              <GameCanvas
                level={level}
                world={world}
                selectedObjectId={selectedObjectId}
                vfxList={vfxList}
                cloak={cloakSkin}
                gauntlet={gauntletSkin}
                familiar={familiarSkin}
                hat={hatSkin}
                totalStars={totalStars}
                showTouchControls={save.showTouchControls}
                paused={mapPaused}
                onToggleTouchControls={() => {
                  synth8bit.runeClick();
                  commitSave((s) => ({ ...s, showTouchControls: !s.showTouchControls }));
                }}
                onTileClick={handleTileClick}
                onStepDirection={(dx, dy) => {
                  walkQueueRef.current = [];
                  performStep(dx, dy);
                }}
              />
              {compact && mapMessage && (
                <div className="map-feedback" role="status">
                  <strong>{mapMessage.title}</strong>
                  <p><LessonText text={mapMessage.text} /></p>
                  {mapMessage.rewardShards !== undefined && mapMessage.rewardShards > 0 && (
                    <p className="map-reward">
                      {mapMessage.rewardLabel ?? 'Награда'}:{' '}
                      <strong className="nav-shard-inline">
                        <PixelShard /> +{mapMessage.rewardShards} {pluralShards(mapMessage.rewardShards)}
                      </strong>
                    </p>
                  )}
                </div>
              )}
            </section>

            <section
              id="pane-task"
              className="task-pane"
              role={compact ? 'tabpanel' : undefined}
              aria-label={compact ? undefined : 'Задание'}
              aria-labelledby={compact ? 'tab-task' : undefined}
              hidden={compact && pane !== 'task'}
              tabIndex={-1}
            >
              <GrimoirePanel
                key={`${currentLevelId}_${creatorPlayActive ? 'play' : 'edit'}`}
                level={level}
                world={world}
                selectedObjectId={selectedObjectId}
                draftSlots={draftSlots[activeObjectId] ?? {}}
                draftParsons={draftParsons[activeObjectId] ?? []}
                unlockedEnglishIds={save.unlockedEnglishIds}
                ravenMessage={ravenMessage}
                familiarSkin={familiarSkin}
                gauntletSkin={gauntletSkin}
                hintIndex={hintIndex}
                creatorBridge={
                  currentLevelId === '1.10'
                    ? {
                        config: creatorConfig,
                        brush: creatorBrush,
                        playActive: creatorPlayActive,
                        creations: save.creations,
                        onChangeBrush: setCreatorBrush,
                        onChangeConfig: updateCreatorConfigLive,
                        onSaveCreation: handleSaveCreation,
                        onTogglePlay: (nextPlay) => {
                          setCreatorPlayActive(nextPlay);
                          dispatch({
                            type: 'INIT_LEVEL',
                            levelId: '1.10',
                            overrideDef: compileCustomMazeToLevel(creatorConfig, nextPlay),
                          });
                        },
                      }
                    : undefined
                }
                shooterBridge={
                  currentLevelId === '2.10'
                    ? {
                        onSaveProject: handleSaveShooterProject,
                        onWinProduct: handleWinProduct,
                      }
                    : undefined
                }
                arenaBridge={
                  currentLevelId === '3.10'
                    ? {
                        onSaveProject: handleSaveArenaProject,
                        onWinProduct: handleWinProduct,
                      }
                    : undefined
                }
                alchemyBridge={
                  currentLevelId === '4.10'
                    ? {
                        onSaveProject: handleSaveAlchemyProject,
                        onWinProduct: handleWinProduct,
                      }
                    : undefined
                }
                arcadeBridge={
                  currentLevelId === '5.10'
                    ? {
                        onSaveProject: handleSaveArcadeProject,
                        onWinProduct: handleWinProduct,
                      }
                    : undefined
                }
                rpgBridge={
                  currentLevelId === '6.10'
                    ? {
                        onSaveProject: handleSaveRpgProject,
                        onWinProduct: handleWinProduct,
                        onOpenPatent: () => setModal('patent'),
                      }
                    : undefined
                }
                onSelectObject={(id) => {
                  walkQueueRef.current = [];
                  synth8bit.beamScan();
                  dispatch({ type: 'SELECT_OBJECT', objectId: id });
                }}
                onUnlockEnglishRune={handleUnlockEnglishRune}
                onEnglishMistake={handleEnglishMistake}
                onAnswerFirewall={handleAnswerFirewall}
                onUpdateSlot={(key, value) => {
                  synth8bit.runeClick();
                  dispatch({ type: 'UPDATE_SLOT', objectId: activeObjectId, key, value });
                }}
                onUpdateParsons={(next) => {
                  synth8bit.runeClick();
                  dispatch({ type: 'UPDATE_PARSONS', objectId: activeObjectId, lines: next });
                }}
                onScan={handleScan}
                onReturnToMap={compact ? () => switchPane('map', true) : undefined}
                onCompile={handleCompile}
                onReset={() => {
                  synth8bit.runeClick();
                  selectLevel(currentLevelId);
                }}
                onRequestHint={handleRequestHint}
              />
            </section>
          </div>
        </main>
      </div>

      {toastText && !dialogOpen && <div role="status" className="game-toast">{toastText}</div>}
      {modal === 'onboarding' && <OnboardingModal onClose={dismissOnboarding} />}

      {modal === 'levelMap' && (
        <LevelMapModal
          currentLevelId={currentLevelId}
          save={save}
          mentorMode={mentorMode}
          onToggleMentorMode={() => {
            synth8bit.runeClick();
            setMentorMode((m) => !m);
          }}
          onSelectLevel={(id) => {
            synth8bit.runeClick();
            selectLevel(id);
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'camp' && (
        <CampModal
          save={save}
          onClose={() => setModal('none')}
          onOpenCampWorld={() => {
            synth8bit.runeClick();
            setModal('campWorld');
          }}
          onBuyOrEquip={handleBuyOrEquip}
        />
      )}

      {modal === 'campWorld' && (
        <CampWorldModal
          save={save}
          onSavePlacements={handleSavePlacements}
          onTriggerPropAction={(target) => {
            if (target === 'codex' || target === 'achievements' || target === 'arena') {
              setModal('codex');
            } else {
              setModal('camp');
            }
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'codex' && (
        <CodexModal
          save={save}
          mentorMode={mentorMode}
          onToggleMentorMode={() => {
            synth8bit.runeClick();
            setMentorMode((m) => !m);
          }}
          onToggleAi={() => {
            synth8bit.runeClick();
            commitSave((cur) => ({ ...cur, aiEnabled: !cur.aiEnabled }));
          }}
          onCompleteContract={handleCompleteContract}
          onOpenSphinx={() => setModal('sphinx')}
          onOpenPatent={() => setModal('patent')}
          onClose={() => setModal('none')}
          onCompleteQuizWord={handleCompleteQuizWord}
          onRecordRuneSrs={handleRecordRuneSrs}
          onResetAllProgress={() => {
            const cleared = clearSaveData(committedSaveRef.current);
            committedSaveRef.current = cleared;
            saveRef.current = cleared;
            setSave(cleared);
            setCreatorPlayActive(false);
            selectLevel('1.1');
            setModal('onboarding');
          }}
        />
      )}

      {modal === 'patent' && (
        <PatentExportModal save={save} onClose={() => setModal('none')} />
      )}

      {modal === 'sphinx' && (
        <SphinxRiftModal
          save={save}
          onPlayGeneratedRoom={(cfg) => {
            setCreatorConfig(cfg);
            setCreatorPlayActive(true);
            dispatch({
              type: 'INIT_LEVEL',
              levelId: '1.10',
              overrideDef: compileCustomMazeToLevel(cfg, true),
            });
          }}
          onClose={() => setModal('none')}
        />
      )}

      {victorySummary && (
        <VictoryModal
          level={level}
          starsEarned={victorySummary.starsEarned}
          shardsEarned={victorySummary.shardsEarned}
          totalShards={save.shards}
          secretFound={victorySummary.secretFound}
          solutionVariant={victorySummary.solutionVariant}
          newAchievements={victorySummary.newAchievements}
          newBestiary={victorySummary.newBestiary}
          nextLevelLabel={nextLevelId}
          onNextLevel={() => {
            if (nextLevelId) selectLevel(nextLevelId);
          }}
          onReplay={() => {
            if (currentLevelId === '1.10') {
              dispatch({
                type: 'INIT_LEVEL',
                levelId: '1.10',
                overrideDef: compileCustomMazeToLevel(creatorConfig, true),
              });
            } else {
              selectLevel(currentLevelId);
            }
          }}
          onClose={() => dispatch({ type: 'SET_VICTORY', summary: null })}
        />
      )}
    </>
  );
}

export default App;
