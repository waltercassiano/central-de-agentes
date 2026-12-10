import React, { useState, useEffect, useRef } from 'react';
import { THEMES, DEFAULT_APPEARANCE } from '../services/appearanceService';
import AppearanceControls from './AppearanceControls';

export default function AppearancePopover({
  appearance = DEFAULT_APPEARANCE,
  onChange,
  onReset,
  buttonLabel = 'Aparência',
  align = 'right',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const activeTheme = THEMES.find((t) => t.id === appearance.theme) || THEMES[0];

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((prev) => !prev)}
        title="Tema, tamanho e família da fonte"
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
          isOpen
            ? 'bg-purple-950/70 border-purple-500 text-purple-200'
            : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700/60 text-slate-300'
        }`}
      >
        <span aria-hidden="true">{activeTheme.icon}</span>
        <span className="font-mono text-[0.6875rem] font-bold text-purple-300">Aa</span>
        {buttonLabel && <span className="hidden xl:inline">{buttonLabel}</span>}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Aparência, temas e tipografia"
          className={`fixed inset-x-3 top-12 sm:inset-x-auto sm:top-full sm:mt-2 sm:absolute z-50 sm:w-80 bg-surface-panel border border-purple-500/40 rounded-2xl p-3.5 shadow-2xl max-h-[calc(100dvh-4.5rem)] sm:max-h-[82vh] overflow-y-auto custom-scrollbar ${
            align === 'left' ? 'sm:left-0' : 'sm:right-0'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
            <span className="font-bold text-xs text-purple-300">🎨 Temas &amp; Tipografia</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fechar painel de aparência"
              className="text-slate-400 hover:text-slate-200 text-xs px-1"
            >
              ✕
            </button>
          </div>

          <AppearanceControls
            appearance={appearance}
            onChange={onChange}
            onReset={onReset}
            compact
          />
        </div>
      )}
    </div>
  );
}
