export const GRID_COLS = 12;
export const GRID_ROWS = 10;
export const TILE_SIZE = 48;
export const CANVAS_WIDTH = GRID_COLS * TILE_SIZE; // 576
export const CANVAS_HEIGHT = GRID_ROWS * TILE_SIZE; // 480

export type ChapterNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type LevelId = string;

export type TileType =
  | 'floor'
  | 'wall'
  | 'cracked_wall'
  | 'lava'
  | 'torch_wall'
  | 'portal'
  | 'pit'
  | 'rune_track';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Position {
  x: number;
  y: number;
}

export type EntityVisualType =
  | 'boulder'
  | 'bridge'
  | 'guard'
  | 'golem_key'
  | 'ballista'
  | 'barrier'
  | 'goblin'
  | 'chest'
  | 'terminal'
  | 'cauldron'
  | 'turret'
  | 'boss_core'
  | 'anvil'
  | 'dummy'
  | 'trophy'
  | 'archivist';

export type SlotType = 'int' | 'bool' | 'str';

export interface SlotDefinition {
  key: string;
  type: SlotType;
  label: string;
  ruMeaning: string;
  defaultValue: string;
  comment?: string;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}

export interface FirewallOption {
  id: string;
  text: string;
  isCorrect: boolean;
  feedback: string;
}

export interface FirewallQuestion {
  id: string;
  title: string;
  prompt: string;
  codeSnippet: string[];
  options: FirewallOption[];
}

export interface ParsonsBlock {
  id: string;
  code: string;
  ruHint: string;
  comment?: string;
  isDistractor?: boolean;
  distractorHint?: string;
}

export interface ParsonsActiveItem {
  blockId: string;
  indent: number; // 0 or 1 (4 spaces)
}

export interface PythonTokenPaletteItem {
  id: string;
  label: string;
  insertText: string;
  hint?: string;
}

export interface InspectableObject {
  id: string;
  name: string;
  displayName: string;
  visualType: EntityVisualType;
  x: number;
  y: number;
  mode: 'modify' | 'parsons' | 'python' | 'exam' | 'creator' | 'shooter' | 'arena' | 'alchemy' | 'arcade' | 'rpg';
  loreDesc: string;
  passportFacts: string[];
  runeIds: string[];
  firewall?: FirewallQuestion;
  readOnlyHeader?: string[];
  readOnlyFooter?: string[];
  slots?: SlotDefinition[];
  parsonsPool?: ParsonsBlock[];
  initialPythonCode?: string;
  pythonTokens?: PythonTokenPaletteItem[];
  pythonTaskGoal?: string;
}

export interface ChestDef {
  id: string;
  x: number;
  y: number;
  shards: number;
  secret?: boolean;
  label: string;
}

export interface NpcDef {
  id: string;
  visualType: 'goblin';
  x: number;
  y: number;
  label: string;
}

export interface LevelDef {
  id: LevelId;
  chapter?: ChapterNumber;
  kind?: 'puzzle' | 'exam' | 'product';
  productKind?: 'maze_safe' | 'shooter' | 'arena' | 'alchemy' | 'arcade' | 'mini_rpg';
  numberLabel: string;
  title: string;
  subtitle: string;
  conceptTag: string;
  storyIntro: string;
  objectiveText: string;
  map: TileType[][];
  heroStart: Position;
  portalPos: Position;
  chests: ChestDef[];
  npcs: NpcDef[];
  objects: InspectableObject[];
  initialRavenGreeting: string;
  socraticHints: string[];
  bestiaryUnlockIds: string[];
  parCompiles: number;
  showCoordinates?: boolean;
}

export type RavenMood = 'neutral' | 'thinking' | 'happy' | 'warning' | 'alert';

export interface RavenMessage {
  id: string;
  mood: RavenMood;
  title: string;
  text: string;
  codeHint?: string;
  rewardShards?: number;
  rewardLabel?: string;
}

export interface ObjectRuntimeState {
  id: string;
  x: number;
  y: number;
  isFixed: boolean;
  hasGlitch: boolean;
  slots: Record<string, string>;
  parsonsActive: ParsonsActiveItem[];
  pythonCode?: string;
  firewallPassed: boolean;
  firewallAttempts: number;
}

export interface DoubleRunTrace {
  runNumber: 1 | 2;
  startX: number;
  steps: number[];
  finalX: number;
  success: boolean;
  reason: string;
}

export interface PyWorldCommand {
  kind: 'log' | 'bridge' | 'torch' | 'move' | 'attack' | 'shield' | 'heal' | 'spawn' | 'score' | 'unlock';
  args: Array<number | string | boolean>;
  lineNumber: number;
}

export interface PyStepSnapshot {
  step: number;
  lineNumber: number;
  codeLine: string;
  variables: Record<string, string>;
  output?: string;
  command?: PyWorldCommand;
}

export interface PyRunResult {
  success: boolean;
  steps: PyStepSnapshot[];
  commands: PyWorldCommand[];
  logs: string[];
  finalVariables: Record<string, unknown>;
  returnValue?: unknown;
  errorType?: 'SyntaxError' | 'IndentationError' | 'NameError' | 'TypeError' | 'ValueError' | 'IndexError' | 'InfiniteLoopError' | 'RuntimeError';
  errorLine?: number;
  errorMessage?: string;
}

export interface RuntimeWorldState {
  levelId: LevelId;
  tiles: TileType[][];
  hero: Position & { facing: Direction };
  objects: Record<string, ObjectRuntimeState>;
  openedChests: string[];
  defeatedNpcs: string[];
  portalOpen: boolean;
  alarmActive: boolean;
  secretTriggered: boolean;
  solutionVariant: 'retarget' | 'stealth' | 'secret' | 'standard' | null;
  compilesCount: number;
  errorsCount: number;
  won: boolean;
  doubleRunTraces?: DoubleRunTrace[];
  pyTraceSteps?: PyStepSnapshot[];
  golemDisplayPos?: Position;
  lastBallistaTarget?: Position;
  litCoords?: Position[];
}

export type CanvasVfxType =
  | 'stabilize_wave'
  | 'glitch_burst'
  | 'boulder_smash'
  | 'bolt_shot'
  | 'chest_spark'
  | 'step_dust';

export interface CanvasVfx {
  id: string;
  type: CanvasVfxType;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  color: string;
  createdAt: number;
  durationMs: number;
}

export interface LevelProgressEntry {
  completed: boolean;
  stars: number;
  bestCompiles: number;
  secretFound: boolean;
  solutionVariant?: string;
}

export interface SrsState {
  strength: number; // 0..5
  streak: number;
  lastReviewedAt: number;
  nextDueAt: number;
}

export interface ErrorStats {
  nameError: number;
  valueError: number;
  typeError: number;
  indentError: number;
  logicError: number;
  infiniteLoop: number;
}

export interface CustomMazeObjectConfig {
  id: string;
  type: 'boulder' | 'guard';
  x: number;
  y: number;
  initialWeight?: number;
  password?: string;
}

export interface CustomMazeConfig {
  title: string;
  rows: string[]; // 10 rows x 12 cols
  heroStart: Position;
  portalPos: Position;
  chests: Position[];
  objects: CustomMazeObjectConfig[];
}

export interface CustomCreationV1 {
  id: string;
  title: string;
  kind: 'maze_safe' | 'shooter' | 'arena' | 'alchemy' | 'arcade' | 'mini_rpg';
  createdAt: number;
  updatedAt: number;
  validated: boolean;
  config: CustomMazeConfig | Record<string, unknown>;
}

export interface CampPlacement {
  itemId: string;
  x: number;
  y: number;
  label: string;
}

export interface SaveData {
  version: number;
  shards: number;
  levelProgress: Record<LevelId, LevelProgressEntry>;
  equippedCloak: string;
  equippedGauntlet: string;
  equippedFamiliar: string;
  equippedHat: string;
  equippedTrail: string;
  unlockedShopIds: string[];
  unlockedBestiaryIds: string[];
  unlockedAchievements: string[];
  unlockedEnglishIds: string[];
  quizzedEnglishIds: string[];
  englishSrs: Record<string, SrsState>;
  creations: CustomCreationV1[];
  campPlacements: CampPlacement[];
  statsForParent: ErrorStats;
  chapterExams: Record<string, boolean>;
  guildRank: string;
  dailyContractsCompleted: string[];
  aiEnabled: boolean;
  muted: boolean;
  showTouchControls: boolean;
  onboardingSeen: boolean;
  resetEpoch?: number;
}

export type ShopCategory = 'cloak' | 'gauntlet' | 'familiar' | 'hat' | 'trail' | 'camp_prop';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  desc: string;
  cost: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface BestiaryCard {
  id: string;
  title: string;
  chapter: number;
  syntaxTag: string;
  shortRule: string;
  exampleCode: string;
  exampleNote: string;
  locked?: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  iconKey: string;
  rewardShards: number;
}

export type EnglishModeType = 'decode' | 'listen' | 'spell' | 'match';

export interface EnglishRuneDef {
  id: string;
  word: string;
  speakText: string;
  transcription: string;
  translation: string;
  options: [string, string, string];
  correctIndex: number;
  mnemonic: string;
  codeExample: string;
  chapterLevel: LevelId;
  modeType?: EnglishModeType;
  spellMask?: string; // e.g. 'ch_rge'
  spellMissing?: string; // e.g. 'a'
  spellChoices?: string[]; // e.g. ['a', 'e', 'o', 'u']
  matchPrompt?: string;
}

export interface CompileResult {
  success: boolean;
  world: RuntimeWorldState;
  raven: RavenMessage;
  vfx: CanvasVfx[];
  sound: 'compileWave' | 'glitch' | 'boulderSmash' | 'arrowShot';
  newlyUnlockedAchievements: string[];
  isErrorInterception?: boolean;
  errorCategory?: keyof ErrorStats;
}
