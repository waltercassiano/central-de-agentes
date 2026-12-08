import React, { useState, useEffect } from 'react';

export default function VaultUnlockModal({
  isOpen,
  mode = 'login',
  adminName = '',
  onUnlock,
  onSetupVault,
  onContinueWithoutSecrets,
  onResetVault,
}) {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const isSetup = mode === 'setup';

  useEffect(() => {
    if (isOpen) {
      setPassphrase('');
      setConfirmPassphrase('');
      setError('');
      setSubmitting(false);
      setConfirmReset(false);
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isSetup) {
      if (passphrase.trim().length < 4) {
        setError('A senha deve ter pelo menos 4 caracteres.');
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
        setError(err?.message || 'Não foi possível criar a senha.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!passphrase.trim()) {
      setError('Digite sua senha de acesso.');
      return;
    }
    setSubmitting(true);
    try {
      await onUnlock?.(passphrase);
    } catch (err) {
      setError(err?.message || 'Senha incorreta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#04060c] flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at 30% 25%, rgba(147, 51, 234, 0.18), transparent 45%), radial-gradient(circle at 75% 75%, rgba(6, 182, 212, 0.14), transparent 45%)',
        }}
      />

      <div className="relative bg-[#090d16]/95 border border-purple-500/35 rounded-2xl w-full max-w-sm p-6 shadow-[0_25px_80px_rgba(0,0,0,0.85)] space-y-5 text-xs">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 via-fuchsia-600 to-cyan-500 flex items-center justify-center text-white font-black text-lg shadow-lg shadow-purple-700/30">
            AI
          </div>
          <div>
            <h1 className="font-bold text-base text-slate-100 tracking-tight">
              Central de Agentes
            </h1>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isSetup ? (
                'Primeiro acesso • crie uma senha para proteger o aplicativo'
              ) : adminName ? (
                <>
                  Olá, <span className="text-purple-300 font-semibold">{adminName}</span> • faça login
                  para liberar suas chaves
                </>
              ) : (
                'Acesso Local Seguro'
              )}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-slate-400 mb-1.5 font-semibold">
              {isSetup ? 'Criar senha de acesso (mín. 4 caracteres):' : 'Senha de acesso:'}
            </label>
            <input
              type="password"
              autoFocus
              disabled={submitting}
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder={isSetup ? 'Mínimo 4 caracteres...' : 'Digite sua senha para entrar...'}
              className="w-full bg-[#05080e] border border-slate-800 focus:border-purple-500 p-2.5 rounded-xl text-emerald-300 placeholder-slate-600 focus:outline-none transition-colors"
            />
          </div>

          {isSetup && (
            <div>
              <label className="block text-slate-400 mb-1.5 font-semibold">
                Confirmar senha:
              </label>
              <input
                type="password"
                disabled={submitting}
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Repita a senha criada..."
                className="w-full bg-[#05080e] border border-slate-800 focus:border-purple-500 p-2.5 rounded-xl text-emerald-300 placeholder-slate-600 focus:outline-none transition-colors"
              />
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-700/60 text-red-200 text-[11px]">
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold transition-colors shadow-lg shadow-purple-900/30"
          >
            {isSetup
              ? submitting
                ? '⏳ Criando acesso...'
                : '🔐 Criar Senha e Entrar'
              : submitting
              ? '⏳ Entrando...'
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
                className="w-full py-1.5 rounded-lg text-slate-500 hover:text-red-300 text-[11px] transition-colors"
              >
                Esqueci minha senha (resetar acesso)
              </button>
            ) : (
              <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-800/60 space-y-2">
                <p className="text-[11px] text-red-200 leading-snug">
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
