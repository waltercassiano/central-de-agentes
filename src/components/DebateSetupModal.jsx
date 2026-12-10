import React from 'react';

export default function DebateSetupModal({
  isOpen,
  agents = [],
  selectedAgentNames = [],
  topic = '',
  maxTurns = 3,
  onToggleParticipant,
  onSelectAllParticipants,
  onChangeTopic,
  onChangeMaxTurns,
  onConfirmStart,
  onClose,
}) {
  if (!isOpen) return null;

  const cleanNames = agents.map((a) => a.name.replace('.md', ''));
  const activeSelected = selectedAgentNames.filter((n) =>
    cleanNames.some((cn) => cn.toLowerCase() === n.toLowerCase())
  );
  const canStart = activeSelected.length > 0;

  return (
    <div className="fixed inset-0 bg-surface-overlay backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 z-50">
      <div className="bg-surface-panel border border-purple-500/40 rounded-xl sm:rounded-2xl w-full max-w-xl p-3 sm:p-4 shadow-2xl space-y-3.5 text-xs max-h-[94dvh] sm:max-h-[90vh] overflow-y-auto custom-scrollbar">
        <div className="flex justify-between items-center border-b border-slate-800 pb-2">
          <h3 className="font-bold text-sm text-purple-300">💬 Configurar Debate Multiagente</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
            ✕
          </button>
        </div>

        {/* PARTICIPANTES */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-slate-400 font-semibold">
              Participantes na Mesa ({activeSelected.length}/{cleanNames.length}):
            </label>
            <button
              type="button"
              onClick={onSelectAllParticipants}
              className="text-[0.6875rem] text-purple-300 hover:text-purple-200 underline"
            >
              Selecionar todos
            </button>
          </div>

          {cleanNames.length === 0 ? (
            <div className="p-3 rounded-xl bg-surface-sunken border border-slate-800 text-slate-500 italic">
              Nenhum agente carregado.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-0.5">
              {cleanNames.map((clean) => {
                const isSelected = activeSelected.some(
                  (n) => n.toLowerCase() === clean.toLowerCase()
                );

                return (
                  <div
                    key={clean}
                    onClick={() => onToggleParticipant(clean)}
                    className={`p-2 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-purple-950/30 border-purple-500/60 text-slate-100'
                        : 'bg-surface-sunken border-slate-800/80 text-slate-500 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {}}
                      className="accent-purple-500 rounded pointer-events-none"
                    />
                    <span className="font-mono font-bold text-xs truncate">@{clean}</span>
                  </div>
                );
              })}
            </div>
          )}

          {!canStart && (
            <p className="text-[0.6875rem] text-red-400 mt-1">
              Selecione pelo menos 1 agente para iniciar.
            </p>
          )}
        </div>

        {/* TEMA + TURNOS */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <div className="sm:col-span-3">
            <label className="block text-slate-400 mb-1 font-semibold">Tema da Discussão:</label>
            <textarea
              rows="3"
              value={topic}
              onChange={(e) => onChangeTopic(e.target.value)}
              placeholder="Ex.: Desenhar a arquitetura de um sistema de filas resiliente para webhooks"
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-slate-200 placeholder-slate-600 resize-none focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1 font-semibold">Turnos Máx.:</label>
            <select
              value={maxTurns}
              onChange={(e) => onChangeMaxTurns(parseInt(e.target.value, 10) || 3)}
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-purple-300 font-bold focus:outline-none"
            >
              {[3, 4, 6, 8, 10, 12].map((n) => (
                <option key={n} value={n} className="bg-surface-panel">
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-slate-800 hover:bg-slate-700 py-2 rounded-lg font-bold text-slate-300"
          >
            Salvar &amp; Fechar
          </button>
          <button
            type="button"
            disabled={!canStart}
            onClick={onConfirmStart}
            className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-600 py-2 rounded-lg font-bold text-white shadow-lg shadow-purple-900/20 transition-all"
          >
            💬 Iniciar Debate
          </button>
        </div>
      </div>
    </div>
  );
}
