// Stanje in logika aplikacije, ločeno od prikaza (AppShell).
import { useEffect, useState } from 'react';
import { makeId, writeSkeletonCount } from '../shared/lib/utils.js';
import { api } from '../shared/lib/api.js';
import { buildPracticeSelection } from '../practice/lib/practice.js';
import { readUiSoundsEnabled, setUiSoundsEnabled } from '../shared/lib/sounds.js';
import { pickUnusedDeckColor } from '../../../../shared/deckColors.js';
import { nav } from '../shared/content.js';

export function useAppState({ user, onSignOut } = {}) {
  const [page, setPage] = useState('decks');
  const [pageTransition, setPageTransition] = useState('');
  const [activeDeckId, setActiveDeckId] = useState(null);
  const [deckAnim, setDeckAnim] = useState('');
  const [practiceDeckId, setPracticeDeckId] = useState(null);
  const [practiceCards, setPracticeCards] = useState(null);
  const [chooserDeckId, setChooserDeckId] = useState(null);
  const [decks, setDecks] = useState([]);
  const [toast, setToast] = useState(null);
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'light'
  );
  const [soundsEnabled, setSoundsEnabled] = useState(readUiSoundsEnabled);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(null);
  const [tokens, setTokens] = useState(user?.tokens ?? 0);
  const [nextTopUpHours, setNextTopUpHours] = useState(user?.nextTopUpHours ?? null);
  const [shareRequests, setShareRequests] = useState([]);
  const [sharingDeck, setSharingDeck] = useState(null);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('theme', next);
      } catch (e) {
        /* ignore */
      }
      return next;
    });
  };

  const toggleSounds = () => {
    setSoundsEnabled((previous) => {
      const next = !previous;
      setUiSoundsEnabled(next);
      return next;
    });
  };

  const showToast = (message, undo) => setToast({ message, undo });
  const hideToast = () => setToast(null);

  const fetchDecks = async () => {
    const data = await api('GET', '/decks');
    const next = Array.isArray(data.decks) ? data.decks : [];
    setDecks(next);
    setDbError(null);
    writeSkeletonCount('znam_deck_count', next.length);
    return next;
  };

  const reloadDecks = async () => {
    setLoading(true);
    try {
      await fetchDecks();
      return true;
    } catch (err) {
      if (err.status === 401) onSignOut?.();
      else setDbError(err.message || 'Baze ni bilo mogoče naložiti.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Tiho osveži komplete (brez polnega zaslona za nalaganje).
  const refreshDecks = async () => {
    try {
      return await fetchDecks();
    } catch (err) {
      if (err.status === 401) onSignOut?.();
      return null;
    }
  };

  // Osveži stanje kreditov s strežnika (dnevno polnjenje).
  const refreshTokens = async () => {
    try {
      const data = await api('GET', '/me');
      if (typeof data?.user?.tokens === 'number') setTokens(data.user.tokens);
      if (typeof data?.user?.nextTopUpHours === 'number') {
        setNextTopUpHours(data.user.nextTopUpHours);
      }
    } catch {
      /* ob napaki pusti trenutno vrednost */
    }
  };

  const applyTokens = (n) => {
    if (typeof n === 'number') setTokens(n);
  };

  // Sprejme ali zavrne zahtevo za deljenje kompleta.
  const respondShare = async (requestId, accept, request) => {
    setShareRequests((rs) => rs.filter((r) => r.id !== requestId));
    if (accept) {
      setSharingDeck({ requestId, name: request.deckName, deckId: null });
      showToast(`Komplet »${request.deckName}« se nalaga.`);
    }

    try {
      const data = await api('POST', '/shares/respond', { requestId, accept });
      if (accept) {
        if (data.deck) {
          setSharingDeck({ requestId, name: data.deck.name, deckId: data.deck.id });
          const refreshedDecks = await refreshDecks();
          if (refreshedDecks?.some((deck) => deck.id === data.deck.id)) {
            setSharingDeck(null);
            showToast(`Komplet »${data.deck.name}« je dodan.`);
          } else {
            showToast(`Komplet »${data.deck.name}« je sprejet, vendar ga še ni bilo mogoče naložiti.`);
          }
        } else if (data.status === 'gone') {
          setSharingDeck(null);
          showToast('Komplet je bil medtem izbrisan.');
        } else {
          setSharingDeck(null);
          showToast('Povabilo za komplet je bilo že obravnavano.');
        }
      }
      return true;
    } catch (err) {
      setSharingDeck(null);
      setShareRequests((rs) => [request, ...rs.filter((r) => r.id !== requestId)]);
      if (err.status === 401) {
        onSignOut?.();
        return false;
      }
      showToast(err.message || 'Prišlo je do napake.');
      return false;
    }
  };

  useEffect(() => {
    reloadDecks();
    refreshTokens();
  }, []);

  // Občasno preveri, ali so prišle nove zahteve za deljenje.
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const data = await api('GET', '/shares');
        if (!cancelled) setShareRequests(data.requests || []);
      } catch {
        /* ob napaki pusti trenutno stanje */
      }
    };
    poll();
    const timer = setInterval(poll, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Požene operacijo; ob napaki pokaže obvestilo in osveži podatke.
  const run = async (op) => {
    try {
      await op();
    } catch (err) {
      if (err.status === 401) {
        onSignOut?.();
        return;
      }
      showToast(err.message || 'Prišlo je do napake.');
      await reloadDecks();
    }
  };

  const startPractice = (deck) => {
    if (!deck || deck.cards.length === 0) {
      showToast('V kompletu še ni flashcardov.');
      return;
    }
    setChooserDeckId(deck.id);
  };

  const beginPractice = (deckId, config) => {
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) return;

    const selection = buildPracticeSelection(deck, config);
    if (selection.empty) {
      showToast('Za to izbiro ni flashcardov.');
      return;
    }

    setPracticeDeckId(deckId);
    setPracticeCards(selection.cards);
    setChooserDeckId(null);
  };

  const completePractice = (deckId, scores) => {
    const updatedAt = Date.now();
    setDecks((ds) =>
      ds.map((d) =>
        d.id === deckId
          ? {
              ...d,
              practised: d.practised + 1,
              updatedAt,
              cards: d.cards.map((c) =>
                scores && scores[c.id] !== undefined ? { ...c, score: scores[c.id] } : c
              ),
            }
          : d
      )
    );
    run(() => api('POST', `/decks/${deckId}/complete`, { scores }));
  };
  const resetDeckProgress = (deckId) => {
    const updatedAt = Date.now();
    setDecks((ds) =>
      ds.map((d) =>
        d.id === deckId
          ? { ...d, updatedAt, cards: d.cards.map((c) => ({ ...c, score: 0 })) }
          : d
      )
    );
    run(() => api('POST', `/decks/${deckId}/reset`));
  };

  // Kompleti
  const createDeck = (name) => {
    const usedColors = decks.map((d) => d.color).filter(Boolean);
    const deck = {
      id: makeId('d'),
      name,
      practised: 0,
      color: pickUnusedDeckColor(usedColors),
      updatedAt: Date.now(),
      cards: [],
    };
    setDecks((ds) => [...ds, deck]);
    run(() => api('POST', '/decks', { id: deck.id, name, color: deck.color }));
  };
  const renameDeck = (id, name) => {
    const updatedAt = Date.now();
    setDecks((ds) => ds.map((d) => (d.id === id ? { ...d, name, updatedAt } : d)));
    run(() => api('PATCH', `/decks/${id}`, { name }));
  };
  const setDeckColor = (id, color) => {
    const updatedAt = Date.now();
    setDecks((ds) => ds.map((d) => (d.id === id ? { ...d, color, updatedAt } : d)));
    run(() => api('PATCH', `/decks/${id}`, { color }));
  };
  const deleteDeck = (id) => {
    const deck = decks.find((d) => d.id === id);
    if (!deck) return;
    setDecks((ds) => ds.filter((d) => d.id !== id));
    showToast('Komplet izbrisan.', () => {
      setDecks((ds) => [...ds, { ...deck, updatedAt: Date.now() }]);
      run(() =>
        api('POST', '/decks', {
          id: deck.id,
          name: deck.name,
          practised: deck.practised,
          cards: deck.cards,
          color: deck.color,
        })
      );
    });
    run(() => api('DELETE', `/decks/${id}`));
  };

  // Flashcardi
  const addCard = (deckId, card) => {
    const updatedAt = Date.now();
    const newCard = {
      id: makeId('c'),
      front: card.front,
      back: card.back,
      type: card.type || 'oneway',
      score: 0,
    };
    setDecks((ds) =>
      ds.map((d) =>
        d.id === deckId ? { ...d, updatedAt, cards: [...d.cards, newCard] } : d
      )
    );
    run(() => api('POST', `/decks/${deckId}/cards`, { cards: [newCard] }));
  };
  const addCards = (deckId, cards) => {
    const updatedAt = Date.now();
    const newCards = cards.map((c) => ({
      id: makeId('c'),
      front: c.front,
      back: c.back,
      type: c.type || 'oneway',
      score: 0,
    }));
    setDecks((ds) =>
      ds.map((d) =>
        d.id === deckId ? { ...d, updatedAt, cards: [...d.cards, ...newCards] } : d
      )
    );
    run(() => api('POST', `/decks/${deckId}/cards`, { cards: newCards }));
  };
  const editCard = (deckId, cardId, patch) => {
    const updatedAt = Date.now();
    setDecks((ds) =>
      ds.map((d) =>
        d.id === deckId
          ? {
              ...d,
              updatedAt,
              cards: d.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
            }
          : d
      )
    );
    run(() => api('PATCH', `/cards/${cardId}`, patch));
  };
  const deleteCard = (deckId, cardId) => {
    const deck = decks.find((d) => d.id === deckId);
    const card = deck?.cards.find((c) => c.id === cardId);
    if (!card) return;
    const updatedAt = Date.now();
    setDecks((ds) =>
      ds.map((d) =>
        d.id === deckId
          ? { ...d, updatedAt, cards: d.cards.filter((c) => c.id !== cardId) }
          : d
      )
    );
    showToast('Flashcard izbrisan.', () => {
      setDecks((ds) =>
        ds.map((d) =>
          d.id === deckId
            ? { ...d, updatedAt: Date.now(), cards: [...d.cards, card] }
            : d
        )
      );
      run(() => api('POST', `/decks/${deckId}/cards`, { cards: [card] }));
    });
    run(() => api('DELETE', `/cards/${cardId}`));
  };
  const moveCard = (fromDeckId, cardId, toDeckId) => {
    const from = decks.find((d) => d.id === fromDeckId);
    const card = from?.cards.find((c) => c.id === cardId);
    if (!card) return;
    const updatedAt = Date.now();
    setDecks((ds) =>
      ds.map((d) => {
        if (d.id === fromDeckId) {
          return { ...d, updatedAt, cards: d.cards.filter((c) => c.id !== cardId) };
        }
        if (d.id === toDeckId) return { ...d, updatedAt, cards: [...d.cards, card] };
        return d;
      })
    );
    run(() => api('POST', `/cards/${cardId}/move`, { deckId: toDeckId }));
  };

  const activeDeck = decks.find((d) => d.id === activeDeckId);
  const practiceDeck = decks.find((d) => d.id === practiceDeckId);
  const chooserDeck = decks.find((d) => d.id === chooserDeckId);

  const navigate = (p) => {
    if (p !== page) {
      const currentIndex = nav.findIndex((item) => item.id === page);
      const nextIndex = nav.findIndex((item) => item.id === p);
      setPageTransition(nextIndex > currentIndex ? 'forward' : 'back');
    }
    setPage(p);
    setActiveDeckId(null);
    setDeckAnim('');
  };

  const openDeck = (id) => {
    setDeckAnim('enter-detail');
    setActiveDeckId(id);
  };

  const closeDeck = () => {
    setDeckAnim('enter-list');
    setActiveDeckId(null);
  };

  const exitPractice = () => {
    setPracticeDeckId(null);
    setPracticeCards(null);
  };

  const closeChooser = () => setChooserDeckId(null);

  return {
    page,
    pageTransition,
    activeDeck,
    deckAnim,
    practiceDeck,
    practiceCards,
    chooserDeck,
    decks,
    toast,
    theme,
    toggleTheme,
    soundsEnabled,
    toggleSounds,
    showToast,
    hideToast,
    startPractice,
    beginPractice,
    completePractice,
    resetDeckProgress,
    createDeck,
    renameDeck,
    setDeckColor,
    deleteDeck,
    addCard,
    addCards,
    editCard,
    deleteCard,
    moveCard,
    navigate,
    openDeck,
    closeDeck,
    exitPractice,
    closeChooser,
    loading,
    dbError,
    retryLoad: reloadDecks,
    tokens,
    nextTopUpHours,
    refreshTokens,
    applyTokens,
    shareRequests,
    sharingDeck,
    respondShare,
  };
}
