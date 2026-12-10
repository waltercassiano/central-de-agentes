import React from 'react';
import {
  MIN_PASSPHRASE_LENGTH,
  RECOMMENDED_PASSPHRASE_LENGTH,
} from '../services/passphrasePolicy';

const SCORE_STYLES = {
  0: {
    bar: 'bg-red-500',
    badge: 'bg-red-950/70 text-red-200 border-red-700/60',
    activeSegments: 1,
  },
  1: {
    bar: 'bg-amber-500',
    badge: 'bg-amber-950/70 text-amber-200 border-amber-700/60',
    activeSegments: 1,
  },
  2: {
    bar: 'bg-yellow-400',
    badge: 'bg-yellow-950/60 text-yellow-200 border-yellow-700/60',
    activeSegments: 2,
  },
  3: {
    bar: 'bg-emerald-500',
    badge: 'bg-emerald-950/70 text-emerald-200 border-emerald-700/60',
    activeSegments: 3,
  },
  4: {
    bar: 'bg-cyan-400',
    badge: 'bg-cyan-950/70 text-cyan-200 border-cyan-600/60',
    activeSegments: 4,
  },
};

export default function PassphraseStrengthMeter({ assessment, passphrase = '' }) {
  if (!assessment) return null;

  const hasTyped = passphrase.length > 0;
  const style = SCORE_STYLES[assessment.score] || SCORE_STYLES[0];
  const activeSegments = hasTyped ? style.activeSegments : 0;

  const hasMinLength = assessment.length >= MIN_PASSPHRASE_LENGTH;
  const hasRecommendedLength =
    assessment.length >= RECOMMENDED_PASSPHRASE_LENGTH || assessment.wordCount >= 4;
  const hasNoBlockedPattern =
    hasTyped &&
    !assessment.errors.some(
      (err) =>
        err.includes('comum') ||
        err.includes('repetitivos') ||
        err.includes('sequências') ||
        err.includes('poucos caracteres') ||
        err.includes('seu nome')
    );

  return (
    <div className="p-2.5 rounded-xl bg-surface-sunken border border-slate-800/90 space-y-2 text-[0.725rem]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
          <span>Força:</span>
          {hasTyped ? (
            <span className={`px-1.5 py-0.5 rounded border text-[0.6875rem] font-bold ${style.badge}`}>
              {assessment.label}
            </span>
          ) : (
            <span className="text-[0.6875rem] text-slate-500">Aguardando senha...</span>
          )}
        </div>
        <span className="text-[0.6875rem] text-slate-400 font-mono">
          {assessment.length} {assessment.length === 1 ? 'caractere' : 'caracteres'}
          {assessment.wordCount >= 2 ? ` • ${assessment.wordCount} palavras` : ''}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors ${
              idx < activeSegments ? style.bar : 'bg-slate-800'
            }`}
          />
        ))}
      </div>

      <ul className="space-y-0.5 text-[0.6875rem] text-slate-400">
        <li className={hasMinLength ? 'text-emerald-300' : 'text-slate-400'}>
          {hasMinLength ? '✓' : '•'} Mínimo de {MIN_PASSPHRASE_LENGTH} caracteres (recomendado{' '}
          {RECOMMENDED_PASSPHRASE_LENGTH}+)
        </li>
        <li className={hasRecommendedLength ? 'text-emerald-300' : 'text-slate-400'}>
          {hasRecommendedLength ? '✓' : '•'} Espaços e símbolos permitidos (ideal: 4–5 palavras
          aleatórias)
        </li>
        <li className={hasNoBlockedPattern ? 'text-emerald-300' : 'text-slate-400'}>
          {hasNoBlockedPattern ? '✓' : '•'} Sem senhas comuns, repetições ou sequências óbvias
        </li>
      </ul>

      {hasTyped && !assessment.valid && assessment.errors.length > 0 && (
        <div className="p-2 rounded-lg bg-red-950/50 border border-red-800/60 text-red-200 text-[0.6875rem] space-y-0.5">
          {assessment.errors.map((err, i) => (
            <div key={i}>• {err}</div>
          ))}
        </div>
      )}

      {hasTyped && assessment.valid && assessment.warnings.length > 0 && (
        <div className="p-2 rounded-lg bg-amber-950/40 border border-amber-700/50 text-amber-200 text-[0.6875rem] space-y-0.5">
          {assessment.warnings.map((warn, i) => (
            <div key={i}>💡 {warn}</div>
          ))}
        </div>
      )}
    </div>
  );
}
