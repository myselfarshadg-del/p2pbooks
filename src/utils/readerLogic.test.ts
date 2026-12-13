import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookFromHtml, createBookFromText, parseEpubBuffer } from './bookParser';
import {
  calculateBookProgress,
  detectBookArabicBias,
  detectBookLanguages,
  detectLatinLanguage,
  encodeIllustrationToken,
  extractWordAtOffset,
  filterAndSortBooks,
  paginateChapter,
  parseIllustrationToken,
  registerFocusTap,
  searchBookChapters,
  segmentMultilingualText,
  toCloudBookMetadata,
} from './readerLogic';
import JSZip from 'jszip';

test('createBookFromText splits Markdown headings into chapters and counts words', () => {
  const md = `# Prologue\n\nFirst paragraph with five words.\n\n# Chapter One\n\nSecond paragraph has four words.\n\nAnother line here.`;
  const book = createBookFromText({
    title: 'Sample.md',
    author: 'Test Author',
    rawText: md,
    format: 'MD',
  });

  assert.equal(book.title, 'Sample');
  assert.equal(book.chapters.length, 2);
  assert.equal(book.chapters[0]!.title, 'Prologue');
  assert.equal(book.chapters[1]!.title, 'Chapter One');
  assert.equal(book.wordCount, 13);
});

test('createBookFromHtml extracts title and paragraphs cleanly', () => {
  const html = `<html><head><title>Ocean Essay</title></head><body><p>Waves crash gently.</p><p>The tide turns.</p></body></html>`;
  const book = createBookFromHtml(html, 'ocean.html');
  assert.equal(book.title, 'Ocean Essay');
  assert.equal(book.format, 'HTML');
  assert.equal(book.chapters[0]!.paragraphs.length, 2);
});

test('parseEpubBuffer reads a valid EPUB zip archive', async () => {
  const zip = new JSZip();
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  );
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Pocket Stars</dc:title><dc:creator>Ada Vance</dc:creator></metadata><manifest><item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="ch1"/></spine></package>`,
  );
  zip.file(
    'OEBPS/ch1.xhtml',
    `<html><head><title>Opening Sky</title></head><body><h1>Opening Sky</h1><p>The observatory opened at dusk.</p></body></html>`,
  );

  const buf = await zip.generateAsync({ type: 'arraybuffer' });
  const book = await parseEpubBuffer(buf, 'pocket-stars.epub');

  assert.equal(book.title, 'Pocket Stars');
  assert.equal(book.author, 'Ada Vance');
  assert.equal(book.format, 'EPUB');
  assert.equal(book.chapters.length, 1);
  assert.equal(book.chapters[0]!.title, 'Opening Sky');
  assert.ok(book.chapters[0]!.paragraphs.some((p) => p.includes('observatory')));
});

test('parseEpubBuffer uses toc.ncx titles instead of internal part0013 filenames and extracts SVG/img illustrations', async () => {
  const zip = new JSZip();
  const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  );
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0"?><package xmlns="http://www.idpf.org/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Classroom Sample</dc:title><dc:creator>Syougo Kinugasa</dc:creator></metadata><manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="p4" href="Text/part0004.xhtml" media-type="application/xhtml+xml"/><item id="p13" href="Text/part0013.xhtml" media-type="application/xhtml+xml"/><item id="p14" href="Text/part0014.xhtml" media-type="application/xhtml+xml"/><item id="p15" href="Text/part0015.xhtml" media-type="application/xhtml+xml"/><item id="img1" href="Images/gallery.png" media-type="image/png"/></manifest><spine toc="ncx"><itemref idref="p4"/><itemref idref="p13"/><itemref idref="p14"/><itemref idref="p15"/></spine></package>`,
  );
  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"><navMap><navPoint id="n1"><navLabel><text>Character Gallery</text></navLabel><content src="Text/part0013.xhtml"/></navPoint><navPoint id="n2"><navLabel><text>Chapter 1: The Structure of Japanese Society</text></navLabel><content src="Text/part0014.xhtml#start"/></navPoint></navMap></ncx>`,
  );
  zip.file(
    'OEBPS/Images/gallery.png',
    tinyPng,
  );
  zip.file(
    'OEBPS/Text/part0013.xhtml',
    `<html><head><title>part0013</title></head><body><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image xlink:href="../Images/gallery.png"/></svg></body></html>`,
  );
  zip.file(
    'OEBPS/Text/part0004.xhtml',
    `<html><head><title>part0004</title></head><body><img src="../Images/gallery.png" alt=""/></body></html>`,
  );
  zip.file(
    'OEBPS/Text/part0014.xhtml',
    `<html><head><title>part0014</title></head><body><p>Welcome to Tokyo Metropolitan Advanced Nurturing High School.</p><div class="illu"><img src="../Images/gallery.png" alt="Campus Gate"/></div></body></html>`,
  );
  zip.file(
    'OEBPS/Text/part0015.xhtml',
    `<html><head><title>part0015</title></head><body><p>Continuation paragraph without TOC entry.</p></body></html>`,
  );

  const buf = await zip.generateAsync({ type: 'arraybuffer' });
  const book = await parseEpubBuffer(buf, 'classroom.epub');
  const bookSecondImport = await parseEpubBuffer(buf, 'classroom-copy.epub');

  assert.equal(book.id, bookSecondImport.id);
  assert.equal(book.chapters.length, 3);
  assert.equal(book.chapters[0]!.title, '');
  assert.equal(book.chapters[1]!.title, 'Character Gallery');
  assert.equal(book.chapters[2]!.title, 'Chapter 1: The Structure of Japanese Society');
  assert.ok(!book.chapters.some((c) => /^(Section|Illustration|part)\s*\d+/i.test(c.title)));

  const galleryImg = parseIllustrationToken(book.chapters[1]!.paragraphs[0]!);
  assert.ok(galleryImg && galleryImg.src.startsWith('data:image/png;base64,'));

  const inlineImg = parseIllustrationToken(book.chapters[2]!.paragraphs[1]!);
  assert.ok(inlineImg && inlineImg.alt === 'Campus Gate');
  assert.ok(book.chapters[2]!.paragraphs[2]!.includes('Continuation paragraph'));
  assert.equal(book.wordCount, 13);
});

test('toCloudBookMetadata strips book chapters and base64 cover while preserving progress metadata', () => {
  const book = createBookFromText({
    title: 'Sample Cloud Book',
    author: 'Tester',
    rawText: '# One\n\nHello world from the device.',
    format: 'MD',
  });
  book.coverUrl = 'data:image/png;base64,AAAA';
  book.progressPercent = 42;
  book.currentChapterIndex = 1;
  book.scrollRatio = 0.42;

  const meta = toCloudBookMetadata(book);
  assert.equal(meta.chapters.length, 0);
  assert.equal(meta.coverUrl, undefined);
  assert.equal(meta.progressPercent, 42);
  assert.equal(meta.scrollRatio, 0.42);
  assert.equal(meta.chapterCount, 1);
  assert.ok(JSON.stringify(meta).length < 1024);
});

test('paginateChapter splits long chapters without dropping paragraphs', () => {
  const paragraphs = Array.from({ length: 24 }, (_, i) => `Paragraph ${i + 1}: ` + 'word '.repeat(55));
  const pages = paginateChapter({ id: 'c1', title: 'Ch 1', paragraphs }, 18, 1);

  assert.ok(pages.length > 1);
  const flattened = pages.flatMap((p) => p.paragraphs);
  assert.equal(flattened.length, 24);
  assert.equal(flattened[0]!.index, 0);
  assert.equal(flattened[23]!.index, 23);
});

test('calculateBookProgress returns bounded 1..100 progress', () => {
  const chapters = [
    { id: '1', title: 'One', paragraphs: ['a', 'b'] },
    { id: '2', title: 'Two', paragraphs: ['c', 'd'] },
  ];
  assert.equal(calculateBookProgress(chapters, 0, 0, 2), 25);
  assert.equal(calculateBookProgress(chapters, 1, 1, 2), 100);
});

test('searchBookChapters finds case-insensitive matches and ignores illustration tokens', () => {
  const chapters = [
    {
      id: '1',
      title: 'Awakening',
      paragraphs: [
        encodeIllustrationToken('data:image/png;base64,samsa', 'Gregor Portrait'),
        'Gregor Samsa woke from troubled dreams.',
      ],
    },
  ];
  const hits = searchBookChapters(chapters, 'samsa');
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.match, 'Samsa');
  assert.equal(hits[0]!.chapterIndex, 0);
  assert.equal(hits[0]!.paragraphIndex, 1);
});

test('filterAndSortBooks filters by status and search query', () => {
  const b1 = createBookFromText({ title: 'Alpha', author: 'Zed', rawText: 'hello', format: 'TXT' });
  const b2 = createBookFromText({ title: 'Beta', author: 'Amy', rawText: 'world', format: 'TXT' });
  b1.status = 'reading';
  b2.status = 'finished';

  const readingOnly = filterAndSortBooks([b1, b2], '', 'reading', 'title');
  assert.equal(readingOnly.length, 1);
  assert.equal(readingOnly[0]!.title, 'Alpha');

  const sortedByAuthor = filterAndSortBooks([b1, b2], '', 'all', 'author');
  assert.equal(sortedByAuthor[0]!.author, 'Amy');
});

test('segmentMultilingualText splits bilingual English + Urdu inline sentences with distinct scripts and directions', () => {
  const text = 'Mirza Ghalib wrote عشق پر زور نہیں (love obeys no command) in Delhi.';
  const runs = segmentMultilingualText(text, { bookLanguage: 'en, ur' });

  assert.equal(runs.length, 3);
  assert.equal(runs[0]!.script, 'english');
  assert.equal(runs[0]!.dir, 'ltr');
  assert.equal(runs[0]!.text, 'Mirza Ghalib wrote ');
  assert.equal(runs[1]!.script, 'urdu');
  assert.equal(runs[1]!.dir, 'rtl');
  assert.equal(runs[1]!.htmlLang, 'ur');
  assert.equal(runs[1]!.text, 'عشق پر زور نہیں');
  assert.equal(runs[2]!.script, 'english');
  assert.equal(runs[2]!.dir, 'ltr');
  assert.ok(runs[2]!.text.startsWith(' (love obeys no command)'));
});

test('segmentMultilingualText distinguishes Urdu Nastaliq, Arabic, Hindi, German, and French accurately', () => {
  const urduRuns = segmentMultilingualText('ستاروں سے آگے جہاں اور بھی ہیں');
  assert.equal(urduRuns[0]!.script, 'urdu');
  assert.equal(urduRuns[0]!.dir, 'rtl');

  const arabicRuns = segmentMultilingualText('الكتب حدائق تُحمل في الجيب');
  assert.equal(arabicRuns[0]!.script, 'arabic');
  assert.equal(arabicRuns[0]!.dir, 'rtl');

  const hindiRuns = segmentMultilingualText('साहित्य समाज का दर्पण है');
  assert.equal(hindiRuns[0]!.script, 'hindi');
  assert.equal(hindiRuns[0]!.htmlLang, 'hi');

  assert.equal(detectLatinLanguage('Wer jetzt kein Haus hat, baut sich keines mehr.'), 'german');
  assert.equal(detectLatinLanguage('On ne voit bien qu’avec le cœur.'), 'french');
  assert.equal(detectBookArabicBias('en, ur', 'اردو ادب'), 'urdu');
});

test('detectBookLanguages summarizes all languages present across bilingual chapters', () => {
  const languages = detectBookLanguages([
    {
      id: 'c1',
      title: 'Bilingual',
      paragraphs: [
        'English prose alongside اردو ادب اور شاعری.',
        'الكتب حدائق تُحمل في الجيب.',
        'साहित्य समाज का दर्पण है।',
      ],
    },
  ]);

  assert.ok(languages.includes('english'));
  assert.ok(languages.includes('urdu'));
  assert.ok(languages.includes('arabic'));
  assert.ok(languages.includes('hindi'));
});

test('extractWordAtOffset extracts full English and Urdu words from character offsets', () => {
  const en = 'Gregor Samsa woke from dreams.';
  assert.equal(extractWordAtOffset(en, 8), 'Samsa');
  assert.equal(extractWordAtOffset(en, 25), 'dreams');

  const ur = 'عشق پر زور نہیں';
  assert.equal(extractWordAtOffset(ur, 8), 'زور');
});

test('registerFocusTap exits Focus Mode only on 4 taps within window and ignores expired taps', () => {
  let taps: number[] = [];
  let res = registerFocusTap(taps, 1000, 2500, 4);
  assert.equal(res.shouldExit, false);
  assert.equal(res.count, 1);

  res = registerFocusTap(res.timestamps, 1300, 2500, 4);
  assert.equal(res.shouldExit, false);
  res = registerFocusTap(res.timestamps, 1600, 2500, 4);
  assert.equal(res.shouldExit, false);
  assert.equal(res.count, 3);

  res = registerFocusTap(res.timestamps, 1900, 2500, 4);
  assert.equal(res.shouldExit, true);
  assert.equal(res.timestamps.length, 0);

  // Taps outside the 2.5s window reset cleanly
  taps = [1000, 1200, 1400];
  const expired = registerFocusTap(taps, 5000, 2500, 4);
  assert.equal(expired.shouldExit, false);
  assert.equal(expired.count, 1);
});
