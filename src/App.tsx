import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { X } from 'lucide-react';
import { AppearanceMenu } from './components/AppearanceMenu';
import { ImportBookModal } from './components/ImportBookModal';
import { LibraryView } from './components/LibraryView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ReaderView } from './components/ReaderView';
import { DEMO_BOOKS } from './data/demoBooks';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import { applyDocumentTheme } from './styles/themes';
import type { Book, Bookmark, BookNote, ReadingSettings } from './types/reader';
import {
  syncDeleteBook,
  syncDeleteBookmark,
  syncDeleteHighlight,
  syncMergeLibrary,
  syncSaveBook,
  syncSaveBookmark,
  syncSaveHighlight,
  syncSaveSettings,
  syncUpdateProgress,
} from './utils/cloudSync';
import { detectBookLanguages } from './utils/readerLogic';
import {
  DEFAULT_READING_SETTINGS,
  deleteBookRecord,
  deleteBookmarkRecord,
  deleteNoteRecord,
  loadAllBookmarks,
  loadAllNotes,
  loadLibraryBooks,
  loadSettings,
  saveBookRecord,
  saveBookmarkRecord,
  saveNoteRecord,
  saveSettings,
} from './utils/storage';

export default function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [notes, setNotes] = useState<BookNote[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [settings, setSettings] = useState<ReadingSettings>(() => loadSettings());
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  const userRef = useRef<User | null>(null);
  const booksRef = useRef<Book[]>([]);
  const bookmarksRef = useRef<Bookmark[]>([]);
  const settingsDirtyRef = useRef(false);
  const progressTimersRef = useRef<Record<string, number>>({});

  booksRef.current = books;
  bookmarksRef.current = bookmarks;

  // Apply Readest theme tokens whenever settings change
  useEffect(() => {
    applyDocumentTheme(settings.theme, settings.colorMode, settings.isEink);
    saveSettings(settings);
  }, [settings]);

  // Debounce settings sync to Cloud SQL when user edits settings while signed in
  useEffect(() => {
    if (!user || !settingsDirtyRef.current) return;
    const timer = window.setTimeout(() => {
      settingsDirtyRef.current = false;
      void syncSaveSettings(settings).catch(() => {
        setSyncNotice('Could not sync reading settings right now. Saved locally.');
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [settings, user]);

  // Listen to OS color scheme changes when in 'auto' mode
  useEffect(() => {
    if (settings.colorMode !== 'auto') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyDocumentTheme(settings.theme, 'auto', settings.isEink);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [settings.colorMode, settings.theme, settings.isEink]);

  // Hydrate offline library, notes, bookmarks, and URL book route
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedBooks, loadedNotes, loadedBookmarks] = await Promise.all([
        loadLibraryBooks(),
        loadAllNotes(),
        loadAllBookmarks(),
      ]);
      if (!mounted) return;
      setBooks(loadedBooks);
      setNotes(loadedNotes);
      setBookmarks(loadedBookmarks);

      const params = new URLSearchParams(window.location.search);
      const bookParam = params.get('book');
      if (bookParam && loadedBooks.some((b) => b.id === bookParam)) {
        setActiveBookId(bookParam);
      }
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to Firebase Auth & merge local library with Cloud SQL on sign-in
  useEffect(() => {
    let mounted = true;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!mounted) return;
      userRef.current = nextUser;
      setUser(nextUser);

      if (!nextUser) {
        setIsSyncing(false);
        return;
      }

      setIsSyncing(true);
      setSyncNotice(null);
      try {
        const [localBooks, localNotes, localBookmarks] = await Promise.all([
          loadLibraryBooks(),
          loadAllNotes(),
          loadAllBookmarks(),
        ]);
        const localSettings = loadSettings();
        const snapshot = await syncMergeLibrary({
          books: localBooks,
          notes: localNotes,
          bookmarks: localBookmarks,
          settings: localSettings,
        });
        if (!mounted) return;

        const bundledMap = new Map(DEMO_BOOKS.map((b) => [b.id, b]));
        const localById = new Map(localBooks.map((b) => [b.id, b]));
        const localBySignature = new Map(
          localBooks.map((b) => [
            `${b.title.trim().toLowerCase()}|${b.author.trim().toLowerCase()}|${b.format}`,
            b,
          ]),
        );

        const mergedBooksMap = new Map<string, Book>();
        for (const localBook of localBooks) {
          mergedBooksMap.set(localBook.id, localBook);
        }

        for (const cloudBook of snapshot.books) {
          const sig = `${cloudBook.title.trim().toLowerCase()}|${cloudBook.author.trim().toLowerCase()}|${cloudBook.format}`;
          const localMatch =
            localById.get(cloudBook.id) ??
            localBySignature.get(sig) ??
            bundledMap.get(cloudBook.id);

          if (localMatch) {
            const useCloudProgress = cloudBook.lastReadAt >= localMatch.lastReadAt;
            const mergedBook: Book = {
              ...localMatch,
              currentChapterIndex: useCloudProgress
                ? cloudBook.currentChapterIndex
                : localMatch.currentChapterIndex,
              currentPageInChapter: useCloudProgress
                ? cloudBook.currentPageInChapter
                : localMatch.currentPageInChapter,
              scrollRatio: useCloudProgress ? cloudBook.scrollRatio : localMatch.scrollRatio,
              progressPercent: useCloudProgress
                ? cloudBook.progressPercent
                : localMatch.progressPercent,
              status: useCloudProgress ? cloudBook.status : localMatch.status,
              lastReadAt: Math.max(localMatch.lastReadAt, cloudBook.lastReadAt),
            };
            mergedBooksMap.set(mergedBook.id, mergedBook);
          } else {
            mergedBooksMap.set(cloudBook.id, cloudBook);
          }
        }

        const mergedBooks = Array.from(mergedBooksMap.values());
        if (mergedBooks.length > 0) {
          await Promise.all(mergedBooks.map((b) => saveBookRecord(b)));
          setBooks(mergedBooks);
        }

        await Promise.all(snapshot.notes.map((n) => saveNoteRecord(n)));
        setNotes(snapshot.notes);

        await Promise.all(snapshot.bookmarks.map((bm) => saveBookmarkRecord(bm)));
        setBookmarks(snapshot.bookmarks);

        if (snapshot.settings) {
          settingsDirtyRef.current = false;
          setSettings({ ...DEFAULT_READING_SETTINGS, ...snapshot.settings });
        }
      } catch {
        if (mounted) {
          setSyncNotice('Cloud sync is temporarily unavailable. Your books stay saved offline.');
        }
      } finally {
        if (mounted) {
          setIsSyncing(false);
        }
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
      for (const timer of Object.values(progressTimersRef.current)) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const handleSignIn = useCallback(async () => {
    setSyncNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setSyncNotice(
        code === 'auth/popup-blocked'
          ? 'Sign-in popup was blocked. Please allow popups for this site and try again.'
          : 'Could not sign in right now. Your library remains available offline.',
      );
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setSyncNotice(null);
    try {
      await logOut();
    } catch {
      setSyncNotice('Could not sign out right now.');
    }
  }, []);

  const updateSettings = useCallback((patch: Partial<ReadingSettings>) => {
    settingsDirtyRef.current = true;
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleOpenBook = useCallback((bookId: string) => {
    const existing = booksRef.current.find((b) => b.id === bookId);
    if (existing && existing.chapters.length === 0) {
      setImportOpen(true);
      setSyncNotice(
        `Add "${existing.title}" on this device to open it — your ${existing.progressPercent}% progress and highlights are synced.`,
      );
      return;
    }

    setActiveBookId(bookId);
    const url = new URL(window.location.href);
    url.searchParams.set('book', bookId);
    window.history.replaceState({}, '', url.toString());

    if (existing) {
      const updated: Book = {
        ...existing,
        lastReadAt: Date.now(),
        status: existing.status === 'unread' ? 'reading' : existing.status,
      };
      void saveBookRecord(updated);
      setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));

      if (userRef.current) {
        void syncUpdateProgress(bookId, {
          lastReadAt: updated.lastReadAt,
          status: updated.status,
        }).catch(() => {});
      }
    }
  }, []);

  const handleBackToLibrary = useCallback(() => {
    setActiveBookId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('book');
    window.history.replaceState({}, '', url.toString());
  }, []);

  const handleImportBooks = useCallback(async (imported: Book[]) => {
    const existingList = booksRef.current;
    const hydratedImported = imported.map((book) => {
      const match =
        existingList.find((b) => b.id === book.id) ??
        existingList.find(
          (b) =>
            b.chapters.length === 0 &&
            b.title.trim().toLowerCase() === book.title.trim().toLowerCase() &&
            b.format === book.format,
        );
      if (!match) return book;
      return {
        ...book,
        id: match.id,
        status: match.status,
        currentChapterIndex: match.currentChapterIndex,
        currentPageInChapter: match.currentPageInChapter,
        scrollRatio: match.scrollRatio,
        progressPercent: match.progressPercent,
        lastReadAt: Math.max(book.lastReadAt, match.lastReadAt),
        addedAt: match.addedAt,
      };
    });

    await Promise.all(hydratedImported.map((book) => saveBookRecord(book)));
    setBooks((prev) => {
      const replacedIds = new Set(hydratedImported.map((b) => b.id));
      return [...hydratedImported, ...prev.filter((b) => !replacedIds.has(b.id))];
    });
    if (userRef.current) {
      void Promise.all(hydratedImported.map((book) => syncSaveBook(book))).catch(() => {
        setSyncNotice('Book saved locally. Metadata sync will retry on next sync.');
      });
    }
  }, []);

  const handleDeleteBook = useCallback(
    async (bookId: string) => {
      await deleteBookRecord(bookId);
      setBooks((prev) => prev.filter((b) => b.id !== bookId));
      if (activeBookId === bookId) {
        setActiveBookId(null);
      }
      if (userRef.current) {
        void syncDeleteBook(bookId).catch(() => {});
      }
    },
    [activeBookId],
  );

  const handleUpdateBookProgress = useCallback(
    (
      bookId: string,
      patch: Partial<
        Pick<
          Book,
          | 'currentChapterIndex'
          | 'currentPageInChapter'
          | 'scrollRatio'
          | 'progressPercent'
          | 'status'
          | 'lastReadAt'
        >
      >,
    ) => {
      const existing = booksRef.current.find((b) => b.id === bookId);
      if (!existing) return;
      const updated = { ...existing, ...patch };
      void saveBookRecord(updated);
      setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));

      if (userRef.current) {
        const existingTimer = progressTimersRef.current[bookId];
        if (existingTimer) {
          window.clearTimeout(existingTimer);
        }
        progressTimersRef.current[bookId] = window.setTimeout(() => {
          delete progressTimersRef.current[bookId];
          void syncUpdateProgress(bookId, patch).catch(() => {});
        }, 500);
      }
    },
    [],
  );

  const handleAddOrUpdateNote = useCallback((note: BookNote) => {
    void saveNoteRecord(note);
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [note, ...prev];
    });
    if (userRef.current) {
      void syncSaveHighlight(note).catch(() => {});
    }
  }, []);

  const handleDeleteNote = useCallback((noteId: string) => {
    void deleteNoteRecord(noteId);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    if (userRef.current) {
      void syncDeleteHighlight(noteId).catch(() => {});
    }
  }, []);

  const handleToggleBookmark = useCallback((bookmark: Bookmark) => {
    const exists = bookmarksRef.current.some((b) => b.id === bookmark.id);
    if (exists) {
      void deleteBookmarkRecord(bookmark.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== bookmark.id));
      if (userRef.current) {
        void syncDeleteBookmark(bookmark.id).catch(() => {});
      }
    } else {
      void saveBookmarkRecord(bookmark);
      setBookmarks((prev) => [bookmark, ...prev]);
      if (userRef.current) {
        void syncSaveBookmark(bookmark).catch(() => {});
      }
    }
  }, []);

  const activeBook = books.find((b) => b.id === activeBookId) ?? null;

  if (isLoading) {
    return (
      <div className="r-bg flex min-h-screen items-center justify-center p-6">
        <div className="text-center">
          <p className="text-lg font-semibold">p2p integration</p>
          <p className="r-muted mt-1 text-xs">Loading offline library...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {activeBook ? (
        <ReaderView
          book={activeBook}
          allBooks={books}
          settings={settings ?? DEFAULT_READING_SETTINGS}
          notes={notes}
          bookmarks={bookmarks}
          user={user}
          onSignIn={() => void handleSignIn()}
          onBackToLibrary={handleBackToLibrary}
          onUpdateBookProgress={handleUpdateBookProgress}
          onAddOrUpdateNote={handleAddOrUpdateNote}
          onDeleteNote={handleDeleteNote}
          onToggleBookmark={handleToggleBookmark}
          onOpenAppearance={() => setAppearanceOpen(true)}
          onUpdateSettings={updateSettings}
        />
      ) : (
        <LibraryView
          books={books}
          settings={settings}
          user={user}
          isSyncing={isSyncing}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onOpenBook={handleOpenBook}
          onOpenImport={() => setImportOpen(true)}
          onOpenAppearance={() => setAppearanceOpen(true)}
          onDeleteBook={handleDeleteBook}
        />
      )}

      <ImportBookModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImportBooks={handleImportBooks}
      />

      <AppearanceMenu
        isOpen={appearanceOpen}
        onClose={() => setAppearanceOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        showLayoutControls={!!activeBook}
        detectedLanguages={
          activeBook ? detectBookLanguages(activeBook.chapters, activeBook.language) : []
        }
      />

      {syncNotice && (
        <div
          role="status"
          aria-live="polite"
          className="r-surface r-border eink-bordered fixed bottom-4 end-4 z-50 flex max-w-sm items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs shadow-md"
        >
          <span className="flex-1">{syncNotice}</span>
          <button
            type="button"
            aria-label="Dismiss sync notification"
            onClick={() => setSyncNotice(null)}
            className="r-muted flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-[var(--r-surface-alt)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <OfflineIndicator />
    </>
  );
}

