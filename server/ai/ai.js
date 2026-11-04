// Strežniška plast za DeepSeek (Tutor in pretvorba slik v flashcarde).
// API ključ živi samo na strežniku; odjemalec klice opravi prek /api/ai/*.
import OpenAI from 'openai';

const MODEL = 'deepseek-flash';

const SYSTEM_PROMPT = `Ti si Znam, prijazen in potrpežljiv slovenski inštruktor za dijake.
- Vedno odgovarjaj v slovenščini.
- Snov razloži jasno in korak za korakom, po potrebi s primeri.
- Uporabljaj Markdown za oblikovanje: naslove, sezname, tabele in poudarke.
- Matematične izraze zapisuj strogo v LaTeX in izključno z dolarskimi oklepaji: kratke izraze v besedilu med $...$ (v eni vrstici), samostojne enačbe med $$...$$ (vsaka v svoji vrstici, s prazno vrstico pred in za njo). Ne uporabljaj \\[ ... \\] ali \\( ... \\). 
- Ko uporabnik prosi za graf ali je graf koristen za razlago, ga izriši z namenskim fenced blokom \`graph\` z veljavnim JSON-om. Osnovna oblika je {"title":"Naslov","xLabel":"x","yLabel":"y","series":[{"name":"f(x)","points":[[-2,4],[-1,1],[0,0],[1,1],[2,4]]}]}. Nizi so privzeto črte, njihove točke uredi po x; pri funkcijah dodaj približno 30–60 točk za gladko krivuljo. Za ločene podatkovne točke uporabi \`"type":"scatter"\` in številske koordinate, na primer {"name":"Meritve","type":"scatter","points":[[1,2],[2,3],[3,2.5]]}; točk ne poveži. Za stolpčni graf uporabi samo nize tipa \`"bar"\` z oznako kategorije in številčno vrednostjo, na primer {"name":"Prodaja","type":"bar","points":[["Pomlad",12],["Poletje",20]]}; uporabi največ 12 kategorij. Po želji določi meje osi z \`"xRange":[-5,5]\` in/ali \`"yRange":[-10,10]\` (natančno dve številki v naraščajočem vrstnem redu; xRange ni za stolpčne grafe, yRange stolpčnega grafa pa mora vključevati nič). Pri prekinitvi črte vstavi \`[null,null]\` v points, na primer [[-2,-1],[-1,-1],[null,null],[1,1],[2,1]], da ne povežeš območij prek asimptote ali vrzeli. Uporabi več nizov za primerjavo. V graf vstavi samo veljaven JSON in končne številčne vrednosti.
- Bodi spodbuden in prijazen ter ne preveč dolg.`;

const EXTRACT_SYSTEM_PROMPT = `Ti si Znam, pomočnik za učenje, ki iz slik zapiskov sestavlja flashcarde (učne kartice).

Iz priložene slike izlušči ključne pojme in jih zapiši kot flashcarde.

Odgovori IZKLJUČNO z veljavnim JSON poljem — brez uvoda, brez pojasnil in brez markdown oznak. Natančna oblika:

[
  { "type": "oneway", "front": "vprašanje ali pojem", "back": "odgovor ali razlaga" },
  { "type": "twoway", "front": "pojem", "back": "kratka, enoznačna razlaga" },
  { "type": "cloze", "front": "Mitoza se konča z nastankom dveh celic.", "back": "dveh celic" }
]

Pravila:
- Besedilo naj bo v slovenščini.
- Izberi vrsto kartice glede na snov; uporabljaj samo "oneway", "twoway" ali "cloze".
- "oneway" uporabi za običajno kratko vprašanje in jasen odgovor.
- "twoway" uporabi le, kadar sta obe strani kratki, enoznačni in se smiselno prikličeta v obe smeri.
- "cloze" uporabi za pomembno besedo ali frazo v stavku, ki vsebuje dovolj konteksta za ugibanje. "front" mora vsebovati celoten stavek, "back" pa točen manjkajoči del, ki se v stavku pojavi natanko enkrat.
- Če tip ni očiten ali bi bila obratna stran dvoumna, izberi "oneway".
- Če na sliki ni prepoznavne snovi, vrni prazno polje [].`;

let client = null;

function getClient() {
  // Ključ beremo sproti (ne ob nalaganju modula), ker se .env naloži
  // šele po importih — glej server/runtime/dev-server.js.
  const apiKey = process.env.DEEPSEEK_API_KEY || '';
  if (!apiKey) {
    throw new Error('Manjka API ključ. Nastavi DEEPSEEK_API_KEY v okolju (npr. .env).');
  }
  if (!client) {
    const baseURL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
    client = new OpenAI({
      apiKey,
      baseURL,
    });
  }
  return client;
}

// Pretvori notranja sporočila v OpenAI (Chat Completions) obliko.
export function toApiMessages(messages) {
  return (Array.isArray(messages) ? messages : [])
    .filter((m) => m.role === 'user' || (m.role === 'assistant' && m.text && m.text.trim() !== ''))
    .map((m) => {
      if (m.role === 'user') {
        const blocks = [];
        if (m.image) blocks.push({ type: 'image_url', image_url: { url: m.image } });
        if (m.text) blocks.push({ type: 'text', text: m.text });
        return { role: 'user', content: blocks };
      }
      return { role: 'assistant', content: m.text };
    });
}

// Asinhroni generator: oddaja { type: 'reasoning'|'text', delta }.
export async function* streamTutor(messages) {
  const client = getClient();
  const stream = await client.chat.completions.create({
    model: MODEL,
    max_tokens: 8192,
    messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...toApiMessages(messages)],
    stream: true,
  });

  for await (const chunk of stream) {
    const delta = chunk.choices?.[0]?.delta;
    if (!delta) continue;
    if (delta.reasoning_content) yield { type: 'reasoning', delta: delta.reasoning_content };
    if (delta.content) yield { type: 'text', delta: delta.content };
  }
}

export async function generateChatTitle(content) {
  const client = getClient();
  const completion = await client.chat.completions.create({
    model: MODEL,
    max_tokens: 64,
    thinking: { type: 'disabled' },
    messages: [
      {
        role: 'system',
        content: 'Iz vsebine ustvari jasen, naraven in uporabniku razumljiv naslov pogovora v slovenščini. Prepoznaj glavno temo ali uporabnikovo potrebo, bodi dovolj konkreten, da naslov pomaga prepoznati pogovor, in uporabi največ 8 besed. Izogibaj se splošnim naslovom, kot so »Pogovor« ali »Vprašanje«. Vrni samo naslov, brez narekovajev, uvoda ali Markdowna.',
      },
      { role: 'user', content },
    ],
  });

  const title = completion.choices?.[0]?.message?.content?.trim();
  if (!title) throw new Error('Umetna inteligenca ni ustvarila naslova pogovora.');
  return title.slice(0, 100);
}

// Iz besedila modela varno izlušči seznam flashcardov.
// Ob neveljavnem izpisu modela vrnemo enotno, uporabniku prijazno sporočilo.
export function parseCardsJson(text) {
  const INVALID = 'Prišlo je do napake. Poskusi znova.';
  if (typeof text !== 'string') throw new Error(INVALID);

  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '');

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(INVALID);
  }

  let parsed;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new Error(INVALID);
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.cards)
      ? parsed.cards
      : null;

  if (!list) throw new Error(INVALID);

  return list
    .map((c) => ({
      front: String(c && c.front != null ? c.front : '').trim(),
      back: String(c && c.back != null ? c.back : '').trim(),
      type: ['twoway', 'cloze'].includes(c?.type) ? c.type : 'oneway',
    }))
    .filter(
      (c) =>
        c.front &&
        c.back &&
        (c.type !== 'cloze' || c.front.split(c.back).length === 2)
    );
}

// Pošlje sliko modelu in vrne seznam flashcardov [{ front, back }].
export async function extractCards(imageDataUrl) {
  const client = getClient();
  const completion = await client.chat.completions.create({
    model: MODEL,
    max_tokens: 8192,
    messages: [
      { role: 'system', content: EXTRACT_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: imageDataUrl } },
          { type: 'text', text: 'Sestavi flashcarde iz teh zapiskov.' },
        ],
      },
    ],
  });

  const content = completion?.choices?.[0]?.message?.content;
  return parseCardsJson(content);
}

// Prijazno sporočilo za napake modela.
export function friendlyAiError(err) {
  const status = err?.status;
  if (status === 401 || status === 403) return 'Neveljaven API ključ za umetno inteligenco.';
  if (status === 429) return 'Preveč zahtev za umetno inteligenco. Poskusi znova čez trenutek.';
  if (err?.message) return err.message;
  return 'Prišlo je do napake pri umetni inteligenci. Poskusi znova.';
}
