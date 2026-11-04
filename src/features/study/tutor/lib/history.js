import { sanitizeChatPreview } from '../../../../../shared/chatPreview.js';
import { MAX_CHATS } from './tutor.js';

const timeFmt = new Intl.DateTimeFormat('sl-SI', { hour: '2-digit', minute: '2-digit' });
const dayMonthFmt = new Intl.DateTimeFormat('sl-SI', { day: 'numeric', month: 'long' });
const dayMonthYearFmt = new Intl.DateTimeFormat('sl-SI', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function formatTime(ts) {
  return timeFmt.format(new Date(ts));
}

function dayLabel(ts) {
  const now = new Date();
  const date = new Date(ts);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const thatDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diff = Math.round((today - thatDay) / 86400000);
  if (diff <= 0) return 'Danes';
  if (diff === 1) return 'Včeraj';
  return date.getFullYear() === now.getFullYear()
    ? dayMonthFmt.format(date)
    : dayMonthYearFmt.format(date);
}

export function groupByDay(list) {
  const groups = [];
  const newestFirst = [...list].sort(
    (a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)
  );
  for (const chat of newestFirst) {
    const label = dayLabel(chat.updatedAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(chat);
    else groups.push({ label, items: [chat] });
  }
  return groups;
}

export function readSkeletonGroups(count) {
  try {
    const raw = localStorage.getItem('znam_chat_groups');
    if (raw != null) {
      const sizes = JSON.parse(raw);
      if (
        Array.isArray(sizes) &&
        sizes.every((size) => Number.isInteger(size) && size > 0) &&
        sizes.reduce((total, size) => total + size, 0) <= MAX_CHATS
      ) {
        return sizes;
      }
    }
  } catch {
    /* Fall back to the previously stored chat count. */
  }
  return count > 0 ? [count] : [];
}

export function writeSkeletonGroups(list) {
  try {
    const sizes = groupByDay(list).map((group) => group.items.length);
    localStorage.setItem('znam_chat_groups', JSON.stringify(sizes));
  } catch {
    /* Ignore unavailable storage. */
  }
}

export function previewText(text, image) {
  const preview = sanitizeChatPreview(text);
  if (preview) return preview;
  return image ? 'Slika' : '';
}

export function friendlyError(err) {
  if (err?.message) return err.message;
  return 'Prišlo je do napake. Poskusi znova.';
}
