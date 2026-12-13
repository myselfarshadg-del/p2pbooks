import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  BookA,
  Bookmark as BookmarkIcon,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Columns2,
  Copy,
  Download,
  Eye,
  Gauge,
  Highlighter,
  LogIn,
  Menu,
  Moon,
  MoreHorizontal,
  NotebookPen,
  Palette,
  Pause,
  Play,
  ScrollText,
  Search,
  SlidersHorizontal,
  Square,
  Sun,
  Trash2,
  Underline,
  Undo2,
  Volume2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  resolveColorScheme,
  resolveLatinFontCss,
} from '../styles/themes';
import type {
  AnnotationStyle,
  Book,
  Bookmark,
  BookNote,
  HighlightColor,
  ReadingSettings,
} from '../types/reader';
import {
  calculateBookProgress,
  detectBookArabicBias,
  estimateMinutesRemaining,
  extractWordAtOffset,
  paginateChapter,
  parseIllustrationToken,
  registerFocusTap,
  searchBookChapters,
} from '../utils/readerLogic';
import { BookCover } from './BookCover';
import { MultilingualText } from './MultilingualText';

interface ReaderViewProps {
  book: Book;
  allBooks: Book[];
  settings: ReadingSettings;
  notes: BookNote[];
  bookmarks: Bookmark[];
  user: User | null;
  onSignIn: () => void;
  onBackToLibrary: () => void;
  onUpdateBookProgress: (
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
  ) => void;
  onAddOrUpdateNote: (note: BookNote) => void;
  onDeleteNote: (noteId: string) => void;
  onToggleBookmark: (bookmark: Bookmark) => void;
  onOpenAppearance: () => void;
  onUpdateSettings: (patch: Partial<ReadingSettings>) => void;
}

type SidebarTab = 'toc' | 'bookmarks' | 'search';

interface DictEntry {
  word: string;
  phonetic?: string;
  meaning: string;
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  book,
  allBooks,
  settings,
  notes,
  bookmarks,
  user,
  onSignIn,
  onBackToLibrary,
  onUpdateBookProgress,
  onAddOrUpdateNote,
  onDeleteNote,
  onToggleBookmark,
  onOpenAppearance,
  onUpdateSettings,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('toc');
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [duoMode, setDuoMode] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [quickFontOpen, setQuickFontOpen] = useState(false);
  const [scrubberOpen, setScrubberOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  const [chapterIndex, setChapterIndex] = useState(book.currentChapterIndex);
  const [pageIndex, setPageIndex] = useState(book.currentPageInChapter);
  const [scrollRatioState, setScrollRatioState] = useState(book.scrollRatio ?? 0);
  const [jumpReturn, setJumpReturn] = useState<{
    chapterIndex: number;
    pageIndex: number;
    chapterTitle: string;
    scrollTop?: number;
  } | null>(null);

  // Secondary book state for Parallel Read (Duo Mode)
  const secondaryDefault = allBooks.find((b) => b.id !== book.id) ?? book;
  const [duoBookId, setDuoBookId] = useState(secondaryDefault.id);
  const [duoChapterIndex, setDuoChapterIndex] = useState(0);

  // Search & Dictionary state
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedParaIndex, setHighlightedParaIndex] = useState<{
    chapterIndex: number;
    paragraphIndex: number;
  } | null>(null);
  const [dictResult, setDictResult] = useState<DictEntry | null>(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictError, setDictError] = useState<string | null>(null);

  // Selected paragraph / text snippet for annotation / TTS / copy / dictionary
  const [selectedPara, setSelectedPara] = useState<{
    chapterIndex: number;
    paragraphIndex: number;
    text: string;
    selectedPhrase?: string;
  } | null>(null);
  const [activeStyle, setActiveStyle] = useState<AnnotationStyle>('highlight');
  const [activeColor, setActiveColor] = useState<HighlightColor>('yellow');
  const [noteDraft, setNoteDraft] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);
  const [highlightToast, setHighlightToast] = useState<string | null>(null);
  const [focusHintVisible, setFocusHintVisible] = useState(false);

  // Auto Scroll state (from Readest video 00:30)
  const [autoScrollActive, setAutoScrollActive] = useState(false);

  // Speed Reading RSVP state (from Readest video 00:30)
  const [rsvpOpen, setRsvpOpen] = useState(false);
  const [rsvpPlaying, setRsvpPlaying] = useState(false);
  const [rsvpWpm, setRsvpWpm] = useState(320);
  const [rsvpWordIndex, setRsvpWordIndex] = useState(0);

  // TTS (Read Aloud) state
  const [ttsActive, setTtsActive] = useState(false);
  const [ttsPaused, setTtsPaused] = useState(false);
  const [ttsParaTarget, setTtsParaTarget] = useState<{
    chapterIndex: number;
    paragraphIndex: number;
  } | null>(null);
  const ttsCancelRef = useRef(false);

  const readingContainerRef = useRef<HTMLDivElement>(null);
  const chapterSectionRefs = useRef<(HTMLElement | null)[]>([]);
  const scrollSaveTimerRef = useRef<number | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const prevLayoutModeRef = useRef(settings.layoutMode);
  const restoredBookIdRef = useRef<string | null>(null);
  const lastSelfPersistedAtRef = useRef<number>(book.lastReadAt);

  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    chIdx: number;
    paraIdx: number;
  } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const lastTouchTapRef = useRef<{
    time: number;
    chIdx: number;
    paraIdx: number;
    x: number;
    y: number;
    count: number;
  } | null>(null);
  const lastActionOpenTimeRef = useRef<number>(0);
  const focusTapTimestampsRef = useRef<number[]>([]);
  const highlightToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (restoredBookIdRef.current !== null && book.lastReadAt === lastSelfPersistedAtRef.current) {
      return;
    }
    setChapterIndex(book.currentChapterIndex);
    setPageIndex(book.currentPageInChapter);
    if (settings.layoutMode === 'scrolled' && book.lastReadAt !== lastSelfPersistedAtRef.current) {
      setScrollRatioState(book.scrollRatio ?? 0);
    }
  }, [book.id, book.currentChapterIndex, book.currentPageInChapter, book.lastReadAt, book.scrollRatio, settings.layoutMode]);

  useEffect(() => {
    setChapterIndex(book.currentChapterIndex);
    setPageIndex(book.currentPageInChapter);
    setScrollRatioState(book.scrollRatio ?? 0);
    setSelectedPara(null);
    setHighlightedParaIndex(null);
    setJumpReturn(null);
    restoredBookIdRef.current = null;
  }, [book.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Restore saved continuous scroll position when opening book or toggling Scrolled Mode
  useEffect(() => {
    if (settings.layoutMode !== 'scrolled') {
      prevLayoutModeRef.current = settings.layoutMode;
      return;
    }

    const switchedToScrolled = prevLayoutModeRef.current !== 'scrolled';
    const openedNewBook = restoredBookIdRef.current !== book.id;
    prevLayoutModeRef.current = 'scrolled';

    if (!switchedToScrolled && !openedNewBook) return;
    restoredBookIdRef.current = book.id;

    requestAnimationFrame(() => {
      const el = readingContainerRef.current;
      if (!el) return;
      isProgrammaticScrollRef.current = true;
      if (openedNewBook && !switchedToScrolled && book.scrollRatio > 0) {
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        el.scrollTop = Math.round(book.scrollRatio * maxScroll);
        setScrollRatioState(book.scrollRatio);
      } else if (chapterIndex > 0) {
        const sec = chapterSectionRefs.current[chapterIndex];
        if (sec) {
          const top = sec.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 16;
          el.scrollTop = Math.max(0, top);
        }
      } else {
        el.scrollTop = 0;
      }
      window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 150);
    });
  }, [book.id, book.scrollRatio, settings.layoutMode, chapterIndex]);

  useEffect(() => {
    return () => {
      if (scrollSaveTimerRef.current) window.clearTimeout(scrollSaveTimerRef.current);
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (highlightToastTimerRef.current) window.clearTimeout(highlightToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (chromeVisible) {
      setFocusHintVisible(false);
      focusTapTimestampsRef.current = [];
      return;
    }
    const timer = window.setTimeout(() => setFocusHintVisible(false), 2600);
    return () => window.clearTimeout(timer);
  }, [chromeVisible]);

  useEffect(() => {
    if (chromeVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setChromeVisible(true);
        focusTapTimestampsRef.current = [];
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chromeVisible]);

  const activeChapter = book.chapters[chapterIndex] ?? book.chapters[0];
  const displayChapterTitle = useMemo(() => {
    for (let i = chapterIndex; i >= 0; i--) {
      const t = book.chapters[i]?.title?.trim();
      if (t) return t;
    }
    return '';
  }, [book.chapters, chapterIndex]);
  const pages = useMemo(
    () => paginateChapter(activeChapter, settings.fontSize, settings.columns),
    [activeChapter, settings.fontSize, settings.columns],
  );
  const clampedPageIndex = Math.max(0, Math.min(pages.length - 1, pageIndex));
  const currentPage = pages[clampedPageIndex] ?? pages[0]!;

  // Compute global page numbers across chapters (like "59 / 352" in video)
  const chapterPageOffsets = useMemo(() => {
    const offsets: { startPage: number; pageCount: number }[] = [];
    let running = 1;
    for (const ch of book.chapters) {
      const chPages = paginateChapter(ch, settings.fontSize, settings.columns).length;
      offsets.push({ startPage: running, pageCount: chPages });
      running += chPages;
    }
    return { offsets, totalPages: Math.max(1, running - 1) };
  }, [book.chapters, settings.fontSize, settings.columns]);

  const currentGlobalPage =
    settings.layoutMode === 'scrolled'
      ? Math.min(
          chapterPageOffsets.totalPages,
          Math.max(1, Math.round(scrollRatioState * Math.max(0, chapterPageOffsets.totalPages - 1)) + 1),
        )
      : (chapterPageOffsets.offsets[chapterIndex]?.startPage ?? 1) + clampedPageIndex;

  const scheme = resolveColorScheme(settings.colorMode);
  const fontCss = resolveLatinFontCss(settings.fontFamily, book.language);

  const bookArabicBias = useMemo(() => {
    const sample = book.chapters
      .slice(0, 6)
      .flatMap((c) => [c.title, ...c.paragraphs.slice(0, 6)])
      .join(' ');
    return detectBookArabicBias(book.language, sample);
  }, [book.chapters, book.language]);

  const bookNotes = useMemo(
    () =>
      notes
        .filter((n) => n.bookId === book.id)
        .sort((a, b) => a.chapterIndex - b.chapterIndex || a.paragraphIndex - b.paragraphIndex),
    [notes, book.id],
  );

  const bookBookmarks = useMemo(
    () => bookmarks.filter((b) => b.bookId === book.id).sort((a, b) => b.createdAt - a.createdAt),
    [bookmarks, book.id],
  );

  const currentBookmark = useMemo(
    () =>
      bookBookmarks.find(
        (b) =>
          b.chapterIndex === chapterIndex &&
          (settings.layoutMode === 'scrolled' || b.pageInChapter === clampedPageIndex),
      ),
    [bookBookmarks, chapterIndex, clampedPageIndex, settings.layoutMode],
  );

  const searchHits = useMemo(
    () => searchBookChapters(book.chapters, searchQuery),
    [book.chapters, searchQuery],
  );

  const progressPercent = useMemo(() => {
    if (settings.layoutMode === 'scrolled') {
      return Math.min(100, Math.max(1, Math.round(scrollRatioState * 100)));
    }
    return calculateBookProgress(book.chapters, chapterIndex, clampedPageIndex, pages.length);
  }, [settings.layoutMode, scrollRatioState, book.chapters, chapterIndex, clampedPageIndex, pages.length]);

  const persistProgress = useCallback(
    (nextChapter: number, nextPage: number, explicitRatio?: number) => {
      const targetChapter = book.chapters[nextChapter];
      const nextPages = paginateChapter(targetChapter, settings.fontSize, settings.columns);
      const pct =
        explicitRatio !== undefined
          ? Math.min(100, Math.max(1, Math.round(explicitRatio * 100)))
          : calculateBookProgress(book.chapters, nextChapter, nextPage, nextPages.length);
      const ts = Date.now();
      lastSelfPersistedAtRef.current = ts;
      onUpdateBookProgress(book.id, {
        currentChapterIndex: nextChapter,
        currentPageInChapter: nextPage,
        ...(explicitRatio !== undefined ? { scrollRatio: Number(explicitRatio.toFixed(4)) } : {}),
        progressPercent: pct,
        status: pct >= 99 ? 'finished' : 'reading',
        lastReadAt: ts,
      });
    },
    [book.id, book.chapters, settings.fontSize, settings.columns, onUpdateBookProgress],
  );

  const handleMainScroll = useCallback(() => {
    if (settings.layoutMode !== 'scrolled' || isProgrammaticScrollRef.current) return;
    if (scrollRafRef.current !== null) return;

    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = readingContainerRef.current;
      if (!el) return;

      const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
      const ratio = Math.min(1, Math.max(0, el.scrollTop / maxScroll));
      setScrollRatioState(ratio);

      const containerTop = el.getBoundingClientRect().top;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
      const threshold = Math.min(220, Math.round(el.clientHeight * 0.3));
      let visibleChapter = 0;
      if (atBottom && book.chapters.length > 0) {
        visibleChapter = book.chapters.length - 1;
      } else {
        for (let i = 0; i < book.chapters.length; i++) {
          const sec = chapterSectionRefs.current[i];
          if (sec && sec.getBoundingClientRect().top - containerTop <= threshold) {
            visibleChapter = i;
          }
        }
      }
      setChapterIndex(visibleChapter);

      if (scrollSaveTimerRef.current) {
        window.clearTimeout(scrollSaveTimerRef.current);
      }
      scrollSaveTimerRef.current = window.setTimeout(() => {
        persistProgress(visibleChapter, 0, ratio);
      }, 280);
    });
  }, [settings.layoutMode, book.chapters.length, persistProgress]);

  const goToLocation = useCallback(
    (
      nextChapter: number,
      nextPage = 0,
      recordJump = false,
      targetParagraphIndex?: number,
      restoreScrollTop?: number,
    ) => {
      if (
        recordJump &&
        (nextChapter !== chapterIndex ||
          nextPage !== clampedPageIndex ||
          settings.layoutMode === 'scrolled')
      ) {
        setJumpReturn({
          chapterIndex,
          pageIndex: clampedPageIndex,
          chapterTitle: displayChapterTitle || book.title,
          scrollTop: readingContainerRef.current?.scrollTop ?? 0,
        });
      }
      const safeChapter = Math.max(0, Math.min(book.chapters.length - 1, nextChapter));
      const nextPages = paginateChapter(book.chapters[safeChapter], settings.fontSize, settings.columns);
      const safePage = Math.max(0, Math.min(nextPages.length - 1, nextPage));
      setChapterIndex(safeChapter);
      setPageIndex(safePage);
      setSelectedPara(null);

      if (settings.layoutMode === 'scrolled') {
        requestAnimationFrame(() => {
          const el = readingContainerRef.current;
          if (!el) return;
          isProgrammaticScrollRef.current = true;
          let targetTop = restoreScrollTop ?? 0;
          if (restoreScrollTop === undefined) {
            const paraEl =
              targetParagraphIndex !== undefined
                ? (el.querySelector(
                    `[data-chapter-index="${safeChapter}"][data-para-index="${targetParagraphIndex}"]`,
                  ) as HTMLElement | null)
                : null;
            const sec = chapterSectionRefs.current[safeChapter];
            const targetEl = paraEl ?? sec;
            targetTop = targetEl
              ? Math.max(0, targetEl.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 20)
              : 0;
          }
          el.scrollTo({ top: targetTop, behavior: 'smooth' });
          const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
          const ratio = Math.min(1, Math.max(0, targetTop / maxScroll));
          setScrollRatioState(ratio);
          persistProgress(safeChapter, 0, ratio);
          window.setTimeout(() => {
            isProgrammaticScrollRef.current = false;
          }, 420);
        });
      } else {
        persistProgress(safeChapter, safePage);
        readingContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [
      chapterIndex,
      clampedPageIndex,
      displayChapterTitle,
      book.title,
      book.chapters,
      settings.fontSize,
      settings.columns,
      settings.layoutMode,
      persistProgress,
    ],
  );

  const goToGlobalPage = (globalPageNum: number) => {
    const target = Math.max(1, Math.min(chapterPageOffsets.totalPages, globalPageNum));
    if (settings.layoutMode === 'scrolled') {
      const el = readingContainerRef.current;
      if (!el) return;
      const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
      const ratio =
        chapterPageOffsets.totalPages > 1
          ? (target - 1) / (chapterPageOffsets.totalPages - 1)
          : 0;
      el.scrollTop = Math.round(ratio * maxScroll);
      setScrollRatioState(ratio);
      return;
    }
    for (let i = 0; i < chapterPageOffsets.offsets.length; i++) {
      const { startPage, pageCount } = chapterPageOffsets.offsets[i]!;
      if (target >= startPage && target < startPage + pageCount) {
        goToLocation(i, target - startPage);
        return;
      }
    }
  };

  const handleNext = useCallback(() => {
    if (settings.layoutMode === 'scrolled') {
      const el = readingContainerRef.current;
      if (el) {
        el.scrollBy({ top: Math.round(el.clientHeight * 0.85), behavior: 'smooth' });
      }
      return;
    }
    if (clampedPageIndex < pages.length - 1) {
      goToLocation(chapterIndex, clampedPageIndex + 1);
    } else if (chapterIndex < book.chapters.length - 1) {
      goToLocation(chapterIndex + 1, 0);
    }
  }, [settings.layoutMode, clampedPageIndex, pages.length, chapterIndex, book.chapters.length, goToLocation]);

  const handlePrev = useCallback(() => {
    if (settings.layoutMode === 'scrolled') {
      const el = readingContainerRef.current;
      if (el) {
        el.scrollBy({ top: -Math.round(el.clientHeight * 0.85), behavior: 'smooth' });
      }
      return;
    }
    if (clampedPageIndex > 0) {
      goToLocation(chapterIndex, clampedPageIndex - 1);
    } else if (chapterIndex > 0) {
      const prevPages = paginateChapter(
        book.chapters[chapterIndex - 1],
        settings.fontSize,
        settings.columns,
      );
      goToLocation(chapterIndex - 1, prevPages.length - 1);
    }
  }, [
    settings.layoutMode,
    clampedPageIndex,
    chapterIndex,
    book.chapters,
    settings.fontSize,
    settings.columns,
    goToLocation,
  ]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev]);

  // Auto-scroll loop
  useEffect(() => {
    if (!autoScrollActive) return;
    let rafId = 0;
    let lastTime = performance.now();
    const speed = settings.autoScrollSpeed ?? 36;

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const el = readingContainerRef.current;
      if (el) {
        el.scrollTop += speed * dt;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setAutoScrollActive(false);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoScrollActive, settings.autoScrollSpeed]);

  // Speed Reading (RSVP) words & timer (skips illustration blocks)
  const rsvpWords = useMemo(() => {
    return (activeChapter?.paragraphs ?? [])
      .filter((p) => parseIllustrationToken(p) === null)
      .join(' ')
      .split(/\s+/)
      .filter(Boolean);
  }, [activeChapter]);

  useEffect(() => {
    if (!rsvpOpen || !rsvpPlaying || rsvpWords.length === 0) return;
    const intervalMs = Math.max(80, Math.round(60000 / rsvpWpm));
    const timer = window.setInterval(() => {
      setRsvpWordIndex((idx) => {
        if (idx + 1 >= rsvpWords.length) {
          setRsvpPlaying(false);
          return idx;
        }
        return idx + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [rsvpOpen, rsvpPlaying, rsvpWpm, rsvpWords.length]);

  // Web Speech API Read Aloud
  const stopTts = useCallback(() => {
    ttsCancelRef.current = true;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsActive(false);
    setTtsPaused(false);
    setTtsParaTarget(null);
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakParagraphFrom = useCallback(
    (startIndex: number, targetChapterIdx = chapterIndex) => {
      const ch = book.chapters[targetChapterIdx];
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !ch) {
        return;
      }
      window.speechSynthesis.cancel();
      ttsCancelRef.current = false;

      const speakAt = (idx: number) => {
        if (ttsCancelRef.current || idx >= ch.paragraphs.length) {
          setTtsActive(false);
          setTtsPaused(false);
          setTtsParaTarget(null);
          return;
        }
        const raw = ch.paragraphs[idx]!;
        if (parseIllustrationToken(raw) !== null) {
          speakAt(idx + 1);
          return;
        }
        setTtsActive(true);
        setTtsPaused(false);
        setTtsParaTarget({ chapterIndex: targetChapterIdx, paragraphIndex: idx });

        const utterance = new SpeechSynthesisUtterance(raw);
        utterance.rate = settings.ttsRate;
        utterance.onend = () => {
          if (!ttsCancelRef.current) {
            speakAt(idx + 1);
          }
        };
        utterance.onerror = () => {
          setTtsActive(false);
          setTtsPaused(false);
          setTtsParaTarget(null);
        };
        window.speechSynthesis.speak(utterance);
      };

      speakAt(startIndex);
    },
    [book.chapters, chapterIndex, settings.ttsRate],
  );

  const toggleTtsPlayPause = () => {
    if (!ttsActive) {
      const startCh = selectedPara?.chapterIndex ?? chapterIndex;
      const startIdx = selectedPara?.paragraphIndex ?? (settings.layoutMode === 'paginated' ? currentPage.startParagraphIndex : 0);
      speakParagraphFrom(startIdx, startCh);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (ttsPaused) {
        window.speechSynthesis.resume();
        setTtsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setTtsPaused(true);
      }
    }
  };

  const handleToggleBookmark = () => {
    const firstText =
      (settings.layoutMode === 'paginated'
        ? currentPage.paragraphs.find((p) => parseIllustrationToken(p.text) === null)?.text
        : activeChapter?.paragraphs.find((p) => parseIllustrationToken(p) === null)) ??
      activeChapter?.title ??
      'Illustration';
    onToggleBookmark({
      id: currentBookmark?.id ?? `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bookId: book.id,
      chapterIndex,
      chapterTitle: activeChapter?.title ?? `Chapter ${chapterIndex + 1}`,
      pageInChapter: settings.layoutMode === 'scrolled' ? 0 : clampedPageIndex,
      excerpt: firstText.slice(0, 110),
      createdAt: Date.now(),
    });
  };

  const handleHighlightParagraph = useCallback(
    (
      color: HighlightColor,
      style: AnnotationStyle = activeStyle,
      targetOverride?: { chapterIndex: number; paragraphIndex: number; text: string },
    ) => {
      const target = targetOverride ?? selectedPara;
      if (!target) return;
      setActiveColor(color);
      const existing = bookNotes.find(
        (n) =>
          n.chapterIndex === target.chapterIndex &&
          n.paragraphIndex === target.paragraphIndex,
      );
      const chTitle =
        book.chapters[target.chapterIndex]?.title ?? `Chapter ${target.chapterIndex + 1}`;
      onAddOrUpdateNote({
        id: existing?.id ?? `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        bookId: book.id,
        chapterIndex: target.chapterIndex,
        chapterTitle: chTitle,
        paragraphIndex: target.paragraphIndex,
        excerpt:
          targetOverride?.text ??
          selectedPara?.selectedPhrase ??
          target.text,
        note: existing?.note ?? '',
        color,
        style,
        createdAt: existing?.createdAt ?? Date.now(),
      });
    },
    [activeStyle, book.chapters, book.id, bookNotes, onAddOrUpdateNote, selectedPara],
  );

  const showHighlightFeedback = useCallback((message: string) => {
    setHighlightToast(message);
    if (highlightToastTimerRef.current) {
      window.clearTimeout(highlightToastTimerRef.current);
    }
    highlightToastTimerRef.current = window.setTimeout(() => {
      setHighlightToast(null);
    }, 1500);
  }, []);

  const getWordAtClientPoint = useCallback((clientX: number, clientY: number): string => {
    if (typeof document === 'undefined') return '';
    const doc = document as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    };
    let node: Node | null = null;
    let offset = 0;
    if (typeof doc.caretPositionFromPoint === 'function') {
      const pos = doc.caretPositionFromPoint(clientX, clientY);
      if (pos) {
        node = pos.offsetNode;
        offset = pos.offset;
      }
    } else if (typeof document.caretRangeFromPoint === 'function') {
      const range = document.caretRangeFromPoint(clientX, clientY);
      if (range) {
        node = range.startContainer;
        offset = range.startOffset;
      }
    }
    if (!node || node.nodeType !== Node.TEXT_NODE) return '';
    return extractWordAtOffset(node.textContent ?? '', offset);
  }, []);

  const openParagraphToolbar = useCallback(
    (chIdx: number, paraIdx: number, text: string, clientX: number, clientY: number) => {
      const now = Date.now();
      if (now - lastActionOpenTimeRef.current < 160) return;
      lastActionOpenTimeRef.current = now;
      window.getSelection()?.removeAllRanges();
      const word = getWordAtClientPoint(clientX, clientY);
      const existingNote = bookNotes.find(
        (n) => n.chapterIndex === chIdx && n.paragraphIndex === paraIdx,
      );
      setSelectedPara({
        chapterIndex: chIdx,
        paragraphIndex: paraIdx,
        text,
        selectedPhrase: word || undefined,
      });
      setNoteDraft(existingNote?.note ?? '');
      setDictResult(null);
      setDictError(null);
    },
    [bookNotes, getWordAtClientPoint],
  );

  const enterFocusMode = useCallback(() => {
    setChromeVisible(false);
    setMoreMenuOpen(false);
    setQuickFontOpen(false);
    setScrubberOpen(false);
    focusTapTimestampsRef.current = [];
    setFocusHintVisible(true);
  }, []);

  const handleLookupWord = async (rawSource: string) => {
    const cleanWord =
      rawSource
        .trim()
        .split(/\s+/)[0]
        ?.replace(/[^a-zA-Z-]/g, '')
        .toLowerCase() ?? '';
    if (!cleanWord) return;
    setDictLoading(true);
    setDictError(null);
    setDictResult(null);
    try {
      const res = await fetch(`/api/dictionary?word=${encodeURIComponent(cleanWord)}`);
      if (!res.ok) {
        throw new Error(`No dictionary entry found for "${cleanWord}".`);
      }
      const data = (await res.json()) as Array<{
        word: string;
        phonetic?: string;
        meanings?: Array<{
          partOfSpeech?: string;
          definitions?: Array<{ definition?: string }>;
        }>;
      }>;
      const first = data[0];
      const def = first?.meanings?.[0]?.definitions?.[0]?.definition;
      if (!first || !def) {
        throw new Error(`No definition available for "${cleanWord}".`);
      }
      const pos = first.meanings?.[0]?.partOfSpeech ? `(${first.meanings[0].partOfSpeech}) ` : '';
      setDictResult({
        word: first.word,
        phonetic: first.phonetic,
        meaning: `${pos}${def}`,
      });
    } catch (err) {
      setDictError(err instanceof Error ? err.message : 'Dictionary lookup failed.');
    } finally {
      setDictLoading(false);
    }
  };

  const handleSaveNoteFromToolbar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPara) return;
    const existing = bookNotes.find(
      (n) =>
        n.chapterIndex === selectedPara.chapterIndex &&
        n.paragraphIndex === selectedPara.paragraphIndex,
    );
    const chTitle = book.chapters[selectedPara.chapterIndex]?.title ?? `Chapter ${selectedPara.chapterIndex + 1}`;
    onAddOrUpdateNote({
      id: existing?.id ?? `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bookId: book.id,
      chapterIndex: selectedPara.chapterIndex,
      chapterTitle: chTitle,
      paragraphIndex: selectedPara.paragraphIndex,
      excerpt: selectedPara.selectedPhrase || selectedPara.text,
      note: noteDraft.trim(),
      color: existing?.color ?? 'yellow',
      style: existing?.style ?? activeStyle,
      createdAt: existing?.createdAt ?? Date.now(),
    });
    setNoteDraft('');
    setNotebookOpen(true);
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
    setSelectedPara(null);
  };

  const handleExportNotes = () => {
    const lines = [
      `# ${book.title} — Reading Notes`,
      `Author: ${book.author}`,
      '',
      ...bookNotes.map((n) => {
        const block = [`## ${n.chapterTitle}`, `> ${n.excerpt}`];
        if (n.note) block.push(`\n${n.note}`);
        block.push('');
        return block.join('\n');
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const duoBook = allBooks.find((b) => b.id === duoBookId) ?? book;
  const duoChapter = duoBook.chapters[duoChapterIndex] ?? duoBook.chapters[0];

  const canGoPrev =
    settings.layoutMode === 'scrolled' ||
    chapterIndex > 0 ||
    clampedPageIndex > 0;
  const canGoNext =
    settings.layoutMode === 'scrolled' ||
    chapterIndex < book.chapters.length - 1 ||
    clampedPageIndex < pages.length - 1;

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      if (next && window.innerWidth < 1024) {
        setNotebookOpen(false);
      }
      return next;
    });
  };

  const toggleNotebook = () => {
    setNotebookOpen((prev) => {
      const next = !prev;
      if (next && window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
      return next;
    });
  };

  const openSearchTab = () => {
    setSidebarTab('search');
    setSidebarOpen(true);
    if (window.innerWidth < 1024) {
      setNotebookOpen(false);
    }
  };

  const totalLibraryWordsRead = useMemo(
    () =>
      allBooks.reduce(
        (acc, b) => acc + Math.round((b.wordCount * Math.max(0, b.progressPercent)) / 100),
        0,
      ),
    [allBooks],
  );

  return (
    <div
      className="r-bg relative flex h-screen flex-col overflow-hidden"
      onClick={() => {
        if (chromeVisible) return;
        if (longPressTriggeredRef.current) {
          longPressTriggeredRef.current = false;
          return;
        }
        const res = registerFocusTap(focusTapTimestampsRef.current, Date.now(), 2500, 4);
        focusTapTimestampsRef.current = res.timestamps;
        if (res.shouldExit) {
          setChromeVisible(true);
          setFocusHintVisible(false);
        }
      }}
    >
      {/* Top Reader Header Bar */}
      {chromeVisible && (
        <header className="r-bg r-border z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-2.5 sm:gap-4 sm:px-5">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onBackToLibrary}
              aria-label="Back to library"
              className="r-muted inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium hover:bg-[var(--r-surface)] hover:text-[var(--r-fg)] sm:px-2.5"
            >
              <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              <span className="hidden sm:inline">Library</span>
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle contents sidebar"
              aria-expanded={sidebarOpen}
              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                sidebarOpen ? 'r-surface text-[var(--r-fg)]' : 'r-muted hover:bg-[var(--r-surface)]'
              }`}
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          <div className="min-w-0 flex-1 text-center px-1">
            <p dir="auto" className="truncate text-sm font-semibold">
              {book.title}
            </p>
            {displayChapterTitle && (
              <p dir="auto" className="r-muted hidden truncate text-[11px] sm:block">
                {displayChapterTitle}
              </p>
            )}
          </div>

          <div className="relative flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={openSearchTab}
              aria-label="Search inside book"
              className="r-muted hidden sm:flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[var(--r-surface)] hover:text-[var(--r-fg)]"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleBookmark}
              aria-label={currentBookmark ? 'Remove bookmark' : 'Bookmark this page'}
              aria-pressed={!!currentBookmark}
              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                currentBookmark
                  ? 'text-red-500 bg-[var(--r-surface)]'
                  : 'r-muted hover:bg-[var(--r-surface)] hover:text-[var(--r-fg)]'
              }`}
            >
              <BookmarkIcon className="h-4 w-4" fill={currentBookmark ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={() => setDuoMode((v) => !v)}
              aria-label="Toggle parallel reading"
              aria-pressed={duoMode}
              className={`hidden md:flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                duoMode
                  ? 'text-[var(--r-primary)] bg-[var(--r-surface)]'
                  : 'r-muted hover:bg-[var(--r-surface)] hover:text-[var(--r-fg)]'
              }`}
            >
              <Columns2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleNotebook}
              aria-label="Toggle notebook and highlights"
              aria-expanded={notebookOpen}
              className={`relative flex h-10 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors sm:px-2.5 ${
                notebookOpen
                  ? 'r-surface text-[var(--r-fg)]'
                  : 'r-muted hover:bg-[var(--r-surface)] hover:text-[var(--r-fg)]'
              }`}
            >
              <NotebookPen className="h-4 w-4" />
              {bookNotes.length > 0 && (
                <span className="font-mono-tabular text-[11px]">{bookNotes.length}</span>
              )}
            </button>

            <button
              type="button"
              onClick={enterFocusMode}
              aria-label="Focus mode"
              title="Focus Mode (Tap 4 times to exit)"
              className="r-muted flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-[var(--r-surface)] hover:text-[var(--r-fg)]"
            >
              <Eye className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              aria-label="More reading tools"
              aria-expanded={moreMenuOpen}
              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                moreMenuOpen ? 'r-surface text-[var(--r-fg)]' : 'r-muted hover:bg-[var(--r-surface)]'
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {/* More Popover (matches video 00:30-00:31) */}
            {moreMenuOpen && (
              <div
                className="r-surface r-border eink-bordered absolute end-0 top-12 z-50 w-60 rounded-xl border p-1.5 shadow-lg"
                role="menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onUpdateSettings({
                      layoutMode: settings.layoutMode === 'scrolled' ? 'paginated' : 'scrolled',
                    });
                    setMoreMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                >
                  <span className="flex items-center gap-2.5">
                    <ScrollText className="h-4 w-4" />
                    Scrolled Mode
                  </span>
                  <span className="text-[11px] text-[var(--r-primary)]">
                    {settings.layoutMode === 'scrolled' ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (settings.layoutMode !== 'scrolled') {
                      onUpdateSettings({ layoutMode: 'scrolled' });
                    }
                    setAutoScrollActive((v) => !v);
                    setMoreMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Gauge className="h-4 w-4" />
                    Auto Scroll
                  </span>
                  <span className="text-[11px] text-[var(--r-primary)]">
                    {autoScrollActive ? 'Active' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setRsvpWordIndex(0);
                    setRsvpOpen(true);
                    setRsvpPlaying(true);
                    setMoreMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                >
                  <Zap className="h-4 w-4" />
                  Speed Reading Mode
                </button>

                <div className="my-1 border-t r-border" />

                {!user ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onSignIn();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign in to Sync
                  </button>
                ) : (
                  <div className="flex items-center gap-2.5 px-3 py-2 text-xs">
                    <Cloud className="h-4 w-4 text-[var(--r-primary)]" />
                    <span className="truncate">{user.email}</span>
                  </div>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setStatsOpen(true);
                    setMoreMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                >
                  <BarChart3 className="h-4 w-4" />
                  Reading Statistics
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenAppearance();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                >
                  <Palette className="h-4 w-4" />
                  All Settings & Themes
                </button>
              </div>
            )}
          </div>
        </header>
      )}

      {/* Main Split Workspace */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Red Corner Bookmark Ribbon (from video 00:37) */}
        {currentBookmark && (
          <div
            aria-label="Page bookmarked"
            className="pointer-events-none absolute end-4 top-0 z-10 h-7 w-4 bg-red-600 shadow-xs"
            style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%)' }}
          />
        )}

        {/* Left Sidebar (TOC with Book Cover Header, Bookmarks, Search — matches video 00:57) */}
        {sidebarOpen && (
          <aside
            aria-label="Book navigation"
            className="r-surface r-border eink-bordered absolute inset-y-0 start-0 z-20 flex w-72 flex-col border-e md:static"
          >
            <div className="r-border flex items-center gap-3 border-b px-3.5 py-3">
              <div className="w-10 shrink-0">
                <BookCover book={book} />
              </div>
              <div className="min-w-0 flex-1">
                <p dir="auto" className="truncate text-xs font-semibold">
                  {book.title}
                </p>
                <p dir="auto" className="r-muted truncate text-[11px]">
                  {book.author}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close navigation sidebar"
                onClick={() => setSidebarOpen(false)}
                className="r-muted flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--r-surface-alt)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="r-border border-b px-3 py-2">
              <div className="r-bg grid grid-cols-3 gap-1 rounded-lg p-1">
                {(
                  [
                    { id: 'toc', label: 'Contents' },
                    { id: 'bookmarks', label: 'Marks' },
                    { id: 'search', label: 'Search' },
                  ] as { id: SidebarTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSidebarTab(t.id)}
                    className={`min-h-[32px] rounded-md text-xs font-medium transition-colors ${
                      sidebarTab === t.id ? 'r-surface shadow-xs' : 'r-muted hover:text-[var(--r-fg)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {sidebarTab === 'toc' && (
                <ul className="space-y-1">
                  {book.chapters.map((ch, idx) => {
                    if (!ch.title.trim()) return null;
                    const active = idx === chapterIndex;
                    const startPg = chapterPageOffsets.offsets[idx]?.startPage ?? 1;
                    return (
                      <li key={ch.id}>
                        <button
                          type="button"
                          onClick={() => {
                            goToLocation(idx, 0, true);
                            if (window.innerWidth < 768) setSidebarOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-start text-xs leading-snug transition-colors ${
                            active
                              ? 'r-bg font-semibold text-[var(--r-primary)]'
                              : 'r-muted hover:bg-[var(--r-surface-alt)] hover:text-[var(--r-fg)]'
                          }`}
                        >
                          <span dir="auto" className="truncate">
                            <MultilingualText
                              text={ch.title}
                              settings={settings}
                              bookLanguage={book.language}
                              arabicBias={bookArabicBias}
                            />
                          </span>
                          <span className="font-mono-tabular shrink-0 text-[11px] opacity-75">
                            {startPg}
                          </span>
                        </button>
                        {active && (
                          <div className="flex items-center justify-between px-3 py-1 text-[11px] text-[var(--r-primary)]">
                            <span>Current position</span>
                            <span className="font-mono-tabular">{currentGlobalPage}</span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {sidebarTab === 'bookmarks' && (
                <div>
                  {bookBookmarks.length === 0 ? (
                    <div className="py-10 text-center">
                      <BookmarkIcon className="r-muted mx-auto h-6 w-6" aria-hidden="true" />
                      <p className="mt-2 text-xs font-medium">No bookmarks yet</p>
                      <p className="r-muted mt-1 text-[11px]">
                        Tap the bookmark icon in the top bar to save your place.
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {bookBookmarks.map((bm) => (
                        <li
                          key={bm.id}
                          className="r-bg r-border eink-bordered rounded-lg border p-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => goToLocation(bm.chapterIndex, bm.pageInChapter, true)}
                              className="min-w-0 flex-1 text-start"
                            >
                              <p dir="auto" className="truncate text-xs font-semibold">
                                <MultilingualText
                                  text={bm.chapterTitle}
                                  settings={settings}
                                  bookLanguage={book.language}
                                  arabicBias={bookArabicBias}
                                />
                              </p>
                              <p dir="auto" className="r-muted mt-1 line-clamp-2 text-[11px] leading-relaxed">
                                <MultilingualText
                                  text={bm.excerpt}
                                  settings={settings}
                                  bookLanguage={book.language}
                                  arabicBias={bookArabicBias}
                                />
                              </p>
                            </button>
                            <button
                              type="button"
                              aria-label="Remove bookmark"
                              onClick={() => onToggleBookmark(bm)}
                              className="r-muted flex h-7 w-7 shrink-0 items-center justify-center rounded hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {sidebarTab === 'search' && (
                <div>
                  <div className="relative">
                    <Search className="r-muted pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Find in book..."
                      aria-label="Find text in book"
                      className="r-bg r-border h-9 w-full rounded-lg border ps-8 pe-3 text-xs outline-none focus:border-[var(--r-primary)]"
                    />
                  </div>
                  <div className="mt-3">
                    {!searchQuery.trim() ? (
                      <p className="r-muted py-6 text-center text-xs">
                        Type a word or phrase to search across all chapters.
                      </p>
                    ) : searchHits.length === 0 ? (
                      <p className="r-muted py-6 text-center text-xs">
                        No matches found for "{searchQuery}".
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {searchHits.map((hit, idx) => (
                          <li key={`${hit.chapterIndex}-${hit.paragraphIndex}-${idx}`}>
                            <button
                              type="button"
                              onClick={() => {
                                const targetPages = paginateChapter(
                                  book.chapters[hit.chapterIndex],
                                  settings.fontSize,
                                  settings.columns,
                                );
                                const pageWithHit = targetPages.findIndex((p) =>
                                  p.paragraphs.some((para) => para.index === hit.paragraphIndex),
                                );
                                goToLocation(hit.chapterIndex, Math.max(0, pageWithHit), true, hit.paragraphIndex);
                                setHighlightedParaIndex({
                                  chapterIndex: hit.chapterIndex,
                                  paragraphIndex: hit.paragraphIndex,
                                });
                              }}
                              className="r-bg r-border eink-bordered w-full rounded-lg border p-2.5 text-start hover:border-[var(--r-primary)]"
                            >
                              <p className="truncate text-[11px] font-semibold">
                                {hit.chapterTitle}
                              </p>
                              <p className="r-muted mt-1 text-xs leading-relaxed">
                                {hit.pre}
                                <mark className="rounded bg-amber-300/60 px-0.5 text-[var(--r-fg)]">
                                  {hit.match}
                                </mark>
                                {hit.post}
                              </p>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Primary Reading Viewport */}
        <main
          ref={readingContainerRef}
          onScroll={handleMainScroll}
          onClick={() => {
            if (moreMenuOpen) setMoreMenuOpen(false);
            if (quickFontOpen) setQuickFontOpen(false);
            if (scrubberOpen) setScrubberOpen(false);
          }}
          className={`relative flex-1 overflow-y-auto px-5 py-8 sm:px-10 sm:py-12 ${
            duoMode ? 'border-e r-border' : ''
          }`}
        >
          <div className="mx-auto flex min-h-full flex-col justify-between">
          {!chromeVisible && focusHintVisible && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none fixed top-4 left-1/2 z-30 -translate-x-1/2 rounded-full border r-border r-surface px-3.5 py-1.5 text-[11px] font-medium shadow-sm"
            >
              Focus Mode active · Double-tap anywhere to exit
            </div>
          )}

          <div
            className="mx-auto w-full transition-all duration-150"
            style={{
              maxWidth:
                settings.columns === 2 && settings.layoutMode === 'paginated' && !duoMode
                  ? Math.min(1040, settings.maxWidth + 240)
                  : settings.maxWidth,
            }}
          >
            {(() => {
              const sections =
                settings.layoutMode === 'scrolled'
                  ? book.chapters.map((ch, idx) => ({
                      chIdx: idx,
                      ch,
                      paragraphs: ch.paragraphs.map((text, pIdx) => ({ index: pIdx, text })),
                    }))
                  : [
                      {
                        chIdx: chapterIndex,
                        ch: activeChapter,
                        paragraphs: currentPage.paragraphs,
                      },
                    ];
              const firstTitledIdx = sections.findIndex((s) => (s.ch?.title?.trim().length ?? 0) > 0);
              return sections.map(({ chIdx, ch, paragraphs }, sectionIdx) => {
                if (!ch) return null;
                const cleanTitle = ch.title.trim();
                return (
                  <section
                    key={ch.id}
                    data-chapter-index={chIdx}
                    ref={(el) => {
                      chapterSectionRefs.current[chIdx] = el;
                    }}
                    className={sectionIdx > 0 ? 'mt-16 border-t r-border pt-12' : ''}
                  >
                    {/* Chapter Title Header (only shown for real titled chapters, never metadata counters) */}
                    {cleanTitle && (
                      <header className="mb-8 border-b r-border pb-4">
                        {sectionIdx === firstTitledIdx ? (
                          <h1
                            dir="auto"
                            className="text-2xl font-semibold tracking-tight sm:text-3xl"
                            style={{ fontFamily: fontCss }}
                          >
                            <MultilingualText
                              text={cleanTitle}
                              settings={settings}
                              bookLanguage={book.language}
                              arabicBias={bookArabicBias}
                              isHeading
                            />
                          </h1>
                        ) : (
                          <h2
                            dir="auto"
                            className="text-2xl font-semibold tracking-tight sm:text-3xl"
                            style={{ fontFamily: fontCss }}
                          >
                            <MultilingualText
                              text={cleanTitle}
                              settings={settings}
                              bookLanguage={book.language}
                              arabicBias={bookArabicBias}
                              isHeading
                            />
                          </h2>
                        )}
                      </header>
                    )}

                  {/* Chapter Paragraphs & Illustrations */}
                  <div
                    className={`reader-prose reader-prose-locked space-y-5 ${
                      settings.columns === 2 && settings.layoutMode === 'paginated' && !duoMode
                        ? 'reader-columns-2'
                        : ''
                    }`}
                    style={{
                      fontFamily: fontCss,
                      fontSize: `${settings.fontSize}px`,
                      lineHeight: settings.lineHeight,
                    }}
                  >
                    {paragraphs.map(({ index: paraIdx, text }) => {
                      const illustration = parseIllustrationToken(text);
                      if (illustration) {
                        return (
                          <figure
                            key={`${ch.id}-img-${paraIdx}`}
                            data-chapter-index={chIdx}
                            data-para-index={paraIdx}
                            className="my-6 flex flex-col items-center justify-center"
                          >
                            <img
                              src={illustration.src}
                              alt={illustration.alt || `${ch.title} illustration`}
                              className="max-h-[62vh] w-auto max-w-full rounded-lg border r-border object-contain shadow-xs"
                              loading="lazy"
                            />
                            {illustration.alt && (
                              <figcaption className="r-muted mt-2 text-center text-xs italic">
                                {illustration.alt}
                              </figcaption>
                            )}
                          </figure>
                        );
                      }

                      const existingNote = bookNotes.find(
                        (n) => n.chapterIndex === chIdx && n.paragraphIndex === paraIdx,
                      );
                      const isSelected =
                        selectedPara?.chapterIndex === chIdx &&
                        selectedPara.paragraphIndex === paraIdx;
                      const isTtsSpeaking =
                        ttsActive &&
                        ttsParaTarget?.chapterIndex === chIdx &&
                        ttsParaTarget.paragraphIndex === paraIdx;
                      const isSearchHighlighted =
                        highlightedParaIndex?.chapterIndex === chIdx &&
                        highlightedParaIndex.paragraphIndex === paraIdx;

                      const swatchHex = existingNote
                        ? HIGHLIGHT_COLORS[existingNote.color].swatch
                        : undefined;
                      const noteStyle = existingNote?.style ?? 'highlight';

                      const highlightBg =
                        existingNote && noteStyle === 'highlight'
                          ? scheme === 'dark'
                            ? HIGHLIGHT_COLORS[existingNote.color].bgDark
                            : HIGHLIGHT_COLORS[existingNote.color].bgLight
                          : isTtsSpeaking
                            ? 'color-mix(in srgb, var(--r-primary) 16%, transparent)'
                            : isSearchHighlighted
                              ? 'rgba(250, 204, 21, 0.25)'
                              : undefined;

                      const underlineStyle: React.CSSProperties | undefined =
                        existingNote && noteStyle !== 'highlight'
                          ? {
                              textDecorationLine: 'underline',
                              textDecorationStyle: noteStyle === 'squiggly' ? 'wavy' : 'solid',
                              textDecorationColor: swatchHex,
                              textDecorationThickness: '2px',
                              textUnderlineOffset: '4px',
                            }
                          : undefined;

                      return (
                        <div
                          key={`${ch.id}-p-${paraIdx}`}
                          data-chapter-index={chIdx}
                          data-para-index={paraIdx}
                          className="group relative"
                        >
                          <p
                            dir="auto"
                            onContextMenu={(e) => e.preventDefault()}
                            onPointerDown={(e) => {
                              if (e.button === 2) return;
                              if (longPressTimerRef.current) {
                                window.clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                              longPressTriggeredRef.current = false;
                              const startX = e.clientX;
                              const startY = e.clientY;
                              pointerStartRef.current = {
                                x: startX,
                                y: startY,
                                time: Date.now(),
                                chIdx,
                                paraIdx,
                              };
                              longPressTimerRef.current = window.setTimeout(() => {
                                longPressTimerRef.current = null;
                                longPressTriggeredRef.current = true;
                                pointerStartRef.current = null;
                                window.getSelection()?.removeAllRanges();
                                handleHighlightParagraph(activeColor, activeStyle, {
                                  chapterIndex: chIdx,
                                  paragraphIndex: paraIdx,
                                  text,
                                });
                                showHighlightFeedback('Highlighted');
                              }, 400);
                            }}
                            onPointerMove={(e) => {
                              const start = pointerStartRef.current;
                              if (!start) return;
                              if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
                                if (longPressTimerRef.current) {
                                  window.clearTimeout(longPressTimerRef.current);
                                  longPressTimerRef.current = null;
                                }
                                pointerStartRef.current = null;
                              }
                            }}
                            onPointerUp={(e) => {
                              if (longPressTimerRef.current) {
                                window.clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                              const start = pointerStartRef.current;
                              pointerStartRef.current = null;
                              if (
                                e.pointerType === 'touch' &&
                                start &&
                                !longPressTriggeredRef.current &&
                                Date.now() - start.time < 350 &&
                                Math.hypot(e.clientX - start.x, e.clientY - start.y) <= 14
                              ) {
                                const prevTap = lastTouchTapRef.current;
                                const now = Date.now();
                                const tapCount =
                                  prevTap &&
                                  prevTap.chIdx === chIdx &&
                                  prevTap.paraIdx === paraIdx &&
                                  now - prevTap.time <= 400 &&
                                  Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) <= 36
                                    ? prevTap.count + 1
                                    : 1;

                                if (tapCount >= 4) {
                                  lastTouchTapRef.current = null;
                                  openParagraphToolbar(chIdx, paraIdx, text, e.clientX, e.clientY);
                                } else {
                                  lastTouchTapRef.current = {
                                    time: now,
                                    chIdx,
                                    paraIdx,
                                    x: e.clientX,
                                    y: e.clientY,
                                    count: tapCount,
                                  };
                                }
                              }
                            }}
                            onPointerCancel={() => {
                              if (longPressTimerRef.current) {
                                window.clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                              pointerStartRef.current = null;
                            }}
                            onPointerLeave={() => {
                              if (longPressTimerRef.current) {
                                window.clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                              pointerStartRef.current = null;
                            }}
                            onDoubleClick={(e) => {
                              if (longPressTriggeredRef.current) return;
                              openParagraphToolbar(chIdx, paraIdx, text, e.clientX, e.clientY);
                            }}
                            className={`rounded-md px-2 py-1 transition-colors duration-150 ${
                              isSelected ? 'ring-1 ring-[var(--r-primary)]' : 'hover:bg-[var(--r-surface)]/60'
                            }`}
                            style={{
                              ...(highlightBg ? { backgroundColor: highlightBg } : {}),
                              ...(underlineStyle ?? {}),
                            }}
                          >
                            <MultilingualText
                              text={text}
                              settings={settings}
                              bookLanguage={book.language}
                              arabicBias={bookArabicBias}
                            />
                          </p>

                          {existingNote?.note && (
                            <button
                              type="button"
                              onClick={toggleNotebook}
                              className="r-muted mt-1 inline-flex items-center gap-1.5 ps-2 text-xs hover:text-[var(--r-primary)]"
                            >
                              <NotebookPen className="h-3 w-3" />
                              <span className="truncate max-w-md">{existingNote.note}</span>
                            </button>
                          )}

                          {/* Floating Action & Highlight Bar (opens on double-click / double-tap) */}
                          {isSelected && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="r-surface r-border eink-bordered mt-2 rounded-xl border p-3 shadow-sm"
                            >
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="r-muted truncate text-[11px] font-medium">
                                  {selectedPara.selectedPhrase
                                    ? `Selected: "${selectedPara.selectedPhrase}"`
                                    : 'Passage actions'}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Close passage actions"
                                  onClick={() => {
                                    setSelectedPara(null);
                                    setDictResult(null);
                                    setDictError(null);
                                  }}
                                  className="r-muted flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-[var(--r-surface-alt)]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    title="Highlight fill"
                                    onClick={() => {
                                      setActiveStyle('highlight');
                                      handleHighlightParagraph(existingNote?.color ?? 'yellow', 'highlight');
                                    }}
                                    className={`flex h-7 w-7 items-center justify-center rounded-md border text-xs ${
                                      (existingNote?.style ?? activeStyle) === 'highlight'
                                        ? 'r-contrast-btn border-transparent'
                                        : 'r-bg r-border'
                                    }`}
                                  >
                                    <Highlighter className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Underline"
                                    onClick={() => {
                                      setActiveStyle('underline');
                                      handleHighlightParagraph(existingNote?.color ?? 'yellow', 'underline');
                                    }}
                                    className={`flex h-7 w-7 items-center justify-center rounded-md border text-xs ${
                                      (existingNote?.style ?? activeStyle) === 'underline'
                                        ? 'r-contrast-btn border-transparent'
                                        : 'r-bg r-border'
                                    }`}
                                  >
                                    <Underline className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Squiggly underline"
                                    onClick={() => {
                                      setActiveStyle('squiggly');
                                      handleHighlightParagraph(existingNote?.color ?? 'yellow', 'squiggly');
                                    }}
                                    className={`flex h-7 w-7 items-center justify-center rounded-md border text-xs ${
                                      (existingNote?.style ?? activeStyle) === 'squiggly'
                                        ? 'r-contrast-btn border-transparent'
                                        : 'r-bg r-border'
                                    }`}
                                  >
                                    <Waves className="h-3.5 w-3.5" />
                                  </button>

                                  <span className="mx-1 h-4 w-px bg-[var(--r-border)]" aria-hidden="true" />

                                  {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
                                    <button
                                      key={c}
                                      type="button"
                                      aria-label={`Highlight ${HIGHLIGHT_COLORS[c].label}`}
                                      onClick={() => handleHighlightParagraph(c)}
                                      className={`h-6 w-6 rounded-full border transition-transform ${
                                        existingNote?.color === c
                                          ? 'border-[var(--r-fg)] scale-110'
                                          : 'border-black/15'
                                      }`}
                                      style={{ backgroundColor: HIGHLIGHT_COLORS[c].swatch }}
                                    />
                                  ))}
                                  {existingNote && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteNote(existingNote.id)}
                                      className="r-muted ms-1 text-xs hover:text-red-600"
                                    >
                                      Clear
                                    </button>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleLookupWord(selectedPara.selectedPhrase || selectedPara.text)
                                    }
                                    className="r-bg r-border inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                                  >
                                    <BookA className="h-3.5 w-3.5" />
                                    Define
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => speakParagraphFrom(paraIdx, chIdx)}
                                    className="r-bg r-border inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                                  >
                                    <Volume2 className="h-3.5 w-3.5" />
                                    Speak
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard?.writeText(
                                        selectedPara.selectedPhrase || text,
                                      );
                                      setCopiedToast(true);
                                      setTimeout(() => setCopiedToast(false), 1500);
                                    }}
                                    className="r-bg r-border inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                    {copiedToast ? 'Copied' : 'Copy'}
                                  </button>
                                </div>
                              </div>

                              {/* Instant Dictionary Card */}
                              {(dictLoading || dictResult || dictError) && (
                                <div className="r-bg r-border mt-2.5 rounded-lg border px-3 py-2 text-xs">
                                  {dictLoading && <p className="r-muted">Looking up definition...</p>}
                                  {dictError && <p className="r-muted">{dictError}</p>}
                                  {dictResult && (
                                    <div>
                                      <div className="flex items-baseline gap-2">
                                        <span className="font-semibold">{dictResult.word}</span>
                                        {dictResult.phonetic && (
                                          <span className="r-muted font-mono-tabular text-[11px]">
                                            {dictResult.phonetic}
                                          </span>
                                        )}
                                      </div>
                                      <p className="mt-1 leading-relaxed">{dictResult.meaning}</p>
                                    </div>
                                  )}
                                </div>
                              )}

                              <form onSubmit={handleSaveNoteFromToolbar} className="mt-2.5 flex gap-2">
                                <input
                                  type="text"
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  placeholder="Write a margin note on this passage..."
                                  aria-label="Passage note"
                                  className="r-bg r-border h-9 flex-1 rounded-lg border px-3 text-xs outline-none focus:border-[var(--r-primary)]"
                                />
                                <button
                                  type="submit"
                                  className="r-contrast-btn h-9 rounded-lg px-3.5 text-xs font-medium hover:opacity-90"
                                >
                                  Save Note
                                </button>
                              </form>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
                );
              });
            })()}
          </div>

          {/* Go Back Jump-Return Chip (from video 01:01) */}
          {jumpReturn && (
            <div className="sticky bottom-3 z-10 mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  const target = jumpReturn;
                  setJumpReturn(null);
                  goToLocation(
                    target.chapterIndex,
                    target.pageIndex,
                    false,
                    undefined,
                    target.scrollTop,
                  );
                }}
                className="r-contrast-btn inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium shadow-md"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Go Back · {jumpReturn.chapterTitle}
              </button>
            </div>
          )}
          </div>

          {/* Highlight feedback toast for long-press */}
          {highlightToast && (
            <div
              role="status"
              aria-live="polite"
              className="r-contrast-btn pointer-events-none fixed bottom-20 left-1/2 z-30 -translate-x-1/2 rounded-full px-3.5 py-1.5 text-xs font-medium shadow-md"
            >
              {highlightToast}
            </div>
          )}

          {/* Subtle corner page indicator when bars are hidden (from video 00:17) */}
          {!chromeVisible && (
            <div
              aria-label="Focus mode page indicator"
              className="r-muted pointer-events-none fixed bottom-3 end-4 z-20 rounded-md px-2 py-1 text-xs font-mono-tabular opacity-75"
            >
              {currentGlobalPage} / {chapterPageOffsets.totalPages}
            </div>
          )}
        </main>

        {/* Parallel Read Pane (Duo Mode) */}
        {duoMode && (
          <section
            aria-label="Parallel reading pane"
            className="hidden md:flex flex-1 min-w-0 flex-col overflow-hidden"
          >
            <div className="r-surface r-border flex items-center justify-between gap-2 border-b px-4 py-2.5">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <label htmlFor="duo-book-select" className="r-muted hidden xl:inline text-xs font-medium shrink-0">
                  Compare:
                </label>
                <select
                  id="duo-book-select"
                  value={duoBook.id}
                  onChange={(e) => {
                    setDuoBookId(e.target.value);
                    setDuoChapterIndex(0);
                  }}
                  className="r-bg r-border h-8 min-w-0 flex-1 max-w-[180px] truncate rounded-lg border px-2 text-xs font-medium outline-none"
                >
                  {allBooks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Parallel chapter"
                  value={duoChapterIndex}
                  onChange={(e) => setDuoChapterIndex(Number(e.target.value))}
                  className="r-bg r-border h-8 min-w-[110px] max-w-[160px] truncate rounded-lg border px-2 text-xs outline-none"
                >
                  {duoBook.chapters.map((c, idx) => (
                    <option key={c.id} value={idx}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                aria-label="Close parallel view"
                onClick={() => setDuoMode(false)}
                className="r-muted flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--r-surface-alt)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-8 py-10">
              <div className="mx-auto max-w-xl">
                {duoChapter?.title && (
                  <h2
                    dir="auto"
                    className="mb-6 border-b r-border pb-3 text-xl font-semibold"
                    style={{ fontFamily: resolveLatinFontCss(settings.fontFamily, duoBook.language) }}
                  >
                    <MultilingualText
                      text={duoChapter.title}
                      settings={settings}
                      bookLanguage={duoBook.language}
                      isHeading
                    />
                  </h2>
                )}
                <div
                  className="reader-prose space-y-5"
                  style={{
                    fontFamily: resolveLatinFontCss(settings.fontFamily, duoBook.language),
                    fontSize: `${settings.fontSize}px`,
                    lineHeight: settings.lineHeight,
                  }}
                >
                  {duoChapter?.paragraphs.map((p, idx) => {
                    const illu = parseIllustrationToken(p);
                    if (illu) {
                      return (
                        <figure key={idx} className="my-4 flex flex-col items-center">
                          <img
                            src={illu.src}
                            alt={illu.alt || `${duoChapter.title} illustration`}
                            className="max-h-[55vh] w-auto max-w-full rounded-lg border r-border object-contain"
                            loading="lazy"
                          />
                        </figure>
                      );
                    }
                    return (
                      <p key={idx} dir="auto">
                        <MultilingualText
                          text={p}
                          settings={settings}
                          bookLanguage={duoBook.language}
                        />
                      </p>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Right Collapsible Notebook Panel */}
        {notebookOpen && (
          <aside
            aria-label="Notebook and highlights"
            className="r-surface r-border eink-bordered absolute inset-y-0 end-0 z-20 flex w-80 flex-col border-s md:static"
          >
            <div className="r-border flex items-center justify-between border-b px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold">Notebook</h2>
                <p className="r-muted text-[11px] tabular-nums">
                  {bookNotes.length} {bookNotes.length === 1 ? 'entry' : 'entries'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {bookNotes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportNotes}
                    aria-label="Export notes as Markdown"
                    className="r-muted flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--r-surface-alt)]"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotebookOpen(false)}
                  aria-label="Close notebook"
                  className="r-muted flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--r-surface-alt)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {bookNotes.length === 0 ? (
                <div className="py-12 text-center px-4">
                  <Highlighter className="r-muted mx-auto h-6 w-6" aria-hidden="true" />
                  <p className="mt-2 text-xs font-medium">No highlights or notes yet</p>
                  <p className="r-muted mt-1 text-[11px] leading-relaxed">
                    Select text or click any paragraph while reading to highlight it or save a note.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {bookNotes.map((note) => (
                    <li
                      key={note.id}
                      className="r-bg r-border eink-bordered rounded-lg border p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const targetPages = paginateChapter(
                              book.chapters[note.chapterIndex],
                              settings.fontSize,
                              settings.columns,
                            );
                            const pIdx = targetPages.findIndex((p) =>
                              p.paragraphs.some((para) => para.index === note.paragraphIndex),
                            );
                            goToLocation(note.chapterIndex, Math.max(0, pIdx), true, note.paragraphIndex);
                            setHighlightedParaIndex({
                              chapterIndex: note.chapterIndex,
                              paragraphIndex: note.paragraphIndex,
                            });
                          }}
                          className="flex min-w-0 items-center gap-2 text-start"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: HIGHLIGHT_COLORS[note.color].swatch }}
                          />
                          <span className="truncate text-[11px] font-semibold">
                            {note.chapterTitle}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label="Delete note"
                          onClick={() => onDeleteNote(note.id)}
                          className="r-muted flex h-7 w-7 items-center justify-center rounded hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p dir="auto" className="r-muted mt-2 line-clamp-3 text-xs italic leading-relaxed">
                        &ldquo;
                        <MultilingualText
                          text={note.excerpt}
                          settings={settings}
                          bookLanguage={book.language}
                          arabicBias={bookArabicBias}
                        />
                        &rdquo;
                      </p>

                      {editingNoteId === note.id ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            rows={2}
                            defaultValue={note.note}
                            id={`edit-note-${note.id}`}
                            className="r-surface r-border w-full rounded-lg border p-2 text-xs outline-none focus:border-[var(--r-primary)]"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="r-surface r-border rounded px-2.5 py-1 text-[11px]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const el = document.getElementById(
                                  `edit-note-${note.id}`,
                                ) as HTMLTextAreaElement | null;
                                onAddOrUpdateNote({
                                  ...note,
                                  note: el?.value.trim() ?? note.note,
                                });
                                setEditingNoteId(null);
                              }}
                              className="r-contrast-btn rounded px-2.5 py-1 text-[11px] font-medium"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2 flex items-start justify-between gap-2">
                          <p dir="auto" className="text-xs leading-relaxed">
                            {note.note || <span className="r-muted">No note attached</span>}
                          </p>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(note.id)}
                            className="r-muted shrink-0 text-[11px] font-medium hover:text-[var(--r-primary)]"
                          >
                            Edit
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Auto Scroll Active Bar */}
      {autoScrollActive && (
        <div className="r-surface r-border eink-bordered mx-auto mb-2 flex items-center gap-3 rounded-xl border px-4 py-2 text-xs shadow-sm">
          <span className="font-medium">Auto Scrolling</span>
          <select
            aria-label="Auto scroll speed"
            value={settings.autoScrollSpeed ?? 36}
            onChange={(e) => onUpdateSettings({ autoScrollSpeed: Number(e.target.value) })}
            className="r-bg r-border h-8 rounded-md border px-2 text-xs font-mono-tabular"
          >
            <option value={20}>Slow</option>
            <option value={36}>Normal</option>
            <option value={60}>Fast</option>
          </select>
          <button
            type="button"
            onClick={() => setAutoScrollActive(false)}
            className="r-contrast-btn rounded-lg px-3 py-1.5 text-xs font-medium"
          >
            Stop
          </button>
        </div>
      )}

      {/* Floating Read Aloud Control Bar */}
      {ttsActive && (
        <div className="r-surface r-border eink-bordered mx-auto mb-2 flex items-center gap-3 rounded-xl border px-4 py-2 text-xs shadow-sm">
          <button
            type="button"
            onClick={toggleTtsPlayPause}
            aria-label={ttsPaused ? 'Resume reading aloud' : 'Pause reading aloud'}
            className="r-contrast-btn flex h-8 w-8 items-center justify-center rounded-lg"
          >
            {ttsPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <span className="font-medium">
            Read Aloud · Paragraph {(ttsParaTarget?.paragraphIndex ?? 0) + 1}/{book.chapters[ttsParaTarget?.chapterIndex ?? chapterIndex]?.paragraphs.length ?? 1}
          </span>
          <select
            aria-label="Speech speed"
            value={settings.ttsRate}
            onChange={(e) => onUpdateSettings({ ttsRate: Number(e.target.value) })}
            className="r-bg r-border h-8 rounded-md border px-2 text-xs font-mono-tabular"
          >
            <option value={0.8}>0.8x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>
          <button
            type="button"
            onClick={stopTts}
            aria-label="Stop read aloud"
            className="r-muted flex h-8 w-8 items-center justify-center rounded-lg hover:text-red-600"
          >
            <Square className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick Font Size Popover (matches video 00:50-00:55) */}
      {quickFontOpen && (
        <div className="r-surface r-border eink-bordered mx-auto mb-2 w-full max-w-md rounded-xl border p-4 shadow-md">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium">A</span>
            <input
              type="range"
              min={14}
              max={28}
              value={settings.fontSize}
              aria-label="Font size slider"
              onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
              className="flex-1 accent-[var(--r-primary)]"
            />
            <span className="font-mono-tabular text-xs font-semibold">{settings.fontSize}px</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ fontSize: Math.max(14, settings.fontSize - 2) })}
                className="r-bg r-border rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
              >
                Smaller
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ fontSize: Math.min(28, settings.fontSize + 2) })}
                className="r-bg r-border rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
              >
                Larger
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuickFontOpen(false);
                onOpenAppearance();
              }}
              className="text-xs font-medium text-[var(--r-primary)] hover:underline"
            >
              More Settings
            </button>
          </div>
        </div>
      )}

      {/* Progress Scrubber Popover (matches video 00:47-00:48) */}
      {scrubberOpen && (
        <div className="r-surface r-border eink-bordered mx-auto mb-2 w-full max-w-md rounded-xl border p-4 shadow-md">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span>
              {currentGlobalPage} / {chapterPageOffsets.totalPages}
            </span>
            <span>{progressPercent}%</span>
          </div>
          <input
            type="range"
            min={1}
            max={chapterPageOffsets.totalPages}
            value={currentGlobalPage}
            aria-label="Book page progress slider"
            onChange={(e) => goToGlobalPage(Number(e.target.value))}
            className="mt-2.5 w-full accent-[var(--r-primary)]"
          />
        </div>
      )}

      {/* Bottom Progress & Controls Footer */}
      {chromeVisible && (
        <footer className="r-bg r-border shrink-0 border-t px-3 py-2 sm:px-6">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                disabled={!canGoPrev}
                aria-label="Previous page"
                className="r-surface r-border inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors hover:bg-[var(--r-surface-alt)] disabled:opacity-40 sm:px-3"
              >
                <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" />
                <span className="hidden sm:inline">Prev</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ colorMode: scheme === 'dark' ? 'light' : 'dark' })
                }
                aria-label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="r-muted flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[var(--r-surface)]"
              >
                {scheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setScrubberOpen((v) => !v);
                setQuickFontOpen(false);
              }}
              className="flex flex-1 flex-col items-center gap-1 min-w-0 rounded-lg py-0.5 hover:bg-[var(--r-surface)]"
            >
              <div className="flex w-full max-w-md items-center gap-3 px-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--r-surface-alt)]">
                  <div
                    className="h-full bg-[var(--r-primary)] transition-all duration-150"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-[11px] font-medium shrink-0">
                  {progressPercent}%
                </span>
              </div>
              <div className="r-muted flex items-center gap-2 text-[11px] tabular-nums">
                <span>
                  {currentGlobalPage} / {chapterPageOffsets.totalPages}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {estimateMinutesRemaining(book.wordCount, progressPercent)} min left
                </span>
              </div>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setQuickFontOpen((v) => !v);
                  setScrubberOpen(false);
                }}
                aria-label="Quick font size"
                className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold ${
                  quickFontOpen ? 'r-surface text-[var(--r-primary)]' : 'r-muted hover:bg-[var(--r-surface)]'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleTtsPlayPause}
                aria-label={ttsActive ? 'Pause or resume read aloud' : 'Start read aloud'}
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  ttsActive ? 'r-surface text-[var(--r-primary)]' : 'r-muted hover:bg-[var(--r-surface)]'
                }`}
              >
                <Volume2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={!canGoNext}
                aria-label="Next page"
                className="r-surface r-border inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors hover:bg-[var(--r-surface-alt)] disabled:opacity-40 sm:px-3"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-4 w-4 rtl:-scale-x-100" />
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Speed Reading (RSVP) Modal */}
      {rsvpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Speed reading mode"
        >
          <div className="r-bg r-border eink-bordered w-full max-w-md rounded-xl border p-6 text-center">
            <div className="flex items-center justify-between">
              <span className="r-muted text-xs font-medium">Speed Reading (RSVP)</span>
              <button
                type="button"
                aria-label="Close speed reading"
                onClick={() => {
                  setRsvpPlaying(false);
                  setRsvpOpen(false);
                }}
                className="r-muted flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--r-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="r-surface my-8 flex h-32 items-center justify-center rounded-xl px-4">
              <p className="text-3xl font-bold tracking-tight" style={{ fontFamily: fontCss }}>
                {rsvpWords[rsvpWordIndex] ?? 'Done'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setRsvpPlaying((v) => !v)}
                className="r-contrast-btn inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs font-medium"
              >
                {rsvpPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {rsvpPlaying ? 'Pause' : 'Play'}
              </button>
              <div className="flex items-center gap-2">
                <span className="r-muted text-xs font-mono-tabular">{rsvpWpm} WPM</span>
                <input
                  type="range"
                  min={180}
                  max={650}
                  step={20}
                  value={rsvpWpm}
                  aria-label="Words per minute"
                  onChange={(e) => setRsvpWpm(Number(e.target.value))}
                  className="w-28 accent-[var(--r-primary)]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reading Statistics Modal */}
      {statsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reading-stats-title"
          onClick={() => setStatsOpen(false)}
        >
          <div
            className="r-bg r-border eink-bordered w-full max-w-sm rounded-xl border p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="reading-stats-title" className="text-base font-semibold">
                Reading Statistics
              </h3>
              <button
                type="button"
                aria-label="Close statistics"
                onClick={() => setStatsOpen(false)}
                className="r-muted flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--r-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="r-surface rounded-lg p-3">
                <dt className="r-muted text-xs">Books in Library</dt>
                <dd className="mt-1 text-xl font-bold font-mono-tabular">{allBooks.length}</dd>
              </div>
              <div className="r-surface rounded-lg p-3">
                <dt className="r-muted text-xs">Words Read</dt>
                <dd className="mt-1 text-xl font-bold font-mono-tabular">
                  {totalLibraryWordsRead.toLocaleString()}
                </dd>
              </div>
              <div className="r-surface rounded-lg p-3">
                <dt className="r-muted text-xs">Highlights & Notes</dt>
                <dd className="mt-1 text-xl font-bold font-mono-tabular">{notes.length}</dd>
              </div>
              <div className="r-surface rounded-lg p-3">
                <dt className="r-muted text-xs">Bookmarks</dt>
                <dd className="mt-1 text-xl font-bold font-mono-tabular">{bookmarks.length}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
};
