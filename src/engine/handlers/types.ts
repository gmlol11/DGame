import type {
  CanvasVfx,
  CompileResult,
  LevelDef,
  LevelId,
  ObjectRuntimeState,
  ParsonsActiveItem,
  RuntimeWorldState,
  SaveData,
} from '../../types/game';

export interface CompileContext {
  world: RuntimeWorldState;
  level: LevelDef;
  obj: ObjectRuntimeState;
  draftSlots: Record<string, string>;
  draftParsons: ParsonsActiveItem[];
  save: SaveData;
  gauntletAccentColor: string;
  makeVfx: (
    type: CanvasVfx['type'],
    x: number,
    y: number,
    color: string,
    durationMs?: number,
    targetX?: number,
    targetY?: number,
  ) => CanvasVfx;
}

export type ObjectCompileHandler = (ctx: CompileContext) => CompileResult;

export type LevelHandlerRegistry = Partial<Record<LevelId, Record<string, ObjectCompileHandler>>>;
