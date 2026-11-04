const emojiPattern = /[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\u20E3\u{1F3FB}-\u{1F3FF}]/gu;

export function sanitizeChatPreview(value) {
  return String(value || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\\\[[\s\S]*?\\\]/g, ' ')
    .replace(/\\\([\s\S]*?\\\)/g, ' ')
    .replace(/\$[^$\n]*\$/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\\[a-zA-Z]+(?:\*?)|\\([^\s])/g, '$1')
    .replace(/[{}]/g, '')
    .replace(/(^|\s)#{1,6}\s*/g, '$1')
    .replace(/(^|\s)>+\s*/g, '$1')
    .replace(/(^|\s)(?:[-+*]|\d+\.)\s+/g, '$1')
    .replace(/[*_~`]/g, '')
    .replace(emojiPattern, '')
    .replace(/\s+/g, ' ')
    .trim();
}
