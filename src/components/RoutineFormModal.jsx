import React, { useState, useEffect } from 'react';
import { parseLocalDateTime } from '../services/routineScheduler';

const WEEK_DAYS = [
  { id: 0, label: 'Dom' },
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
];

const DEFAULT_ROUTINE_DRAFT = {
  title: '',
  description: '',
  assignee: '',
  priority: 'normal',
  enabled: true,
  scheduleType: 'interval',
  intervalValue: 2,
  intervalUnit: 'hours',
  timeOfDay: '08:00',
  daysOfWeek: [1, 2, 3, 4, 5],
  useActiveWindow: false,
  windowStart: '08:00',
  windowEnd: '18:00',
  startDate: '',
  endDate: '',
  maxRuns: '',
  includeLastResult: true,
  preventOverlap: true,
  catchUpOnOpen: true,
  autoRunTask: false,
};

export default function RoutineFormModal({
  isOpen,
  editingRoutine,
  agents = [],
  onSave,
  onClose,
}) {
  const [draft, setDraft] = useState(DEFAULT_ROUTINE_DRAFT);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingRoutine && editingRoutine.id) {
      setDraft({
        ...DEFAULT_ROUTINE_DRAFT,
        ...editingRoutine,
        maxRuns: editingRoutine.maxRuns ? String(editingRoutine.maxRuns) : '',
        daysOfWeek:
          Array.isArray(editingRoutine.daysOfWeek) && editingRoutine.daysOfWeek.length > 0
            ? editingRoutine.daysOfWeek
            : [1, 2, 3, 4, 5],
      });
    } else {
      setDraft({ ...DEFAULT_ROUTINE_DRAFT });
    }
  }, [isOpen, editingRoutine]);

  if (!isOpen) return null;

  const insertToken = (token) => {
    setDraft((prev) => ({
      ...prev,
      description: prev.description ? `${prev.description} ${token}` : token,
    }));
  };

  const toggleWeekDay = (dayId) => {
    setDraft((prev) => {
      const current = Array.isArray(prev.daysOfWeek) ? prev.daysOfWeek : [];
      const exists = current.includes(dayId);
      const next = exists ? current.filter((d) => d !== dayId) : [...current, dayId];
      return {
        ...prev,
        daysOfWeek: next.length > 0 ? next : [dayId],
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const title = draft.title.trim();
    if (!title) {
      setErrorMsg('Informe um título para a rotina.');
      return;
    }

    const startMs = parseLocalDateTime(draft.startDate);
    const endMs = parseLocalDateTime(draft.endDate);
    if (startMs !== null && endMs !== null && endMs <= startMs) {
      setErrorMsg('A data/hora de término deve ser posterior ao início.');
      return;
    }

    if (draft.scheduleType === 'interval' && draft.useActiveWindow) {
      if ((draft.windowEnd || '18:00') <= (draft.windowStart || '08:00')) {
        setErrorMsg('Na janela diária, o horário final deve ser maior que o inicial.');
        return;
      }
    }

    const parsedMaxRuns = parseInt(draft.maxRuns, 10);

    onSave?.({
      ...draft,
      id: editingRoutine?.id || undefined,
      title,
      description: draft.description.trim(),
      assignee: draft.assignee || null,
      intervalValue: Math.max(1, parseInt(draft.intervalValue, 10) || 1),
      maxRuns: parsedMaxRuns > 0 ? parsedMaxRuns : null,
      runCount: editingRoutine?.runCount || 0,
      lastRunAt: editingRoutine?.lastRunAt || null,
      createdAt: editingRoutine?.createdAt || Date.now(),
    });
  };

  return (
    <div className="fixed inset-0 bg-surface-overlay backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 z-50 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-surface-panel border border-cyan-500/40 rounded-xl sm:rounded-2xl w-full max-w-2xl p-3 sm:p-4 shadow-2xl space-y-3.5 text-xs max-h-[94dvh] sm:max-h-[92vh] overflow-y-auto custom-scrollbar"
      >
        <div className="flex justify-between items-center border-b border-slate-800 pb-2">
          <h3 className="font-bold text-sm text-cyan-300">
            {editingRoutine?.id ? '✏️ Editar Rotina Agendada' : '⏰ Nova Rotina Agendada'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-300"
          >
            ✕
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-700/60 text-red-200 text-[0.725rem]">
            ⚠️ {errorMsg}
          </div>
        )}

        {/* TÍTULO + STATUS ATIVA */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-3">
            <label className="block text-slate-400 mb-1 font-semibold">Título da Rotina:</label>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Ex.: Radar de Mercado IA • Análise Diária"
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <label className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-sunken border border-slate-800 cursor-pointer">
            <span className="font-semibold text-slate-200">Rotina Ativa</span>
            <input
              type="checkbox"
              checked={Boolean(draft.enabled)}
              onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              className="w-4 h-4 accent-emerald-500 rounded"
            />
          </label>
        </div>

        {/* DESCRIÇÃO / PROMPT */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
            <label className="text-slate-400 font-semibold">
              Descrição / Prompt da Análise (enviado para cada card criado no Kanban):
            </label>
            <div className="flex items-center gap-1">
              {['{{DATA}}', '{{HORA}}', '{{RUN}}'].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertToken(tok)}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[0.6875rem] font-mono text-cyan-300"
                  title={`Inserir variável ${tok}`}
                >
                  +{tok}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows="4"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Ex.: Pesquise os principais acontecimentos de hoje ({{DATA}} às {{HORA}} - execução {{RUN}}) sobre [tema] e entregue um resumo executivo com os pontos de atenção."
            className="w-full bg-surface-sunken border border-slate-800 p-2.5 rounded-lg text-slate-200 placeholder-slate-600 font-mono text-[0.725rem] resize-y focus:outline-none focus:border-cyan-500 custom-scrollbar"
          />
        </div>

        {/* AGENTE + PRIORIDADE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-400 mb-1 font-semibold">Agente Responsável:</label>
            <select
              value={draft.assignee || ''}
              onChange={(e) => setDraft({ ...draft, assignee: e.target.value })}
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-purple-300 focus:outline-none"
            >
              <option value="">Fila Geral / Orquestrador</option>
              {agents.map((a) => {
                const clean = a.name.replace('.md', '');
                return (
                  <option key={clean} value={clean}>
                    @{clean}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1 font-semibold">Prioridade do Card:</label>
            <select
              value={draft.priority || 'normal'}
              onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-amber-300 focus:outline-none"
            >
              <option value="high">🔴 Alta</option>
              <option value="normal">🟡 Normal</option>
              <option value="low">🟢 Baixa</option>
            </select>
          </div>
        </div>

        {/* FREQUÊNCIA (SCHEDULE) */}
        <div className="p-3 rounded-xl bg-surface-sunken border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-bold text-cyan-300">⏰ Frequência (Schedule)</span>
            <div className="flex gap-1 bg-surface-panel p-1 rounded-lg border border-slate-800">
              {[
                { id: 'interval', label: 'Intervalo' },
                { id: 'daily', label: 'Diário' },
                { id: 'weekly', label: 'Semanal' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, scheduleType: opt.id })}
                  className={`px-2.5 py-1 rounded text-[0.725rem] font-semibold transition-all ${
                    draft.scheduleType === opt.id
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {draft.scheduleType === 'interval' && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-slate-400">Executar a cada:</span>
                <input
                  type="number"
                  min="1"
                  max="999"
                  value={draft.intervalValue}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      intervalValue: Math.max(1, parseInt(e.target.value, 10) || 1),
                    })
                  }
                  className="w-20 bg-surface-panel border border-slate-700 p-1.5 rounded-lg text-emerald-300 font-bold focus:outline-none"
                />
                <select
                  value={draft.intervalUnit}
                  onChange={(e) => setDraft({ ...draft, intervalUnit: e.target.value })}
                  className="bg-surface-panel border border-slate-700 p-1.5 rounded-lg text-slate-200 focus:outline-none"
                >
                  <option value="minutes">minuto(s)</option>
                  <option value="hours">hora(s)</option>
                  <option value="days">dia(s)</option>
                </select>
              </div>

              <div className="flex items-center gap-3 flex-wrap pt-1 border-t border-slate-800/70">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.useActiveWindow)}
                    onChange={(e) => setDraft({ ...draft, useActiveWindow: e.target.checked })}
                    className="accent-cyan-500 rounded"
                  />
                  <span>Restringir janela diária:</span>
                </label>

                {draft.useActiveWindow && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      value={draft.windowStart || '08:00'}
                      onChange={(e) => setDraft({ ...draft, windowStart: e.target.value })}
                      className="bg-surface-panel border border-slate-700 px-2 py-1 rounded text-cyan-300"
                    />
                    <span className="text-slate-500">até</span>
                    <input
                      type="time"
                      value={draft.windowEnd || '18:00'}
                      onChange={(e) => setDraft({ ...draft, windowEnd: e.target.value })}
                      className="bg-surface-panel border border-slate-700 px-2 py-1 rounded text-cyan-300"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {draft.scheduleType === 'daily' && (
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Executar todos os dias às:</span>
              <input
                type="time"
                value={draft.timeOfDay || '08:00'}
                onChange={(e) => setDraft({ ...draft, timeOfDay: e.target.value })}
                className="bg-surface-panel border border-slate-700 px-2.5 py-1.5 rounded-lg text-cyan-300 font-bold"
              />
            </div>
          )}

          {draft.scheduleType === 'weekly' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {WEEK_DAYS.map((day) => {
                  const selected = (draft.daysOfWeek || []).includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => toggleWeekDay(day.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[0.725rem] font-bold transition-all ${
                        selected
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-surface-panel border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">No horário:</span>
                <input
                  type="time"
                  value={draft.timeOfDay || '08:00'}
                  onChange={(e) => setDraft({ ...draft, timeOfDay: e.target.value })}
                  className="bg-surface-panel border border-slate-700 px-2.5 py-1.5 rounded-lg text-cyan-300 font-bold"
                />
              </div>
            </div>
          )}
        </div>

        {/* PERÍODO DE VIGÊNCIA */}
        <div className="p-3 rounded-xl bg-surface-sunken border border-amber-800/40 space-y-2">
          <div className="font-bold text-amber-300">
            📅 Período de Vigência (opcional — para agendamentos por prazo determinado)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[0.6875rem] text-slate-400 mb-1">Início em:</label>
              <input
                type="datetime-local"
                value={draft.startDate || ''}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                className="w-full bg-surface-panel border border-slate-700 p-1.5 rounded-lg text-slate-200 text-[0.725rem]"
              />
            </div>
            <div>
              <label className="block text-[0.6875rem] text-slate-400 mb-1">Terminar em:</label>
              <input
                type="datetime-local"
                value={draft.endDate || ''}
                onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                className="w-full bg-surface-panel border border-slate-700 p-1.5 rounded-lg text-slate-200 text-[0.725rem]"
              />
            </div>
            <div>
              <label className="block text-[0.6875rem] text-slate-400 mb-1">Máx. execuções:</label>
              <input
                type="number"
                min="1"
                placeholder="Ilimitado"
                value={draft.maxRuns || ''}
                onChange={(e) => setDraft({ ...draft, maxRuns: e.target.value })}
                className="w-full bg-surface-panel border border-slate-700 p-1.5 rounded-lg text-amber-300 text-[0.725rem]"
              />
            </div>
          </div>
          <p className="text-[0.6875rem] text-slate-500">
            Ao atingir a data final ou o número máximo de execuções, a rotina é encerrada automaticamente preservando todo o histórico.
          </p>
        </div>

        {/* OPÇÕES DE EXECUÇÃO */}
        <div className="p-3 rounded-xl bg-surface-sunken border border-slate-800 space-y-2">
          <div className="font-bold text-slate-300">⚙️ Opções de Execução</div>
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.includeLastResult)}
              onChange={(e) => setDraft({ ...draft, includeLastResult: e.target.checked })}
              className="accent-purple-500 rounded"
            />
            <span>🧠 Incluir resultado da última execução concluída (comparação evolutiva)</span>
          </label>
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.preventOverlap)}
              onChange={(e) => setDraft({ ...draft, preventOverlap: e.target.checked })}
              className="accent-purple-500 rounded"
            />
            <span>🛡️ Evitar empilhamento (não criar nova tarefa se a anterior ainda estiver aberta)</span>
          </label>
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.catchUpOnOpen)}
              onChange={(e) => setDraft({ ...draft, catchUpOnOpen: e.target.checked })}
              className="accent-purple-500 rounded"
            />
            <span>⏱️ Catch-up: executar 1x ao abrir a aba se o horário venceu com o navegador fechado</span>
          </label>
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.autoRunTask)}
              onChange={(e) => setDraft({ ...draft, autoRunTask: e.target.checked })}
              className="accent-amber-500 rounded"
            />
            <span>⚡ Auto-executar tarefa criada imediatamente (mesmo com Auto Fila desligada)</span>
          </label>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-slate-800 hover:bg-slate-700 py-2 rounded-lg font-bold text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="flex-1 bg-cyan-600 hover:bg-cyan-500 py-2 rounded-lg font-bold text-white shadow-lg shadow-cyan-900/20"
          >
            {editingRoutine?.id ? '💾 Salvar Alterações' : '⏰ Criar Rotina'}
          </button>
        </div>
      </form>
    </div>
  );
}
