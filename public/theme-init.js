(function () {
  var UI_STACKS = {
    inter: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    'plus-jakarta': "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    'ibm-plex': "'IBM Plex Sans', 'Inter', system-ui, sans-serif",
    system: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  };
  var MONO_STACKS = {
    'jetbrains-mono': "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    'fira-code': "'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    'ibm-plex-mono': "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    'system-mono': "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace",
  };
  var FONT_SIZES = {
    sm: '14.5px',
    md: '16px',
    lg: '18px',
    xl: '20px',
  };
  var VALID_THEMES = {
    midnight: true,
    dark: true,
    light: true,
    nord: true,
    'high-contrast': true,
    system: true,
  };
  var THEME_COLORS = {
    midnight: '#090d16',
    dark: '#171a21',
    light: '#ffffff',
    nord: '#2e3440',
    'high-contrast': '#0a0a0a',
  };

  try {
    var storedTheme = localStorage.getItem('cfg_theme');
    var storedFontUi = localStorage.getItem('cfg_font_ui');
    var storedFontMono = localStorage.getItem('cfg_font_mono');
    var storedFontSize = localStorage.getItem('cfg_font_size');

    var themePref = VALID_THEMES[storedTheme] ? storedTheme : 'midnight';
    var prefersLight =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: light)').matches;
    var effectiveTheme =
      themePref === 'system' ? (prefersLight ? 'light' : 'midnight') : themePref;

    var fontUi = UI_STACKS[storedFontUi] ? storedFontUi : 'inter';
    var fontMono = MONO_STACKS[storedFontMono] ? storedFontMono : 'jetbrains-mono';
    var fontSize = FONT_SIZES[storedFontSize] ? storedFontSize : 'md';

    var root = document.documentElement;
    root.dataset.theme = effectiveTheme;
    root.dataset.themePreference = themePref;
    root.dataset.fontSize = fontSize;
    root.style.fontSize = FONT_SIZES[fontSize];
    root.style.setProperty('--app-font-sans', UI_STACKS[fontUi]);
    root.style.setProperty('--app-font-mono', MONO_STACKS[fontMono]);
    root.style.colorScheme = effectiveTheme === 'light' ? 'light' : 'dark';
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && THEME_COLORS[effectiveTheme]) {
      metaTheme.setAttribute('content', THEME_COLORS[effectiveTheme]);
    }
  } catch (e) {
    // Fallback gracefully when storage is inaccessible
  }
})();
