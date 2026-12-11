import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APPEARANCE_STORAGE_KEYS,
  DEFAULT_APPEARANCE,
  THEMES,
  UI_FONTS,
  MONO_FONTS,
  FONT_SIZES,
  sanitizeAppearance,
  getSystemPrefersLight,
  resolveEffectiveTheme,
  getFontStackUi,
  getFontStackMono,
  getFontSizeSpec,
  loadAppearanceFromStorage,
  saveAppearanceToStorage,
  applyAppearanceToDocument,
  subscribeToSystemTheme,
} from '../src/services/appearanceService.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    dump: () => Object.fromEntries(store.entries()),
  };
}

function createFakeDocument() {
  const props = new Map();
  let themeColor = '#090d16';
  const metaTag = {
    setAttribute(name, value) {
      if (name === 'content') themeColor = value;
    },
    getAttribute(name) {
      return name === 'content' ? themeColor : null;
    },
  };
  return {
    querySelector(selector) {
      return selector === 'meta[name="theme-color"]' ? metaTag : null;
    },
    documentElement: {
      dataset: {},
      style: {
        fontSize: '',
        colorScheme: '',
        setProperty(name, value) {
          props.set(name, value);
        },
        getPropertyValue(name) {
          return props.get(name) || '';
        },
      },
    },
  };
}

test('catalogos expoem os 6 temas, 4 fontes UI, 4 fontes mono e 4 escalas de tamanho', () => {
  assert.deepEqual(
    THEMES.map((t) => t.id),
    ['midnight', 'dark', 'light', 'nord', 'high-contrast', 'system']
  );
  assert.deepEqual(
    UI_FONTS.map((f) => f.id),
    ['inter', 'plus-jakarta', 'ibm-plex', 'system']
  );
  assert.deepEqual(
    MONO_FONTS.map((f) => f.id),
    ['jetbrains-mono', 'fira-code', 'ibm-plex-mono', 'system-mono']
  );
  assert.deepEqual(
    FONT_SIZES.map((s) => s.id),
    ['sm', 'md', 'lg', 'xl']
  );
});

test('sanitizeAppearance valida entradas validas, parciais, invalidas e nulas', () => {
  assert.deepEqual(sanitizeAppearance(null), DEFAULT_APPEARANCE);
  assert.deepEqual(sanitizeAppearance(undefined), DEFAULT_APPEARANCE);
  assert.deepEqual(
    sanitizeAppearance({
      theme: 'nord',
      fontUi: 'ibm-plex',
      fontMono: 'fira-code',
      fontSize: 'lg',
    }),
    {
      theme: 'nord',
      fontUi: 'ibm-plex',
      fontMono: 'fira-code',
      fontSize: 'lg',
    }
  );
  assert.deepEqual(
    sanitizeAppearance({
      theme: 'invalid-theme',
      fontUi: 'plus-jakarta',
      fontMono: 123,
      fontSize: 'huge',
    }),
    {
      theme: DEFAULT_APPEARANCE.theme,
      fontUi: 'plus-jakarta',
      fontMono: DEFAULT_APPEARANCE.fontMono,
      fontSize: DEFAULT_APPEARANCE.fontSize,
    }
  );
});

test('resolveEffectiveTheme resolve temas explicitos e modo system conforme prefersLight', () => {
  assert.equal(resolveEffectiveTheme('light', false), 'light');
  assert.equal(resolveEffectiveTheme('dark', true), 'dark');
  assert.equal(resolveEffectiveTheme('nord', true), 'nord');
  assert.equal(resolveEffectiveTheme('high-contrast', false), 'high-contrast');
  assert.equal(resolveEffectiveTheme('system', true), 'light');
  assert.equal(resolveEffectiveTheme('system', false), 'midnight');
  assert.equal(resolveEffectiveTheme('unknown', true), DEFAULT_APPEARANCE.theme);
});

test('saveAppearanceToStorage e loadAppearanceFromStorage persistem e toleram falhas/corrupcao', () => {
  const storage = createMemoryStorage();
  const saved = saveAppearanceToStorage(
    { theme: 'light', fontUi: 'plus-jakarta', fontMono: 'ibm-plex-mono', fontSize: 'xl' },
    storage
  );
  assert.deepEqual(saved, {
    theme: 'light',
    fontUi: 'plus-jakarta',
    fontMono: 'ibm-plex-mono',
    fontSize: 'xl',
  });
  assert.deepEqual(storage.dump(), {
    [APPEARANCE_STORAGE_KEYS.theme]: 'light',
    [APPEARANCE_STORAGE_KEYS.fontUi]: 'plus-jakarta',
    [APPEARANCE_STORAGE_KEYS.fontMono]: 'ibm-plex-mono',
    [APPEARANCE_STORAGE_KEYS.fontSize]: 'xl',
  });
  assert.deepEqual(loadAppearanceFromStorage(storage), saved);

  const corrupted = createMemoryStorage({
    [APPEARANCE_STORAGE_KEYS.theme]: 'matrix',
    [APPEARANCE_STORAGE_KEYS.fontUi]: 'comic-sans',
    [APPEARANCE_STORAGE_KEYS.fontMono]: 'fira-code',
    [APPEARANCE_STORAGE_KEYS.fontSize]: '999',
  });
  assert.deepEqual(loadAppearanceFromStorage(corrupted), {
    ...DEFAULT_APPEARANCE,
    fontMono: 'fira-code',
  });

  const brokenStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  };
  assert.deepEqual(loadAppearanceFromStorage(brokenStorage), DEFAULT_APPEARANCE);
  assert.deepEqual(saveAppearanceToStorage({ theme: 'dark' }, brokenStorage), {
    ...DEFAULT_APPEARANCE,
    theme: 'dark',
  });
});

test('applyAppearanceToDocument aplica atributos, tamanho base, stacks e colorScheme', () => {
  const doc = createFakeDocument();
  const winLight = {
    matchMedia: (query) => ({
      matches: query === '(prefers-color-scheme: light)',
    }),
  };

  assert.equal(getSystemPrefersLight(winLight), true);

  const result = applyAppearanceToDocument(
    { theme: 'system', fontUi: 'ibm-plex', fontMono: 'fira-code', fontSize: 'lg' },
    doc,
    winLight
  );

  assert.equal(result.effectiveTheme, 'light');
  assert.equal(doc.documentElement.dataset.theme, 'light');
  assert.equal(doc.documentElement.dataset.themePreference, 'system');
  assert.equal(doc.documentElement.dataset.fontSize, 'lg');
  assert.equal(doc.documentElement.style.fontSize, getFontSizeSpec('lg').rootPx);
  assert.equal(doc.documentElement.style.getPropertyValue('--app-font-sans'), getFontStackUi('ibm-plex'));
  assert.equal(doc.documentElement.style.getPropertyValue('--app-font-mono'), getFontStackMono('fira-code'));
  assert.equal(doc.documentElement.style.colorScheme, 'light');
  assert.equal(doc.querySelector('meta[name="theme-color"]').getAttribute('content'), '#ffffff');

  const darkResult = applyAppearanceToDocument(
    { theme: 'high-contrast', fontUi: 'inter', fontMono: 'jetbrains-mono', fontSize: 'sm' },
    doc,
    winLight
  );
  assert.equal(darkResult.effectiveTheme, 'high-contrast');
  assert.equal(doc.documentElement.dataset.theme, 'high-contrast');
  assert.equal(doc.documentElement.dataset.themePreference, 'high-contrast');
  assert.equal(doc.documentElement.style.fontSize, '14.5px');
  assert.equal(doc.documentElement.style.colorScheme, 'dark');
  assert.equal(doc.querySelector('meta[name="theme-color"]').getAttribute('content'), '#0a0a0a');
});

test('subscribeToSystemTheme escuta mudancas de matchMedia e remove listener ao cancelar', () => {
  const listeners = new Set();
  const win = {
    matchMedia: () => ({
      matches: false,
      addEventListener: (_evt, cb) => listeners.add(cb),
      removeEventListener: (_evt, cb) => listeners.delete(cb),
    }),
  };

  const events = [];
  const unsubscribe = subscribeToSystemTheme((prefersLight) => {
    events.push(prefersLight);
  }, win);

  assert.equal(listeners.size, 1);
  for (const cb of listeners) cb({ matches: true });
  for (const cb of listeners) cb({ matches: false });
  assert.deepEqual(events, [true, false]);

  unsubscribe();
  assert.equal(listeners.size, 0);
});
