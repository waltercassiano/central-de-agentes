import React from 'react';
import { formatVoiceDuration } from '../services/voiceService';

const WAVE_BARS = [
  { heightClass: 'h-2.5', delay: '0ms' },
  { heightClass: 'h-4', delay: '120ms' },
  { heightClass: 'h-5', delay: '240ms' },
  { heightClass: 'h-3.5', delay: '80ms' },
  { heightClass: 'h-5', delay: '200ms' },
  { heightClass: 'h-3.5', delay: '320ms' },
  { heightClass: 'h-2.5', delay: '150ms' },
];

/**
 * Live recording HUD (sound wave, timer, transcript preview, cancel/confirm controls)
 * and dismissible feedback banner rendered directly above the chat composer.
 */
export function VoiceRecorderHud({
  mode = 'idle',
  isListening = false,
  elapsedSeconds = 0,
  draft = { finalText: '', interimText: '' },
  isCancelZone = false,
  feedback = null,
  onConfirm,
  onCancel,
  onDismissFeedback,
}) {
  if (mode !== 'idle') {
    const isFinalizing = mode === 'finalizing';
    const hasDraft = Boolean(draft?.finalText || draft?.interimText);

    const containerTone = isCancelZone
      ? 'bg-red-950/65 border-red-500/60 text-red-100'
      : isFinalizing
      ? 'bg-purple-950/55 border-purple-500/50 text-purple-100'
      : 'bg-surface-elevated border-red-500/45 text-slate-100';

    const dotClass = isCancelZone
      ? 'bg-red-400'
      : isFinalizing
      ? 'bg-purple-400 animate-pulse'
      : isListening
      ? 'bg-red-500 animate-pulse'
      : 'bg-amber-400 animate-pulse';

    return (
      <div
        role="status"
        aria-live="polite"
        className={`border-t px-3 py-2 flex items-center justify-between gap-2.5 transition-colors ${containerTone}`}
      >
        <div className="flex items-center gap-2 shrink-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`} />

          <div className="flex items-center gap-[2.5px] h-5" aria-hidden="true">
            {WAVE_BARS.map((bar, idx) => (
              <span
                key={idx}
                style={{
                  animationDelay: bar.delay,
                  animationPlayState: isFinalizing ? 'paused' : 'running',
                }}
                className={`voice-wave-bar w-[2.5px] rounded-full transition-colors ${bar.heightClass} ${
                  isCancelZone
                    ? 'bg-red-400'
                    : isFinalizing
                    ? 'bg-purple-400/50'
                    : 'bg-emerald-400'
                }`}
              />
            ))}
          </div>

          <span className="font-mono text-xs tabular-nums text-slate-200">
            {formatVoiceDuration(elapsedSeconds)}
          </span>
        </div>

        <div className="flex-1 min-w-0 text-xs">
          {isCancelZone ? (
            <p className="font-semibold text-red-200 truncate">
              ← Solte agora para cancelar
            </p>
          ) : isFinalizing ? (
            <p className="text-purple-200 truncate">Inserindo no prompt...</p>
          ) : hasDraft ? (
            <p className="line-clamp-2 leading-snug break-words">
              {draft.finalText && <span className="text-slate-100">{draft.finalText}</span>}
              {draft.finalText && draft.interimText ? ' ' : ''}
              {draft.interimText && (
                <span className="italic text-slate-400">{draft.interimText}</span>
              )}
            </p>
          ) : (
            <p className="text-slate-400 truncate">
              {mode === 'hold'
                ? 'Fale agora · solte para inserir · arraste ← para cancelar'
                : 'Modo livre ativo · fale normalmente'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mode === 'hold' && (
            <span
              className={`px-2 py-0.5 rounded-md text-[0.6875rem] font-medium border whitespace-nowrap ${
                isCancelZone
                  ? 'bg-red-900/60 border-red-400/60 text-red-100'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300'
              }`}
            >
              {isCancelZone ? '✕ Cancelar' : 'Solte p/ inserir'}
            </span>
          )}

          {mode === 'locked' && (
            <>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Cancelar gravação de voz"
                className="px-2 py-1 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-red-950/60 hover:border-red-500/60 text-slate-300 hover:text-red-200 text-xs font-medium min-h-[32px] transition-colors"
              >
                ✕
              </button>
              <button
                type="button"
                onClick={onConfirm}
                aria-label="Inserir fala no prompt"
                className="px-2.5 py-1 rounded-lg border border-emerald-500/60 bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-200 text-xs font-semibold min-h-[32px] whitespace-nowrap transition-colors"
              >
                ✓ Inserir
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!feedback) return null;

  const isError = feedback.type === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`px-3 py-1.5 border-t text-[0.725rem] flex items-center justify-between gap-2 ${
        isError
          ? 'bg-amber-950/70 border-amber-700/60 text-amber-200'
          : 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
      }`}
    >
      <span className="leading-snug">
        {isError ? `⚠️ ${feedback.message}` : `🎙️ ${feedback.message}`}
      </span>
      <button
        type="button"
        onClick={onDismissFeedback}
        aria-label="Fechar aviso do microfone"
        className={`px-1.5 py-0.5 rounded hover:bg-black/20 shrink-0 ${
          isError ? 'text-amber-300' : 'text-emerald-300'
        }`}
      >
        ✕
      </button>
    </div>
  );
}

/**
 * Push-to-talk and quick-tap hands-free microphone trigger button with ripple halo.
 */
export function VoiceMicButton({
  mode = 'idle',
  isListening = false,
  isCancelZone = false,
  disabled = false,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onKeyDown,
}) {
  const isActive = mode === 'hold' || mode === 'locked';
  const isFinalizing = mode === 'finalizing';

  const buttonClasses = isCancelZone
    ? 'bg-red-700/40 border-red-400 text-red-100 scale-95'
    : isActive
    ? 'bg-red-600/25 border-red-500 text-red-200 scale-105 shadow-lg shadow-red-900/30'
    : isFinalizing
    ? 'bg-purple-600/25 border-purple-500/70 text-purple-200 animate-pulse'
    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-slate-100 hover:border-purple-500/60';

  const title = isCancelZone
    ? 'Solte para cancelar gravação'
    : mode === 'hold'
    ? 'Solte para inserir no prompt ou arraste para a esquerda para cancelar'
    : mode === 'locked'
    ? 'Toque para finalizar e inserir no prompt'
    : isFinalizing
    ? 'Finalizando transcrição...'
    : 'Segure para falar e solte para inserir (ou toque rápido para modo livre)';

  const ariaLabel = isActive
    ? 'Parar gravação e inserir no prompt'
    : 'Ditar mensagem por voz (segure para falar ou toque para modo livre)';

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      style={{ WebkitTouchCallout: 'none' }}
      aria-pressed={isActive || isListening}
      aria-label={ariaLabel}
      title={title}
      className={`touch-none select-none relative flex items-center justify-center rounded-xl border transition-all min-h-[38px] sm:min-h-[42px] min-w-[40px] sm:min-w-[44px] px-2.5 disabled:opacity-50 ${buttonClasses}`}
    >
      {isActive && !isCancelZone && (
        <span
          aria-hidden="true"
          className="voice-mic-ripple pointer-events-none absolute inset-0 rounded-xl border-2 border-red-400/70"
        />
      )}

      {isCancelZone ? (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      ) : (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      )}
    </button>
  );
}
