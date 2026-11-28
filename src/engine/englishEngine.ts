import type { EnglishRuneDef, SrsState } from '../types/game';

const INTERVAL_HOURS = [12, 24, 72, 168, 336];

export function recordRuneReview(
  prev: SrsState | undefined,
  correct: boolean,
  nowMs = Date.now(),
): SrsState {
  if (!correct) {
    return {
      strength: Math.max(1, (prev?.strength ?? 1) - 1),
      streak: 0,
      lastReviewedAt: nowMs,
      nextDueAt: nowMs + 3600_000,
    };
  }
  const nextStrength = Math.min(5, (prev?.strength ?? 0) + 1);
  const hours = INTERVAL_HOURS[Math.max(0, nextStrength - 1)] ?? 24;
  return {
    strength: nextStrength,
    streak: (prev?.streak ?? 0) + 1,
    lastReviewedAt: nowMs,
    nextDueAt: nowMs + hours * 3600_000,
  };
}

export function isRuneDue(srs: SrsState | undefined, nowMs = Date.now()): boolean {
  if (!srs) return true;
  return nowMs >= srs.nextDueAt;
}

export function getDueRuneIds(
  unlockedIds: string[],
  srsMap: Record<string, SrsState>,
  nowMs = Date.now(),
): string[] {
  return unlockedIds.filter((id) => isRuneDue(srsMap[id], nowMs));
}

export function getRuneMasteryLabel(
  srs: SrsState | undefined,
  nowMs = Date.now(),
): { label: string; due: boolean } {
  if (!srs) return { label: 'новая', due: true };
  const due = isRuneDue(srs, nowMs);
  if (due) return { label: 'тускнеет — пора повторить', due: true };
  if (srs.strength >= 4) return { label: `закреплено · уровень ${srs.strength}/5`, due: false };
  return { label: `изучено · уровень ${srs.strength}/5`, due: false };
}

export function buildQuizRunes(
  allRunes: EnglishRuneDef[],
  unlockedIds: string[],
  srsMap: Record<string, SrsState>,
  quizzedIds: string[],
  nowMs = Date.now(),
): EnglishRuneDef[] {
  const unlocked = allRunes.filter((r) => unlockedIds.includes(r.id));
  const prioritized = unlocked.filter(
    (r) => !quizzedIds.includes(r.id) || isRuneDue(srsMap[r.id], nowMs),
  );
  return prioritized.length > 0 ? prioritized : unlocked;
}
