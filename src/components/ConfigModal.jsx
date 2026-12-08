import React, { useState, useEffect } from 'react';
import { DEFAULT_PROMPT_NORMAL, DEFAULT_PROMPT_AUDIO, DEFAULT_GUARDRAILS } from '../config/defaults';

const GUARDRAIL_PRESETS = [
  {
    label: '+ Evitar Política/Religião',
    rule: '- Evitar posicionamentos partidários, proselitismo religioso ou polarização ideológica gratuita.',
  },
  {
    label: '+ Linguagem Profissional',
    rule: '- Manter vocabulário claro, respeitoso e profissional adequado a ambientes corporativos e comunidades abertas.',
  },
  {
    label: '+ Proteção de Dados',
    rule: '- Nunca solicitar, repetir ou expor senhas, CPF, chaves privadas ou dados confidenciais de clientes.',
  },
];

export default function ConfigModal({
  isOpen,
  tempConfig,
  setTempConfig,
  secretsMode = 'plain',
  isVaultLocked = false,
  hasVault = false,
  onOpenUnlockModal,
  onLockVault,
  onSave,
  onClose,
}) {
  const [selectedMode, setSelectedMode] = useState(secretsMode);
  const [vaultPassword, setVaultPassword] = useState('');
  const [vaultPasswordConfirm, setVaultPasswordConfirm] = useState('');
  const [changePassword, setChangePassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vaultError, setVaultError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedMode(secretsMode || 'plain');
      setVaultPassword('');
      setVaultPasswordConfirm('');
      setChangePassword(false);
      setSaving(false);
      setVaultError('');
    }
  }, [isOpen, secretsMode]);

  if (!isOpen) return null;

  const isSecretsInputLocked = Boolean(selectedMode === 'vault' && hasVault && isVaultLocked);

  const handleSaveClick = async () => {
    setVaultError('');
    if (selectedMode === 'vault') {
      if (isVaultLocked && hasVault) {
        setVaultError('Faça login antes de salvar alterações no modo Login com Senha.');
        return;
      }
      if (!hasVault || changePassword) {
        if (vaultPassword.trim().length < 4) {
          setVaultError('A senha deve ter pelo menos 4 caracteres.');
          return;
        }
        if (vaultPassword !== vaultPasswordConfirm) {
          setVaultError('A confirmação da senha não confere.');
          return;
        }
      }
    }

    setSaving(true);
    try {
      await onSave?.({
        secretsMode: selectedMode,
        vaultPassword: !hasVault || changePassword ? vaultPassword : '',
      });
    } catch (err) {
      setVaultError(err?.message || 'Não foi possível salvar as configurações.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaultPrompts = () => {
    setTempConfig({
      ...tempConfig,
      systemPromptNormal: DEFAULT_PROMPT_NORMAL,
      systemPromptAudio: DEFAULT_PROMPT_AUDIO,
      guardrailsPrompt: DEFAULT_GUARDRAILS,
    });
  };

  const appendGuardrailPreset = (rule) => {
    const current = (tempConfig.guardrailsPrompt || '').trim();
    if (current.includes(rule)) return;
    setTempConfig({
      ...tempConfig,
      enableGuardrails: true,
      guardrailsPrompt: current ? `${current}\n${rule}` : rule,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-[#090d16] border border-purple-500/40 rounded-2xl w-full max-w-lg p-4 shadow-2xl space-y-3 text-xs max-h-[90vh] overflow-y-auto custom-scrollbar">
        <h2 className="font-bold text-sm text-purple-400 border-b border-slate-800 pb-2 flex items-center justify-between">
          <span>⚙️ Configurações da Central</span>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">✕</button>
        </h2>

        <div className="p-2.5 rounded-lg bg-cyan-950/30 border border-cyan-700/40 text-[11px] text-cyan-200/90 leading-snug">
          🔒 <strong>100% Local-First (BYOK):</strong> suas chaves de API, tokens, histórico e tarefas ficam salvos apenas no seu navegador (<code className="text-cyan-300">localStorage</code> e <code className="text-cyan-300">IndexedDB</code>), sem backend intermediário.
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Seu Nome / Tratamento:</label>
          <input
            type="text"
            value={tempConfig.adminName}
            onChange={(e) => setTempConfig({ ...tempConfig, adminName: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Timeout do Prompt/Requisição (segundos):</label>
          <input
            type="number"
            min="5"
            max="300"
            value={tempConfig.userTimeoutSeconds}
            onChange={(e) =>
              setTempConfig({
                ...tempConfig,
                userTimeoutSeconds: parseInt(e.target.value, 10) || 30,
              })
            }
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Tamanho da Sliding Window (Mensagens N):</label>
          <input
            type="number"
            min="2"
            max="50"
            value={tempConfig.slidingWindowSize}
            onChange={(e) =>
              setTempConfig({
                ...tempConfig,
                slidingWindowSize: parseInt(e.target.value, 10) || 10,
              })
            }
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">URL do Servidor MCP SSE:</label>
          <input
            type="text"
            value={tempConfig.mcpServerUrl}
            placeholder="http://localhost:3002"
            onChange={(e) => setTempConfig({ ...tempConfig, mcpServerUrl: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-cyan-400 focus:outline-none font-mono"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Modo de Tool Calling MCP:</label>
          <select
            value={tempConfig.toolCallMode || 'native'}
            onChange={(e) => setTempConfig({ ...tempConfig, toolCallMode: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-cyan-300 focus:outline-none"
          >
            <option value="native">Nativo (OpenAI bindTools)</option>
            <option value="xml">XML (&lt;tool_call&gt; no Prompt)</option>
          </select>
        </div>

        {/* PROTEÇÃO DAS CHAVES */}
        <div className="p-3 bg-[#05080e] border border-purple-500/30 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-bold text-purple-300">
              🔐 Proteção das Chaves (API Key &amp; GitHub Token)
            </span>
            <div className="flex items-center gap-1.5">
              {hasVault && (
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                    isVaultLocked
                      ? 'bg-amber-950/60 border-amber-600/60 text-amber-300'
                      : 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
                  }`}
                >
                  {isVaultLocked ? '🔒 Desconectado' : '✅ Logado'}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'vault', label: '🔐 Login com Senha' },
              { id: 'session', label: '💨 Somente Sessão' },
              { id: 'plain', label: '⚡ Local Direto' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedMode(opt.id);
                  setVaultError('');
                }}
                className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition-all ${
                  selectedMode === opt.id
                    ? 'bg-purple-600/80 border-purple-400 text-white shadow'
                    : 'bg-[#090d16] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {selectedMode === 'vault' && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Protege sua API Key e GitHub Token com criptografia local no navegador. Enquanto
                logado, as chaves ficam apenas na memória desta aba.
              </p>

              {isVaultLocked && hasVault ? (
                <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-700/60 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-amber-200">
                    Você está no Modo Demo (sem login). Faça login para visualizar ou editar suas
                    chaves salvas.
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenUnlockModal?.()}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold shrink-0"
                  >
                    🔑 Fazer Login
                  </button>
                </div>
              ) : (
                <>
                  {hasVault && !changePassword ? (
                    <div className="p-2 rounded-lg bg-emerald-950/30 border border-emerald-700/50 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] text-emerald-300 font-medium">
                        ✅ Login ativo — chaves cifradas no navegador e recifradas ao salvar
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setChangePassword(true);
                            setVaultPassword('');
                            setVaultPasswordConfirm('');
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[10px] font-semibold"
                        >
                          🔑 Alterar senha
                        </button>
                        <button
                          type="button"
                          onClick={() => onLockVault?.()}
                          className="px-2 py-1 rounded bg-amber-900/70 hover:bg-amber-800 text-amber-100 border border-amber-700/60 text-[10px] font-semibold"
                        >
                          🚪 Sair agora
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">
                          {hasVault ? 'Nova Senha Mestra / PIN (mín. 4):' : 'Senha Mestra / PIN (mín. 4):'}
                        </label>
                        <input
                          type="password"
                          value={vaultPassword}
                          onChange={(e) => setVaultPassword(e.target.value)}
                          placeholder="Mínimo 4 caracteres"
                          className="w-full bg-[#090d16] border border-slate-800 focus:border-purple-500 p-2 rounded-lg text-emerald-300 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">
                          Confirmar Senha:
                        </label>
                        <input
                          type="password"
                          value={vaultPasswordConfirm}
                          onChange={(e) => setVaultPasswordConfirm(e.target.value)}
                          placeholder="Repita a senha"
                          className="w-full bg-[#090d16] border border-slate-800 focus:border-purple-500 p-2 rounded-lg text-emerald-300 focus:outline-none"
                        />
                      </div>
                      {hasVault && (
                        <div className="sm:col-span-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setChangePassword(false);
                              setVaultPassword('');
                              setVaultPasswordConfirm('');
                            }}
                            className="text-[10px] text-slate-400 hover:text-slate-200 underline"
                          >
                            Manter senha atual
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {selectedMode === 'session' && (
            <p className="text-[11px] text-cyan-200/90 leading-relaxed pt-1">
              💨 As chaves ficam armazenadas apenas nesta aba (<span className="font-mono">sessionStorage</span>)
              e são removidas do <span className="font-mono">localStorage</span>. Ao fechar a aba, elas somem.
            </p>
          )}

          {selectedMode === 'plain' && (
            <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
              ⚡ As chaves ficam salvas diretamente no <span className="font-mono">localStorage</span> sem senha
              (indicado apenas para uso em máquina pessoal).
            </p>
          )}
        </div>

        <div>
          <label className="block text-slate-400 mb-1">GitHub Personal Token (opcional para repos públicos):</label>
          <input
            type="password"
            disabled={isSecretsInputLocked}
            value={isSecretsInputLocked ? '' : tempConfig.ghToken}
            placeholder={
              isSecretsInputLocked
                ? 'Faça login para visualizar ou editar'
                : 'Opcional para repositórios públicos'
            }
            onChange={(e) => setTempConfig({ ...tempConfig, ghToken: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 disabled:opacity-50 p-2 rounded-lg text-emerald-400 focus:outline-none placeholder-slate-600"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Repositório GitHub (dono/repo — vazio usa Modo Demo):</label>
          <input
            type="text"
            value={tempConfig.ghRepo}
            placeholder="usuario/repositorio (público ou privado)"
            onChange={(e) => setTempConfig({ ...tempConfig, ghRepo: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none placeholder-slate-600"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Endpoint API (Base URL OpenAI-compatível):</label>
          <input
            type="text"
            value={tempConfig.apiUrl}
            placeholder="https://api.openai.com/v1 ou http://localhost:11434/v1"
            onChange={(e) => setTempConfig({ ...tempConfig, apiUrl: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none placeholder-slate-600"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">API Key:</label>
          <input
            type="password"
            disabled={isSecretsInputLocked}
            value={isSecretsInputLocked ? '' : tempConfig.apiKey}
            placeholder={
              isSecretsInputLocked
                ? 'Faça login para visualizar ou editar'
                : 'sk-... (fica salvo apenas no seu navegador)'
            }
            onChange={(e) => setTempConfig({ ...tempConfig, apiKey: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 disabled:opacity-50 p-2 rounded-lg text-emerald-400 focus:outline-none placeholder-slate-600"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Nome do Modelo:</label>
          <input
            type="text"
            value={tempConfig.modelName}
            onChange={(e) => setTempConfig({ ...tempConfig, modelName: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Limite de Iterações do Debate (Turnos):</label>
          <input
            type="number"
            min="1"
            max="20"
            value={tempConfig.maxDebateTurns}
            onChange={(e) =>
              setTempConfig({
                ...tempConfig,
                maxDebateTurns: parseInt(e.target.value, 10) || 1,
              })
            }
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none"
          />
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 font-bold">System Prompts:</span>
            <button
              type="button"
              onClick={handleRestoreDefaultPrompts}
              className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
            >
              ↺ Restaurar Prompts Padrão
            </button>
          </div>

          <div>
            <label className="block text-slate-400 mb-1 font-bold">System Prompt (Modo Normal):</label>
            <textarea
              rows="4"
              value={tempConfig.systemPromptNormal}
              onChange={(e) => setTempConfig({ ...tempConfig, systemPromptNormal: e.target.value })}
              className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 font-mono text-[10px] resize-none focus:outline-none"
              placeholder="Use variáveis: {ADMIN_TAG}, {ADMIN_NAME}, {AVAILABLE_AGENTS}"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1 font-bold">System Prompt (Modo Áudio):</label>
            <textarea
              rows="3"
              value={tempConfig.systemPromptAudio}
              onChange={(e) => setTempConfig({ ...tempConfig, systemPromptAudio: e.target.value })}
              className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-blue-400 font-mono text-[10px] resize-none focus:outline-none"
            />
          </div>
        </div>

        {/* GUARDRAILS GLOBAIS */}
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 font-bold text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={tempConfig.enableGuardrails !== false}
                onChange={(e) =>
                  setTempConfig({ ...tempConfig, enableGuardrails: e.target.checked })
                }
                className="w-4 h-4 accent-amber-500 rounded"
              />
              <span>🛡️ Ativar Guardrails &amp; Limites Globais</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {GUARDRAIL_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => appendGuardrailPreset(preset.rule)}
                className="px-2 py-0.5 rounded bg-amber-950/50 hover:bg-amber-900/60 border border-amber-700/50 text-[10px] text-amber-200 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            rows="5"
            disabled={tempConfig.enableGuardrails === false}
            value={tempConfig.guardrailsPrompt ?? DEFAULT_GUARDRAILS}
            onChange={(e) => setTempConfig({ ...tempConfig, guardrailsPrompt: e.target.value })}
            placeholder="Liste limites obrigatórios de segurança, temas sensíveis e conduta para todos os agentes..."
            className="w-full bg-[#05080e] border border-amber-800/50 disabled:opacity-40 p-2 rounded-lg text-amber-200 font-mono text-[10px] resize-y focus:outline-none focus:border-amber-500 custom-scrollbar"
          />
          <p className="text-[10px] text-slate-500 leading-snug">
            Aplicados com prioridade máxima em todos os modos (Chat, Debate e Kanban).
          </p>
        </div>

        <div className="flex items-center justify-between p-2 bg-[#05080e] border border-slate-800 rounded-lg">
          <span>Modo Streaming (SSE)</span>
          <input
            type="checkbox"
            checked={tempConfig.streamMode}
            onChange={(e) => setTempConfig({ ...tempConfig, streamMode: e.target.checked })}
            className="w-4 h-4 accent-purple-600 rounded"
          />
        </div>

        <div className="flex items-center justify-between p-2 bg-[#05080e] border border-slate-800 rounded-lg">
          <span>🔊 Sintetizador de Voz (TTS)</span>
          <input
            type="checkbox"
            checked={tempConfig.enableAudio}
            onChange={(e) => setTempConfig({ ...tempConfig, enableAudio: e.target.checked })}
            className="w-4 h-4 accent-blue-600 rounded"
          />
        </div>

        <div className="p-2.5 bg-[#05080e] border border-slate-800 rounded-lg space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-semibold text-slate-200">
                ⚡ Permitir Execução de Atividades em Paralelo (Kanban)
              </div>
              <div className="text-[10px] text-slate-500">
                Desativado por padrão (1 tarefa por vez) — recomendado para LLMs locais/simples.
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(tempConfig.allowParallelTasks)}
              onChange={(e) =>
                setTempConfig({ ...tempConfig, allowParallelTasks: e.target.checked })
              }
              className="w-4 h-4 accent-amber-500 rounded shrink-0"
            />
          </div>

          {Boolean(tempConfig.allowParallelTasks) && (
            <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/70">
              <span className="text-[11px] text-slate-400">Máximo de tarefas simultâneas:</span>
              <select
                value={tempConfig.maxParallelTasks || 2}
                onChange={(e) =>
                  setTempConfig({
                    ...tempConfig,
                    maxParallelTasks: parseInt(e.target.value, 10) || 2,
                  })
                }
                className="bg-[#090d16] border border-slate-700 px-2 py-1 rounded text-xs text-amber-300 font-bold focus:outline-none"
              >
                {[2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} tarefas
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {vaultError && (
          <div className="p-2 rounded-lg bg-red-950/60 border border-red-700/60 text-red-200 text-[11px]">
            ⚠️ {vaultError}
          </div>
        )}

        <div className="flex gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex-1 bg-slate-800 py-2 rounded-lg font-bold hover:bg-slate-700 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveClick}
            className="flex-1 bg-purple-600 py-2 rounded-lg font-bold text-white hover:bg-purple-500 disabled:opacity-50"
          >
            {saving ? '⏳ Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}
