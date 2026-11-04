// Pomožne funkcije za samodejno ustvarjanje flashcardov iz slik.
// Pretvorbo opravi strežnik (DeepSeek), ki ob tem porabi 2 kredita.
// Pošlje sliko na strežnik in vrne { cards, tokens }.
export async function extractCardsFromImage(imageDataUrl) {
  const res = await fetch('/api/ai/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageDataUrl }),
    credentials: 'include',
  });

  if (!res.ok) {
    let message = 'Prišlo je do napake na strežniku.';
    try {
      const data = await res.json();
      if (data && data.error) message = data.error;
    } catch {
      /* telo ni JSON */
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  return {
    cards: Array.isArray(data.cards) ? data.cards : [],
    tokens: typeof data.tokens === 'number' ? data.tokens : null,
  };
}
