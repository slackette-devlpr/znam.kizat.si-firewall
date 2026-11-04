import { AppTopBar } from './shared/components/AppTopBar.jsx';
import { BottomPillNav } from './shared/components/BottomPillNav.jsx';
import { Toast } from './shared/components/Toast.jsx';
import { PracticeChooser } from './practice/components/PracticeChooser.jsx';
import { DecksPage } from './decks/pages/DecksPage.jsx';
import { DeckDetailPage } from './decks/pages/DeckDetailPage.jsx';
import { SettingsPage } from './settings/pages/SettingsPage.jsx';
import { PracticePage } from './practice/pages/PracticePage.jsx';
import { TutorPage } from './tutor/pages/TutorPage.jsx';
import { ShareRequestDialog } from './decks/components/ShareRequestDialog.jsx';
import { TOKEN_CAP } from './shared/content.js';
import { useAppState } from './state/useAppState.js';
import { LoadingScreen } from './shared/components/LoadingScreen.jsx';

export function AppShell({ user, onSignOut }) {
  const {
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
    retryLoad,
    tokens,
    nextTopUpHours,
    applyTokens,
    shareRequests,
    sharingDeck,
    respondShare,
  } = useAppState({ user, onSignOut });

  if (loading) {
    return <LoadingScreen variant="app" />;
  }

  if (dbError) {
    return (
      <div className="app">
        <div className="app-state">
          <p className="app-state__text">{dbError}</p>
          <button type="button" className="btn btn--primary" onClick={retryLoad}>
            Poskusi znova
          </button>
        </div>
      </div>
    );
  }

  const renderPageContent = () => {
    if (page === 'settings') {
      return (
        <SettingsPage
          email={user.email}
          tokens={tokens}
          nextTopUpHours={nextTopUpHours}
          theme={theme}
          onToggleTheme={toggleTheme}
          soundsEnabled={soundsEnabled}
          onToggleSounds={toggleSounds}
          onToast={showToast}
          onSignOut={onSignOut}
        />
      );
    }

    if (page === 'tutor') {
      return (
        <TutorPage
          onToast={showToast}
          onTokensChange={applyTokens}
          tokens={tokens}
          nextTopUpHours={nextTopUpHours}
        />
      );
    }

    if (page === 'decks' && activeDeck) {
      return (
        <div
          className={`deck-view${deckAnim === 'enter-detail' ? ' deck-view--enter' : ''}`}
          key={`detail-${activeDeck.id}`}
        >
          <DeckDetailPage
            deck={activeDeck}
            decks={decks}
            onBack={closeDeck}
            onRenameDeck={renameDeck}
            onSetDeckColor={setDeckColor}
            onDeleteDeck={(id) => {
              deleteDeck(id);
              closeDeck();
            }}
            onAddCard={(c) => addCard(activeDeck.id, c)}
            onAddCards={(cs) => addCards(activeDeck.id, cs)}
            onEditCard={(cid, patch) => editCard(activeDeck.id, cid, patch)}
            onDeleteCard={(cid) => deleteCard(activeDeck.id, cid)}
            onMoveCard={(cid, toId) => moveCard(activeDeck.id, cid, toId)}
            onPractice={startPractice}
            onResetProgress={resetDeckProgress}
            onToast={showToast}
            onTokensChange={applyTokens}
            tokens={tokens}
            nextTopUpHours={nextTopUpHours}
          />
        </div>
      );
    }

    return (
      <div
        className={`deck-view${deckAnim === 'enter-list' ? ' deck-view--enter-back' : ''}`}
        key="list"
      >
        <DecksPage
          decks={decks}
          sharingDeck={sharingDeck}
          onOpenDeck={openDeck}
          onCreateDeck={createDeck}
          onRenameDeck={renameDeck}
          onSetDeckColor={setDeckColor}
          onDeleteDeck={deleteDeck}
          onPractice={startPractice}
          onResetProgress={resetDeckProgress}
          onToast={showToast}
        />
      </div>
    );
  };

  if (practiceDeck && practiceCards) {
    return (
      <PracticePage
        deck={{ ...practiceDeck, cards: practiceCards }}
        onExit={exitPractice}
        onComplete={(scores) => completePractice(practiceDeck.id, scores)}
      />
    );
  }

  return (
    <div className="app">
      <AppTopBar
        title="znam.kizat.si"
        remaining={tokens}
        total={TOKEN_CAP}
        nextTopUpHours={nextTopUpHours}
      />
      <main className="app__main">
        <div
          key={page}
          className={`page-transition${pageTransition ? ` page-transition--${pageTransition}` : ''}`}
        >
          {renderPageContent()}
        </div>
      </main>
      <BottomPillNav page={page} onNavigate={navigate} />
      {toast && <Toast message={toast.message} undo={toast.undo} onClose={hideToast} />}
      {chooserDeck && (
        <PracticeChooser
          deck={chooserDeck}
          onSelect={(config) => beginPractice(chooserDeck.id, config)}
          onClose={closeChooser}
        />
      )}
      {shareRequests.length > 0 && !sharingDeck && (
        <ShareRequestDialog request={shareRequests[0]} onRespond={respondShare} />
      )}
    </div>
  );
}
