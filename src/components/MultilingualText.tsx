import React from 'react';
import { resolveScriptFontCss } from '../styles/themes';
import type { ReadingSettings } from '../types/reader';
import { segmentMultilingualText } from '../utils/readerLogic';

interface MultilingualTextProps {
  text: string;
  settings: Pick<
    ReadingSettings,
    'fontFamily' | 'urduFont' | 'arabicFont' | 'hindiFont' | 'lineHeight'
  >;
  bookLanguage?: string;
  arabicBias?: 'urdu' | 'arabic';
  isHeading?: boolean;
}

export const MultilingualText: React.FC<MultilingualTextProps> = ({
  text,
  settings,
  bookLanguage,
  arabicBias,
  isHeading = false,
}) => {
  const runs = segmentMultilingualText(text, { bookLanguage, arabicBias });
  if (runs.length === 0) return null;

  const hasMultipleScripts = new Set(runs.map((r) => r.script)).size > 1;

  return (
    <>
      {runs.map((run, idx) => {
        const fontFamily = resolveScriptFontCss(run.script, settings, bookLanguage);
        const isUrdu = run.script === 'urdu';
        const isRtl = run.dir === 'rtl';

        const style: React.CSSProperties = {
          fontFamily,
          ...(isRtl ? { unicodeBidi: 'isolate', ...(hasMultipleScripts ? { paddingInline: '0.08em' } : {}) } : {}),
          ...(isUrdu
            ? {
                lineHeight: Math.max(settings.lineHeight, isHeading ? 1.75 : 2.1),
                ...(hasMultipleScripts ? { fontSize: '1.06em' } : {}),
              }
            : {}),
        };

        return (
          <span
            key={idx}
            data-script={run.script}
            lang={run.htmlLang}
            dir={isRtl ? 'rtl' : 'ltr'}
            style={style}
          >
            {run.text}
          </span>
        );
      })}
    </>
  );
};
