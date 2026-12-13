import React, { useRef, useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import type { Book } from '../types/reader';
import { createBookFromText, parseImportedFile } from '../utils/bookParser';

interface ImportBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportBooks: (books: Book[]) => Promise<void>;
}

export const ImportBookModal: React.FC<ImportBookModalProps> = ({
  isOpen,
  onClose,
  onImportBooks,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setIsProcessing(true);

    try {
      const imported: Book[] = [];
      for (const file of Array.from(files)) {
        const lower = file.name.toLowerCase();
        if (!/\.(epub|txt|md|markdown|html|htm)$/.test(lower)) {
          throw new Error(`Unsupported file type "${file.name}". Please choose EPUB, MD, TXT, or HTML.`);
        }
        const parsed = await parseImportedFile(file);
        imported.push(parsed);
      }
      await onImportBooks(imported);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse selected file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedBody = pastedText.trim();
    if (!trimmedBody) {
      setError('Paste or write some text before creating a book.');
      return;
    }

    const cleanTitle = title.trim() || 'Pasted Reading Note';
    setIsProcessing(true);
    try {
      const book = createBookFromText({
        title: cleanTitle,
        author: author.trim() || 'Personal Import',
        rawText: trimmedBody,
        format: trimmedBody.includes('# ') ? 'MD' : 'TXT',
        tags: ['Imported'],
      });
      await onImportBooks([book]);
      setTitle('');
      setAuthor('');
      setPastedText('');
      onClose();
    } catch {
      setError('Could not save pasted text.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="r-bg r-border eink-bordered w-full max-w-lg rounded-xl border p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="import-modal-title" className="text-lg font-semibold">
            Import to Library
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="r-muted flex h-10 w-10 items-center justify-center rounded-lg hover:bg-[var(--r-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="r-surface mt-4 grid grid-cols-2 gap-1 rounded-lg p-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'file'}
            onClick={() => {
              setTab('file');
              setError(null);
            }}
            className={`min-h-[38px] rounded-md px-3 text-sm font-medium transition-colors duration-150 ${
              tab === 'file' ? 'r-bg shadow-xs' : 'r-muted hover:text-[var(--r-fg)]'
            }`}
          >
            Open File
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'paste'}
            onClick={() => {
              setTab('paste');
              setError(null);
            }}
            className={`min-h-[38px] rounded-md px-3 text-sm font-medium transition-colors duration-150 ${
              tab === 'paste' ? 'r-bg shadow-xs' : 'r-muted hover:text-[var(--r-fg)]'
            }`}
          >
            Paste Text
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-400/50 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {tab === 'file' ? (
          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".epub,.txt,.md,.markdown,.html,.htm"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFiles(e.dataTransfer.files);
              }}
              className={`r-surface r-border eink-bordered flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors duration-150 ${
                isDragging ? 'border-[var(--r-primary)] bg-[var(--r-surface-alt)]' : ''
              }`}
            >
              <Upload className="r-muted h-7 w-7" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium">
                Drop eBooks here or choose from device
              </p>
              <p className="r-muted mt-1 text-xs">
                Supports EPUB, Markdown, Plain Text, and HTML — stored locally for offline reading
              </p>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="r-contrast-btn mt-5 min-h-[42px] rounded-lg px-5 py-2 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isProcessing ? 'Importing...' : 'Choose Files'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePasteSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="paste-book-title" className="r-muted block text-xs font-medium">
                  Title
                </label>
                <input
                  id="paste-book-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Essay or Book Title"
                  className="r-surface r-border mt-1.5 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[var(--r-primary)]"
                />
              </div>
              <div>
                <label htmlFor="paste-book-author" className="r-muted block text-xs font-medium">
                  Author
                </label>
                <input
                  id="paste-book-author"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Author name (optional)"
                  className="r-surface r-border mt-1.5 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[var(--r-primary)]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="paste-book-content" className="r-muted block text-xs font-medium">
                Content (Markdown headings create chapters automatically)
              </label>
              <textarea
                id="paste-book-content"
                rows={7}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={'# Chapter 1\n\nPaste an article, essay, or manuscript here...'}
                className="r-surface r-border mt-1.5 w-full rounded-lg border px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-[var(--r-primary)]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="r-surface r-border min-h-[40px] rounded-lg border px-4 py-2 text-sm font-medium hover:opacity-85"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isProcessing}
                className="r-contrast-btn inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                {isProcessing ? 'Saving...' : 'Create Book'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
