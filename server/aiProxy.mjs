import http from 'node:http';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT ?? 8787);
const MODEL_FAST = process.env.GEMINI_FAST_MODEL ?? 'gemini-3.5-flash-lite';
const apiKey = process.env.GEMINI_API_KEY;
const aiClient = apiKey ? new GoogleGenAI({ apiKey }) : null;

function readJsonBody(req, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8') || '{}';
        resolve(JSON.parse(text));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

async function askGemini(systemInstruction, inputPrompt, responseFormat) {
  if (!aiClient) {
    return null;
  }
  const params = {
    model: MODEL_FAST,
    system_instruction: systemInstruction,
    input: inputPrompt,
    store: false,
  };
  if (responseFormat) {
    params.response_format = responseFormat;
    params.response_mime_type = 'application/json';
  }
  const interaction = await aiClient.interactions.create(params);
  return interaction.output_text ?? null;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    return;
  }

  try {
    if (req.url === '/api/ai/raven-review') {
      const code = String(body.code ?? '').slice(0, 1500);
      const errorMsg = String(body.errorMsg ?? '').slice(0, 300);
      const goal = String(body.goal ?? '').slice(0, 300);
      const reply = await askGemini(
        'Ты Ворон-Дебаггер — добрый наставник по Python для ребёнка 10–12 лет. Никогда не давай готовый полный код-ответ; дай 1-2 короткие наводящие подсказки по сути ошибки на русском.',
        `Цель: ${goal}\nОшибка: ${errorMsg}\nКод:\n${code}`,
      );
      if (!reply) return sendJson(res, 200, { ok: false, offlineFallback: true });
      return sendJson(res, 200, { ok: true, hint: reply.trim() });
    }

    if (req.url === '/api/ai/generate-room') {
      const theme = String(body.theme ?? 'Огненный Замок').slice(0, 80);
      const schema = {
        type: 'object',
        properties: {
          title: { type: 'string' },
          rows: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'rows'],
      };
      const raw = await askGemini(
        'Генерируй карту уровня 12x10 символов (# стена, . пол, ~ лава, P портал на (10,5), старт (1,5)). Обеспечь свободный путь от (1,5) к (10,5).',
        `Тема комнаты: ${theme}. Ровно 10 строк длиной 12 символов.`,
        schema,
      );
      if (!raw) return sendJson(res, 200, { ok: false, offlineFallback: true });
      const parsed = JSON.parse(raw);
      return sendJson(res, 200, { ok: true, room: parsed });
    }

    if (req.url === '/api/ai/sphinx-chat') {
      const unlockedWords = Array.isArray(body.unlockedWords) ? body.unlockedWords.slice(0, 40).join(', ') : 'key, open';
      const userText = String(body.userText ?? 'hello').slice(0, 200);
      const reply = await askGemini(
        `Ты дружелюбный Сфинкс-хранитель английских рун. Используй в английских фразах ТОЛЬКО эти слова: [${unlockedWords}] плюс простые связки (the, is, a, in, on), затем короткий перевод-подсказку на русском (макс 2 предложения).`,
        `Ученик сказал: ${userText}`,
      );
      if (!reply) return sendJson(res, 200, { ok: false, offlineFallback: true });
      return sendJson(res, 200, { ok: true, reply: reply.trim() });
    }

    if (req.url === '/api/ai/arena-commentary') {
      const summary = String(body.summary ?? 'Битва големов завершена!').slice(0, 300);
      const reply = await askGemini(
        'Ты комментатор Арены Боевых Големов в пиксельной RPG. Напиши бодрый 1-2 строчный комментарий боя на русском языке для ученика 10–12 лет.',
        summary,
      );
      if (!reply) return sendJson(res, 200, { ok: false, offlineFallback: true });
      return sendJson(res, 200, { ok: true, commentary: reply.trim() });
    }

    sendJson(res, 404, { ok: false, error: 'Not found' });
  } catch {
    sendJson(res, 200, { ok: false, offlineFallback: true });
  }
});

server.listen(PORT, () => {
  console.log(`[DGame AI Proxy] Listening on http://localhost:${PORT} (Gemini enabled: ${Boolean(aiClient)})`);
});
