import React, { useState, useEffect, useMemo } from 'react';
import {
  evaluatePassphrase,
  generateStrongPassphrase,
  MIN_PASSPHRASE_LENGTH,
} from '../services/passphrasePolicy';
import { copyTextToClipboard } from '../utils/clipboard';
import PassphraseStrengthMeter from './PassphraseStrengthMeter';
import AppearancePopover from './AppearancePopover';

const BACKOFF_SECONDS = [2, 4, 8, 15];

export default function VaultUnlockModal({
  isOpen,
  mode = 'login',
  adminName = '',
  appearance,
  onAppearanceChange,
  onResetAppearance,
  onUnlock,
  onSetupVault,
  onContinueWithoutSecrets,
  onResetVault,
}) {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [generatedNotice, setGeneratedNotice] = useState(false);
  const [copiedGenerated, setCopiedGenerated] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  const isSetup = mode === 'setup';

  useEffect(() => {
    if (isOpen) {
      setPassphrase('');
      setConfirmPassphrase('');
      setShowPassword(false);
      setGeneratedNotice(false);
      setCopiedGenerated(false);
      setError('');
      setSubmitting(false);
      setConfirmReset(false);
      setFailedAttempts(0);
      setLockoutSeconds(0);
    }
  }, [isOpen, mode]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return undefined;
    const timer = setTimeout(() => {
      setLockoutSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [lockoutSeconds]);

  const setupAssessment = useMemo(() => {
    if (!isSetup) return null;
    return evaluatePassphrase(passphrase, {
      contextTerms: adminName ? [adminName] : [],
    });
  }, [isSetup, passphrase, adminName]);

  if (!isOpen) return null;

  const handleGeneratePassphrase = () => {
    const generated = generateStrongPassphrase(5);
    setPassphrase(generated);
    setConfirmPassphrase(generated);
    setShowPassword(true);
    setGeneratedNotice(true);
    setCopiedGenerated(false);
    setError('');
  };

  const handleCopyPassphrase = async () => {
    if (!passphrase) return;
    const ok = await copyTextToClipboard(passphrase);
    if (ok) {
      setCopiedGenerated(true);
      setTimeout(() => setCopiedGenerated(false), 1800);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isSetup) {
      const assessment = evaluatePassphrase(passphrase, {
        contextTerms: adminName ? [adminName] : [],
      });
      if (!assessment.valid) {
        setError(
          assessment.errors[0] ||
            `A senha mestra deve ter pelo menos ${MIN_PASSPHRASE_LENGTH} caracteres.`
        );
        return;
      }
      if (passphrase !== confirmPassphrase) {
        setError('As senhas informadas não conferem.');
        return;
      }
      setSubmitting(true);
      try {
        await onSetupVault?.(passphrase);
      } catch (err) {
        setError(err?.message || 'Não foi possível criar a senha mestra.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (lockoutSeconds > 0) return;

    if (!passphrase) {
      setError('Digite sua senha de acesso.');
      return;
    }

    setSubmitting(true);
    try {
      await onUnlock?.(passphrase);
      setFailedAttempts(0);
      setLockoutSeconds(0);
    } catch (err) {
      const nextFailures = failedAttempts + 1;
      setFailedAttempts(nextFailures);
      // Client-side UI backoff is only gentle UX friction; real offline brute-force defense relies on passphrase entropy + PBKDF2-SHA256.
      if (nextFailures >= 3) {
        const idx = Math.min(nextFailures - 3, BACKOFF_SECONDS.length - 1);
        setLockoutSeconds(BACKOFF_SECONDS[idx]);
      }
      setError(err?.message || 'Senha incorreta.');
    } finally {
      setSubmitting(false);
    }
  };

  const isUnlockDisabled = submitting || (!isSetup && lockoutSeconds > 0);

  return (
    <div className="fixed inset-0 bg-surface-canvas flex items-center justify-center p-2.5 sm:p-4 z-50 overflow-y-auto">
      <div
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at 30% 25%, rgba(147, 51, 234, 0.18), transparent 45%), radial-gradient(circle at 75% 75%, rgba(6, 182, 212, 0.14), transparent 45%)',
        }}
      />

      <div className="relative bg-surface-panel/95 border border-purple-500/35 rounded-xl sm:rounded-2xl w-full max-w-md p-4 pt-12 sm:p-6 shadow-[0_25px_80px_rgba(0,0,0,0.85)] space-y-4 text-xs my-auto">
        {appearance && (
          <div className="absolute top-3 right-3">
            <AppearancePopover
              appearance={appearance}
              onChange={onAppearanceChange}
              onReset={onResetAppearance}
              buttonLabel=""
            />
          </div>
        )}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 via-fuchsia-600 to-cyan-500 flex items-center justify-center text-white font-black text-lg shadow-lg shadow-purple-700/30">
            AI
          </div>
          <div>
            <h1 className="font-bold text-base text-slate-100 tracking-tight">
              Central de Agentes
            </h1>
            <p className="text-[0.725rem] text-slate-400 mt-0.5">
              {isSetup ? (
                'Primeiro acesso • proteja suas chaves com uma senha mestra forte'
              ) : adminName ? (
                <>
                  Olá, <span className="text-purple-300 font-semibold">{adminName}</span> • faça login
                  para liberar suas chaves
                </>
              ) : (
                'Acesso Protegido'
              )}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
              <label className="text-slate-400 font-semibold">
                {isSetup
                  ? `Criar senha mestra (mín. ${MIN_PASSPHRASE_LENGTH} caracteres):`
                  : 'Senha mestra:'}
              </label>
              {isSetup && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGeneratePassphrase}
                  className="px-2 py-0.5 rounded-md bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-600/50 text-cyan-200 text-[0.6875rem] font-semibold transition-colors"
                >
                  🎲 Gerar frase-senha
                </button>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                autoFocus
                disabled={submitting}
                value={passphrase}
                onChange={(e) => {
                  setPassphrase(e.target.value);
                  setGeneratedNotice(false);
                }}
                placeholder={
                  isSetup
                    ? 'Ex.: nuvem barco trilha farol pedra'
                    : 'Digite sua senha mestra para entrar...'
                }
                className="w-full bg-surface-sunken border border-slate-800 focus:border-purple-500 p-2.5 pr-16 rounded-xl text-emerald-300 placeholder-slate-600 focus:outline-none transition-colors"
              />
              <div className="absolute right-2 flex items-center gap-1">
                {isSetup && passphrase && (
                  <button
                    type="button"
                    onClick={handleCopyPassphrase}
                    title="Copiar senha"
                    className="px-1.5 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[0.6875rem]"
                  >
                    {copiedGenerated ? '✓' : '📋'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="px-1.5 py-1 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[0.725rem]"
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
            </div>
          </div>

          {isSetup && generatedNotice && (
            <div className="p-2 rounded-xl bg-cyan-950/40 border border-cyan-700/50 text-cyan-200 text-[0.6875rem] flex items-center justify-between gap-2">
              <span>
                Anote ou guarde esta frase-senha em um local seguro. Não há recuperação sem resetar o
                cofre.
              </span>
              <button
                type="button"
                onClick={handleCopyPassphrase}
                className="px-2 py-1 rounded bg-cyan-800/80 hover:bg-cyan-700 text-white font-semibold shrink-0"
              >
                {copiedGenerated ? 'Copiada!' : '📋 Copiar'}
              </button>
            </div>
          )}

          {isSetup && (
            <>
              <div>
                <label className="block text-slate-400 mb-1.5 font-semibold">
                  Confirmar senha mestra:
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  disabled={submitting}
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  placeholder="Repita a senha criada..."
                  className="w-full bg-surface-sunken border border-slate-800 focus:border-purple-500 p-2.5 rounded-xl text-emerald-300 placeholder-slate-600 focus:outline-none transition-colors"
                />
              </div>

              <PassphraseStrengthMeter assessment={setupAssessment} passphrase={passphrase} />
            </>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-[0.725rem]">
              ⚠️ {error}
              {!isSetup && lockoutSeconds > 0 && (
                <div className="mt-1 text-[0.6875rem] text-amber-300">
                  Aguarde {lockoutSeconds}s antes de tentar novamente.
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isUnlockDisabled}
            className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold transition-colors shadow-lg shadow-purple-900/30"
          >
            {isSetup
              ? submitting
                ? '⏳ Criando cofre...'
                : '🔐 Criar Senha Mestra e Entrar'
              : submitting
              ? '⏳ Desbloqueando...'
              : lockoutSeconds > 0
              ? `⏳ Aguarde ${lockoutSeconds}s...`
              : '🔑 Entrar'}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-800/80 space-y-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onContinueWithoutSecrets}
            className="w-full py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-300 font-medium transition-colors"
          >
            {isSetup ? 'Continuar em Modo Demo (sem senha)' : 'Entrar em Modo Demo (sem chaves)'}
          </button>

          {!isSetup &&
            (!confirmReset ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmReset(true)}
                className="w-full py-1.5 rounded-lg text-slate-500 hover:text-red-300 text-[0.725rem] transition-colors"
              >
                Esqueci minha senha (resetar acesso)
              </button>
            ) : (
              <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-800/60 space-y-2">
                <p className="text-[0.725rem] text-red-200 leading-snug">
                  Isso apagará permanentemente a API Key e o GitHub Token salvos e voltará para o
                  primeiro acesso. Deseja continuar?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => onResetVault?.()}
                    className="flex-1 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white font-bold"
                  >
                    Confirmar Reset
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
