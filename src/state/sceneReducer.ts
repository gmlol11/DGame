import { LEVELS } from '../data/levels';
import { createInitialWorld } from '../engine/simulation';
import type {
  CanvasVfx,
  LevelDef,
  LevelId,
  ParsonsActiveItem,
  RavenMessage,
  RuntimeWorldState,
} from '../types/game';

export interface VictorySummary {
  starsEarned: number;
  shardsEarned: number;
  secretFound: boolean;
  solutionVariant: string | null;
  newAchievements: string[];
  newBestiary: string[];
}

export interface SceneState {
  currentLevelId: LevelId;
  world: RuntimeWorldState;
  selectedObjectId: string | null;
  draftSlots: Record<string, Record<string, string>>;
  draftParsons: Record<string, ParsonsActiveItem[]>;
  ravenMessage: RavenMessage;
  mapMessage: RavenMessage | null;
  hintIndex: number;
  vfxList: CanvasVfx[];
  victorySummary: VictorySummary | null;
}

export function buildSceneForDef(lvl: LevelDef): SceneState {
  const world = createInitialWorld(lvl);
  const draftSlots: Record<string, Record<string, string>> = {};
  const draftParsons: Record<string, ParsonsActiveItem[]> = {};
  for (const obj of lvl.objects) {
    const initial: Record<string, string> = { ...(world.objects[obj.id]?.slots ?? {}) };
    if (obj.initialPythonCode !== undefined && initial['code'] === undefined) {
      initial['code'] = obj.initialPythonCode;
    }
    draftSlots[obj.id] = initial;
    draftParsons[obj.id] = [];
  }
  return {
    currentLevelId: lvl.id,
    world,
    selectedObjectId: lvl.objects[0]?.id ?? null,
    draftSlots,
    draftParsons,
    ravenMessage: {
      id: `init_${lvl.id}_${Date.now()}`,
      mood: 'neutral',
      title: `Уровень ${lvl.numberLabel}`,
      text: lvl.initialRavenGreeting,
    },
    mapMessage: null,
    hintIndex: 0,
    vfxList: [],
    victorySummary: null,
  };
}

export function buildInitialSceneState(levelId: LevelId): SceneState {
  return buildSceneForDef(LEVELS[levelId]);
}

export type SceneAction =
  | { type: 'INIT_LEVEL'; levelId: LevelId; overrideDef?: LevelDef }
  | { type: 'SET_WORLD'; world: RuntimeWorldState }
  | { type: 'SELECT_OBJECT'; objectId: string | null }
  | { type: 'UPDATE_SLOT'; objectId: string; key: string; value: string }
  | { type: 'UPDATE_PARSONS'; objectId: string; lines: ParsonsActiveItem[] }
  | { type: 'SET_RAVEN'; message: RavenMessage }
  | { type: 'SET_MAP_MESSAGE'; message: RavenMessage | null }
  | { type: 'NEXT_HINT'; maxHints: number; message: RavenMessage }
  | { type: 'PUSH_VFX'; items: CanvasVfx[] }
  | { type: 'SET_VICTORY'; summary: VictorySummary | null };

export function sceneReducer(state: SceneState, action: SceneAction): SceneState {
  switch (action.type) {
    case 'INIT_LEVEL':
      return buildSceneForDef(action.overrideDef ?? LEVELS[action.levelId]);
    case 'SET_WORLD':
      return { ...state, world: action.world };
    case 'SELECT_OBJECT':
      return { ...state, selectedObjectId: action.objectId };
    case 'UPDATE_SLOT':
      return {
        ...state,
        draftSlots: {
          ...state.draftSlots,
          [action.objectId]: {
            ...(state.draftSlots[action.objectId] ?? {}),
            [action.key]: action.value,
          },
        },
      };
    case 'UPDATE_PARSONS':
      return {
        ...state,
        draftParsons: {
          ...state.draftParsons,
          [action.objectId]: action.lines,
        },
      };
    case 'SET_RAVEN':
      return { ...state, ravenMessage: action.message };
    case 'SET_MAP_MESSAGE':
      return { ...state, mapMessage: action.message };
    case 'NEXT_HINT':
      return {
        ...state,
        ravenMessage: action.message,
        hintIndex:
          state.hintIndex + 1 >= action.maxHints ? action.maxHints : state.hintIndex + 1,
      };
    case 'PUSH_VFX': {
      if (action.items.length === 0) return state;
      const now = performance.now ? performance.now() : Date.now();
      const alive = state.vfxList.filter((v) => now - v.createdAt < v.durationMs + 100);
      return { ...state, vfxList: [...alive, ...action.items] };
    }
    case 'SET_VICTORY':
      return { ...state, victorySummary: action.summary };
    default:
      return state;
  }
}
