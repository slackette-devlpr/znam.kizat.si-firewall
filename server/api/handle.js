// Shared REST API router for the local server and Vercel.
import {
  initDb,
  listDecks,
  createDeck,
  renameDeck,
  setDeckColor,
  deleteDeck,
  addCards,
  getCard,
  updateCard,
  deleteCard,
  moveCard,
  applyScores,
  resetDeckProgress,
  listChats,
  getChat,
  createChat,
  renameChat,
  deleteChat,
  createShareRequest,
  listPendingShares,
  resolveShareRequest,
} from '../database/db.js';
import {
  ApiError,
  normalizeEmail,
  getUserByEmail,
  getUserWithTokens,
  createVerificationCode,
  verifyCode,
  completeRegistration,
  login,
  changePassword,
  requestPasswordReset,
  resetPassword,
  deleteAccount,
  deleteSession,
  spendTokens,
  rateLimit,
  EXTRACT_COST,
} from '../accounts/users.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../accounts/mail.js';
import { generateChatTitle, extractCards, friendlyAiError } from '../ai/ai.js';
import {
  readJson,
  applySecurityHeaders,
  sendJson,
  sendError,
  clientIp,
  appBaseUrl,
  setSessionCookie,
  clearSessionCookie,
  getSessionToken,
  getAuthUser,
  sendApiError,
} from './http.js';
import {
  cleanText,
  cleanId,
  cleanCardInput,
  cleanDeckColor,
  MAX_DECK_NAME,
  MAX_CARD_TEXT,
  MAX_CHAT_TITLE,
  MAX_MESSAGE_TEXT,
  MAX_IMAGE_CHARS,
} from './validation.js';
import { handleChatMessage } from './tutor.js';
import { RATE } from './rate-limits.js';

// Omejitve pogostosti (15-minutno okno) za prijavo, registracijo in AI.


export async function handleApi(req, res) {
  try {
    await initDb();
  } catch (err) {
    console.error(err);
    return sendError(res, 500, 'Baza ni na voljo.');
  }

  const url = new URL(req.url, 'http://localhost');
  // Na Vercelu rewrites preusmerijo /api/* na api/index.js in pravo pot
  // posredujejo prek ?__path=... (catch-all [...path] je Next.js konvencija,
  // ki pri navadnih Vercel funkcijah ne ujame gnezdenih poti). Lokalno in
  // kadar parametra ni, se pot prebere neposredno iz naslova.
  const forwarded = url.searchParams.get('__path');
  const path = forwarded !== null ? forwarded : url.pathname;
  const parts = path.split('/').filter(Boolean); // npr. ['api','decks','abc']
  const seg = parts[0] === 'api' ? parts.slice(1) : parts;
  const method = (req.method || 'GET').toUpperCase();

  try {
    // --- Prijava in registracija (z omejitvijo pogostosti zahtev) ---
    if (seg[0] === 'auth') {
      if (seg.length === 2 && seg[1] === 'register' && method === 'POST') {
        const body = await readJson(req);
        const ip = clientIp(req);
        const normalized = normalizeEmail(body.email);
        await rateLimit(`reg:ip:${ip}`, RATE.registerIp);
        await rateLimit(`reg:em:${normalized}`, RATE.registerEmail);
        const { email, code } = await createVerificationCode(body.email);
        try {
          await sendVerificationEmail(email, code);
        } catch (err) {
          console.error('E-pošte ni bilo mogoče poslati:', err);
          return sendError(res, 502, 'Potrditvene kode ni bilo mogoče poslati. Poskusi znova čez trenutek.');
        }
        return sendJson(res, 200, { ok: true });
      }
      if (seg.length === 2 && seg[1] === 'verify' && method === 'POST') {
        const body = await readJson(req);
        const normalized = normalizeEmail(body.email);
        await rateLimit(`verify:ip:${clientIp(req)}`, RATE.verifyIp);
        await rateLimit(`verify:em:${normalized}`, RATE.verifyEmail);
        const result = await verifyCode(body.email, body.code);
        return sendJson(res, 200, {
          ok: true,
          email: result.email,
          registrationToken: result.registrationToken,
        });
      }
      if (seg.length === 2 && seg[1] === 'complete' && method === 'POST') {
        const body = await readJson(req);
        const result = await completeRegistration(body.registrationToken, body.password);
        setSessionCookie(req, res, result.token);
        return sendJson(res, 200, { user: result.user });
      }
      if (seg.length === 2 && seg[1] === 'login' && method === 'POST') {
        const body = await readJson(req);
        const normalized = normalizeEmail(body.email);
        await rateLimit(`login:ip:${clientIp(req)}`, RATE.loginIp);
        await rateLimit(`login:em:${normalized}`, RATE.loginEmail);
        const result = await login(body.email, body.password);
        setSessionCookie(req, res, result.token);
        return sendJson(res, 200, { user: result.user });
      }
      if (seg.length === 2 && seg[1] === 'logout' && method === 'POST') {
        const token = getSessionToken(req);
        if (token) await deleteSession(token);
        clearSessionCookie(req, res);
        return sendJson(res, 200, { ok: true });
      }
      if (seg.length === 2 && seg[1] === 'forgot-password' && method === 'POST') {
        const body = await readJson(req);
        const normalized = normalizeEmail(body.email);
        await rateLimit(`forgot:ip:${clientIp(req)}`, RATE.forgotIp);
        await rateLimit(`forgot:em:${normalized}`, RATE.forgotEmail);
        const result = await requestPasswordReset(body.email);
        if (result) {
          try {
            const resetUrl = `${appBaseUrl(req)}/?reset=${encodeURIComponent(result.token)}`;
            await sendPasswordResetEmail(result.email, resetUrl);
          } catch (err) {
            console.error('E-pošte za ponastavitev gesla ni bilo mogoče poslati:', err);
          }
        }
        // Ne razkrijemo, ali e-poštni naslov obstaja.
        return sendJson(res, 200, { ok: true });
      }
      if (seg.length === 2 && seg[1] === 'reset-password' && method === 'POST') {
        const body = await readJson(req);
        await rateLimit(`reset:ip:${clientIp(req)}`, RATE.resetIp);
        const result = await resetPassword(body.token, body.password);
        setSessionCookie(req, res, result.token);
        return sendJson(res, 200, { user: result.user });
      }
    }

    // --- Zahteve, ki potrebujejo prijavo ---
    const user = await getAuthUser(req);

    if (seg[0] === 'me' && method === 'GET') {
      if (!user) return sendError(res, 401, 'Prijavi se.');
      const profile = await getUserWithTokens(user.id);
      return sendJson(res, 200, {
        user: {
          email: profile.email,
          tokens: profile.tokens,
          nextTopUpHours: profile.nextTopUpHours,
        },
      });
    }

    if (seg[0] === 'auth' && seg[1] === 'change-password' && method === 'POST') {
      if (!user) return sendError(res, 401, 'Prijavi se.');
      const body = await readJson(req);
      const result = await changePassword(user.id, body.currentPassword, body.newPassword);
      setSessionCookie(req, res, result.token);
      return sendJson(res, 200, { ok: true });
    }

    if (seg[0] === 'auth' && seg[1] === 'delete' && method === 'POST') {
      if (!user) return sendError(res, 401, 'Prijavi se.');
      await deleteAccount(user.id);
      return sendJson(res, 200, { ok: true });
    }


    // --- Umetna inteligenca (poraba kreditov je na strežniku) ---
    if (seg[0] === 'ai') {
      if (seg[1] === 'extract' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        await rateLimit(`ai:extract:user:${user.id}`, RATE.extractUser);
        await rateLimit(`ai:extract:ip:${clientIp(req)}`, RATE.extractIp);
        const body = await readJson(req);
        const image =
          typeof body.image === 'string' && body.image.startsWith('data:image/')
            ? body.image.slice(0, MAX_IMAGE_CHARS)
            : null;
        if (!image) {
          return sendError(res, 400, 'Manjka slika.');
        }
        let remaining;
        try {
          remaining = await spendTokens(user.id, EXTRACT_COST);
        } catch (err) {
          return sendApiError(res, err);
        }
        try {
          const cards = await extractCards(image);
          return sendJson(res, 200, { cards, tokens: remaining });
        } catch (err) {
          return sendApiError(res, new ApiError(502, friendlyAiError(err)));
        }
      }
    }

    // --- Pogovori (Tutor) — vsi podatki so vezani na uporabnika ---
    if (seg[0] === 'chats') {
      if (seg.length === 1 && method === 'GET') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        return sendJson(res, 200, { chats: await listChats(user.id) });
      }
      if (seg.length === 1 && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const chat = await createChat(user.id, { title: cleanText(body.title, MAX_CHAT_TITLE) });
        return sendJson(res, 201, { chat });
      }
      if (seg.length === 2 && method === 'GET') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const chat = await getChat(user.id, seg[1]);
        if (!chat) return sendError(res, 404, 'Pogovor ne obstaja.');
        return sendJson(res, 200, { chat });
      }
      if (seg.length === 2 && method === 'PATCH') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const chat = await renameChat(user.id, seg[1], cleanText(body.title, MAX_CHAT_TITLE));
        if (!chat) return sendError(res, 404, 'Pogovor ne obstaja.');
        return sendJson(res, 200, { chat });
      }
      if (seg.length === 3 && seg[2] === 'title' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        await rateLimit(`ai:tutor:user:${user.id}`, RATE.tutorUser);
        await rateLimit(`ai:tutor:ip:${clientIp(req)}`, RATE.tutorIp);
        const chat = await getChat(user.id, seg[1]);
        if (!chat) return sendError(res, 404, 'Pogovor ne obstaja.');
        const body = await readJson(req);
        const content = cleanText(body.content, MAX_MESSAGE_TEXT);
        if (!content.trim()) return sendError(res, 400, 'Vsebina za naslov je prazna.');
        let title;
        try {
          title = await generateChatTitle(content);
        } catch (err) {
          return sendApiError(res, new ApiError(502, friendlyAiError(err)));
        }
        const renamed = await renameChat(user.id, seg[1], cleanText(title, MAX_CHAT_TITLE));
        if (!renamed) return sendError(res, 404, 'Pogovor ne obstaja.');
        return sendJson(res, 200, { chat: renamed });
      }
      if (seg.length === 2 && method === 'DELETE') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        await deleteChat(user.id, seg[1]);
        return sendJson(res, 200, { ok: true });
      }
      if (seg.length === 3 && seg[2] === 'messages' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        return handleChatMessage(req, res, user, seg[1]);
      }
    }


    // --- Kompleti (vsi podatki so vezani na prijavljenega uporabnika) ---
    if (seg[0] === 'decks') {
      if (seg.length === 1 && method === 'GET') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        return sendJson(res, 200, { decks: await listDecks(user.id) });
      }
      if (seg.length === 1 && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const name = cleanText(body.name, MAX_DECK_NAME);
        if (!name) return sendError(res, 400, 'Komplet potrebuje ime.');
        const cards = (Array.isArray(body.cards) ? body.cards : []).map(cleanCardInput);
        const deck = await createDeck(user.id, {
          id: cleanId(body.id),
          name,
          practised: Number(body.practised) || 0,
          cards,
          color: cleanDeckColor(body.color),
        });
        return sendJson(res, 201, { deck });
      }
      if (seg.length === 2 && method === 'PATCH') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        if (body.color !== undefined) {
          const color = cleanDeckColor(body.color);
          if (!color) return sendError(res, 400, 'Neveljavna barva kompleta.');
          const deck = await setDeckColor(user.id, seg[1], color);
          if (!deck) return sendError(res, 404, 'Komplet ne obstaja.');
          return sendJson(res, 200, { deck });
        }
        const deck = await renameDeck(user.id, seg[1], cleanText(body.name, MAX_DECK_NAME));
        if (!deck) return sendError(res, 404, 'Komplet ne obstaja.');
        return sendJson(res, 200, { deck });
      }
      if (seg.length === 2 && method === 'DELETE') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        await deleteDeck(user.id, seg[1]);
        return sendJson(res, 200, { ok: true });
      }
      if (seg.length === 3 && seg[2] === 'cards' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const cards = (Array.isArray(body.cards) ? body.cards : []).map(cleanCardInput);
        const created = await addCards(user.id, seg[1], cards);
        if (created === null) return sendError(res, 404, 'Komplet ne obstaja.');
        return sendJson(res, 201, { cards: created });
      }
      if (seg.length === 3 && seg[2] === 'complete' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const deck = await applyScores(user.id, seg[1], body.scores || {});
        if (!deck) return sendError(res, 404, 'Komplet ne obstaja.');
        return sendJson(res, 200, { deck });
      }
      if (seg.length === 3 && seg[2] === 'reset' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const deck = await resetDeckProgress(user.id, seg[1]);
        if (!deck) return sendError(res, 404, 'Komplet ne obstaja.');
        return sendJson(res, 200, { deck });
      }
    }

    // --- Flashcardi ---
    if (seg[0] === 'cards') {
      if (seg.length === 2 && method === 'PATCH') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const patch = {};
        if (body.front !== undefined) patch.front = cleanText(body.front, MAX_CARD_TEXT);
        if (body.back !== undefined) patch.back = cleanText(body.back, MAX_CARD_TEXT);
        if (body.type !== undefined) {
          if (!CARD_TYPES.has(body.type)) return sendError(res, 400, 'Neveljavna vrsta flashcarda.');
          patch.type = body.type;
        }
        if (body.score !== undefined) patch.score = body.score;
        if (patch.front !== undefined || patch.back !== undefined || patch.type !== undefined) {
          const existing = await getCard(user.id, seg[1]);
          if (!existing) return sendError(res, 404, 'Flashcard ne obstaja.');
          const front = patch.front ?? existing.front;
          const back = patch.back ?? existing.back;
          const type = patch.type ?? existing.type ?? 'oneway';
          if (type === 'cloze' && (!back || front.split(back).length !== 2)) {
            return sendError(
              res,
              400,
              'Odgovor pri kartici »Dopolni« mora biti v stavku natanko enkrat.'
            );
          }
        }
        const card = await updateCard(user.id, seg[1], patch);
        if (!card) return sendError(res, 404, 'Flashcard ne obstaja.');
        return sendJson(res, 200, { card });
      }
      if (seg.length === 2 && method === 'DELETE') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const ok = await deleteCard(user.id, seg[1]);
        if (!ok) return sendError(res, 404, 'Flashcard ne obstaja.');
        return sendJson(res, 200, { ok: true });
      }
      if (seg.length === 3 && seg[2] === 'move' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const card = await moveCard(user.id, seg[1], body.deckId);
        if (!card) return sendError(res, 404, 'Flashcard ali komplet ne obstaja.');
        return sendJson(res, 200, { card });
      }
    }

    // --- Deljenje kompletov s sošolci ---
    if (seg[0] === 'shares') {
      if (seg.length === 1 && method === 'GET') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const requests = await listPendingShares(user.id);
        return sendJson(res, 200, { requests });
      }
      if (seg.length === 1 && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const deckId = cleanId(body.deckId);
        const email = String(body.email || '').trim().toLowerCase();
        if (!deckId || !email) return sendError(res, 400, 'Manjka komplet ali e-poštni naslov.');
        const target = await getUserByEmail(email);
        if (!target) return sendError(res, 404, 'Uporabnika s tem e-poštnim naslovom še ni v Znam.');
        if (target.id === user.id) return sendError(res, 400, 'Kompleta ne moreš deliti s samim seboj.');
        const result = await createShareRequest(user.id, deckId, target.id);
        if (!result) return sendError(res, 404, 'Komplet ne obstaja.');
        return sendJson(res, 201, result);
      }
      if (seg.length === 2 && seg[1] === 'respond' && method === 'POST') {
        if (!user) return sendError(res, 401, 'Prijavi se.');
        const body = await readJson(req);
        const result = await resolveShareRequest(cleanId(body.requestId), user.id, Boolean(body.accept));
        if (!result) return sendError(res, 404, 'Zahteva ne obstaja.');
        return sendJson(res, 200, result);
      }
    }

    return sendError(res, 404, 'Neznan naslov.');
  } catch (err) {
    return sendApiError(res, err);
  }
}
