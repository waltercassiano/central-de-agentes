import React from 'react';
import {
  THEMES,
  UI_FONTS,
  MONO_FONTS,
  FONT_SIZES,
  DEFAULT_APPEARANCE,
  getFontStackUi,
  getFontStackMono,
  getSystemPrefersLight,
  resolveEffectiveTheme,
} from '../services/appearanceService';

export default function AppearanceControls({
  appearance = DEFAULT_APPEARANCE,
  onChange,
  onReset,
  compact = false,
}) {
  const prefersLight = getSystemPrefersLight();
  const effectiveTheme = resolveEffectiveTheme(appearance.theme, prefersLight);
  const effectiveThemeObj = THEMES.find((t) => t.id === effectiveTheme);
  const uiStack = getFontStackUi(appearance.fontUi);
  const monoStack = getFontStackMono(appearance.fontMono);

  const handleFieldChange = (field, value) => {
    onChange?.({ [field]: value });
  };

  return (
    <div className="space-y-3 text-xs">
      {/* TEMAS */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-300">Tema Visual</span>
          {appearance.theme === 'system' && effectiveThemeObj && (
            <span className="text-[0.6875rem] text-cyan-300 font-medium">
              Segue SO: {effectiveThemeObj.shortLabel}
            </span>
          )}
        </div>

        <div className={`grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {THEMES.map((theme) => {
            const isSelected = appearance.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={isSelected}
                title={theme.description}
                onClick={() => handleFieldChange('theme', theme.id)}
                className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all ${
                  isSelected
                    ? 'bg-purple-950/60 border-purple-500 text-slate-100 shadow-sm'
                    : 'bg-surface-elevated border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex items-center gap-0.5 shrink-0 p-1 rounded border border-slate-700/70"
                  style={{ backgroundColor: theme.preview.canvas }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: theme.preview.panel }}
                  />
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: theme.preview.accent }}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-[0.725rem] truncate">
                    {theme.icon} {compact ? theme.shortLabel : theme.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAMANHO DA FONTE */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-300">Tamanho da Fonte</span>
          <span className="text-[0.6875rem] text-slate-400 font-mono">
            {FONT_SIZES.find((s) => s.id === appearance.fontSize)?.label || 'Padrão'} (
            {FONT_SIZES.find((s) => s.id === appearance.fontSize)?.percent || '100%'})
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5 bg-surface-sunken p-1 rounded-lg border border-slate-800">
          {FONT_SIZES.map((size) => {
            const isSelected = appearance.fontSize === size.id;
            return (
              <button
                key={size.id}
                type="button"
                aria-pressed={isSelected}
                title={`${size.label} (${size.percent})`}
                onClick={() => handleFieldChange('fontSize', size.id)}
                className={`py-1.5 px-2 rounded-md text-center transition-all ${
                  isSelected
                    ? 'bg-purple-600 text-white font-bold shadow'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-surface-elevated font-medium'
                }`}
              >
                <span className="block text-xs leading-none">{size.shortLabel}</span>
                <span className="block text-[0.625rem] opacity-80 mt-0.5">{size.percent}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TIPOGRAFIA */}
      <div className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <div>
          <label className="block font-semibold text-slate-300 mb-1">
            Fonte da Interface (UI)
          </label>
          <select
            value={appearance.fontUi}
            onChange={(e) => handleFieldChange('fontUi', e.target.value)}
            style={{ fontFamily: uiStack }}
            className="w-full bg-surface-sunken border border-slate-800 focus:border-purple-500 p-2 rounded-lg text-slate-100 text-xs focus:outline-none"
          >
            {UI_FONTS.map((font) => (
              <option key={font.id} value={font.id}>
                {font.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold text-slate-300 mb-1">
            Fonte Monospace (Código/Logs)
          </label>
          <select
            value={appearance.fontMono}
            onChange={(e) => handleFieldChange('fontMono', e.target.value)}
            style={{ fontFamily: monoStack }}
            className="w-full bg-surface-sunken border border-slate-800 focus:border-purple-500 p-2 rounded-lg text-slate-100 text-xs focus:outline-none"
          >
            {MONO_FONTS.map((font) => (
              <option key={font.id} value={font.id}>
                {font.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* PRÉVIA AO VIVO + RESET */}
      <div className="p-2.5 rounded-xl bg-surface-sunken border border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[0.6875rem] font-semibold text-slate-400">
            Prévia tipográfica
          </span>
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="text-[0.6875rem] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            >
              ↺ Restaurar padrão
            </button>
          )}
        </div>
        <div style={{ fontFamily: uiStack }} className="text-xs text-slate-200 leading-relaxed">
          <strong className="text-slate-100">Atenção à leitura:</strong> configuração rápida de
          ações, revisão de prompts e execução segura.
        </div>
        <div
          style={{ fontFamily: monoStack }}
          className="text-[0.725rem] text-emerald-300 bg-surface-panel border border-slate-800 rounded px-2 py-1 overflow-x-auto"
        >
          const status = &#123; tema: &quot;{effectiveTheme}&quot;, fonte: &quot;{appearance.fontSize}&quot; &#125;;
        </div>
      </div>
    </div>
  );
}
