import {
  listMessages,
  addMessage,
} from '../database/db.js';
import { rateLimit, spendTokensForTutorMessage } from '../accounts/users.js';
import { streamTutor, friendlyAiError } from '../ai/ai.js';
import {
  applySecurityHeaders,
  clientIp,
  readJson,
  sendError,
  sendApiError,
} from './http.js';
import { buildAiInput, cleanText, MAX_MESSAGE_TEXT, MAX_IMAGE_CHARS } from './validation.js';
import { RATE } from './rate-limits.js';

export async function handleChatMessage(req, res, user, chatId) {
  await rateLimit(`ai:tutor:user:${user.id}`, RATE.tutorUser);
  await rateLimit(`ai:tutor:ip:${clientIp(req)}`, RATE.tutorIp);
  const body = await readJson(req);
  const text = cleanText(body.text, MAX_MESSAGE_TEXT);
  const image =
    typeof body.image === 'string' && body.image.startsWith('data:image/')
      ? body.image.slice(0, MAX_IMAGE_CHARS)
      : null;
  if (!text && !image) {
    return sendError(res, 400, 'Sporočilo je prazno.');
  }

  let charged;
  try {
    charged = await spendTokensForTutorMessage(user.id, chatId, { role: 'user', text, image });
  } catch (err) {
    return sendApiError(res, err);
  }
  if (!charged) return sendError(res, 404, 'Pogovor ne obstaja.');
  const { message: userMsg, remaining } = charged;

  const history = await listMessages(user.id, chatId);
  const aiMessages = buildAiInput(history);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  applySecurityHeaders(res);
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const write = (obj) => {
    try {
      res.write(JSON.stringify(obj) + '\n');
    } catch {
      /* povezava je že zaprta */
    }
  };

  let reasoning = '';
  let fullText = '';
  try {
    for await (const chunk of streamTutor(aiMessages)) {
      if (chunk.type === 'reasoning') {
        reasoning += chunk.delta;
        write({ type: 'reasoning', delta: chunk.delta });
      } else if (chunk.type === 'text') {
        fullText += chunk.delta;
        write({ type: 'text', delta: chunk.delta });
      }
    }
    const assistantMsg = await addMessage(user.id, chatId, {
      role: 'assistant',
      text: fullText,
      reasoning,
    });
    write({ type: 'done', tokens: remaining, userMessage: userMsg, assistantMessage: assistantMsg });
  } catch (err) {
    if (fullText) {
      await addMessage(user.id, chatId, { role: 'assistant', text: fullText, reasoning }).catch(() => {});
    }
    write({ type: 'error', message: friendlyAiError(err) });
  }
  res.end();
}

