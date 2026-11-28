import { ENGLISH_RUNE_MAP } from '../data/englishRunes';
import { createDefaultMazeConfig, validateCustomMaze } from './creator';
import { CustomMazeConfig } from '../types/game';

async function postAiJson<T>(path: string, payload: Record<string, unknown>): Promise<T | null> {
  if (typeof window === 'undefined' || window.location.protocol === 'file:') {
    return null;
  }
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { ok?: boolean; offlineFallback?: boolean } & T;
    if (!data.ok || data.offlineFallback) return null;
    return data;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function requestRavenReview(
  aiEnabled: boolean,
  params: { code: string; errorMsg: string; goal: string },
): Promise<{ text: string; source: 'gemini' | 'offline' }> {
  if (aiEnabled) {
    const remote = await postAiJson<{ hint: string }>('/api/ai/raven-review', params);
    if (remote?.hint) return { text: remote.hint, source: 'gemini' };
  }

  // Deterministic Socratic offline fallback
  if (params.errorMsg.includes('IndentationError')) {
    return {
      source: 'offline',
      text: 'Ворон (оффлайн-разбор): Проверь отступы (4 пробела) сразу после строки с двоеточием `:`.',
    };
  }
  if (params.errorMsg.includes('NameError')) {
    return {
      source: 'offline',
      text: 'Ворон (оффлайн-разбор): Похоже, переменная не объявлена или текстовому слову не хватает кавычек `"..."`.',
    };
  }
  return {
    source: 'offline',
    text: `Ворон (оффлайн-разбор): Сверь переменные в коде с задачей: «${params.goal}». Поможет Хроно-трассировщик!`,
  };
}

export async function requestSphinxDialog(
  aiEnabled: boolean,
  unlockedEnglishIds: string[],
  userText: string,
): Promise<{ reply: string; usedWords: string[]; source: 'gemini' | 'offline' }> {
  const words = unlockedEnglishIds
    .map((id) => ENGLISH_RUNE_MAP[id]?.word)
    .filter((w): w is string => Boolean(w));
  const safePool = words.length > 0 ? words : ['weight', 'push', 'open'];

  if (aiEnabled) {
    const remote = await postAiJson<{ reply: string }>('/api/ai/sphinx-chat', {
      unlockedWords: safePool,
      userText,
    });
    if (remote?.reply) {
      return { reply: remote.reply, usedWords: safePool.slice(0, 4), source: 'gemini' };
    }
  }

  // Offline strictly vocabulary-bound Sphinx challenge
  const lower = userText.trim().toLowerCase();
  const matched = safePool.find((w) => lower.includes(w.toLowerCase()));
  if (matched) {
    const rune = Object.values(ENGLISH_RUNE_MAP).find((r) => r.word.toLowerCase() === matched.toLowerCase());
    return {
      source: 'offline',
      usedWords: [matched],
      reply: `Сфинкс кивает: «"${matched}" means "${rune?.translation ?? matched}"!» Отличное знание своих рун. Назови ещё слово!`,
    };
  }

  const pick = safePool[Math.floor((lower.length + safePool.length) % safePool.length)];
  return {
    source: 'offline',
    usedWords: [pick],
    reply: `Сфинкс загадывает слово из твоего словаря: "${pick}"! Переведи или впиши "${pick}" в ответ.`,
  };
}

export async function generateRiftRoom(
  aiEnabled: boolean,
  theme: string,
  seed: number,
): Promise<{ config: CustomMazeConfig; source: 'gemini' | 'offline' }> {
  if (aiEnabled) {
    const remote = await postAiJson<{ room: { title?: string; rows?: string[] } }>('/api/ai/generate-room', { theme });
    if (remote?.room?.rows && remote.room.rows.length === 10) {
      const candidate: CustomMazeConfig = {
        ...createDefaultMazeConfig(),
        title: remote.room.title || `Разлом: ${theme}`,
        rows: remote.room.rows,
      };
      if (validateCustomMaze(candidate).ok) {
        return { config: candidate, source: 'gemini' };
      }
    }
  }

  // Guaranteed-passable procedural BFS Rift fallback
  const base = createDefaultMazeConfig();
  const rows: string[][] = [
    '############'.split(''),
    '#T##T##T##T#'.split(''),
    '#..........#'.split(''),
    '#..........#'.split(''),
    '#..........#'.split(''),
    '#.........P#'.split(''),
    '#..........#'.split(''),
    '#..........#'.split(''),
    '#T##T##T##T#'.split(''),
    '############'.split(''),
  ];
  for (let y = 2; y <= 7; y += 1) {
    for (let x = 2; x <= 9; x += 1) {
      if (y === 5) continue; // Keep horizontal corridor open for BFS guarantee
      const hash = (x * 13 + y * 7 + seed * 5) % 9;
      if (hash === 0) rows[y][x] = '#';
      else if (hash === 1) rows[y][x] = '~';
    }
  }
  const cfg: CustomMazeConfig = {
    ...base,
    title: `${theme} #${(seed % 99) + 1}`,
    rows: rows.map((r) => r.join('')),
    objects: [{ id: 'rift_guard', type: 'guard', x: 6, y: 5, password: 'Маги' }],
  };
  return { config: cfg, source: 'offline' };
}
