import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { Chapter, ReadingSettings } from '../types/reader.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default(''),
  photoUrl: text('photo_url').default(''),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const userSettings = pgTable('user_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  settingsJson: jsonb('settings_json').$type<ReadingSettings>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const userBooks = pgTable(
  'user_books',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: text('book_id').notNull(),
    title: text('title').notNull(),
    author: text('author').notNull(),
    description: text('description').default(''),
    format: text('format').notNull(),
    language: text('language').default('en'),
    coverUrl: text('cover_url'),
    coverTint: text('cover_tint'),
    chaptersJson: jsonb('chapters_json').$type<Chapter[]>().notNull(),
    wordCount: integer('word_count').default(0).notNull(),
    status: text('status').default('unread').notNull(),
    currentChapterIndex: integer('current_chapter_index').default(0).notNull(),
    currentPageInChapter: integer('current_page_in_chapter').default(0).notNull(),
    scrollRatio: real('scroll_ratio').default(0).notNull(),
    progressPercent: integer('progress_percent').default(0).notNull(),
    tagsJson: jsonb('tags_json').$type<string[]>().default([]).notNull(),
    isBundled: boolean('is_bundled').default(false).notNull(),
    lastReadAt: bigint('last_read_at', { mode: 'number' }).notNull(),
    addedAt: bigint('added_at', { mode: 'number' }).notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (t) => [uniqueIndex('user_books_user_book_idx').on(t.userId, t.bookId)],
);

export const userHighlights = pgTable(
  'user_highlights',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    noteId: text('note_id').notNull(),
    bookId: text('book_id').notNull(),
    chapterIndex: integer('chapter_index').default(0).notNull(),
    chapterTitle: text('chapter_title').default('').notNull(),
    paragraphIndex: integer('paragraph_index').default(0).notNull(),
    excerpt: text('excerpt').notNull(),
    note: text('note').default('').notNull(),
    color: text('color').default('yellow').notNull(),
    style: text('style').default('highlight').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (t) => [uniqueIndex('user_highlights_user_note_idx').on(t.userId, t.noteId)],
);

export const userBookmarks = pgTable(
  'user_bookmarks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookmarkId: text('bookmark_id').notNull(),
    bookId: text('book_id').notNull(),
    chapterIndex: integer('chapter_index').default(0).notNull(),
    chapterTitle: text('chapter_title').default('').notNull(),
    pageInChapter: integer('page_in_chapter').default(0).notNull(),
    excerpt: text('excerpt').default('').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (t) => [uniqueIndex('user_bookmarks_user_bm_idx').on(t.userId, t.bookmarkId)],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  settings: one(userSettings, {
    fields: [users.id],
    references: [userSettings.userId],
  }),
  books: many(userBooks),
  highlights: many(userHighlights),
  bookmarks: many(userBookmarks),
}));
