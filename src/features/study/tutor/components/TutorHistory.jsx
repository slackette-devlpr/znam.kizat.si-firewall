import { Bot, MoreVertical, Search } from 'lucide-react';
import { Spinner } from '../../shared/components/Spinner.jsx';
import { formatTime } from '../lib/history.js';

function ChatSkeletonGroup({ size }) {
  return (
    <section className="chatgroup chatgroup--skeleton">
      <h2 className="chatgroup__title">
        <span className="skeleton skeleton--group-title" />
      </h2>
      <ul className="chatlist">
        {Array.from({ length: size }).map((_, i) => (
          <li key={i}>
            <div className="chatitem chatitem--skeleton">
              <div className="chatitem__hit">
                <div className="chatitem__top">
                  <span className="skeleton skeleton--title" />
                  <span className="skeleton skeleton--time" />
                </div>
                <span className="skeleton skeleton--preview" />
              </div>
              <span className="icon-btn icon-btn--small chatitem__options" aria-hidden="true">
                <MoreVertical className="skeleton-icon" size={20} strokeWidth={1.75} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ChatGroup({ group, openingChatId, onOpenChat, onOptions }) {
  return (
    <section className="chatgroup" key={group.label}>
      <h2 className="chatgroup__title">{group.label}</h2>
      <ul className="chatlist">
        {group.items.map((chat) => (
          <li key={chat.id}>
            <div className="chatitem">
              <button
                type="button"
                className="chatitem__hit"
                onClick={() => onOpenChat(chat.id)}
                disabled={openingChatId === chat.id}
              >
                <div className="chatitem__top">
                  <h3 className="chatitem__title">{chat.title}</h3>
                  <time className="chatitem__time" dateTime={new Date(chat.updatedAt).toISOString()}>
                    {formatTime(chat.updatedAt)}
                  </time>
                </div>
                <p className="chatitem__preview">
                  {openingChatId === chat.id ? <Spinner size="sm" decorative /> : chat.preview || ''}
                </p>
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--small chatitem__options"
                onClick={() => onOptions(chat)}
                aria-label={`Možnosti za ${chat.title}`}
              >
                <MoreVertical size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TutorHistory({
  historyRef,
  historyLoading,
  skeletonGroups,
  chats,
  query,
  onQueryChange,
  groups,
  openingChatId,
  onOpenChat,
  onOptions,
}) {
  return (
    <>
      <div className="tutor__history" ref={historyRef}>
        {(historyLoading ? skeletonGroups.length > 0 : chats.length > 0) && (
          <div className="searchfield tutor__searchfield">
            <Search className="searchfield__icon" size={20} strokeWidth={1.75} aria-hidden="true" />
            <input
              className="searchfield__input"
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Išči pogovore"
              aria-label="Išči pogovore"
              enterKeyHint="search"
            />
          </div>
        )}

        {!historyLoading && chats.length === 0 && (
          <div className="tutor__intro">
            <Bot size={40} strokeWidth={1.75} aria-hidden="true" className="tutor__intro-icon" />
            <p className="tutor__intro-text">Tukaj se lahko pogovarjaš s svojim inštruktorjem.</p>
          </div>
        )}

        {historyLoading ? (
          <div role="status" aria-label="Nalagam pogovore">
            {skeletonGroups.length > 0 ? (
              skeletonGroups.map((size, index) => <ChatSkeletonGroup key={index} size={size} />)
            ) : (
              <div className="tutor__intro">
                <Bot size={40} strokeWidth={1.75} aria-hidden="true" className="skeleton-icon" />
                <p className="tutor__intro-text">
                  <span className="skeleton skeleton--intro" />
                </p>
              </div>
            )}
          </div>
        ) : chats.length > 0 && groups.length === 0 ? (
          <p className="tutor__empty">Ni zadetkov za »{query}«.</p>
        ) : (
          groups.map((group) => (
            <ChatGroup
              key={group.label}
              group={group}
              openingChatId={openingChatId}
              onOpenChat={onOpenChat}
              onOptions={onOptions}
            />
          ))
        )}
      </div>
      <div className="tutor__fade" aria-hidden="true" />
    </>
  );
}
