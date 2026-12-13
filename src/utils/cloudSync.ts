import { authFetch } from '../lib/firebase';
import type { Book, Bookmark, BookNote, ReadingSettings } from '../types/reader';
import { toCloudBookMetadata } from './readerLogic';

export { toCloudBookMetadata };

export interface CloudSnapshot {
  settings: ReadingSettings | null;
  books: Book[];
  notes: BookNote[];
  bookmarks: Bookmark[];
}

export async function syncMergeLibrary(payload: {
  books: Book[];
  notes: BookNote[];
  bookmarks: Bookmark[];
  settings: ReadingSettings;
}): Promise<CloudSnapshot> {
  const res = await authFetch('/api/sync/merge', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      books: payload.books.map(toCloudBookMetadata),
    }),
  });
  if (!res.ok) {
    throw new Error('Failed to sync library with Cloud SQL.');
  }
  return res.json() as Promise<CloudSnapshot>;
}

export async function syncFetchSnapshot(): Promise<CloudSnapshot> {
  const res = await authFetch('/api/sync/snapshot');
  if (!res.ok) {
    throw new Error('Failed to load cloud library.');
  }
  return res.json() as Promise<CloudSnapshot>;
}

export async function syncSaveSettings(settings: ReadingSettings): Promise<void> {
  const res = await authFetch('/api/sync/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw new Error('Failed to sync settings');
}

export async function syncSaveBook(book: Book): Promise<void> {
  const lightweight = toCloudBookMetadata(book);
  const res = await authFetch(`/api/sync/books/${encodeURIComponent(book.id)}`, {
    method: 'PUT',
    body: JSON.stringify(lightweight),
  });
  if (!res.ok) throw new Error('Failed to sync book');
}

export async function syncUpdateProgress(
  bookId: string,
  patch: Partial<
    Pick<
      Book,
      'currentChapterIndex' | 'currentPageInChapter' | 'scrollRatio' | 'progressPercent' | 'status' | 'lastReadAt'
    >
  >,
): Promise<void> {
  const res = await authFetch(`/api/sync/books/${encodeURIComponent(bookId)}/progress`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('Failed to sync progress');
}

export async function syncDeleteBook(bookId: string): Promise<void> {
  const res = await authFetch(`/api/sync/books/${encodeURIComponent(bookId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete book in cloud');
}

export async function syncSaveHighlight(note: BookNote): Promise<void> {
  const res = await authFetch(`/api/sync/highlights/${encodeURIComponent(note.id)}`, {
    method: 'PUT',
    body: JSON.stringify(note),
  });
  if (!res.ok) throw new Error('Failed to sync highlight');
}

export async function syncDeleteHighlight(noteId: string): Promise<void> {
  const res = await authFetch(`/api/sync/highlights/${encodeURIComponent(noteId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete highlight');
}

export async function syncSaveBookmark(bookmark: Bookmark): Promise<void> {
  const res = await authFetch(`/api/sync/bookmarks/${encodeURIComponent(bookmark.id)}`, {
    method: 'PUT',
    body: JSON.stringify(bookmark),
  });
  if (!res.ok) throw new Error('Failed to sync bookmark');
}

export async function syncDeleteBookmark(bookmarkId: string): Promise<void> {
  const res = await authFetch(`/api/sync/bookmarks/${encodeURIComponent(bookmarkId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete bookmark');
}
