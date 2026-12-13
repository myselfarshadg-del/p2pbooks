import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  deleteUserBook,
  deleteUserBookmark,
  deleteUserHighlight,
  getOrCreateUser,
  getUserLibrarySnapshot,
  updateBookProgress,
  upsertUserBook,
  upsertUserBookmark,
  upsertUserHighlight,
  upsertUserSettings,
} from './src/db/sync.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import type { Book, Bookmark, BookNote, ReadingSettings } from './src/types/reader.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Sync helper to resolve PostgreSQL user ID from verified Firebase token
  async function resolveUser(req: AuthRequest) {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = typeof req.user!.name === 'string' ? req.user!.name : '';
    const picture = typeof req.user!.picture === 'string' ? req.user!.picture : '';
    return getOrCreateUser(uid, email, name, picture);
  }

  // Get full cloud snapshot (books, progress, highlights, bookmarks, settings)
  app.get('/api/sync/snapshot', requireAuth, async (req: AuthRequest, res) => {
    try {
      await resolveUser(req);
      const snapshot = await getUserLibrarySnapshot(req.user!.uid);
      res.json(snapshot);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch sync data';
      res.status(500).json({ error: message });
    }
  });

  // Merge local books/notes/bookmarks/settings into Cloud SQL when user first signs in
  app.post('/api/sync/merge', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      const {
        books = [],
        notes = [],
        bookmarks = [],
        settings,
      } = req.body as {
        books?: Book[];
        notes?: BookNote[];
        bookmarks?: Bookmark[];
        settings?: ReadingSettings;
      };

      const existing = await getUserLibrarySnapshot(req.user!.uid);
      const existingBookMap = new Map(existing.books.map((b) => [b.id, b]));
      const existingNoteIds = new Set(existing.notes.map((n) => n.id));
      const existingBookmarkIds = new Set(existing.bookmarks.map((b) => b.id));

      for (const localBook of books) {
        const cloudBook = existingBookMap.get(localBook.id);
        if (!cloudBook || localBook.lastReadAt > cloudBook.lastReadAt) {
          await upsertUserBook(user.id, localBook);
        }
      }

      for (const localNote of notes) {
        if (!existingNoteIds.has(localNote.id)) {
          await upsertUserHighlight(user.id, localNote);
        }
      }

      for (const localBm of bookmarks) {
        if (!existingBookmarkIds.has(localBm.id)) {
          await upsertUserBookmark(user.id, localBm);
        }
      }

      if (settings && !existing.settings) {
        await upsertUserSettings(user.id, settings);
      }

      const merged = await getUserLibrarySnapshot(req.user!.uid);
      res.json(merged);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to merge library';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/sync/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      await upsertUserSettings(user.id, req.body as ReadingSettings);
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save settings';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/sync/books/:bookId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      const book = req.body as Book;
      await upsertUserBook(user.id, { ...book, id: String(req.params.bookId) });
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save book';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/sync/books/:bookId/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      await updateBookProgress(user.id, String(req.params.bookId), req.body);
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update progress';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/sync/books/:bookId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      await deleteUserBook(user.id, String(req.params.bookId));
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete book';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/sync/highlights/:noteId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      const note = req.body as BookNote;
      await upsertUserHighlight(user.id, { ...note, id: String(req.params.noteId) });
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save highlight';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/sync/highlights/:noteId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      await deleteUserHighlight(user.id, String(req.params.noteId));
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete highlight';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/sync/bookmarks/:bookmarkId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      const bm = req.body as Bookmark;
      await upsertUserBookmark(user.id, { ...bm, id: String(req.params.bookmarkId) });
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save bookmark';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/sync/bookmarks/:bookmarkId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await resolveUser(req);
      await deleteUserBookmark(user.id, String(req.params.bookmarkId));
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete bookmark';
      res.status(500).json({ error: message });
    }
  });

  // Dictionary lookup proxy for Instant Dictionary feature
  app.get('/api/dictionary', async (req, res) => {
    const rawWord = String(req.query.word ?? '').trim().toLowerCase().replace(/[^a-z-]/g, '');
    if (!rawWord) {
      res.status(400).json({ error: 'Word parameter required' });
      return;
    }
    try {
      const upstream = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(rawWord)}`,
      );
      if (!upstream.ok) {
        res.status(404).json({ error: 'No dictionary entry found' });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch {
      res.status(502).json({ error: 'Dictionary service unavailable' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Readest PWA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
