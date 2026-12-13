import JSZip from 'jszip';
import type { Book, BookFormat, Chapter } from '../types/reader';
import { encodeIllustrationToken, parseIllustrationToken } from './readerLogic';

const COVER_TINTS = ['#334155', '#2d4a3e', '#5b4636', '#4a3242', '#263859'];

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/gi, (_m, dec: string) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    });
}

function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function getHtmlAttr(attrs: string, names: string[]): string {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
    const match = attrs.match(re);
    const val = match?.[1] ?? match?.[2];
    if (val !== undefined && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function inferImageMime(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/jpeg';
}

function computeBookFingerprintId(params: {
  format: BookFormat;
  title: string;
  author: string;
  wordCount: number;
  chapterCount: number;
}): string {
  const seed = `${params.format}|${params.title.trim().toLowerCase()}|${params.author.trim().toLowerCase()}|${params.wordCount}|${params.chapterCount}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `book-${h1.toString(36)}${h2.toString(36)}`;
}

function isInternalFilenameTitle(candidate: string | undefined, filePath?: string, bookTitle?: string): boolean {
  if (!candidate) return true;
  const trimmed = candidate.trim();
  if (!trimmed) return true;

  if (filePath) {
    const base = filePath.split('/').pop()?.replace(/\.[^.]+$/, '') ?? '';
    if (base && trimmed.toLowerCase() === base.toLowerCase()) return true;
  }
  if (bookTitle && trimmed.toLowerCase() === bookTitle.trim().toLowerCase()) {
    return true;
  }
  if (/^(part|sec|section|split|index_split|xhtml|html|page|pg|ch|chap|file|doc|img|calibre|coverpage|text|body|content|chapter|front|back|item|node)[_-]?\d+$/i.test(trimmed)) {
    return true;
  }
  if (/^\d+$/.test(trimmed)) {
    return true;
  }
  if (/^(unknown|untitled|blank|document|no title)$/i.test(trimmed)) {
    return true;
  }
  return false;
}

const RAW_IMG_MARKER_RE = /\[\[READEST_RAW_IMG::([^:\]]*)::([^\]]*)\]\]/g;

export interface ExtractedHtmlContent {
  htmlTitle?: string;
  headingTitle?: string;
  paragraphs: string[];
  hasImages: boolean;
  hasText: boolean;
}

export async function extractContentFromHtml(
  html: string,
  resolveImage?: (rawSrc: string) => Promise<string | null>,
): Promise<ExtractedHtmlContent> {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const htmlTitle = titleMatch ? stripHtmlTags(titleMatch[1] ?? '') : undefined;

  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  let content = bodyMatch ? (bodyMatch[1] ?? html) : html;
  content = content
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ');

  const headingMatch = content.match(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/i);
  const rawHeading = headingMatch ? stripHtmlTags(headingMatch[2] ?? '') : '';
  const headingTitle = rawHeading && rawHeading.length < 120 ? rawHeading : undefined;

  // Replace each <svg> block individually so a non-image <svg> never spans across text to a later <svg>
  content = content.replace(/<svg\b[^>]*>([\s\S]*?)<\/svg>/gi, (_m, inner: string) => {
    const imgMatch = inner.match(/<image\b([^>]*)(?:\/?>|>[\s\S]*?<\/image>)/i);
    if (!imgMatch) return ' ';
    const attrs = imgMatch[1] ?? '';
    const src = getHtmlAttr(attrs, ['xlink:href', 'href', 'src']);
    const alt = getHtmlAttr(attrs, ['aria-label', 'title', 'alt']);
    if (!src) return ' ';
    return `\n\n[[READEST_RAW_IMG::${encodeURIComponent(src)}::${encodeURIComponent(alt)}]]\n\n`;
  });

  content = content.replace(/<img\b([^>]*)\/?>/gi, (_m, attrs: string) => {
    const src = getHtmlAttr(attrs, ['src', 'data-src', 'xlink:href']);
    const alt = getHtmlAttr(attrs, ['alt', 'title', 'aria-label']);
    if (!src) return '';
    return `\n\n[[READEST_RAW_IMG::${encodeURIComponent(src)}::${encodeURIComponent(alt)}]]\n\n`;
  });

  // Convert HTML block boundaries and <br> tags into paragraph separators
  content = content
    .replace(/<br\s*\/?>/gi, '\n\n')
    .replace(
      /<\/?(?:p|h[1-6]|blockquote|li|ul|ol|dl|dt|dd|figcaption|figure|div|section|article|header|footer|aside|table|thead|tbody|tr|td|th|hr)\b[^>]*>/gi,
      '\n\n',
    )
    .replace(/<[^>]+>/g, '');

  const decoded = decodeHtmlEntities(content);
  const rawChunks = decoded
    .split(/\n{2,}/)
    .map((chunk) => chunk.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  const blocks: string[] = [];
  let hasImages = false;
  let hasText = false;

  const emitChunkWithMarkers = async (rawText: string) => {
    RAW_IMG_MARKER_RE.lastIndex = 0;
    let lastIdx = 0;
    let markerMatch: RegExpExecArray | null;

    while ((markerMatch = RAW_IMG_MARKER_RE.exec(rawText)) !== null) {
      const before = rawText.slice(lastIdx, markerMatch.index).trim();
      if (before) {
        blocks.push(before);
        hasText = true;
      }

      const rawSrc = decodeURIComponent(markerMatch[1] ?? '');
      const rawAlt = decodeURIComponent(markerMatch[2] ?? '');
      let resolvedSrc: string | null = null;
      if (resolveImage) {
        resolvedSrc = await resolveImage(rawSrc);
      } else if (/^(https?:|data:image\/)/i.test(rawSrc)) {
        resolvedSrc = rawSrc;
      }

      if (resolvedSrc) {
        blocks.push(encodeIllustrationToken(resolvedSrc, rawAlt));
        hasImages = true;
      }

      lastIdx = RAW_IMG_MARKER_RE.lastIndex;
    }

    const tail = rawText.slice(lastIdx).trim();
    if (tail) {
      blocks.push(tail);
      hasText = true;
    }
  };

  for (const chunk of rawChunks) {
    await emitChunkWithMarkers(chunk);
  }

  return { htmlTitle, headingTitle, paragraphs: blocks, hasImages, hasText };
}

export function extractParagraphsFromHtml(html: string): { title?: string; paragraphs: string[] } {
  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch ? stripHtmlTags(titleMatch[1] ?? '') : undefined;
  const title = isInternalFilenameTitle(rawTitle) ? undefined : rawTitle;

  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const content = (bodyMatch ? (bodyMatch[1] ?? html) : html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n\n')
    .replace(
      /<\/?(?:p|h[1-6]|blockquote|li|ul|ol|figcaption|figure|div|section|article|header|footer|aside|tr|td|th|hr)\b[^>]*>/gi,
      '\n\n',
    )
    .replace(/<[^>]+>/g, '');

  const paragraphs = decodeHtmlEntities(content)
    .split(/\n{2,}/)
    .map((chunk) => chunk.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  return { title, paragraphs };
}

export function countWords(chapters: Chapter[]): number {
  let total = 0;
  for (const ch of chapters) {
    for (const p of ch.paragraphs) {
      if (parseIllustrationToken(p) !== null) continue;
      const words = p.trim().split(/\s+/).filter(Boolean);
      total += words.length;
    }
  }
  return total;
}

export function createBookFromText(params: {
  title: string;
  author?: string;
  rawText: string;
  format: 'MD' | 'TXT';
  tags?: string[];
}): Book {
  const { title, author = 'Unknown Author', rawText, format, tags = [] } = params;
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const lines = normalized.split('\n');

  const chapters: Chapter[] = [];
  let currentTitle = 'Chapter 1';
  let currentBuffer: string[] = [];

  const mdImageOnlyRe = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

  const flushChapter = () => {
    const joined = currentBuffer.join('\n').trim();
    if (!joined) return;
    const paragraphs = joined
      .split(/\n{2,}/)
      .map((p) => p.replace(/\n+/g, ' ').replace(/^#+\s*/, '').trim())
      .filter(Boolean)
      .map((p) => {
        const imgMatch = p.match(mdImageOnlyRe);
        if (imgMatch?.[2]) {
          return encodeIllustrationToken(imgMatch[2], imgMatch[1] ?? '');
        }
        return p;
      });
    if (paragraphs.length > 0) {
      chapters.push({
        id: `ch-${chapters.length + 1}`,
        title: currentTitle,
        paragraphs,
      });
    }
    currentBuffer = [];
  };

  const headingPattern =
    format === 'MD'
      ? /^#{1,2}\s+(.+)$/
      : /^(chapter\s+[ivxlcdm0-9]+.*|part\s+[ivxlcdm0-9]+.*|letter\s+[0-9]+.*)$/i;

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(headingPattern);
    if (match) {
      flushChapter();
      currentTitle = (match[1] ?? trimmed).replace(/^#+\s*/, '').trim();
    } else {
      currentBuffer.push(line);
    }
  }
  flushChapter();

  if (chapters.length === 0) {
    const fallbackParagraphs = normalized
      .split(/\n{2,}/)
      .map((p) => p.replace(/\n+/g, ' ').trim())
      .filter(Boolean);
    chapters.push({
      id: 'ch-1',
      title: title.replace(/\.(txt|md|markdown)$/i, '').trim() || '',
      paragraphs: fallbackParagraphs.length > 0 ? fallbackParagraphs : ['Empty document.'],
    });
  }

  // Group excessively long single chapters into readable parts without adding fake "Section N" headers
  if (chapters.length === 1 && chapters[0]!.paragraphs.length > 28) {
    const firstTitle = chapters[0]!.title;
    const all = chapters[0]!.paragraphs;
    const chunked: Chapter[] = [];
    for (let i = 0; i < all.length; i += 16) {
      chunked.push({
        id: `ch-${chunked.length + 1}`,
        title: chunked.length === 0 ? firstTitle : '',
        paragraphs: all.slice(i, i + 16),
      });
    }
    chapters.splice(0, chapters.length, ...chunked);
  }

  const wordCount = countWords(chapters);
  const now = Date.now();
  const cleanTitle = title.replace(/\.(txt|md|markdown)$/i, '').trim() || 'Untitled Book';
  const cleanAuthor = author.trim() || 'Imported Author';

  return {
    id: computeBookFingerprintId({
      format,
      title: cleanTitle,
      author: cleanAuthor,
      wordCount,
      chapterCount: chapters.length,
    }),
    title: cleanTitle,
    author: cleanAuthor,
    description: chapters[0]?.paragraphs.find((p) => !parseIllustrationToken(p))?.slice(0, 180) ?? 'Imported document.',
    format,
    language: 'en',
    coverTint: COVER_TINTS[cleanTitle.length % COVER_TINTS.length],
    chapters,
    chapterCount: chapters.length,
    wordCount,
    status: 'unread',
    currentChapterIndex: 0,
    currentPageInChapter: 0,
    scrollRatio: 0,
    progressPercent: 0,
    lastReadAt: now,
    addedAt: now,
    tags,
  };
}

export function createBookFromHtml(rawHtml: string, fileName: string): Book {
  const { title, paragraphs } = extractParagraphsFromHtml(rawHtml);
  const cleanTitle = title || fileName.replace(/\.html?$/i, '').trim() || 'Imported HTML';
  const chapters: Chapter[] = [];
  const chunkSize = 18;
  for (let i = 0; i < Math.max(1, paragraphs.length); i += chunkSize) {
    const slice = paragraphs.slice(i, i + chunkSize);
    chapters.push({
      id: `ch-${chapters.length + 1}`,
      title: chapters.length === 0 ? cleanTitle : '',
      paragraphs: slice.length > 0 ? slice : ['No readable text found in document.'],
    });
  }

  const wordCount = countWords(chapters);
  const now = Date.now();
  return {
    id: computeBookFingerprintId({
      format: 'HTML',
      title: cleanTitle,
      author: 'Imported Web Document',
      wordCount,
      chapterCount: chapters.length,
    }),
    title: cleanTitle,
    author: 'Imported Web Document',
    description: paragraphs[0]?.slice(0, 180) ?? 'Imported HTML document.',
    format: 'HTML',
    language: 'en',
    coverTint: COVER_TINTS[cleanTitle.length % COVER_TINTS.length],
    chapters,
    chapterCount: chapters.length,
    wordCount,
    status: 'unread',
    currentChapterIndex: 0,
    currentPageInChapter: 0,
    scrollRatio: 0,
    progressPercent: 0,
    lastReadAt: now,
    addedAt: now,
    tags: ['Imported'],
  };
}

function resolveRelativePath(baseDir: string, href: string): string {
  const rawPart = decodeHtmlEntities((href.split('#')[0] ?? '').trim());
  let cleanHref = rawPart;
  try {
    cleanHref = decodeURIComponent(rawPart).trim();
  } catch {
    cleanHref = rawPart.trim();
  }
  if (!cleanHref) return '';
  if (cleanHref.startsWith('/')) return cleanHref.replace(/^\/+/, '');
  if (!baseDir) return cleanHref.replace(/^\.\//, '');
  const stack = baseDir.split('/').filter(Boolean);
  for (const part of cleanHref.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function findZipEntryCaseInsensitive(zip: JSZip, targetPath: string): JSZip.JSZipObject | null {
  const exact = zip.file(targetPath);
  if (exact) return exact;
  const lower = targetPath.toLowerCase();
  const matchedKey = Object.keys(zip.files).find((k) => k.toLowerCase() === lower);
  return matchedKey ? zip.file(matchedKey) : null;
}

async function parseEpubTocTitles(
  zip: JSZip,
  opfContent: string,
  opfDir: string,
  manifest: Map<string, { href: string; mediaType: string; properties: string }>,
): Promise<Map<string, string>> {
  const tocByPathLower = new Map<string, string>();

  const registerTitle = (baseDir: string, href: string, rawLabel: string) => {
    const resolved = resolveRelativePath(baseDir, href);
    const label = stripHtmlTags(rawLabel);
    if (!resolved || !label) return;
    const key = resolved.toLowerCase();
    if (!tocByPathLower.has(key)) {
      tocByPathLower.set(key, label);
    }
  };

  // 1. EPUB 3 Navigation Document (properties="nav")
  for (const item of manifest.values()) {
    const props = item.properties.split(/\s+/);
    if (props.includes('nav')) {
      const navPath = resolveRelativePath(opfDir, item.href);
      const navFile = findZipEntryCaseInsensitive(zip, navPath);
      const navHtml = await navFile?.async('string');
      if (navHtml) {
        const navDir = navPath.includes('/') ? navPath.slice(0, navPath.lastIndexOf('/')) : '';
        const tocNavMatch =
          navHtml.match(/<nav\b[^>]*epub:type=["'][^"']*\btoc\b[^"']*["'][^>]*>([\s\S]*?)<\/nav>/i) ||
          navHtml.match(/<nav\b[^>]*role=["']doc-toc["'][^>]*>([\s\S]*?)<\/nav>/i) ||
          navHtml.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/i);
        const navScope = tocNavMatch?.[1] ?? navHtml;
        const linkRegex = /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
        let m: RegExpExecArray | null;
        while ((m = linkRegex.exec(navScope)) !== null) {
          registerTitle(navDir, m[1] ?? '', m[2] ?? '');
        }
      }
    }
  }

  // 2. EPUB 2 NCX Table of Contents
  const spineTocId = opfContent.match(/<spine\b[^>]*\btoc=["']([^"']+)["']/i)?.[1];
  let ncxItem = spineTocId ? manifest.get(spineTocId) : undefined;
  if (!ncxItem) {
    for (const item of manifest.values()) {
      if (item.mediaType === 'application/x-dtbncx+xml' || item.href.toLowerCase().endsWith('.ncx')) {
        ncxItem = item;
        break;
      }
    }
  }

  let ncxPath = ncxItem ? resolveRelativePath(opfDir, ncxItem.href) : '';
  if (!ncxPath) {
    ncxPath = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.ncx')) ?? '';
  }
  if (ncxPath) {
    const ncxFile = findZipEntryCaseInsensitive(zip, ncxPath);
    const ncxXml = await ncxFile?.async('string');
    if (ncxXml) {
      const ncxDir = ncxPath.includes('/') ? ncxPath.slice(0, ncxPath.lastIndexOf('/')) : '';
      const navPointRegex =
        /<navLabel\b[^>]*>\s*<text[^>]*>([\s\S]*?)<\/text>\s*<\/navLabel>(?:<!--[\s\S]*?-->|\s)*<content\b([^>]+)\/?>/gi;
      let m: RegExpExecArray | null;
      while ((m = navPointRegex.exec(ncxXml)) !== null) {
        const src = getHtmlAttr(m[2] ?? '', ['src']);
        if (src) {
          registerTitle(ncxDir, src, m[1] ?? '');
        }
      }
    }
  }

  return tocByPathLower;
}

function pickChapterTitle(params: {
  tocTitle?: string;
  headingTitle?: string;
  htmlTitle?: string;
  filePath: string;
  bookTitle: string;
}): string {
  const { tocTitle, headingTitle, htmlTitle, filePath, bookTitle } = params;
  if (tocTitle && tocTitle.trim()) return tocTitle.trim();
  if (headingTitle && headingTitle.trim()) return headingTitle.trim();
  if (htmlTitle && !isInternalFilenameTitle(htmlTitle, filePath, bookTitle) && htmlTitle.length < 90) {
    return htmlTitle.trim();
  }
  return '';
}

export async function parseEpubBuffer(buffer: ArrayBuffer, fileName: string): Promise<Book> {
  const zip = await JSZip.loadAsync(buffer);
  const containerXml = await zip.file('META-INF/container.xml')?.async('string');

  let opfPath = '';
  if (containerXml) {
    const rootfileMatch = containerXml.match(/full-path=["']([^"']+)["']/i);
    opfPath = rootfileMatch?.[1] ?? '';
  }
  if (!opfPath) {
    const opfEntry = Object.keys(zip.files).find((k) => k.endsWith('.opf'));
    opfPath = opfEntry ?? '';
  }

  const opfContent = opfPath ? await findZipEntryCaseInsensitive(zip, opfPath)?.async('string') : undefined;
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

  const fallbackTitle = fileName.replace(/\.epub$/i, '').trim() || 'Imported EPUB';
  let title = fallbackTitle;
  let author = 'Unknown Author';
  let description = '';
  let language = 'en';

  const chapters: Chapter[] = [];
  let coverUrl: string | undefined;

  const imageCache = new Map<string, string | null>();
  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();

  const resolveEpubImage = async (chapterDir: string, rawSrc: string): Promise<string | null> => {
    const trimmed = rawSrc.trim();
    if (!trimmed) return null;
    if (/^(data:image\/|https?:)/i.test(trimmed)) return trimmed;

    const resolvedPath = resolveRelativePath(chapterDir, trimmed);
    const cacheKey = resolvedPath.toLowerCase();
    if (imageCache.has(cacheKey)) {
      return imageCache.get(cacheKey) ?? null;
    }

    const file = findZipEntryCaseInsensitive(zip, resolvedPath);
    if (!file) {
      imageCache.set(cacheKey, null);
      return null;
    }

    let mime = inferImageMime(resolvedPath);
    for (const item of manifest.values()) {
      if (resolveRelativePath(opfDir, item.href).toLowerCase() === cacheKey && item.mediaType.startsWith('image/')) {
        mime = item.mediaType;
        break;
      }
    }

    const b64 = await file.async('base64');
    const dataUrl = `data:${mime};base64,${b64}`;
    imageCache.set(cacheKey, dataUrl);
    return dataUrl;
  };

  if (opfContent) {
    const titleMatch = opfContent.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i);
    if (titleMatch?.[1]) title = stripHtmlTags(titleMatch[1]);

    const authorMatch = opfContent.match(/<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i);
    if (authorMatch?.[1]) author = stripHtmlTags(authorMatch[1]);

    const descMatch = opfContent.match(/<dc:description[^>]*>([\s\S]*?)<\/dc:description>/i);
    if (descMatch?.[1]) description = stripHtmlTags(descMatch[1]);

    const langMatch = opfContent.match(/<dc:language[^>]*>([\s\S]*?)<\/dc:language>/i);
    if (langMatch?.[1]) language = stripHtmlTags(langMatch[1]);

    // Build manifest map: id -> { href, mediaType, properties }
    const itemRegex = /<item\b([^>]+)\/?>/gi;
    let itemMatch: RegExpExecArray | null;
    while ((itemMatch = itemRegex.exec(opfContent)) !== null) {
      const attrs = itemMatch[1] ?? '';
      const id = attrs.match(/\bid=["']([^"']+)["']/i)?.[1];
      const href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1];
      const mediaType = attrs.match(/\bmedia-type=["']([^"']+)["']/i)?.[1] ?? '';
      const properties = attrs.match(/\bproperties=["']([^"']+)["']/i)?.[1] ?? '';
      if (id && href) {
        manifest.set(id, { href, mediaType, properties });
      }
    }

    const tocByPathLower = await parseEpubTocTitles(zip, opfContent, opfDir, manifest);

    // Attempt cover image extraction
    const coverMetaId = opfContent.match(/<meta[^>]*name=["']cover["'][^>]*content=["']([^"']+)["']/i)?.[1];
    let coverItem = coverMetaId ? manifest.get(coverMetaId) : undefined;
    if (!coverItem) {
      for (const item of manifest.values()) {
        if (item.properties.includes('cover-image') || /cover/i.test(item.href)) {
          if (item.mediaType.startsWith('image/')) {
            coverItem = item;
            break;
          }
        }
      }
    }

    if (coverItem) {
      const coverPath = resolveRelativePath(opfDir, coverItem.href);
      const coverFile = findZipEntryCaseInsensitive(zip, coverPath);
      if (coverFile) {
        const base64 = await coverFile.async('base64');
        const mime = coverItem.mediaType || inferImageMime(coverPath);
        coverUrl = `data:${mime};base64,${base64}`;
      }
    }

    // Read spine items in order
    const spineIds: string[] = [];
    const itemrefRegex = /<itemref\b([^>]+)\/?>/gi;
    let refMatch: RegExpExecArray | null;
    while ((refMatch = itemrefRegex.exec(opfContent)) !== null) {
      const idref = refMatch[1]?.match(/\bidref=["']([^"']+)["']/i)?.[1];
      if (idref) spineIds.push(idref);
    }

    for (const idref of spineIds) {
      const entry = manifest.get(idref);
      if (!entry) continue;
      const fullPath = resolveRelativePath(opfDir, entry.href);
      const chapterFile = findZipEntryCaseInsensitive(zip, fullPath);
      const html = await chapterFile?.async('string');
      if (!html) continue;

      const chapterDir = fullPath.includes('/') ? fullPath.slice(0, fullPath.lastIndexOf('/')) : '';
      const parsed = await extractContentFromHtml(html, (src) => resolveEpubImage(chapterDir, src));
      if (parsed.paragraphs.length > 0) {
        const tocTitle = tocByPathLower.get(fullPath.toLowerCase());
        const resolvedTitle = pickChapterTitle({
          tocTitle,
          headingTitle: parsed.headingTitle,
          htmlTitle: parsed.htmlTitle,
          filePath: fullPath,
          bookTitle: title,
        });

        if (!resolvedTitle && chapters.length > 0) {
          chapters[chapters.length - 1]!.paragraphs.push(...parsed.paragraphs);
        } else {
          chapters.push({
            id: `ch-${chapters.length + 1}`,
            title: resolvedTitle,
            paragraphs: parsed.paragraphs,
          });
        }
      }
    }
  }

  if (chapters.length === 0) {
    const htmlFiles = Object.keys(zip.files)
      .filter((name) => /\.(xhtml|html|htm)$/i.test(name))
      .sort();
    for (const filePath of htmlFiles) {
      const html = await zip.file(filePath)?.async('string');
      if (!html) continue;
      const chapterDir = filePath.includes('/') ? filePath.slice(0, filePath.lastIndexOf('/')) : '';
      const parsed = await extractContentFromHtml(html, (src) => resolveEpubImage(chapterDir, src));
      if (parsed.paragraphs.length > 0) {
        const resolvedTitle = pickChapterTitle({
          headingTitle: parsed.headingTitle,
          htmlTitle: parsed.htmlTitle,
          filePath,
          bookTitle: title,
        });
        if (!resolvedTitle && chapters.length > 0) {
          chapters[chapters.length - 1]!.paragraphs.push(...parsed.paragraphs);
        } else {
          chapters.push({
            id: `ch-${chapters.length + 1}`,
            title: resolvedTitle,
            paragraphs: parsed.paragraphs,
          });
        }
      }
    }
  }

  if (chapters.length === 0) {
    throw new Error('Could not extract readable chapters from this EPUB archive.');
  }

  const now = Date.now();
  const wordCount = countWords(chapters);
  const firstTextPara = chapters
    .flatMap((c) => c.paragraphs)
    .find((p) => parseIllustrationToken(p) === null);

  return {
    id: computeBookFingerprintId({
      format: 'EPUB',
      title,
      author,
      wordCount,
      chapterCount: chapters.length,
    }),
    title,
    author,
    description: description || firstTextPara?.slice(0, 180) || 'EPUB eBook',
    format: 'EPUB',
    language,
    coverUrl,
    coverTint: COVER_TINTS[title.length % COVER_TINTS.length],
    chapters,
    chapterCount: chapters.length,
    wordCount,
    status: 'unread',
    currentChapterIndex: 0,
    currentPageInChapter: 0,
    scrollRatio: 0,
    progressPercent: 0,
    lastReadAt: now,
    addedAt: now,
    tags: ['EPUB'],
  };
}

export async function parseImportedFile(file: File): Promise<Book> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.epub')) {
    const buffer = await file.arrayBuffer();
    return parseEpubBuffer(buffer, file.name);
  }
  const text = await file.text();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return createBookFromHtml(text, file.name);
  }
  const format: BookFormat = lower.endsWith('.md') || lower.endsWith('.markdown') ? 'MD' : 'TXT';
  return createBookFromText({
    title: file.name,
    rawText: text,
    format: format === 'MD' ? 'MD' : 'TXT',
    tags: [format],
  });
}
