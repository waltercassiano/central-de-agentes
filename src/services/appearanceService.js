export const APPEARANCE_STORAGE_KEYS = {
  theme: 'cfg_theme',
  fontUi: 'cfg_font_ui',
  fontMono: 'cfg_font_mono',
  fontSize: 'cfg_font_size',
};

export const DEFAULT_APPEARANCE = {
  theme: 'midnight',
  fontUi: 'inter',
  fontMono: 'jetbrains-mono',
  fontSize: 'md',
};

export const THEMES = [
  {
    id: 'midnight',
    label: 'Midnight / Neon',
    shortLabel: 'Midnight',
    description: 'Identidade atual em azul profundo com acentos neon.',
    icon: '🌌',
    isDark: true,
    preview: {
      canvas: '#070b12',
      panel: '#090d16',
      accent: '#a855f7',
      text: '#f8fafc',
    },
  },
  {
    id: 'dark',
    label: 'Escuro',
    shortLabel: 'Escuro',
    description: 'Carvão neutro balanceado para uso contínuo.',
    icon: '🌑',
    isDark: true,
    preview: {
      canvas: '#111318',
      panel: '#171a21',
      accent: '#38bdf8',
      text: '#f3f4f6',
    },
  },
  {
    id: 'light',
    label: 'Claro',
    shortLabel: 'Claro',
    description: 'Fundo claro de alto contraste para uso diurno.',
    icon: '☀️',
    isDark: false,
    preview: {
      canvas: '#f1f5f9',
      panel: '#ffffff',
      accent: '#7c3aed',
      text: '#0f172a',
    },
  },
  {
    id: 'nord',
    label: 'Nord / Soft Dark',
    shortLabel: 'Nord',
    description: 'Paleta ártica suave para menor fadiga visual.',
    icon: '❄️',
    isDark: true,
    preview: {
      canvas: '#242933',
      panel: '#2e3440',
      accent: '#88c0d0',
      text: '#eceff4',
    },
  },
  {
    id: 'high-contrast',
    label: 'Alto Contraste',
    shortLabel: 'Contraste',
    description: 'Acessibilidade WCAG AAA com preto puro, bordas nítidas e foco reforçado.',
    icon: '👁️',
    isDark: true,
    preview: {
      canvas: '#000000',
      panel: '#0a0a0a',
      accent: '#fde047',
      text: '#ffffff',
    },
  },
  {
    id: 'system',
    label: 'Automático (Sistema)',
    shortLabel: 'Automático',
    description: 'Acompanha a preferência Claro/Escuro do sistema operacional.',
    icon: '🖥️',
    isDark: null,
    preview: {
      canvas: '#090d16',
      panel: '#f1f5f9',
      accent: '#06b6d4',
      text: '#e2e8f0',
    },
  },
];

export const UI_FONTS = [
  {
    id: 'inter',
    label: 'Inter',
    description: 'Limpa e equilibrada para painéis e leitura longa.',
    cssStack: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta Sans',
    description: 'Geométrica moderna com excelente legibilidade em títulos.',
    cssStack: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
  },
  {
    id: 'ibm-plex',
    label: 'IBM Plex Sans',
    description: 'Técnica, precisa e nítida para interfaces densas.',
    cssStack: "'IBM Plex Sans', 'Inter', system-ui, sans-serif",
  },
  {
    id: 'system',
    label: 'Sistema (Nativa)',
    description: 'Usa a fonte padrão do seu sistema operacional sem downloads.',
    cssStack: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
];

export const MONO_FONTS = [
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    description: 'Otimizada para código, JSON, logs e prompts.',
    cssStack: "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    id: 'fira-code',
    label: 'Fira Code',
    description: 'Clássica com excelente diferenciação entre símbolos.',
    cssStack: "'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    id: 'ibm-plex-mono',
    label: 'IBM Plex Mono',
    description: 'Monospace técnica com ótima legibilidade em tabelas e logs.',
    cssStack: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  {
    id: 'system-mono',
    label: 'Monospace do Sistema',
    description: 'Usa a fonte de código nativa do sistema operacional.',
    cssStack: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  },
];

export const FONT_SIZES = [
  {
    id: 'sm',
    label: 'Compacto',
    shortLabel: 'A-',
    percent: '90%',
    rootPx: '14.5px',
  },
  {
    id: 'md',
    label: 'Padrão',
    shortLabel: 'A',
    percent: '100%',
    rootPx: '16px',
  },
  {
    id: 'lg',
    label: 'Grande',
    shortLabel: 'A+',
    percent: '112.5%',
    rootPx: '18px',
  },
  {
    id: 'xl',
    label: 'Extra Grande',
    shortLabel: 'A++',
    percent: '125%',
    rootPx: '20px',
  },
];

const THEME_IDS = new Set(THEMES.map((t) => t.id));
const THEME_MAP = new Map(THEMES.map((t) => [t.id, t]));
const UI_FONT_MAP = new Map(UI_FONTS.map((f) => [f.id, f]));
const MONO_FONT_MAP = new Map(MONO_FONTS.map((f) => [f.id, f]));
const FONT_SIZE_MAP = new Map(FONT_SIZES.map((s) => [s.id, s]));

export function sanitizeAppearance(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  return {
    theme: THEME_IDS.has(input.theme) ? input.theme : DEFAULT_APPEARANCE.theme,
    fontUi: UI_FONT_MAP.has(input.fontUi) ? input.fontUi : DEFAULT_APPEARANCE.fontUi,
    fontMono: MONO_FONT_MAP.has(input.fontMono) ? input.fontMono : DEFAULT_APPEARANCE.fontMono,
    fontSize: FONT_SIZE_MAP.has(input.fontSize) ? input.fontSize : DEFAULT_APPEARANCE.fontSize,
  };
}

export function getSystemPrefersLight(win = typeof window !== 'undefined' ? window : null) {
  try {
    if (!win || typeof win.matchMedia !== 'function') return false;
    return Boolean(win.matchMedia('(prefers-color-scheme: light)').matches);
  } catch {
    return false;
  }
}

export function resolveEffectiveTheme(themeId, prefersLight = false) {
  const safeTheme = THEME_IDS.has(themeId) ? themeId : DEFAULT_APPEARANCE.theme;
  if (safeTheme === 'system') {
    return prefersLight ? 'light' : 'midnight';
  }
  return safeTheme;
}

export function getFontStackUi(fontUiId) {
  return (UI_FONT_MAP.get(fontUiId) || UI_FONT_MAP.get(DEFAULT_APPEARANCE.fontUi)).cssStack;
}

export function getFontStackMono(fontMonoId) {
  return (MONO_FONT_MAP.get(fontMonoId) || MONO_FONT_MAP.get(DEFAULT_APPEARANCE.fontMono)).cssStack;
}

export function getFontSizeSpec(fontSizeId) {
  return FONT_SIZE_MAP.get(fontSizeId) || FONT_SIZE_MAP.get(DEFAULT_APPEARANCE.fontSize);
}

export function loadAppearanceFromStorage(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { ...DEFAULT_APPEARANCE };
  }
  try {
    return sanitizeAppearance({
      theme: storage.getItem(APPEARANCE_STORAGE_KEYS.theme),
      fontUi: storage.getItem(APPEARANCE_STORAGE_KEYS.fontUi),
      fontMono: storage.getItem(APPEARANCE_STORAGE_KEYS.fontMono),
      fontSize: storage.getItem(APPEARANCE_STORAGE_KEYS.fontSize),
    });
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearanceToStorage(
  appearance,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  const sanitized = sanitizeAppearance(appearance);
  if (!storage || typeof storage.setItem !== 'function') {
    return sanitized;
  }
  try {
    storage.setItem(APPEARANCE_STORAGE_KEYS.theme, sanitized.theme);
    storage.setItem(APPEARANCE_STORAGE_KEYS.fontUi, sanitized.fontUi);
    storage.setItem(APPEARANCE_STORAGE_KEYS.fontMono, sanitized.fontMono);
    storage.setItem(APPEARANCE_STORAGE_KEYS.fontSize, sanitized.fontSize);
  } catch {
    // Ignore storage quota/security errors in restricted environments
  }
  return sanitized;
}

export function applyAppearanceToDocument(
  appearance,
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null
) {
  const sanitized = sanitizeAppearance(appearance);
  const prefersLight = getSystemPrefersLight(win);
  const effectiveTheme = resolveEffectiveTheme(sanitized.theme, prefersLight);

  if (doc && doc.documentElement) {
    const root = doc.documentElement;
    const sizeSpec = getFontSizeSpec(sanitized.fontSize);
    root.dataset.theme = effectiveTheme;
    root.dataset.themePreference = sanitized.theme;
    root.dataset.fontSize = sanitized.fontSize;
    root.style.fontSize = sizeSpec.rootPx;
    root.style.setProperty('--app-font-sans', getFontStackUi(sanitized.fontUi));
    root.style.setProperty('--app-font-mono', getFontStackMono(sanitized.fontMono));
    root.style.colorScheme = effectiveTheme === 'light' ? 'light' : 'dark';
  }

  if (doc && typeof doc.querySelector === 'function') {
    const themeColor = THEME_MAP.get(effectiveTheme)?.preview?.panel;
    const metaTheme = doc.querySelector('meta[name="theme-color"]');
    if (metaTheme && themeColor && typeof metaTheme.setAttribute === 'function') {
      metaTheme.setAttribute('content', themeColor);
    }
  }

  return {
    appearance: sanitized,
    effectiveTheme,
  };
}

export function subscribeToSystemTheme(
  onChange,
  win = typeof window !== 'undefined' ? window : null
) {
  if (!win || typeof win.matchMedia !== 'function' || typeof onChange !== 'function') {
    return () => {};
  }
  try {
    const mql = win.matchMedia('(prefers-color-scheme: light)');
    const handler = (event) => onChange(Boolean(event?.matches));
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(handler);
      return () => mql.removeListener(handler);
    }
  } catch {
    // Ignore environments with non-standard matchMedia
  }
  return () => {};
}
