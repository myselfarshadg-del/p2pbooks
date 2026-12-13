import type {
  ArabicFontKey,
  ColorMode,
  FontFamilyKey,
  HighlightColor,
  HindiFontKey,
  ReadingSettings,
  ScriptLanguage,
  ThemeName,
  UrduFontKey,
} from '../types/reader';

export interface ThemePalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  fg: string;
  muted: string;
  primary: string;
  primaryFg: string;
  border: string;
}

export interface ReaderThemeDefinition {
  name: ThemeName;
  label: string;
  light: ThemePalette;
  dark: ThemePalette;
}

export const READER_THEMES: ReaderThemeDefinition[] = [
  {
    name: 'default',
    label: 'Default',
    light: {
      bg: '#ffffff',
      surface: '#f5f6f8',
      surfaceAlt: '#e9ecf0',
      fg: '#171717',
      muted: '#5c6470',
      primary: '#0066cc',
      primaryFg: '#ffffff',
      border: '#e2e5ea',
    },
    dark: {
      bg: '#1c1d20',
      surface: '#24262a',
      surfaceAlt: '#2e3136',
      fg: '#e4e6eb',
      muted: '#9ca3af',
      primary: '#77bbee',
      primaryFg: '#0f172a',
      border: '#34373e',
    },
  },
  {
    name: 'gray',
    label: 'Gray',
    light: {
      bg: '#e5e7eb',
      surface: '#dadce0',
      surfaceAlt: '#cdd0d6',
      fg: '#222222',
      muted: '#52525b',
      primary: '#2563eb',
      primaryFg: '#ffffff',
      border: '#c4c7ce',
    },
    dark: {
      bg: '#323437',
      surface: '#3d4044',
      surfaceAlt: '#484b50',
      fg: '#d4d6da',
      muted: '#9ca3af',
      primary: '#88ccee',
      primaryFg: '#18181b',
      border: '#4f5358',
    },
  },
  {
    name: 'sepia',
    label: 'Sepia',
    light: {
      bg: '#f5eedc',
      surface: '#ece2c9',
      surfaceAlt: '#e2d5b5',
      fg: '#4f3b2b',
      muted: '#7d6652',
      primary: '#007a7a',
      primaryFg: '#ffffff',
      border: '#d8c9a8',
    },
    dark: {
      bg: '#2c261e',
      surface: '#352e25',
      surfaceAlt: '#40382e',
      fg: '#f3d9a8',
      muted: '#bfa47a',
      primary: '#48d1cc',
      primaryFg: '#142423',
      border: '#4d4337',
    },
  },
  {
    name: 'grass',
    label: 'Grass',
    light: {
      bg: '#dce0c6',
      surface: '#d0d5b8',
      surfaceAlt: '#c3c9a8',
      fg: '#232c16',
      muted: '#505b3e',
      primary: '#177b4d',
      primaryFg: '#ffffff',
      border: '#b8bf9c',
    },
    dark: {
      bg: '#2c2f21',
      surface: '#353929',
      surfaceAlt: '#404432',
      fg: '#d8deba',
      muted: '#9ca57f',
      primary: '#88c928',
      primaryFg: '#161f0b',
      border: '#4b503c',
    },
  },
  {
    name: 'cherry',
    label: 'Cherry',
    light: {
      bg: '#f5dde0',
      surface: '#ebd0d4',
      surfaceAlt: '#dfc0c5',
      fg: '#4e1609',
      muted: '#7e473c',
      primary: '#c92a2a',
      primaryFg: '#ffffff',
      border: '#d6b4ba',
    },
    dark: {
      bg: '#382427',
      surface: '#432c30',
      surfaceAlt: '#4f3539',
      fg: '#e8c9cd',
      muted: '#b58d93',
      primary: '#ff7b84',
      primaryFg: '#2b0d10',
      border: '#5c3f44',
    },
  },
  {
    name: 'sky',
    label: 'Sky',
    light: {
      bg: '#d7e4f7',
      surface: '#cad9f0',
      surfaceAlt: '#bccee8',
      fg: '#1e2640',
      muted: '#4d597c',
      primary: '#254edb',
      primaryFg: '#ffffff',
      border: '#b0c3e0',
    },
    dark: {
      bg: '#21263b',
      surface: '#293048',
      surfaceAlt: '#333b56',
      fg: '#cad0ec',
      muted: '#8d96ba',
      primary: '#7ba6ff',
      primaryFg: '#0f172a',
      border: '#3f4866',
    },
  },
  {
    name: 'solarized',
    label: 'Solarized',
    light: {
      bg: '#fdf6e3',
      surface: '#f5edd6',
      surfaceAlt: '#ebe1c5',
      fg: '#4c6168',
      muted: '#708284',
      primary: '#268bd2',
      primaryFg: '#ffffff',
      border: '#dfd4b6',
    },
    dark: {
      bg: '#002b36',
      surface: '#073642',
      surfaceAlt: '#0e414f',
      fg: '#a7b6b6',
      muted: '#748a8c',
      primary: '#2aa198',
      primaryFg: '#001e26',
      border: '#174e5c',
    },
  },
  {
    name: 'gruvbox',
    label: 'Gruvbox',
    light: {
      bg: '#fbf1c7',
      surface: '#f2e5bc',
      surfaceAlt: '#e6d6a8',
      fg: '#3c3836',
      muted: '#665c54',
      primary: '#076678',
      primaryFg: '#ffffff',
      border: '#d5c4a1',
    },
    dark: {
      bg: '#282828',
      surface: '#32302f',
      surfaceAlt: '#3c3836',
      fg: '#ebdbb2',
      muted: '#a89984',
      primary: '#83a598',
      primaryFg: '#1d2021',
      border: '#504945',
    },
  },
  {
    name: 'nord',
    label: 'Nord',
    light: {
      bg: '#eceff4',
      surface: '#e5e9f0',
      surfaceAlt: '#d8dee9',
      fg: '#2e3440',
      muted: '#4c566a',
      primary: '#5e81ac',
      primaryFg: '#ffffff',
      border: '#cfd6e3',
    },
    dark: {
      bg: '#2e3440',
      surface: '#3b4252',
      surfaceAlt: '#434c5e',
      fg: '#eceff4',
      muted: '#a5b1c5',
      primary: '#88c0d0',
      primaryFg: '#1f242d',
      border: '#4c566a',
    },
  },
  {
    name: 'contrast',
    label: 'Contrast',
    light: {
      bg: '#ffffff',
      surface: '#f4f4f5',
      surfaceAlt: '#e4e4e7',
      fg: '#000000',
      muted: '#3f3f46',
      primary: '#0055aa',
      primaryFg: '#ffffff',
      border: '#18181b',
    },
    dark: {
      bg: '#000000',
      surface: '#111111',
      surfaceAlt: '#1e1e1e',
      fg: '#ffffff',
      muted: '#d4d4d8',
      primary: '#88ccee',
      primaryFg: '#000000',
      border: '#52525b',
    },
  },
  {
    name: 'sunset',
    label: 'Sunset',
    light: {
      bg: '#fff7f0',
      surface: '#f9ece0',
      surfaceAlt: '#f1dfce',
      fg: '#423126',
      muted: '#775e4e',
      primary: '#d6453e',
      primaryFg: '#ffffff',
      border: '#e5cfbc',
    },
    dark: {
      bg: '#33241f',
      surface: '#3e2d27',
      surfaceAlt: '#4a362f',
      fg: '#f6e1d7',
      muted: '#c3a496',
      primary: '#ff9c94',
      primaryFg: '#281814',
      border: '#574139',
    },
  },
];

export const FONT_FAMILY_OPTIONS: { key: FontFamilyKey; label: string; css: string; sample: string }[] = [
  {
    key: 'auto',
    label: 'Auto (By Language)',
    css: "'Literata', Georgia, serif",
    sample: 'Adaptive',
  },
  {
    key: 'literata',
    label: 'Literata (English)',
    css: "'Literata', Georgia, serif",
    sample: 'English Book',
  },
  {
    key: 'eb-garamond',
    label: 'EB Garamond (French)',
    css: "'EB Garamond', Georgia, serif",
    sample: 'Classique',
  },
  {
    key: 'source-serif',
    label: 'Source Serif (German)',
    css: "'Source Serif 4', Georgia, serif",
    sample: 'Bücher',
  },
  {
    key: 'lora',
    label: 'Lora',
    css: "'Lora', Georgia, serif",
    sample: 'Literary',
  },
  {
    key: 'jakarta',
    label: 'Plus Jakarta',
    css: "'Plus Jakarta Sans', system-ui, sans-serif",
    sample: 'Clean Sans',
  },
  {
    key: 'mono',
    label: 'JetBrains Mono',
    css: "'JetBrains Mono', monospace",
    sample: 'Monospace',
  },
];

export const URDU_FONT_OPTIONS: { key: UrduFontKey; label: string; css: string; sample: string }[] = [
  {
    key: 'noto-nastaliq-urdu',
    label: 'Nastaliq',
    css: "'Noto Nastaliq Urdu', 'Gulzar', serif",
    sample: 'نستعلیق اردو',
  },
  {
    key: 'gulzar',
    label: 'Gulzar',
    css: "'Gulzar', 'Noto Nastaliq Urdu', serif",
    sample: 'گلزار اردو',
  },
];

export const ARABIC_FONT_OPTIONS: { key: ArabicFontKey; label: string; css: string; sample: string }[] = [
  {
    key: 'amiri',
    label: 'Amiri',
    css: "'Amiri', 'Noto Naskh Arabic', serif",
    sample: 'العربية الفصحى',
  },
  {
    key: 'noto-naskh-arabic',
    label: 'Noto Naskh',
    css: "'Noto Naskh Arabic', 'Amiri', serif",
    sample: 'الخط النسخي',
  },
];

export const HINDI_FONT_OPTIONS: { key: HindiFontKey; label: string; css: string; sample: string }[] = [
  {
    key: 'noto-serif-devanagari',
    label: 'Deva Serif',
    css: "'Noto Serif Devanagari', 'Noto Sans Devanagari', serif",
    sample: 'हिन्दी साहित्य',
  },
  {
    key: 'noto-sans-devanagari',
    label: 'Deva Sans',
    css: "'Noto Sans Devanagari', 'Noto Serif Devanagari', sans-serif",
    sample: 'हिन्दी आधुनिक',
  },
];

export function resolveLatinFontCss(fontFamily: FontFamilyKey, languageHint?: ScriptLanguage | string): string {
  if (fontFamily !== 'auto') {
    return (
      FONT_FAMILY_OPTIONS.find((f) => f.key === fontFamily)?.css ??
      "'Literata', Georgia, serif"
    );
  }
  const normalized = (languageHint ?? '').toLowerCase();
  if (normalized === 'french' || normalized.startsWith('fr')) {
    return "'EB Garamond', 'Literata', Georgia, serif";
  }
  if (normalized === 'german' || normalized.startsWith('de')) {
    return "'Source Serif 4', 'Literata', Georgia, serif";
  }
  return "'Literata', Georgia, serif";
}

export function resolveScriptFontCss(
  script: ScriptLanguage,
  settings: Pick<ReadingSettings, 'fontFamily' | 'urduFont' | 'arabicFont' | 'hindiFont'>,
  bookLanguage?: string,
): string {
  switch (script) {
    case 'urdu': {
      const key = settings.urduFont ?? 'noto-nastaliq-urdu';
      return URDU_FONT_OPTIONS.find((f) => f.key === key)?.css ?? URDU_FONT_OPTIONS[0]!.css;
    }
    case 'arabic': {
      const key = settings.arabicFont ?? 'amiri';
      return ARABIC_FONT_OPTIONS.find((f) => f.key === key)?.css ?? ARABIC_FONT_OPTIONS[0]!.css;
    }
    case 'hindi': {
      const key = settings.hindiFont ?? 'noto-serif-devanagari';
      return HINDI_FONT_OPTIONS.find((f) => f.key === key)?.css ?? HINDI_FONT_OPTIONS[0]!.css;
    }
    case 'bengali':
      return "'Noto Serif Bengali', serif";
    case 'cjk':
      return "'Noto Serif JP', serif";
    case 'french':
      return resolveLatinFontCss(settings.fontFamily, 'french');
    case 'german':
      return resolveLatinFontCss(settings.fontFamily, 'german');
    case 'english':
      return resolveLatinFontCss(settings.fontFamily, 'english');
    case 'other':
    default:
      return resolveLatinFontCss(settings.fontFamily, bookLanguage);
  }
}

export const HIGHLIGHT_COLORS: Record<
  HighlightColor,
  { label: string; swatch: string; bgLight: string; bgDark: string }
> = {
  yellow: {
    label: 'Amber',
    swatch: '#eab308',
    bgLight: 'rgba(250, 204, 21, 0.30)',
    bgDark: 'rgba(250, 204, 21, 0.22)',
  },
  green: {
    label: 'Sage',
    swatch: '#22c55e',
    bgLight: 'rgba(74, 222, 128, 0.26)',
    bgDark: 'rgba(74, 222, 128, 0.20)',
  },
  blue: {
    label: 'Cobalt',
    swatch: '#3b82f6',
    bgLight: 'rgba(96, 165, 250, 0.26)',
    bgDark: 'rgba(96, 165, 250, 0.22)',
  },
  pink: {
    label: 'Rose',
    swatch: '#ec4899',
    bgLight: 'rgba(244, 114, 182, 0.26)',
    bgDark: 'rgba(244, 114, 182, 0.22)',
  },
  purple: {
    label: 'Plum',
    swatch: '#a855f7',
    bgLight: 'rgba(192, 132, 252, 0.26)',
    bgDark: 'rgba(192, 132, 252, 0.22)',
  },
};

export function resolveColorScheme(colorMode: ColorMode): 'light' | 'dark' {
  if (colorMode === 'auto') {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  return colorMode;
}

export function getThemePalette(themeName: ThemeName, scheme: 'light' | 'dark', isEink: boolean): ThemePalette {
  if (isEink) {
    const contrast = READER_THEMES.find((t) => t.name === 'contrast')!;
    return contrast[scheme];
  }
  const found = READER_THEMES.find((t) => t.name === themeName) ?? READER_THEMES[0]!;
  return found[scheme];
}

export function applyDocumentTheme(themeName: ThemeName, colorMode: ColorMode, isEink: boolean): 'light' | 'dark' {
  const scheme = resolveColorScheme(colorMode);
  const palette = getThemePalette(themeName, scheme, isEink);
  if (typeof document === 'undefined') return scheme;

  const root = document.documentElement;
  root.style.setProperty('--r-bg', palette.bg);
  root.style.setProperty('--r-surface', palette.surface);
  root.style.setProperty('--r-surface-alt', palette.surfaceAlt);
  root.style.setProperty('--r-fg', palette.fg);
  root.style.setProperty('--r-muted', palette.muted);
  root.style.setProperty('--r-primary', palette.primary);
  root.style.setProperty('--r-primary-fg', palette.primaryFg);
  root.style.setProperty('--r-border', palette.border);

  root.dataset.theme = `${themeName}-${scheme}`;
  root.dataset.eink = isEink ? 'true' : 'false';

  if (scheme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', palette.bg);
  }

  return scheme;
}
