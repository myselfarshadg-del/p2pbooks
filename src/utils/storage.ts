import { DEMO_BOOKS } from '../data/demoBooks';
import type { Bookmark, Book, BookNote, ReadingSettings } from '../types/reader';

const DB_NAME = 'readest-pwa-db';
const DB_VERSION = 1;
const STORE_BOOKS = 'books';
const STORE_NOTES = 'notes';
const STORE_BOOKMARKS = 'bookmarks';

const SETTINGS_KEY = 'readest-pwa-settings-v1';
const FALLBACK_BOOKS_KEY = 'readest-pwa-books-fallback-v1';
const FALLBACK_NOTES_KEY = 'readest-pwa-notes-fallback-v1';
const FALLBACK_BOOKMARKS_KEY = 'readest-pwa-bookmarks-fallback-v1';

export const DEFAULT_READING_SETTINGS: ReadingSettings = {
  theme: 'default',
  colorMode: 'light',
  isEink: false,
  fontFamily: 'auto',
  urduFont: 'noto-nastaliq-urdu',
  arabicFont: 'amiri',
  hindiFont: 'noto-serif-devanagari',
  fontSize: 18,
  lineHeight: 1.72,
  maxWidth: 700,
  layoutMode: 'paginated',
  columns: 1,
  ttsRate: 1.0,
};

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_BOOKS)) {
          db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_NOTES)) {
          db.createObjectStore(STORE_NOTES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_BOOKMARKS)) {
          db.createObjectStore(STORE_BOOKMARKS, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[] | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(storeName: string, item: T): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(storeName: string, id: string): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export function loadSettings(): ReadingSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_READING_SETTINGS;
    return { ...DEFAULT_READING_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_READING_SETTINGS;
  }
}

export function saveSettings(settings: ReadingSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadLibraryBooks(): Promise<Book[]> {
  const idbBooks = await idbGetAll<Book>(STORE_BOOKS);
  if (idbBooks !== null) {
    if (idbBooks.length === 0) {
      for (const demo of DEMO_BOOKS) {
        await idbPut(STORE_BOOKS, demo);
      }
      return DEMO_BOOKS;
    }
    const existingIds = new Set(idbBooks.map((b) => b.id));
    const missingBundled = DEMO_BOOKS.filter((d) => !existingIds.has(d.id));
    if (missingBundled.length > 0) {
      for (const demo of missingBundled) {
        await idbPut(STORE_BOOKS, demo);
      }
      return [...idbBooks, ...missingBundled];
    }
    return idbBooks;
  }

  try {
    const raw = localStorage.getItem(FALLBACK_BOOKS_KEY);
    if (!raw) {
      localStorage.setItem(FALLBACK_BOOKS_KEY, JSON.stringify(DEMO_BOOKS));
      return DEMO_BOOKS;
    }
    const parsed = JSON.parse(raw) as Book[];
    if (parsed.length === 0) return DEMO_BOOKS;
    const existingIds = new Set(parsed.map((b) => b.id));
    const missingBundled = DEMO_BOOKS.filter((d) => !existingIds.has(d.id));
    if (missingBundled.length > 0) {
      const merged = [...parsed, ...missingBundled];
      localStorage.setItem(FALLBACK_BOOKS_KEY, JSON.stringify(merged));
      return merged;
    }
    return parsed;
  } catch {
    return DEMO_BOOKS;
  }
}

export async function saveBookRecord(book: Book): Promise<void> {
  const ok = await idbPut(STORE_BOOKS, book);
  if (!ok) {
    try {
      const raw = localStorage.getItem(FALLBACK_BOOKS_KEY);
      const list = raw ? (JSON.parse(raw) as Book[]) : [];
      const next = [...list.filter((b) => b.id !== book.id), book];
      localStorage.setItem(FALLBACK_BOOKS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
}

export async function deleteBookRecord(bookId: string): Promise<void> {
  const ok = await idbDelete(STORE_BOOKS, bookId);
  if (!ok) {
    try {
      const raw = localStorage.getItem(FALLBACK_BOOKS_KEY);
      const list = raw ? (JSON.parse(raw) as Book[]) : [];
      localStorage.setItem(FALLBACK_BOOKS_KEY, JSON.stringify(list.filter((b) => b.id !== bookId)));
    } catch {
      // ignore
    }
  }
}

export async function loadAllNotes(): Promise<BookNote[]> {
  const idbNotes = await idbGetAll<BookNote>(STORE_NOTES);
  if (idbNotes !== null) return idbNotes;
  try {
    const raw = localStorage.getItem(FALLBACK_NOTES_KEY);
    return raw ? (JSON.parse(raw) as BookNote[]) : [];
  } catch {
    return [];
  }
}

export async function saveNoteRecord(note: BookNote): Promise<void> {
  const ok = await idbPut(STORE_NOTES, note);
  if (!ok) {
    try {
      const raw = localStorage.getItem(FALLBACK_NOTES_KEY);
      const list = raw ? (JSON.parse(raw) as BookNote[]) : [];
      localStorage.setItem(FALLBACK_NOTES_KEY, JSON.stringify([...list.filter((n) => n.id !== note.id), note]));
    } catch {
      // ignore
    }
  }
}

export async function deleteNoteRecord(noteId: string): Promise<void> {
  const ok = await idbDelete(STORE_NOTES, noteId);
  if (!ok) {
    try {
      const raw = localStorage.getItem(FALLBACK_NOTES_KEY);
      const list = raw ? (JSON.parse(raw) as BookNote[]) : [];
      localStorage.setItem(FALLBACK_NOTES_KEY, JSON.stringify(list.filter((n) => n.id !== noteId)));
    } catch {
      // ignore
    }
  }
}

export async function loadAllBookmarks(): Promise<Bookmark[]> {
  const idbBookmarks = await idbGetAll<Bookmark>(STORE_BOOKMARKS);
  if (idbBookmarks !== null) return idbBookmarks;
  try {
    const raw = localStorage.getItem(FALLBACK_BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as Bookmark[]) : [];
  } catch {
    return [];
  }
}

export async function saveBookmarkRecord(bookmark: Bookmark): Promise<void> {
  const ok = await idbPut(STORE_BOOKMARKS, bookmark);
  if (!ok) {
    try {
      const raw = localStorage.getItem(FALLBACK_BOOKMARKS_KEY);
      const list = raw ? (JSON.parse(raw) as Bookmark[]) : [];
      localStorage.setItem(
        FALLBACK_BOOKMARKS_KEY,
        JSON.stringify([...list.filter((b) => b.id !== bookmark.id), bookmark]),
      );
    } catch {
      // ignore
    }
  }
}

export async function deleteBookmarkRecord(bookmarkId: string): Promise<void> {
  const ok = await idbDelete(STORE_BOOKMARKS, bookmarkId);
  if (!ok) {
    try {
      const raw = localStorage.getItem(FALLBACK_BOOKMARKS_KEY);
      const list = raw ? (JSON.parse(raw) as Bookmark[]) : [];
      localStorage.setItem(
        FALLBACK_BOOKMARKS_KEY,
        JSON.stringify(list.filter((b) => b.id !== bookmarkId)),
      );
    } catch {
      // ignore
    }
  }
}
