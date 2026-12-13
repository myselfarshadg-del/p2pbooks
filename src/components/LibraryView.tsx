import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  Cloud,
  LayoutGrid,
  List,
  LogIn,
  LogOut,
  Palette,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Book,
  LibraryFilterStatus,
  LibrarySortBy,
  LibraryViewMode,
  ReadingSettings,
} from '../types/reader';
import { estimateMinutesRemaining, filterAndSortBooks } from '../utils/readerLogic';
import { BookCover } from './BookCover';
import { PWAInstallButton } from './PWAInstallButton';

interface LibraryViewProps {
  books: Book[];
  settings: ReadingSettings;
  user: User | null;
  isSyncing: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenBook: (bookId: string) => void;
  onOpenImport: () => void;
  onOpenAppearance: () => void;
  onDeleteBook: (bookId: string) => void;
}

const STATUS_TABS: { id: LibraryFilterStatus; label: string }[] = [
  { id: 'all', label: 'All Books' },
  { id: 'reading', label: 'Reading' },
  { id: 'finished', label: 'Finished' },
  { id: 'unread', label: 'Unread' },
];

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  user,
  isSyncing,
  onSignIn,
  onSignOut,
  onOpenBook,
  onOpenImport,
  onOpenAppearance,
  onDeleteBook,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LibraryFilterStatus>('all');
  const [sortBy, setSortBy] = useState<LibrarySortBy>('recent');
  const [viewMode, setViewMode] = useState<LibraryViewMode>('grid');

  const visibleBooks = useMemo(
    () => filterAndSortBooks(books, searchQuery, statusFilter, sortBy),
    [books, searchQuery, statusFilter, sortBy],
  );

  const continueBook = useMemo(() => {
    const active = books.filter((b) => b.status === 'reading').sort((a, b) => b.lastReadAt - a.lastReadAt);
    return active[0] ?? books[0];
  }, [books]);

  return (
    <div className="r-bg min-h-screen flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="r-bg r-border sticky top-0 z-30 border-b">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#library"
            onClick={(e) => {
              e.preventDefault();
              setStatusFilter('all');
              setSearchQuery('');
            }}
            className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            Readest
          </a>

          {/* Zone 2: Clean single-line nav links */}
          <nav aria-label="Library sections" className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors duration-150 ${
                    active
                      ? 'text-[var(--r-fg)] underline decoration-[var(--r-primary)] decoration-2 underline-offset-8'
                      : 'r-muted hover:text-[var(--r-fg)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Actions (Install PWA + Sync Account + Import Book CTA) */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`Signed in as ${user.email ?? 'Reader'} — Click to sign out`}
                aria-label="Sign out of synced account"
                className="r-surface r-border eink-bordered inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[var(--r-surface-alt)]"
              >
                <Cloud className="h-3.5 w-3.5 text-[var(--r-primary)]" aria-hidden="true" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {isSyncing ? 'Syncing...' : user.displayName?.split(' ')[0] || 'Synced'}
                </span>
                <LogOut className="h-3.5 w-3.5 r-muted" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                aria-label="Sign in to sync library"
                className="r-surface r-border eink-bordered inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[var(--r-surface-alt)]"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenImport}
              className="r-primary-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--r-primary)] sm:px-4"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Import Book</span>
              <span className="sm:hidden">Import</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Resume Reading Spotlight */}
        {continueBook && !searchQuery && statusFilter === 'all' && (
          <section
            aria-label="Continue reading"
            className="r-surface r-border eink-bordered mb-8 flex flex-col gap-5 rounded-xl border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <div className="flex items-center gap-5 min-w-0">
              <div className="w-20 shrink-0 sm:w-24">
                <BookCover book={continueBook} />
              </div>
              <div className="min-w-0">
                <p className="r-muted text-xs font-medium">
                  Continue reading · {continueBook.format}
                </p>
                <h1 dir="auto" className="mt-1 truncate text-xl font-semibold tracking-tight sm:text-2xl">
                  {continueBook.title}
                </h1>
                <p dir="auto" className="r-muted mt-0.5 text-sm">
                  {continueBook.author}
                </p>
                <div className="r-muted mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
                  <span className="whitespace-nowrap">{continueBook.progressPercent}% complete</span>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="truncate max-w-full">
                    {continueBook.chapters[continueBook.currentChapterIndex]?.title?.trim() ||
                      continueBook.chapters.find((c) => c.title.trim())?.title ||
                      continueBook.title}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">
                    {estimateMinutesRemaining(continueBook.wordCount, continueBook.progressPercent)} min left
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenBook(continueBook.id)}
                className="r-contrast-btn inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-90 sm:w-auto"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Resume Book
              </button>
            </div>
          </section>
        )}

        {/* Library Toolbar */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 lg:hidden overflow-x-auto pb-1">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === tab.id
                    ? 'r-contrast-btn'
                    : 'r-surface r-muted hover:text-[var(--r-fg)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-md">
            <Search
              className="r-muted pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search books, authors, or tags..."
              aria-label="Search library"
              className="r-surface r-border h-10 w-full rounded-lg border ps-9 pe-9 text-sm outline-none focus:border-[var(--r-primary)]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="r-muted absolute end-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded hover:bg-[var(--r-surface-alt)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <label htmlFor="library-sort" className="sr-only">
              Sort books by
            </label>
            <select
              id="library-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LibrarySortBy)}
              className="r-surface r-border h-10 rounded-lg border px-3 text-xs font-medium outline-none focus:border-[var(--r-primary)]"
            >
              <option value="recent">Sort: Recent</option>
              <option value="title">Sort: Title</option>
              <option value="author">Sort: Author</option>
              <option value="progress">Sort: Progress</option>
            </select>

            <div className="r-surface r-border flex items-center rounded-lg border p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'grid' ? 'r-bg shadow-xs' : 'r-muted'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
                  viewMode === 'list' ? 'r-bg shadow-xs' : 'r-muted'
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenAppearance}
              aria-label="Themes and appearance"
              className="r-surface r-border inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
            >
              <Palette className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Themes</span>
            </button>
          </div>
        </div>

        {/* Section Heading */}
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">
            {statusFilter === 'all'
              ? 'Your Bookshelf'
              : STATUS_TABS.find((t) => t.id === statusFilter)?.label}
          </h2>
          <span className="r-muted text-xs tabular-nums">
            {visibleBooks.length} {visibleBooks.length === 1 ? 'book' : 'books'}
          </span>
        </div>

        {/* Empty State */}
        {visibleBooks.length === 0 ? (
          <div className="r-surface r-border eink-bordered flex flex-col items-center justify-center rounded-xl border py-16 px-6 text-center">
            <BookOpen className="r-muted h-8 w-8" aria-hidden="true" />
            <h3 className="mt-3 text-base font-semibold">No matching books found</h3>
            <p className="r-muted mt-1 max-w-sm text-sm">
              {searchQuery || statusFilter !== 'all'
                ? 'Try adjusting your search or filter, or import a new EPUB, Markdown, or text book.'
                : 'Your library is empty. Import an eBook from your device to start reading offline.'}
            </p>
            <div className="mt-5 flex items-center gap-3">
              {(searchQuery || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="r-bg r-border min-h-[40px] rounded-lg border px-4 py-2 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenImport}
                className="r-contrast-btn min-h-[40px] rounded-lg px-4 py-2 text-xs font-medium hover:opacity-90"
              >
                Import Book
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {visibleBooks.map((book) => (
              <article key={book.id} className="group flex flex-col">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book.id)}
                    aria-label={`Open ${book.title} by ${book.author}`}
                    className="block w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--r-primary)] rounded-lg"
                  >
                    <BookCover book={book} />
                  </button>
                  {!book.isBundled && (
                    <button
                      type="button"
                      aria-label={`Delete ${book.title}`}
                      onClick={() => onDeleteBook(book.id)}
                      className="r-bg r-border absolute end-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg border opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Reading progress bar under cover */}
                <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-[var(--r-surface-alt)]">
                  <div
                    className="h-full bg-[var(--r-primary)] transition-all duration-200"
                    style={{ width: `${book.progressPercent}%` }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onOpenBook(book.id)}
                  className="mt-2 text-start focus-visible:outline-none"
                >
                  <h3
                    dir="auto"
                    className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-[var(--r-primary)] transition-colors"
                  >
                    {book.title}
                  </h3>
                </button>
                <p dir="auto" className="r-muted mt-0.5 truncate text-xs">
                  {book.author}
                </p>
                <div className="r-muted mt-1 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <span>{book.format}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {book.chapters.length === 0
                        ? 'Import to read'
                        : book.progressPercent > 0
                          ? `${book.progressPercent}%`
                          : 'Unread'}
                    </span>
                  </span>
                  {user && <Cloud className="h-3 w-3 opacity-70" aria-label="Progress synced to cloud" />}
                </div>
              </article>
            ))}

            {/* Bookshelf Quick Add Tile (from Readest video 00:00) */}
            <button
              type="button"
              onClick={onOpenImport}
              aria-label="Add a new book to bookshelf"
              className="r-surface r-border eink-bordered flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-center transition-colors hover:border-[var(--r-primary)] hover:bg-[var(--r-surface-alt)]"
            >
              <Plus className="r-muted h-7 w-7" aria-hidden="true" />
              <span className="r-muted text-xs font-medium">Add Book</span>
            </button>
          </div>
        ) : (
          <div className="r-border eink-bordered divide-y divide-[var(--r-border)] rounded-xl border">
            {visibleBooks.map((book) => (
              <div
                key={book.id}
                className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-[var(--r-surface)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenBook(book.id)}
                  className="flex min-w-0 flex-1 items-center gap-4 text-start"
                >
                  <div className="w-11 shrink-0">
                    <BookCover book={book} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 dir="auto" className="truncate text-sm font-semibold">
                      {book.title}
                    </h3>
                    <p dir="auto" className="r-muted mt-0.5 truncate text-xs">
                      {book.author}
                    </p>
                    <div className="r-muted mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span>{book.format}</span>
                      <span aria-hidden="true">·</span>
                      <span>{book.wordCount.toLocaleString()} words</span>
                      <span aria-hidden="true">·</span>
                      <span>{book.progressPercent}% read</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book.id)}
                    className="r-surface r-border min-h-[38px] rounded-lg border px-3.5 text-xs font-medium hover:bg-[var(--r-surface-alt)]"
                  >
                    Open
                  </button>
                  {!book.isBundled && (
                    <button
                      type="button"
                      aria-label={`Delete ${book.title}`}
                      onClick={() => onDeleteBook(book.id)}
                      className="r-muted flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[var(--r-surface-alt)] hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
