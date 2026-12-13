export type BookFormat = 'EPUB' | 'MD' | 'TXT' | 'HTML';

export type ReadingStatus = 'unread' | 'reading' | 'finished';

export type ThemeName =
  | 'default'
  | 'gray'
  | 'sepia'
  | 'grass'
  | 'cherry'
  | 'sky'
  | 'solarized'
  | 'gruvbox'
  | 'nord'
  | 'contrast'
  | 'sunset';

export type ColorMode = 'light' | 'dark' | 'auto';

export type FontFamilyKey =
  | 'auto'
  | 'literata'
  | 'eb-garamond'
  | 'source-serif'
  | 'lora'
  | 'jakarta'
  | 'mono';

export type UrduFontKey = 'noto-nastaliq-urdu' | 'gulzar';
export type ArabicFontKey = 'amiri' | 'noto-naskh-arabic';
export type HindiFontKey = 'noto-serif-devanagari' | 'noto-sans-devanagari';

export type ScriptLanguage =
  | 'english'
  | 'german'
  | 'french'
  | 'urdu'
  | 'arabic'
  | 'hindi'
  | 'bengali'
  | 'cjk'
  | 'other';

export type LayoutMode = 'paginated' | 'scrolled';

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink' | 'purple';

export type LibraryViewMode = 'grid' | 'list';

export type LibrarySortBy = 'recent' | 'title' | 'author' | 'progress';

export type LibraryFilterStatus = 'all' | ReadingStatus;

export interface Chapter {
  id: string;
  title: string;
  paragraphs: string[];
}

export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  format: BookFormat;
  language: string;
  coverUrl?: string;
  coverTint?: string;
  chapters: Chapter[];
  chapterCount?: number;
  wordCount: number;
  status: ReadingStatus;
  currentChapterIndex: number;
  currentPageInChapter: number;
  scrollRatio: number;
  progressPercent: number;
  lastReadAt: number;
  addedAt: number;
  isBundled?: boolean;
  tags: string[];
}

export type AnnotationStyle = 'highlight' | 'underline' | 'squiggly';

export interface BookNote {
  id: string;
  bookId: string;
  chapterIndex: number;
  chapterTitle: string;
  paragraphIndex: number;
  excerpt: string;
  note: string;
  color: HighlightColor;
  style?: AnnotationStyle;
  createdAt: number;
}

export interface Bookmark {
  id: string;
  bookId: string;
  chapterIndex: number;
  chapterTitle: string;
  pageInChapter: number;
  excerpt: string;
  createdAt: number;
}

export interface ReadingSettings {
  theme: ThemeName;
  colorMode: ColorMode;
  isEink: boolean;
  fontFamily: FontFamilyKey;
  urduFont?: UrduFontKey;
  arabicFont?: ArabicFontKey;
  hindiFont?: HindiFontKey;
  fontSize: number; // px, 14..28
  lineHeight: number; // 1.3..2.1
  maxWidth: number; // px, 560..960
  layoutMode: LayoutMode;
  columns: 1 | 2;
  ttsRate: number; // 0.7..1.8
  autoScrollSpeed?: number; // px/sec, 15..90
}
