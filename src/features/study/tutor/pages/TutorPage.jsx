import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ImagePlus, ArrowUp, Trash2, X, Pencil, Sparkles } from 'lucide-react';
import { TutorConversation } from '../components/TutorConversation.jsx';
import { TutorHistory } from '../components/TutorHistory.jsx';
import { Sheet, SheetAction } from '../../shared/components/Sheet.jsx';
import { DeckNameSheet } from '../../decks/components/DeckNameSheet.jsx';
import {
  listChats,
  createChat,
  getChat,
  renameChat as apiRenameChat,
  deleteChat as apiDeleteChat,
  sendMessage,
  compressImage,
  generateChatTitle as apiGenerateChatTitle,
  MAX_CHATS,
} from '../lib/tutor.js';
import {
  makeId,
  hoursLabel,
  readSkeletonCount,
  writeSkeletonCount,
} from '../../shared/lib/utils.js';
import {
  friendlyError,
  groupByDay,
  previewText,
  readSkeletonGroups,
  writeSkeletonGroups,
} from '../lib/history.js';

export function TutorPage({ onToast, onTokensChange, tokens, nextTopUpHours }) {
  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [text, setText] = useState('');
  const [image, setImage] = useState(null);
  const [sending, setSending] = useState(false);
  const [chatAnim, setChatAnim] = useState('');
  const [chatOptions, setChatOptions] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [openingChatId, setOpeningChatId] = useState(null);
  const [skeletonChatCount] = useState(() => readSkeletonCount('znam_chat_count', 4));
  const [skeletonGroups] = useState(() => readSkeletonGroups(skeletonChatCount));
  const [query, setQuery] = useState('');
  const historyLoadedRef = useRef(false);

  const textareaRef = useRef(null);
  const fileRef = useRef(null);
  const scrollRef = useRef(null);
  const historyRef = useRef(null);
  const pendingScrollRef = useRef(null);

  useEffect(() => {
    if (historyLoadedRef.current) {
      writeSkeletonCount('znam_chat_count', chats.length);
      writeSkeletonGroups(chats);
    }
  }, [chats]);

  const trimmed = text.trim();
  const outOfTokens = (tokens ?? 0) <= 0;
  const canSend = (trimmed !== '' || image) && !sending && !outOfTokens;

  // Naloži seznam pogovorov ob prvem prikazu (shranjeni so na strežniku).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listChats();
        const next = list.slice(0, MAX_CHATS);
        if (!cancelled) setChats(next);
        historyLoadedRef.current = true;
        writeSkeletonCount('znam_chat_count', next.length);
        writeSkeletonGroups(next);
      } catch {
        /* prazno — napaka se pokaže ob interakciji */
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Samodejno večanje polja za vnos.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  // Drži pogled ob spodnjem robu med pisanjem odgovora.
  const lastMessage = activeChat?.messages[activeChat.messages.length - 1];
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && activeChat) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeChat?.id]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !activeChat) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (sending || nearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  }, [activeChat?.id, activeChat?.messages.length, lastMessage?.text, lastMessage?.reasoning, sending]);

  // Ob prvem prikazu se seznam začne na vrhu; ob vrnitvi obnovimo položaj.
  useLayoutEffect(() => {
    if (activeChat || historyLoading) return;
    const el = historyRef.current;
    if (!el) return;
    if (pendingScrollRef.current != null) {
      el.scrollTop = pendingScrollRef.current;
      pendingScrollRef.current = null;
    } else {
      el.scrollTop = 0;
    }
  }, [activeChat, historyLoading]);

  const runSend = async () => {
    if (!canSend) return;

    let chat = activeChat;
    const isFirstQuestion = !chat;
    if (!chat) {
      try {
        const created = await createChat('Nov pogovor');
        setChats((prev) => [created, ...prev].slice(0, MAX_CHATS));
        chat = { id: created.id, title: created.title, messages: [] };
        setActiveChat(chat);
        setChatAnim('enter');
      } catch (err) {
        onToast?.(friendlyError(err));
        return;
      }
    }

    const chatId = chat.id;
    const userMsg = { id: makeId('t'), role: 'user', text: trimmed, image: image || null };
    const assistantMsg = { id: makeId('t'), role: 'assistant', text: '' };

    setActiveChat((c) =>
      c ? { ...c, messages: [...c.messages, userMsg, assistantMsg] } : c
    );
    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? { ...c, updatedAt: Date.now(), preview: previewText(trimmed, image) }
          : c
      )
    );

    setText('');
    setImage(null);
    setSending(true);

    const applyDelta = (messageId, field, delta) => {
      setActiveChat((c) =>
        c
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === messageId ? { ...m, [field]: (m[field] || '') + delta } : m
              ),
            }
          : c
      );
    };

    const buffer = { reasoning: '', text: '' };
    let responseText = '';
    let timer = null;
    const flush = () => {
      if (buffer.reasoning) {
        const delta = buffer.reasoning;
        buffer.reasoning = '';
        applyDelta(assistantMsg.id, 'reasoning', delta);
      }
      if (buffer.text) {
        const delta = buffer.text;
        buffer.text = '';
        applyDelta(assistantMsg.id, 'text', delta);
      }
    };
    const onDelta = (field, delta) => {
      buffer[field] += delta;
      if (field === 'text') responseText += delta;
      if (timer == null) {
        timer = setTimeout(() => {
          timer = null;
          flush();
        }, 40);
      }
    };

    try {
      const result = await sendMessage(chatId, { text: trimmed, image: image || null }, onDelta);
      if (result && typeof result.tokens === 'number') onTokensChange?.(result.tokens);
      if (isFirstQuestion && responseText.trim()) {
        try {
          const answerExcerpt = responseText.trim().slice(0, 300);
          const titleSource = `Vprašanje: ${trimmed}\nOdgovor: ${answerExcerpt}`;
          const generated = await apiGenerateChatTitle(chatId, titleSource);
          setChats((prev) =>
            prev.map((c) => (c.id === chatId ? { ...c, title: generated.title } : c))
          );
          setActiveChat((c) => (c?.id === chatId ? { ...c, title: generated.title } : c));
        } catch (err) {
          onToast?.(friendlyError(err));
        }
      }
    } catch (err) {
      applyDelta(assistantMsg.id, 'text', `\n\n*${friendlyError(err)}*`);
    } finally {
      if (timer != null) clearTimeout(timer);
      flush();
      const assistantPreview = previewText(responseText, null);
      if (assistantPreview) {
        setChats((prev) =>
          prev.map((c) => (c.id === chatId ? { ...c, preview: assistantPreview } : c))
        );
      }
      setSending(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      runSend();
    }
  };

  const onPickImage = () => fileRef.current?.click();

  const onFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast?.('Izberi slikovno datoteko.');
      return;
    }
    try {
      const dataUrl = await compressImage(file);
      setImage(dataUrl);
    } catch (err) {
      onToast?.(err.message);
    }
  };

  const deleteChat = async (id) => {
    const summary = chats.find((c) => c.id === id);
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeChat?.id === id) setActiveChat(null);
    try {
      await apiDeleteChat(id);
      onToast?.('Pogovor izbrisan.');
    } catch (err) {
      if (summary) {
        setChats((prev) => [summary, ...prev].sort((a, b) => b.updatedAt - a.updatedAt));
      }
      onToast?.(friendlyError(err));
    }
  };

  const renameChat = async (id, name) => {
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title: name } : c)));
    if (activeChat?.id === id) setActiveChat((c) => (c ? { ...c, title: name } : c));
    try {
      await apiRenameChat(id, name);
    } catch (err) {
      onToast?.(friendlyError(err));
    }
  };

  const openChat = async (id) => {
    pendingScrollRef.current = historyRef.current?.scrollTop ?? 0;
    setOpeningChatId(id);
    try {
      const chat = await getChat(id);
      // Animacija in zamenjava pogleda se zgodita skupaj, da prehod zaigra enkrat.
      setChatAnim('enter');
      setActiveChat(chat);
    } catch (err) {
      onToast?.(friendlyError(err));
    } finally {
      setOpeningChatId(null);
    }
  };
  const backToList = () => {
    setChatAnim('enter-back');
    setActiveChat(null);
  };

  const q = query.trim().toLowerCase();
  const filtered = q
    ? chats.filter(
        (c) =>
          (c.title || '').toLowerCase().includes(q) ||
          (c.preview || '').toLowerCase().includes(q)
      )
    : chats;
  const groups = groupByDay(filtered);

  return (
    <div className="tutor">
      <div
        className={`tutor-view${chatAnim === 'enter' ? ' tutor-view--enter' : chatAnim === 'enter-back' ? ' tutor-view--enter-back' : ''}`}
        key={activeChat ? `chat-${activeChat.id}` : 'history'}
      >
        {activeChat ? (
          <TutorConversation
            chat={activeChat}
            sending={sending}
            scrollRef={scrollRef}
            onBack={backToList}
          />
        ) : (
          <TutorHistory
            historyRef={historyRef}
            historyLoading={historyLoading}
            skeletonGroups={skeletonGroups}
            chats={chats}
            query={query}
            onQueryChange={setQuery}
            groups={groups}
            openingChatId={openingChatId}
            onOpenChat={openChat}
            onOptions={setChatOptions}
          />
        )}
      </div>

      <div className="tutor-composer">
        {image && (
          <div className="tutor-composer__preview">
            <img src={image} alt="Izbrana slika" />
            <button
              type="button"
              className="tutor-composer__remove"
              onClick={() => setImage(null)}
              aria-label="Odstrani sliko"
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}

        {outOfTokens && (
          <p className="credit-note">
            <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Zmanjkalo ti je kreditov. +6 kreditov dobiš {hoursLabel(nextTopUpHours)}.</span>
          </p>
        )}

        <div className="tutor-composer__row">
          <button
            type="button"
            className="icon-btn tutor-composer__attach"
            onClick={onPickImage}
            aria-label="Dodaj sliko"
          >
            <ImagePlus size={24} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <textarea
            ref={textareaRef}
            className="tutor-composer__input"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Vprašaj svojega tutorja …"
            aria-label="Sporočilo tutorju"
          />

          <button
            type="button"
            className="tutor-send"
            onClick={runSend}
            disabled={!canSend}
            aria-label="Pošlji sporočilo"
          >
            <ArrowUp size={22} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>

        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFileChange} />
      </div>

      {chatOptions && (
        <Sheet title={chatOptions.title} onClose={() => setChatOptions(null)}>
          <div className="optionsmenu">
            <SheetAction
              className="optionsmenu__item"
              onAction={() => setRenaming(chatOptions)}
            >
              <Pencil size={24} strokeWidth={1.75} aria-hidden="true" />
              <span>Preimenuj</span>
            </SheetAction>
            <SheetAction
              className="optionsmenu__item optionsmenu__item--danger"
              onAction={() => deleteChat(chatOptions.id)}
            >
              <Trash2 size={24} strokeWidth={1.75} aria-hidden="true" />
              <span>Izbriši pogovor</span>
            </SheetAction>
          </div>
        </Sheet>
      )}

      {renaming && (
        <DeckNameSheet
          title="Preimenuj pogovor"
          label="Ime pogovora"
          initialValue={renaming.title}
          submitLabel="Shrani"
          onSubmit={(name) => {
            renameChat(renaming.id, name);
            onToast?.('Pogovor preimenovan.');
          }}
          onClose={() => setRenaming(null)}
        />
      )}
    </div>
  );
}
