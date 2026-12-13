import { and, eq } from 'drizzle-orm';
import type { Book, Bookmark, BookNote, ReadingSettings } from '../types/reader.ts';
import { db } from './index.ts';
import {
  userBookmarks,
  userBooks,
  userHighlights,
  userSettings,
  users,
} from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName = '',
  photoUrl = '',
) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName, photoUrl, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName, photoUrl, updatedAt: new Date() },
      })
      .returning();
    return result[0]!;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to sync account record.', { cause: error });
  }
}

export async function getUserLibrarySnapshot(uid: string) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const userRow = userRows[0];
    if (!userRow) {
      return { settings: null, books: [], notes: [], bookmarks: [] };
    }

    const [settingsRows, bookRows, noteRows, bookmarkRows] = await Promise.all([
      db.select().from(userSettings).where(eq(userSettings.userId, userRow.id)).limit(1),
      db.select().from(userBooks).where(eq(userBooks.userId, userRow.id)),
      db.select().from(userHighlights).where(eq(userHighlights.userId, userRow.id)),
      db.select().from(userBookmarks).where(eq(userBookmarks.userId, userRow.id)),
    ]);

    const books: Book[] = bookRows.map((row) => ({
      id: row.bookId,
      title: row.title,
      author: row.author,
      description: row.description ?? '',
      format: row.format as Book['format'],
      language: row.language ?? 'en',
      coverUrl: row.coverUrl && !row.coverUrl.startsWith('data:') ? row.coverUrl : undefined,
      coverTint: row.coverTint ?? undefined,
      chapters: [],
      wordCount: row.wordCount,
      status: row.status as Book['status'],
      currentChapterIndex: row.currentChapterIndex,
      currentPageInChapter: row.currentPageInChapter,
      scrollRatio: row.scrollRatio,
      progressPercent: row.progressPercent,
      lastReadAt: row.lastReadAt,
      addedAt: row.addedAt,
      isBundled: row.isBundled,
      tags: row.tagsJson,
    }));

    const notes: BookNote[] = noteRows.map((row) => ({
      id: row.noteId,
      bookId: row.bookId,
      chapterIndex: row.chapterIndex,
      chapterTitle: row.chapterTitle,
      paragraphIndex: row.paragraphIndex,
      excerpt: row.excerpt,
      note: row.note,
      color: row.color as BookNote['color'],
      style: (row.style as BookNote['style']) ?? 'highlight',
      createdAt: row.createdAt,
    }));

    const bookmarks: Bookmark[] = bookmarkRows.map((row) => ({
      id: row.bookmarkId,
      bookId: row.bookId,
      chapterIndex: row.chapterIndex,
      chapterTitle: row.chapterTitle,
      pageInChapter: row.pageInChapter,
      excerpt: row.excerpt,
      createdAt: row.createdAt,
    }));

    return {
      settings: settingsRows[0]?.settingsJson ?? null,
      books,
      notes,
      bookmarks,
    };
  } catch (error) {
    console.error('Failed to load cloud snapshot:', error);
    throw new Error('Failed to load saved library from Cloud SQL.', { cause: error });
  }
}

export async function upsertUserSettings(userId: number, settings: ReadingSettings) {
  try {
    await db
      .insert(userSettings)
      .values({ userId, settingsJson: settings, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: { settingsJson: settings, updatedAt: new Date() },
      });
  } catch (error) {
    console.error('Failed to save settings:', error);
    throw new Error('Failed to save reading settings.', { cause: error });
  }
}

export async function upsertUserBook(userId: number, book: Book) {
  const safeCoverUrl =
    book.coverUrl && !book.coverUrl.startsWith('data:') ? book.coverUrl : null;
  const safeDescription = (book.description ?? '').slice(0, 200);

  try {
    await db
      .insert(userBooks)
      .values({
        userId,
        bookId: book.id,
        title: book.title,
        author: book.author,
        description: safeDescription,
        format: book.format,
        language: book.language ?? 'en',
        coverUrl: safeCoverUrl,
        coverTint: book.coverTint ?? null,
        chaptersJson: [],
        wordCount: book.wordCount,
        status: book.status,
        currentChapterIndex: book.currentChapterIndex,
        currentPageInChapter: book.currentPageInChapter,
        scrollRatio: book.scrollRatio ?? 0,
        progressPercent: book.progressPercent,
        tagsJson: book.tags ?? [],
        isBundled: Boolean(book.isBundled),
        lastReadAt: book.lastReadAt,
        addedAt: book.addedAt,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [userBooks.userId, userBooks.bookId],
        set: {
          title: book.title,
          author: book.author,
          description: safeDescription,
          format: book.format,
          coverUrl: safeCoverUrl,
          coverTint: book.coverTint ?? null,
          chaptersJson: [],
          wordCount: book.wordCount,
          status: book.status,
          currentChapterIndex: book.currentChapterIndex,
          currentPageInChapter: book.currentPageInChapter,
          scrollRatio: book.scrollRatio ?? 0,
          progressPercent: book.progressPercent,
          tagsJson: book.tags ?? [],
          lastReadAt: book.lastReadAt,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error('Failed to save book:', error);
    throw new Error('Failed to save book to Cloud SQL.', { cause: error });
  }
}

export async function updateBookProgress(
  userId: number,
  bookId: string,
  patch: Partial<
    Pick<
      Book,
      'currentChapterIndex' | 'currentPageInChapter' | 'scrollRatio' | 'progressPercent' | 'status' | 'lastReadAt'
    >
  >,
) {
  try {
    await db
      .update(userBooks)
      .set({
        ...(patch.currentChapterIndex !== undefined
          ? { currentChapterIndex: patch.currentChapterIndex }
          : {}),
        ...(patch.currentPageInChapter !== undefined
          ? { currentPageInChapter: patch.currentPageInChapter }
          : {}),
        ...(patch.scrollRatio !== undefined ? { scrollRatio: patch.scrollRatio } : {}),
        ...(patch.progressPercent !== undefined ? { progressPercent: patch.progressPercent } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.lastReadAt !== undefined ? { lastReadAt: patch.lastReadAt } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(userBooks.userId, userId), eq(userBooks.bookId, bookId)));
  } catch (error) {
    console.error('Failed to update reading progress:', error);
    throw new Error('Failed to update reading progress.', { cause: error });
  }
}

export async function deleteUserBook(userId: number, bookId: string) {
  try {
    await db
      .delete(userBooks)
      .where(and(eq(userBooks.userId, userId), eq(userBooks.bookId, bookId)));
  } catch (error) {
    console.error('Failed to delete book:', error);
    throw new Error('Failed to delete book.', { cause: error });
  }
}

export async function upsertUserHighlight(userId: number, note: BookNote) {
  try {
    await db
      .insert(userHighlights)
      .values({
        userId,
        noteId: note.id,
        bookId: note.bookId,
        chapterIndex: note.chapterIndex,
        chapterTitle: note.chapterTitle,
        paragraphIndex: note.paragraphIndex,
        excerpt: note.excerpt,
        note: note.note ?? '',
        color: note.color ?? 'yellow',
        style: note.style ?? 'highlight',
        createdAt: note.createdAt,
      })
      .onConflictDoUpdate({
        target: [userHighlights.userId, userHighlights.noteId],
        set: {
          note: note.note ?? '',
          color: note.color ?? 'yellow',
          style: note.style ?? 'highlight',
        },
      });
  } catch (error) {
    console.error('Failed to save highlight:', error);
    throw new Error('Failed to save highlight.', { cause: error });
  }
}

export async function deleteUserHighlight(userId: number, noteId: string) {
  try {
    await db
      .delete(userHighlights)
      .where(and(eq(userHighlights.userId, userId), eq(userHighlights.noteId, noteId)));
  } catch (error) {
    console.error('Failed to delete highlight:', error);
    throw new Error('Failed to delete highlight.', { cause: error });
  }
}

export async function upsertUserBookmark(userId: number, bm: Bookmark) {
  try {
    await db
      .insert(userBookmarks)
      .values({
        userId,
        bookmarkId: bm.id,
        bookId: bm.bookId,
        chapterIndex: bm.chapterIndex,
        chapterTitle: bm.chapterTitle,
        pageInChapter: bm.pageInChapter,
        excerpt: bm.excerpt,
        createdAt: bm.createdAt,
      })
      .onConflictDoUpdate({
        target: [userBookmarks.userId, userBookmarks.bookmarkId],
        set: {
          chapterIndex: bm.chapterIndex,
          chapterTitle: bm.chapterTitle,
          pageInChapter: bm.pageInChapter,
          excerpt: bm.excerpt,
        },
      });
  } catch (error) {
    console.error('Failed to save bookmark:', error);
    throw new Error('Failed to save bookmark.', { cause: error });
  }
}

export async function deleteUserBookmark(userId: number, bookmarkId: string) {
  try {
    await db
      .delete(userBookmarks)
      .where(and(eq(userBookmarks.userId, userId), eq(userBookmarks.bookmarkId, bookmarkId)));
  } catch (error) {
    console.error('Failed to delete bookmark:', error);
    throw new Error('Failed to delete bookmark.', { cause: error });
  }
}
