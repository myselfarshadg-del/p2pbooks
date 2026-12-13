import type { Book, Chapter, LibraryFilterStatus, LibrarySortBy, ScriptLanguage } from '../types/reader';

export interface ReaderPageSlice {
  pageIndex: number;
  startParagraphIndex: number;
  paragraphs: { index: number; text: string }[];
}

export interface SearchHit {
  chapterIndex: number;
  chapterTitle: string;
  paragraphIndex: number;
  pre: string;
  match: string;
  post: string;
}

export const ILLUSTRATION_PREFIX = '[[READEST_IMG::';
export const ILLUSTRATION_SUFFIX = ']]';

export interface IllustrationBlock {
  src: string;
  alt: string;
}

export function encodeIllustrationToken(src: string, alt = ''): string {
  return `${ILLUSTRATION_PREFIX}${JSON.stringify({ src, alt })}${ILLUSTRATION_SUFFIX}`;
}

export function parseIllustrationToken(paragraph: string): IllustrationBlock | null {
  if (!paragraph.startsWith(ILLUSTRATION_PREFIX) || !paragraph.endsWith(ILLUSTRATION_SUFFIX)) {
    return null;
  }
  const raw = paragraph.slice(ILLUSTRATION_PREFIX.length, -ILLUSTRATION_SUFFIX.length);
  try {
    const parsed = JSON.parse(raw) as Partial<IllustrationBlock>;
    if (typeof parsed.src === 'string' && parsed.src.length > 0) {
      return { src: parsed.src, alt: typeof parsed.alt === 'string' ? parsed.alt : '' };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Splits a chapter's paragraphs into deterministic page slices based on
 * font size and column count, ensuring paragraphs are never sliced mid-way.
 */
export function paginateChapter(
  chapter: Chapter | undefined,
  fontSize: number,
  columns: 1 | 2,
): ReaderPageSlice[] {
  if (!chapter || chapter.paragraphs.length === 0) {
    return [{ pageIndex: 0, startParagraphIndex: 0, paragraphs: [] }];
  }

  // Approximate comfortable character budget per screen
  const scaleFactor = 18 / Math.max(14, Math.min(28, fontSize));
  const baseChars = columns === 2 ? 2350 : 1550;
  const charBudget = Math.max(700, Math.round(baseChars * scaleFactor));

  const pages: ReaderPageSlice[] = [];
  let current: { index: number; text: string }[] = [];
  let currentChars = 0;

  chapter.paragraphs.forEach((text, index) => {
    const isIllustration = parseIllustrationToken(text) !== null;
    const weight = isIllustration ? Math.round(charBudget * 0.65) : text.length + 90;
    if (current.length > 0 && currentChars + weight > charBudget) {
      pages.push({
        pageIndex: pages.length,
        startParagraphIndex: current[0]!.index,
        paragraphs: current,
      });
      current = [{ index, text }];
      currentChars = weight;
    } else {
      current.push({ index, text });
      currentChars += weight;
    }
  });

  if (current.length > 0) {
    pages.push({
      pageIndex: pages.length,
      startParagraphIndex: current[0]!.index,
      paragraphs: current,
    });
  }

  return pages;
}

/**
 * Calculates overall 0..100 book progress percentage across all chapters
 * weighted by paragraph count.
 */
export function calculateBookProgress(
  chapters: Chapter[],
  chapterIndex: number,
  pageInChapter: number,
  totalPagesInChapter: number,
): number {
  if (chapters.length === 0) return 0;

  const chapterWeights = chapters.map((c) => Math.max(1, c.paragraphs.length));
  const totalWeight = chapterWeights.reduce((acc, w) => acc + w, 0);
  if (totalWeight === 0) return 0;

  const clampedChapter = Math.max(0, Math.min(chapters.length - 1, chapterIndex));
  let completedWeight = 0;
  for (let i = 0; i < clampedChapter; i++) {
    completedWeight += chapterWeights[i]!;
  }

  const safePages = Math.max(1, totalPagesInChapter);
  const clampedPage = Math.max(0, Math.min(safePages - 1, pageInChapter));
  const chapterFraction = (clampedPage + 1) / safePages;
  completedWeight += chapterWeights[clampedChapter]! * chapterFraction;

  return Math.min(100, Math.max(1, Math.round((completedWeight / totalWeight) * 100)));
}

export function estimateMinutesRemaining(wordCount: number, progressPercent: number): number {
  const wordsPerMinute = 225;
  const remainingFraction = Math.max(0, 1 - progressPercent / 100);
  const minutes = Math.round((wordCount * remainingFraction) / wordsPerMinute);
  return Math.max(1, minutes);
}

/**
 * Full-text search across every chapter and paragraph of a book.
 */
export function searchBookChapters(
  chapters: Chapter[],
  query: string,
  matchCase = false,
): SearchHit[] {
  const needle = query.trim();
  if (!needle) return [];

  const normNeedle = matchCase ? needle : needle.toLocaleLowerCase();
  const hits: SearchHit[] = [];

  chapters.forEach((chapter, chapterIndex) => {
    chapter.paragraphs.forEach((paragraph, paragraphIndex) => {
      if (parseIllustrationToken(paragraph) !== null) return;
      const hay = matchCase ? paragraph : paragraph.toLocaleLowerCase();
      let searchFrom = 0;

      while (searchFrom < hay.length) {
        const idx = hay.indexOf(normNeedle, searchFrom);
        if (idx === -1) break;

        const preStart = Math.max(0, idx - 42);
        const postEnd = Math.min(paragraph.length, idx + needle.length + 54);
        hits.push({
          chapterIndex,
          chapterTitle: chapter.title,
          paragraphIndex,
          pre: (preStart > 0 ? '...' : '') + paragraph.slice(preStart, idx),
          match: paragraph.slice(idx, idx + needle.length),
          post: paragraph.slice(idx + needle.length, postEnd) + (postEnd < paragraph.length ? '...' : ''),
        });

        searchFrom = idx + needle.length;
        if (hits.length >= 120) return;
      }
    });
  });

  return hits;
}

/**
 * Filters and sorts library books deterministically.
 */
export function filterAndSortBooks(
  books: Book[],
  query: string,
  status: LibraryFilterStatus,
  sortBy: LibrarySortBy,
): Book[] {
  const q = query.trim().toLocaleLowerCase();
  const filtered = books.filter((book) => {
    if (status !== 'all' && book.status !== status) return false;
    if (!q) return true;
    return (
      book.title.toLocaleLowerCase().includes(q) ||
      book.author.toLocaleLowerCase().includes(q) ||
      book.tags.some((t) => t.toLocaleLowerCase().includes(q))
    );
  });

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return a.title.localeCompare(b.title);
      case 'author':
        return a.author.localeCompare(b.author);
      case 'progress':
        return b.progressPercent - a.progressPercent;
      case 'recent':
      default:
        return b.lastReadAt - a.lastReadAt;
    }
  });
}

/**
 * Produces a lightweight KB-sized sync payload for Cloud SQL containing only
 * book identity, metadata, and reading position (full text/images stay on device).
 */
export function toCloudBookMetadata(book: Book): Book {
  return {
    ...book,
    description: (book.description ?? '').slice(0, 200),
    coverUrl: book.coverUrl && !book.coverUrl.startsWith('data:') ? book.coverUrl : undefined,
    chapters: [],
    chapterCount: book.chapters.length > 0 ? book.chapters.length : (book.chapterCount ?? 0),
  };
}

export interface TextScriptRun {
  text: string;
  script: ScriptLanguage;
  dir: 'ltr' | 'rtl';
  htmlLang: string;
}

const URDU_SPECIFIC_RE =
  /[\u0679\u067E\u0686\u0688\u0691\u0698\u06A9\u06AF\u06BA\u06BE\u06C1\u06C2\u06CC\u06D2\u06D3]/;
const ARABIC_SPECIFIC_RE = /[\u0629\u0643\u0649\u064A\u064B-\u0652]/;
const ARABIC_SCRIPT_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const DEVANAGARI_CHAR_RE = /[\u0900-\u097F]/;
const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;
const CJK_CHAR_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF]/;
const LATIN_CHAR_RE = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/;

export function detectBookArabicBias(
  bookLanguage: string | undefined,
  textSample: string,
): 'urdu' | 'arabic' {
  const lang = (bookLanguage ?? '').trim().toLowerCase();
  if (/(?:^|[\s,;/-])(?:ur|urd|fa|ps)\b/.test(lang)) {
    return 'urdu';
  }
  if (URDU_SPECIFIC_RE.test(textSample)) {
    return 'urdu';
  }
  if (/(?:^|[\s,;/-])(?:ar|ara)\b/.test(lang)) {
    return 'arabic';
  }
  return 'arabic';
}

export function detectLatinLanguage(
  text: string,
  bookLanguage?: string,
): 'english' | 'german' | 'french' {
  const lang = (bookLanguage ?? '').trim().toLowerCase();
  const hasGermanChars = /[äöüßÄÖÜ]/.test(text);
  const hasFrenchChars = /[àâæçéèêëîïôœùûüÿÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸ]/.test(text);

  if (hasGermanChars && !hasFrenchChars) return 'german';
  if (hasFrenchChars && !hasGermanChars) return 'french';

  const germanHits = (
    text.match(
      /\b(?:und|nicht|ich|ein|eine|einen|einem|einer|für|auf|zu|von|sie|wir|ihr|wer|jetzt|kein|keine|keines|mehr|sich|haben|sind|wird|auch|aber|oder|noch|wie|schon|über|unter|durch|gegen|zwischen|während|der|das|dem|den|des)\b/gi,
    ) ?? []
  ).length;
  const frenchHits = (
    text.match(
      /\b(?:les|des|est|dans|avec|une|que|qui|nous|vous|du|aux|mais|cette|ces|très|tout|être|avoir|je|elle|ils|elles|français|toujours|jamais|parce|lorsque|depuis|ainsi|entre|selon)\b/gi,
    ) ?? []
  ).length;

  if (germanHits >= 2 && germanHits > frenchHits) return 'german';
  if (frenchHits >= 2 && frenchHits > germanHits) return 'french';

  if (lang.startsWith('de')) return 'german';
  if (lang.startsWith('fr')) return 'french';
  return 'english';
}

function scriptToHtmlLang(script: ScriptLanguage): string {
  switch (script) {
    case 'urdu':
      return 'ur';
    case 'arabic':
      return 'ar';
    case 'hindi':
      return 'hi';
    case 'bengali':
      return 'bn';
    case 'cjk':
      return 'ja';
    case 'german':
      return 'de';
    case 'french':
      return 'fr';
    case 'english':
    case 'other':
    default:
      return 'en';
  }
}

export function segmentMultilingualText(
  text: string,
  options: {
    bookLanguage?: string;
    arabicBias?: 'urdu' | 'arabic';
  } = {},
): TextScriptRun[] {
  if (!text) return [];
  const arabicBias =
    options.arabicBias ?? detectBookArabicBias(options.bookLanguage, text);
  const latinLang = detectLatinLanguage(text, options.bookLanguage);

  type Bucket = 'latin' | 'arabic_script' | 'hindi' | 'bengali' | 'cjk' | 'neutral';
  const classifyChar = (ch: string): Bucket => {
    if (ARABIC_SCRIPT_CHAR_RE.test(ch)) return 'arabic_script';
    if (DEVANAGARI_CHAR_RE.test(ch)) return 'hindi';
    if (BENGALI_CHAR_RE.test(ch)) return 'bengali';
    if (CJK_CHAR_RE.test(ch)) return 'cjk';
    if (LATIN_CHAR_RE.test(ch)) return 'latin';
    return 'neutral';
  };

  const rawTokens: { bucket: Bucket; text: string }[] = [];
  for (const ch of text) {
    const bucket = classifyChar(ch);
    const last = rawTokens[rawTokens.length - 1];
    if (last && last.bucket === bucket) {
      last.text += ch;
    } else {
      rawTokens.push({ bucket, text: ch });
    }
  }

  // Attach neutral whitespace/punctuation between or inside script runs cleanly
  const merged: { bucket: Exclude<Bucket, 'neutral'>; text: string }[] = [];
  let pendingNeutral = '';

  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i]!;
    if (tok.bucket === 'neutral') {
      const prev = merged[merged.length - 1];
      const next = rawTokens[i + 1];
      const breaksLine = tok.text.includes('\n');
      if (prev && next && next.bucket === prev.bucket && !breaksLine) {
        prev.text += tok.text;
      } else if (prev && !next) {
        prev.text += tok.text;
      } else if (prev && next && (next.bucket !== prev.bucket || breaksLine)) {
        if (prev.bucket !== 'arabic_script' && next.bucket === 'arabic_script' && !breaksLine) {
          // Keep spaces/connectors like " & " or " " on the preceding LTR run outside the RTL isolate
          prev.text += tok.text;
        } else if (prev.bucket === 'arabic_script' && !breaksLine) {
          // Attach trailing sentence punctuation (e.g. "۔", "؟", "!") to RTL run, keep trailing space for next LTR run
          const matchLead = tok.text.match(/^([\u060C\u061B\u061F\u06D4!?.،]+)([\s]*)$/);
          if (matchLead && matchLead[1]) {
            prev.text += matchLead[1];
            pendingNeutral += matchLead[2] ?? '';
          } else {
            pendingNeutral += tok.text;
          }
        } else {
          pendingNeutral += tok.text;
        }
      } else {
        pendingNeutral += tok.text;
      }
      continue;
    }

    const prev = merged[merged.length - 1];
    if (prev && prev.bucket === tok.bucket && !pendingNeutral.includes('\n')) {
      prev.text += pendingNeutral + tok.text;
    } else {
      merged.push({ bucket: tok.bucket, text: pendingNeutral + tok.text });
    }
    pendingNeutral = '';
  }

  if (merged.length === 0) {
    return [
      {
        text,
        script: latinLang,
        dir: 'ltr',
        htmlLang: scriptToHtmlLang(latinLang),
      },
    ];
  }

  if (pendingNeutral) {
    merged[merged.length - 1]!.text += pendingNeutral;
  }

  return merged.map((seg) => {
    let script: ScriptLanguage;
    let dir: 'ltr' | 'rtl' = 'ltr';

    if (seg.bucket === 'arabic_script') {
      if (URDU_SPECIFIC_RE.test(seg.text)) {
        script = 'urdu';
      } else if (ARABIC_SPECIFIC_RE.test(seg.text)) {
        script = 'arabic';
      } else {
        script = arabicBias;
      }
      dir = 'rtl';
    } else if (seg.bucket === 'hindi') {
      script = 'hindi';
    } else if (seg.bucket === 'bengali') {
      script = 'bengali';
    } else if (seg.bucket === 'cjk') {
      script = 'cjk';
    } else {
      script = detectLatinLanguage(seg.text, options.bookLanguage);
    }

    return {
      text: seg.text,
      script,
      dir,
      htmlLang: scriptToHtmlLang(script),
    };
  });
}

export function detectBookLanguages(
  chapters: Chapter[],
  bookLanguage?: string,
): ScriptLanguage[] {
  const lines = chapters
    .slice(0, 12)
    .flatMap((c) => [c.title, ...c.paragraphs.slice(0, 8)])
    .filter((p) => parseIllustrationToken(p) === null && p.trim().length > 0);

  const sample = lines.join('\n');
  const arabicBias = detectBookArabicBias(bookLanguage, sample);
  const seen = new Set<ScriptLanguage>();
  for (const line of lines) {
    const runs = segmentMultilingualText(line, { bookLanguage, arabicBias });
    for (const r of runs) {
      if (r.text.trim().length > 0) {
        seen.add(r.script);
      }
    }
  }
  return Array.from(seen);
}

const WORD_CHAR_RE = /[\p{L}\p{N}\p{M}'’\-]/u;

/**
 * Extracts the word surrounding character `offset` across Unicode scripts
 * (English, Urdu, Arabic, Hindi, German, French, etc.), used when native
 * browser selection is force-locked to prevent long-press copy popups.
 */
export function extractWordAtOffset(text: string, offset: number): string {
  if (!text) return '';
  const clamped = Math.max(0, Math.min(text.length - 1, offset));
  let anchor = clamped;

  if (!WORD_CHAR_RE.test(text[anchor] ?? '')) {
    if (anchor > 0 && WORD_CHAR_RE.test(text[anchor - 1] ?? '')) {
      anchor -= 1;
    } else if (anchor + 1 < text.length && WORD_CHAR_RE.test(text[anchor + 1] ?? '')) {
      anchor += 1;
    } else {
      return '';
    }
  }

  let start = anchor;
  while (start > 0 && WORD_CHAR_RE.test(text[start - 1] ?? '')) {
    start -= 1;
  }

  let end = anchor + 1;
  while (end < text.length && WORD_CHAR_RE.test(text[end] ?? '')) {
    end += 1;
  }

  return text
    .slice(start, end)
    .replace(/^['’\-]+|['’\-]+$/g, '')
    .trim();
}

/**
 * Tracks consecutive taps within `windowMs` so Focus Mode only exits once
 * `requiredTaps` (default: 4) taps occur.
 */
export function registerFocusTap(
  timestamps: number[],
  now: number,
  windowMs = 2500,
  requiredTaps = 4,
): { shouldExit: boolean; timestamps: number[]; count: number } {
  const recent = timestamps.filter((t) => now - t <= windowMs);
  recent.push(now);
  if (recent.length >= requiredTaps) {
    return { shouldExit: true, timestamps: [], count: requiredTaps };
  }
  return { shouldExit: false, timestamps: recent, count: recent.length };
}
