import {
  CustomCreationV1,
  ErrorStats,
  LevelId,
  LevelProgressEntry,
  SaveData,
  SrsState,
} from '../types/game';

export const STORAGE_KEY = 'debug_gauntlet_save_v1';

export const EMPTY_ERROR_STATS: ErrorStats = {
  nameError: 0,
  valueError: 0,
  typeError: 0,
  indentError: 0,
  logicError: 0,
  infiniteLoop: 0,
};

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    shards: 20,
    levelProgress: {
      '1.1': { completed: false, stars: 0, bestCompiles: 0, secretFound: false },
      '1.2': { completed: false, stars: 0, bestCompiles: 0, secretFound: false },
      '1.3': { completed: false, stars: 0, bestCompiles: 0, secretFound: false },
      '1.4': { completed: false, stars: 0, bestCompiles: 0, secretFound: false },
      '1.5': { completed: false, stars: 0, bestCompiles: 0, secretFound: false },
    },
    equippedCloak: 'cloak_ranger',
    equippedGauntlet: 'gauntlet_brass',
    equippedFamiliar: 'familiar_raven',
    equippedHat: 'hat_none',
    equippedTrail: 'trail_dust',
    unlockedShopIds: ['cloak_ranger', 'gauntlet_brass', 'familiar_raven', 'hat_none', 'trail_dust', 'camp_codex_table'],
    unlockedBestiaryIds: ['var_int'],
    unlockedAchievements: [],
    unlockedEnglishIds: [],
    quizzedEnglishIds: [],
    englishSrs: {},
    creations: [],
    campPlacements: [
      { itemId: 'camp_codex_table', x: 3, y: 4, label: 'Стол Архивариуса' },
    ],
    statsForParent: { ...EMPTY_ERROR_STATS },
    chapterExams: {},
    guildRank: 'Ученик Перчатки',
    dailyContractsCompleted: [],
    aiEnabled: false,
    muted: false,
    showTouchControls: false,
    onboardingSeen: false,
    resetEpoch: 0,
  };
}

export function migrateV1ToV2(parsed: Partial<SaveData> | null | undefined): SaveData {
  const def = createDefaultSave();
  if (!parsed) return def;

  const mergedProgress = { ...def.levelProgress } as Record<LevelId, LevelProgressEntry>;
  for (const [id, entry] of Object.entries(parsed.levelProgress ?? {})) {
    if (!entry) continue;
    const base = mergedProgress[id] ?? { completed: false, stars: 0, bestCompiles: 0, secretFound: false };
    mergedProgress[id] = { ...base, ...entry };
  }

  // Seed SRS records cleanly for words unlocked under v1 saves
  const now = Date.now();
  const unlockedEnglish = Array.from(new Set(parsed.unlockedEnglishIds ?? []));
  const quizzedEnglish = Array.from(new Set(parsed.quizzedEnglishIds ?? []));
  const englishSrs: Record<string, SrsState> = { ...(parsed.englishSrs ?? {}) };
  for (const wordId of unlockedEnglish) {
    if (!englishSrs[wordId]) {
      const quizzed = quizzedEnglish.includes(wordId);
      englishSrs[wordId] = {
        strength: quizzed ? 2 : 1,
        streak: quizzed ? 1 : 0,
        lastReviewedAt: now,
        nextDueAt: now + (quizzed ? 48 : 24) * 3600_000,
      };
    }
  }

  return {
    ...def,
    ...parsed,
    version: 2,
    levelProgress: mergedProgress,
    equippedHat: parsed.equippedHat ?? def.equippedHat,
    equippedTrail: parsed.equippedTrail ?? def.equippedTrail,
    unlockedShopIds: Array.from(new Set([...def.unlockedShopIds, ...(parsed.unlockedShopIds ?? [])])),
    unlockedBestiaryIds: Array.from(new Set([...def.unlockedBestiaryIds, ...(parsed.unlockedBestiaryIds ?? [])])),
    unlockedAchievements: Array.from(new Set(parsed.unlockedAchievements ?? [])),
    unlockedEnglishIds: unlockedEnglish,
    quizzedEnglishIds: quizzedEnglish,
    englishSrs,
    creations: Array.isArray(parsed.creations) ? parsed.creations : [],
    campPlacements:
      Array.isArray(parsed.campPlacements) && parsed.campPlacements.length > 0
        ? parsed.campPlacements
        : def.campPlacements,
    statsForParent: {
      ...EMPTY_ERROR_STATS,
      ...(parsed.statsForParent ?? {}),
    },
    chapterExams: { ...(parsed.chapterExams ?? {}) },
    guildRank: parsed.guildRank ?? def.guildRank,
    dailyContractsCompleted: Array.from(new Set(parsed.dailyContractsCompleted ?? [])),
    aiEnabled: Boolean(parsed.aiEnabled),
    resetEpoch: parsed.resetEpoch ?? 0,
  };
}

export function loadSaveData(storage?: Pick<Storage, 'getItem'>): SaveData {
  if (typeof window === 'undefined' && !storage) {
    return createDefaultSave();
  }
  try {
    const target = storage ?? window.localStorage;
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return migrateV1ToV2(parsed);
  } catch {
    return createDefaultSave();
  }
}

function mergeSrsMaps(
  a: Record<string, SrsState>,
  b: Record<string, SrsState>,
): Record<string, SrsState> {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Record<string, SrsState> = {};
  for (const key of keys) {
    const sa = a[key];
    const sb = b[key];
    if (!sa) out[key] = sb;
    else if (!sb) out[key] = sa;
    else {
      out[key] = sa.lastReviewedAt >= sb.lastReviewedAt ? sa : sb;
    }
  }
  return out;
}

function mergeCreations(a: CustomCreationV1[], b: CustomCreationV1[]): CustomCreationV1[] {
  const byId = new Map<string, CustomCreationV1>();
  for (const item of [...a, ...b]) {
    const existing = byId.get(item.id);
    if (!existing || item.updatedAt >= existing.updatedAt) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((x, y) => y.updatedAt - x.updatedAt);
}

export function mergeSaveWithDisk(
  disk: SaveData,
  nextSave: SaveData,
  prevCommitted?: SaveData,
): SaveData {
  const diskEpoch = disk.resetEpoch ?? 0;
  const nextEpoch = nextSave.resetEpoch ?? 0;
  if (diskEpoch > nextEpoch) {
    const base = migrateV1ToV2(disk);
    if (prevCommitted) {
      if (nextSave.muted !== prevCommitted.muted) base.muted = nextSave.muted;
      if (nextSave.showTouchControls !== prevCommitted.showTouchControls) {
        base.showTouchControls = nextSave.showTouchControls;
      }
    }
    return base;
  }

  const levelIds = new Set([
    ...Object.keys(disk.levelProgress),
    ...Object.keys(nextSave.levelProgress),
  ]);

  const mergedProgress = { ...disk.levelProgress } as Record<LevelId, LevelProgressEntry>;
  for (const lvlId of levelIds) {
    const a = disk.levelProgress[lvlId] ?? { completed: false, stars: 0, bestCompiles: 0, secretFound: false };
    const b = nextSave.levelProgress[lvlId] ?? { completed: false, stars: 0, bestCompiles: 0, secretFound: false };
    const bestCompiles =
      a.bestCompiles > 0 && b.bestCompiles > 0
        ? Math.min(a.bestCompiles, b.bestCompiles)
        : Math.max(a.bestCompiles, b.bestCompiles);
    mergedProgress[lvlId] = {
      completed: a.completed || b.completed,
      stars: Math.max(a.stars, b.stars),
      bestCompiles,
      secretFound: a.secretFound || b.secretFound,
      solutionVariant: b.solutionVariant ?? a.solutionVariant,
    };
  }

  const shardDelta = prevCommitted ? nextSave.shards - prevCommitted.shards : nextSave.shards - disk.shards;
  const mergedShards = Math.max(0, prevCommitted ? disk.shards + shardDelta : Math.max(disk.shards, nextSave.shards));

  const pickChanged = <K extends keyof SaveData>(key: K): SaveData[K] => {
    if (!prevCommitted) return nextSave[key];
    return nextSave[key] !== prevCommitted[key] ? nextSave[key] : disk[key];
  };

  const mergedExams = { ...disk.chapterExams, ...nextSave.chapterExams };
  for (const key of Object.keys(mergedExams)) {
    mergedExams[key] = Boolean(disk.chapterExams[key] || nextSave.chapterExams[key]);
  }

  return {
    ...disk,
    version: 2,
    shards: mergedShards,
    levelProgress: mergedProgress,
    equippedCloak: pickChanged('equippedCloak'),
    equippedGauntlet: pickChanged('equippedGauntlet'),
    equippedFamiliar: pickChanged('equippedFamiliar'),
    equippedHat: pickChanged('equippedHat'),
    equippedTrail: pickChanged('equippedTrail'),
    aiEnabled: pickChanged('aiEnabled'),
    guildRank: pickChanged('guildRank'),
    campPlacements: pickChanged('campPlacements'),
    muted: pickChanged('muted'),
    showTouchControls: pickChanged('showTouchControls'),
    onboardingSeen: disk.onboardingSeen || nextSave.onboardingSeen,
    unlockedShopIds: Array.from(new Set([...disk.unlockedShopIds, ...nextSave.unlockedShopIds])),
    unlockedBestiaryIds: Array.from(new Set([...disk.unlockedBestiaryIds, ...nextSave.unlockedBestiaryIds])),
    unlockedAchievements: Array.from(new Set([...disk.unlockedAchievements, ...nextSave.unlockedAchievements])),
    unlockedEnglishIds: Array.from(new Set([...disk.unlockedEnglishIds, ...nextSave.unlockedEnglishIds])),
    quizzedEnglishIds: Array.from(new Set([...disk.quizzedEnglishIds, ...nextSave.quizzedEnglishIds])),
    englishSrs: mergeSrsMaps(disk.englishSrs, nextSave.englishSrs),
    creations: mergeCreations(disk.creations, nextSave.creations),
    statsForParent: {
      nameError: Math.max(disk.statsForParent.nameError, nextSave.statsForParent.nameError),
      valueError: Math.max(disk.statsForParent.valueError, nextSave.statsForParent.valueError),
      typeError: Math.max(disk.statsForParent.typeError, nextSave.statsForParent.typeError),
      indentError: Math.max(disk.statsForParent.indentError, nextSave.statsForParent.indentError),
      logicError: Math.max(disk.statsForParent.logicError, nextSave.statsForParent.logicError),
      infiniteLoop: Math.max(disk.statsForParent.infiniteLoop, nextSave.statsForParent.infiniteLoop),
    },
    chapterExams: mergedExams,
    dailyContractsCompleted: Array.from(
      new Set([...disk.dailyContractsCompleted, ...nextSave.dailyContractsCompleted]),
    ),
    resetEpoch: Math.max(diskEpoch, nextEpoch),
  };
}

export function persistSaveData(
  data: SaveData,
  prevCommitted?: SaveData,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): SaveData {
  if (typeof window === 'undefined' && !storage) return data;
  try {
    const target = storage ?? window.localStorage;
    const rawDisk = target.getItem(STORAGE_KEY);
    const merged = rawDisk
      ? mergeSaveWithDisk(migrateV1ToV2(JSON.parse(rawDisk) as Partial<SaveData>), data, prevCommitted)
      : data;
    target.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return data;
  }
}

export function clearSaveData(
  prevSave?: SaveData,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): SaveData {
  const currentDisk = loadSaveData(storage);
  const nextEpoch = Math.max(prevSave?.resetEpoch ?? 0, currentDisk.resetEpoch ?? 0) + 1;
  const fresh: SaveData = { ...createDefaultSave(), resetEpoch: nextEpoch };
  if (typeof window !== 'undefined' || storage) {
    try {
      const target = storage ?? window.localStorage;
      target.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore quota / private mode failures
    }
  }
  return fresh;
}

export function subscribeSaveStorage(onExternalChange: (latest: SaveData) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      onExternalChange(migrateV1ToV2(JSON.parse(event.newValue) as Partial<SaveData>));
    } catch {
      // Ignore malformed storage payload
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

const ORDERED_UNLOCK_CHAIN: LevelId[] = [
  '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7', '1.8', '1.9', '1.10',
  '2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '2.7', '2.8', '2.9', '2.10',
  '3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '3.8', '3.9', '3.10',
  '4.1', '4.2', '4.3', '4.4', '4.5', '4.6', '4.7', '4.8', '4.9', '4.10',
  '5.1', '5.2', '5.3', '5.4', '5.5', '5.6', '5.7', '5.8', '5.9', '5.10',
  '6.1', '6.2', '6.3', '6.4', '6.5', '6.6', '6.7', '6.8', '6.9', '6.10',
];

export function isLevelUnlocked(levelId: LevelId, save: SaveData): boolean {
  if (levelId === '1.1') return true;
  const idx = ORDERED_UNLOCK_CHAIN.indexOf(levelId);
  if (idx <= 0) return false;
  const prevId = ORDERED_UNLOCK_CHAIN[idx - 1];
  // Starting a next chapter is unlocked after completing the exam (X.9) OR product (X.10) of previous chapter
  if (levelId.endsWith('.1') && prevId.endsWith('.10')) {
    const chapterNum = Number.parseInt(prevId.split('.')[0], 10);
    return (
      Boolean(save.levelProgress[`${chapterNum}.9`]?.completed) ||
      Boolean(save.levelProgress[prevId]?.completed)
    );
  }
  return Boolean(save.levelProgress[prevId]?.completed);
}
