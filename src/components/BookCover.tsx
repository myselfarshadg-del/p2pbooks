import React, { useState } from 'react';
import type { Book } from '../types/reader';

interface BookCoverProps {
  book: Book;
  className?: string;
}

export const BookCover: React.FC<BookCoverProps> = ({ book, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (book.coverUrl && !imgFailed) {
    return (
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden rounded-lg border r-border eink-bordered bg-[var(--r-surface)] ${className}`}
      >
        <img
          src={book.coverUrl}
          alt={`Cover of ${book.title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-opacity duration-200"
          loading="lazy"
        />
      </div>
    );
  }

  const bgTint = book.coverTint || '#334155';

  return (
    <div
      className={`relative flex aspect-[3/4] w-full flex-col justify-between overflow-hidden rounded-lg border r-border eink-bordered p-4 text-white ${className}`}
      style={{ backgroundColor: bgTint }}
    >
      <div className="flex items-center justify-between text-[11px] font-medium tracking-wide opacity-80">
        <span>{book.format}</span>
        <span className="tabular-nums">{book.chapters.length} ch</span>
      </div>
      <div className="my-auto py-2">
        <p
          dir="auto"
          className="line-clamp-3 font-serif text-base font-semibold leading-snug tracking-tight"
          style={{ fontFamily: "'Literata', Georgia, serif" }}
        >
          {book.title}
        </p>
        <p dir="auto" className="mt-2 truncate text-xs opacity-80">
          {book.author}
        </p>
      </div>
      <div className="h-px w-full bg-white/25" aria-hidden="true" />
    </div>
  );
};
