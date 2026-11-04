// Pomožne funkcije za Tutorja. Pogovori in sporočila se zdaj shranjujejo na
// strežniku (po uporabnikih), odjemalec pa odgovore prejema kot pretočni NDJSON.
// Največje število prikazanih pogovorov na odjemalcu (strežnik hrani vse).
export const MAX_CHATS = 20;

async function apiError(res) {
  let message = 'Prišlo je do napake na strežniku.';
  try {
    const data = await res.json();
    if (data && data.error) message = data.error;
  } catch {
    /* telo ni JSON */
  }
  const err = new Error(message);
  err.status = res.status;
  return err;
}

export async function listChats() {
  const res = await fetch('/api/chats', { credentials: 'include' });
  if (!res.ok) throw await apiError(res);
  const data = await res.json();
  return Array.isArray(data.chats) ? data.chats : [];
}

export async function createChat(title) {
  const res = await fetch('/api/chats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
    credentials: 'include',
  });
  if (!res.ok) throw await apiError(res);
  const data = await res.json();
  return data.chat;
}

export async function getChat(id) {
  const res = await fetch(`/api/chats/${encodeURIComponent(id)}`, {
    credentials: 'include',
  });
  if (!res.ok) throw await apiError(res);
  const data = await res.json();
  return data.chat;
}

export async function renameChat(id, title) {
  const res = await fetch(`/api/chats/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
    credentials: 'include',
  });
  if (!res.ok) throw await apiError(res);
  const data = await res.json();
  return data.chat;
}

export async function generateChatTitle(id, content) {
  const res = await fetch(`/api/chats/${encodeURIComponent(id)}/title`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
    credentials: 'include',
  });
  if (!res.ok) throw await apiError(res);
  const data = await res.json();
  return data.chat;
}

export async function deleteChat(id) {
  const res = await fetch(`/api/chats/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) throw await apiError(res);
}

// Pošlje novo sporočilo v pogovor in sproti kliče onDelta z vsakim koščkom.
// Vrne { tokens } (novo stanje kreditov) ali null.
export async function sendMessage(chatId, { text, image }, onDelta) {
  const res = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, image }),
    credentials: 'include',
  });

  if (!res.ok) {
    throw await apiError(res);
  }
  if (!res.body) {
    throw new Error('Strežnik ni vrnil odgovora.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let tokens = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const s = line.trim();
      if (!s) continue;
      let evt;
      try {
        evt = JSON.parse(s);
      } catch {
        continue;
      }
      if (evt.type === 'reasoning') onDelta('reasoning', evt.delta);
      else if (evt.type === 'text') onDelta('text', evt.delta);
      else if (evt.type === 'done') tokens = typeof evt.tokens === 'number' ? evt.tokens : null;
      else if (evt.type === 'error') throw new Error(evt.message || 'Prišlo je do napake.');
    }
  }

  return { tokens };
}

// Če model vrne LaTeX oklepaje \[ ... \] ali \( ... \) namesto dolarskih,
// jih pretvori v $$ ... $$ oz. $ ... $, da jih remark-math pravilno izriše.
export function fixMathDelimiters(text) {
  if (!text) return text;
  return text
    .replaceAll('\\[', () => '$$')
    .replaceAll('\\]', () => '$$')
    .replaceAll('\\(', () => '$')
    .replaceAll('\\)', () => '$');
}

// Prebere sliko, jo pomanjša in vrne kot JPEG data URL (base64).
export function compressImage(file, maxSize = 1280, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Slike ni bilo mogoče prebrati.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Datoteka ni veljavna slika.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(reader.result);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
