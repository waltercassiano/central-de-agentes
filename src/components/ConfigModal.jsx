import React from 'react';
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
  onSave,
  onClose,
}) {
  if (!isOpen) return null;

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

        <div>
          <label className="block text-slate-400 mb-1">GitHub Personal Token (opcional para repos públicos):</label>
          <input
            type="password"
            value={tempConfig.ghToken}
            placeholder="Opcional para repositórios públicos"
            onChange={(e) => setTempConfig({ ...tempConfig, ghToken: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none placeholder-slate-600"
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
            value={tempConfig.apiKey}
            placeholder="sk-... (fica salvo apenas no seu navegador)"
            onChange={(e) => setTempConfig({ ...tempConfig, apiKey: e.target.value })}
            className="w-full bg-[#05080e] border border-slate-800 p-2 rounded-lg text-emerald-400 focus:outline-none placeholder-slate-600"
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

        <div className="flex gap-2 pt-2 border-t border-slate-800">
          <button onClick={onClose} className="flex-1 bg-slate-800 py-2 rounded-lg font-bold hover:bg-slate-700">
            Cancelar
          </button>
          <button onClick={onSave} className="flex-1 bg-purple-600 py-2 rounded-lg font-bold text-white hover:bg-purple-500">
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
