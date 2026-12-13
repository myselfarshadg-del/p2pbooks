import React from 'react';
import { Columns2, Contrast, Monitor, Moon, ScrollText, BookOpen, Sun, X, Minus, Plus } from 'lucide-react';
import {
  ARABIC_FONT_OPTIONS,
  FONT_FAMILY_OPTIONS,
  HINDI_FONT_OPTIONS,
  READER_THEMES,
  URDU_FONT_OPTIONS,
  resolveColorScheme,
} from '../styles/themes';
import type {
  ArabicFontKey,
  ColorMode,
  FontFamilyKey,
  HindiFontKey,
  LayoutMode,
  ReadingSettings,
  ScriptLanguage,
  ThemeName,
  UrduFontKey,
} from '../types/reader';

interface AppearanceMenuProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ReadingSettings;
  onUpdateSettings: (patch: Partial<ReadingSettings>) => void;
  showLayoutControls?: boolean;
  detectedLanguages?: ScriptLanguage[];
}

const SCRIPT_LABELS: Record<ScriptLanguage, string> = {
  english: 'English',
  german: 'Deutsch',
  french: 'Français',
  urdu: 'اردو (Nastaliq)',
  arabic: 'العربية (Arabic)',
  hindi: 'हिन्दी (Hindi)',
  bengali: 'বাংলা',
  cjk: '日本語 / 中文',
  other: 'Latin',
};

export const AppearanceMenu: React.FC<AppearanceMenuProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  showLayoutControls = true,
  detectedLanguages = [],
}) => {
  if (!isOpen) return null;

  const activeScheme = resolveColorScheme(settings.colorMode);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="appearance-menu-title"
      onClick={onClose}
    >
      <div
        className="r-bg r-border eink-bordered max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border p-5 sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b r-border pb-3">
          <h2 id="appearance-menu-title" className="text-base font-semibold">
            Reading Appearance
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close appearance settings"
            className="r-muted flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[var(--r-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Color Scheme */}
          <div>
            <div className="flex items-center justify-between">
              <span className="r-muted text-xs font-medium">Color Mode</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.isEink}
                onClick={() => onUpdateSettings({ isEink: !settings.isEink })}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  settings.isEink
                    ? 'r-contrast-btn border-transparent'
                    : 'r-surface r-border hover:bg-[var(--r-surface-alt)]'
                }`}
              >
                <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
                E-Ink Mode
              </button>
            </div>
            <div className="r-surface mt-2 grid grid-cols-3 gap-1 rounded-lg p-1">
              {(
                [
                  { mode: 'light', label: 'Light', Icon: Sun },
                  { mode: 'dark', label: 'Dark', Icon: Moon },
                  { mode: 'auto', label: 'Auto', Icon: Monitor },
                ] as { mode: ColorMode; label: string; Icon: React.FC<{ className?: string }> }[]
              ).map(({ mode, label, Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateSettings({ colorMode: mode })}
                  className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors ${
                    settings.colorMode === mode ? 'r-bg shadow-xs' : 'r-muted hover:text-[var(--r-fg)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 11 Readest Themes */}
          <div>
            <span className="r-muted block text-xs font-medium">Theme Palette</span>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {READER_THEMES.map((theme) => {
                const pal = theme[activeScheme];
                const isSelected = settings.theme === theme.name && !settings.isEink;
                return (
                  <button
                    key={theme.name}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: theme.name as ThemeName, isEink: false })}
                    className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-2.5 py-2 text-start text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-[var(--r-primary)] ring-1 ring-[var(--r-primary)]'
                        : 'r-border hover:border-[var(--r-muted)]'
                    }`}
                    style={{ backgroundColor: pal.bg, color: pal.fg }}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: pal.primary }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {showLayoutControls && (
            <>
              {/* Layout & Columns */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="r-muted block text-xs font-medium">Page Flow</span>
                  <div className="r-surface mt-1.5 grid grid-cols-2 gap-1 rounded-lg p-1">
                    {(
                      [
                        { id: 'paginated', label: 'Paged', Icon: BookOpen },
                        { id: 'scrolled', label: 'Scroll', Icon: ScrollText },
                      ] as { id: LayoutMode; label: string; Icon: React.FC<{ className?: string }> }[]
                    ).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdateSettings({ layoutMode: id })}
                        className={`flex min-h-[34px] items-center justify-center gap-1 rounded-md text-xs font-medium ${
                          settings.layoutMode === id ? 'r-bg shadow-xs' : 'r-muted'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="r-muted block text-xs font-medium">Columns</span>
                  <div className="r-surface mt-1.5 grid grid-cols-2 gap-1 rounded-lg p-1">
                    {([1, 2] as const).map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => onUpdateSettings({ columns: cols })}
                        className={`flex min-h-[34px] items-center justify-center gap-1 rounded-md text-xs font-medium ${
                          settings.columns === cols ? 'r-bg shadow-xs' : 'r-muted'
                        }`}
                      >
                        {cols === 2 && <Columns2 className="h-3.5 w-3.5" />}
                        {cols === 1 ? 'Single' : 'Two'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Language & Bilingual Fonts */}
              <div className="space-y-4 border-t r-border pt-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="r-muted text-xs font-medium">
                      Latin / European Typeface
                    </span>
                    {detectedLanguages.length > 1 && (
                      <span className="text-[11px] font-medium text-[var(--r-primary)]">
                        Bilingual Dual-Font Active
                      </span>
                    )}
                  </div>
                  {detectedLanguages.length > 0 && (
                    <p className="r-muted mt-1 text-[11px]">
                      Active in book: {detectedLanguages.map((l) => SCRIPT_LABELS[l]).join(' + ')}
                    </p>
                  )}
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {FONT_FAMILY_OPTIONS.map((font) => (
                      <button
                        key={font.key}
                        type="button"
                        onClick={() => onUpdateSettings({ fontFamily: font.key as FontFamilyKey })}
                        className={`flex min-h-[42px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-start text-xs font-medium transition-colors ${
                          settings.fontFamily === font.key
                            ? 'border-[var(--r-primary)] bg-[var(--r-surface)]'
                            : 'r-border hover:bg-[var(--r-surface)]'
                        }`}
                        style={{ fontFamily: font.css }}
                      >
                        <span className="truncate">{font.label}</span>
                        <span className="r-muted shrink-0 text-[11px]">Aa</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <span className="r-muted block text-xs font-medium">Urdu Font</span>
                    <div className="mt-1.5 space-y-1.5">
                      {URDU_FONT_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => onUpdateSettings({ urduFont: opt.key as UrduFontKey })}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                            (settings.urduFont ?? 'noto-nastaliq-urdu') === opt.key
                              ? 'border-[var(--r-primary)] bg-[var(--r-surface)] font-medium'
                              : 'r-border hover:bg-[var(--r-surface)]'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          <span dir="rtl" lang="ur" style={{ fontFamily: opt.css }} className="text-xs">
                            اردو
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="r-muted block text-xs font-medium">Arabic Font</span>
                    <div className="mt-1.5 space-y-1.5">
                      {ARABIC_FONT_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => onUpdateSettings({ arabicFont: opt.key as ArabicFontKey })}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                            (settings.arabicFont ?? 'amiri') === opt.key
                              ? 'border-[var(--r-primary)] bg-[var(--r-surface)] font-medium'
                              : 'r-border hover:bg-[var(--r-surface)]'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          <span dir="rtl" lang="ar" style={{ fontFamily: opt.css }} className="text-xs">
                            عربي
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="r-muted block text-xs font-medium">Hindi Font</span>
                    <div className="mt-1.5 space-y-1.5">
                      {HINDI_FONT_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => onUpdateSettings({ hindiFont: opt.key as HindiFontKey })}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                            (settings.hindiFont ?? 'noto-serif-devanagari') === opt.key
                              ? 'border-[var(--r-primary)] bg-[var(--r-surface)] font-medium'
                              : 'r-border hover:bg-[var(--r-surface)]'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          <span lang="hi" style={{ fontFamily: opt.css }} className="text-xs">
                            हिन्दी
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Typography Scales */}
              <div className="space-y-3 border-t r-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Font Size</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease font size"
                      onClick={() => onUpdateSettings({ fontSize: Math.max(14, settings.fontSize - 1) })}
                      className="r-surface r-border flex h-9 w-9 items-center justify-center rounded-lg border hover:bg-[var(--r-surface-alt)]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tabular w-12 text-center text-xs font-medium">
                      {settings.fontSize}px
                    </span>
                    <button
                      type="button"
                      aria-label="Increase font size"
                      onClick={() => onUpdateSettings({ fontSize: Math.min(28, settings.fontSize + 1) })}
                      className="r-surface r-border flex h-9 w-9 items-center justify-center rounded-lg border hover:bg-[var(--r-surface-alt)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Line Spacing</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease line spacing"
                      onClick={() =>
                        onUpdateSettings({
                          lineHeight: Math.max(1.3, Number((settings.lineHeight - 0.1).toFixed(2))),
                        })
                      }
                      className="r-surface r-border flex h-9 w-9 items-center justify-center rounded-lg border hover:bg-[var(--r-surface-alt)]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tabular w-12 text-center text-xs font-medium">
                      {settings.lineHeight.toFixed(1)}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase line spacing"
                      onClick={() =>
                        onUpdateSettings({
                          lineHeight: Math.min(2.1, Number((settings.lineHeight + 0.1).toFixed(2))),
                        })
                      }
                      className="r-surface r-border flex h-9 w-9 items-center justify-center rounded-lg border hover:bg-[var(--r-surface-alt)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Page Width</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Narrow page width"
                      onClick={() => onUpdateSettings({ maxWidth: Math.max(560, settings.maxWidth - 40) })}
                      className="r-surface r-border flex h-9 w-9 items-center justify-center rounded-lg border hover:bg-[var(--r-surface-alt)]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tabular w-12 text-center text-xs font-medium">
                      {settings.maxWidth}
                    </span>
                    <button
                      type="button"
                      aria-label="Widen page width"
                      onClick={() => onUpdateSettings({ maxWidth: Math.min(960, settings.maxWidth + 40) })}
                      className="r-surface r-border flex h-9 w-9 items-center justify-center rounded-lg border hover:bg-[var(--r-surface-alt)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
