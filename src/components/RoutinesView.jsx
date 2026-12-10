import React, { useState, useMemo, useEffect } from 'react';
import { normalizeTaskStatus } from '../services/notificationService';
import {
  resolveRoutineStatus,
  formatRoutineScheduleSummary,
  formatShortDateTime,
  formatRelativeTime,
} from '../services/routineScheduler';

const ROUTINE_STATUS_BADGES = {
  active: {
    label: '🟢 Ativa',
    className: 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60',
  },
  scheduled: {
    label: '📅 Agendada',
    className: 'bg-cyan-950/60 text-cyan-300 border-cyan-700/60',
  },
  paused: {
    label: '⏸️ Pausada',
    className: 'bg-slate-900 text-slate-400 border-slate-700/60',
  },
  completed: {
    label: '🏁 Encerrada',
    className: 'bg-amber-950/60 text-amber-300 border-amber-700/60',
  },
};

const TASK_STATUS_BADGES = {
  pending: { label: '📥 A Fazer', className: 'bg-slate-900 text-slate-300 border-slate-700' },
  waiting: { label: '⏸️ Aguardando', className: 'bg-blue-950/60 text-blue-300 border-blue-800/70' },
  in_progress: { label: '⚙️ Em Execução', className: 'bg-amber-950/60 text-amber-300 border-amber-700/70' },
  qa: { label: '🔍 Qualidade', className: 'bg-cyan-950/60 text-cyan-300 border-cyan-700/70' },
  completed: { label: '✅ Concluída', className: 'bg-emerald-950/60 text-emerald-300 border-emerald-700/70' },
};

export default function RoutinesView({
  routines = [],
  tasks = [],
  assetsByTaskId = {},
  selectedRoutineId = null,
  onSelectRoutine,
  onOpenCreateRoutine,
  onEditRoutine,
  onToggleRoutine,
  onDeleteRoutine,
  onRunRoutineNow,
  onConsolidateRoutine,
  onOpenTask,
  onOpenKanban,
}) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const tasksByRoutineId = useMemo(() => {
    const map = {};
    tasks.forEach((t) => {
      if (!t.routineId) return;
      if (!map[t.routineId]) map[t.routineId] = [];
      map[t.routineId].push(t);
    });
    Object.keys(map).forEach((rid) => {
      map[rid].sort((a, b) => (b.routineRunNumber || 0) - (a.routineRunNumber || 0));
    });
    return map;
  }, [tasks]);

  const activeCount = useMemo(
    () =>
      routines.filter((r) => {
        const st = resolveRoutineStatus(r, nowTick);
        return st === 'active' || st === 'scheduled';
      }).length,
    [routines, nowTick]
  );

  const filteredRoutines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return routines.filter((r) => {
      const st = resolveRoutineStatus(r, nowTick);
      if (filterStatus === 'active' && st !== 'active' && st !== 'scheduled') return false;
      if (filterStatus === 'paused' && st !== 'paused') return false;
      if (filterStatus === 'completed' && st !== 'completed') return false;
      if (!q) return true;
      return (
        (r.title || '').toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.assignee || '').toLowerCase().includes(q)
      );
    });
  }, [routines, filterStatus, searchQuery, nowTick]);

  const selectedRoutine = useMemo(() => {
    if (selectedRoutineId) {
      const found = routines.find((r) => r.id === selectedRoutineId);
      if (found) return found;
    }
    return filteredRoutines[0] || routines[0] || null;
  }, [routines, filteredRoutines, selectedRoutineId]);

  const selectedTasks = selectedRoutine ? tasksByRoutineId[selectedRoutine.id] || [] : [];
  const selectedCompletedCount = selectedTasks.filter(
    (t) => normalizeTaskStatus(t.status) === 'completed'
  ).length;
  const selectedStatus = selectedRoutine ? resolveRoutineStatus(selectedRoutine, nowTick) : null;
  const selectedBadge = selectedStatus ? ROUTINE_STATUS_BADGES[selectedStatus] : null;

  useEffect(() => {
    if (!selectedRoutine) {
      setMobileShowDetail(false);
    }
  }, [selectedRoutine]);

  return (
    <div className="flex-1 flex flex-col bg-surface-sunken overflow-hidden">
      {/* TOOLBAR SUPERIOR */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-panel border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenCreateRoutine}
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-lg shadow-cyan-900/20 transition-all flex items-center gap-1.5"
          >
            <span>+ Nova Rotina</span>
          </button>

          <span className="px-2 sm:px-2.5 py-1 rounded-lg border border-emerald-700/50 bg-emerald-950/30 text-[0.6875rem] sm:text-[0.725rem] font-mono text-emerald-300 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">⏰ Web Worker Ativo (15s) •</span>
            <span>
              {activeCount} {activeCount === 1 ? 'ativa' : 'ativas'}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <div className="flex gap-1 bg-surface-sunken p-1 rounded-lg border border-slate-800 overflow-x-auto max-w-full no-scrollbar md:custom-scrollbar">
            {[
              { id: 'all', label: 'Todas' },
              { id: 'active', label: 'Ativas' },
              { id: 'paused', label: 'Pausadas' },
              { id: 'completed', label: 'Encerradas' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterStatus(f.id)}
                className={`px-2.5 py-1 rounded text-[0.725rem] font-semibold shrink-0 transition-all ${
                  filterStatus === f.id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Buscar rotina..."
            className="w-full sm:w-40 bg-surface-sunken border border-slate-800 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* CONTEÚDO EM 2 COLUNAS */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* COLUNA ESQUERDA: LISTA DE ROTINAS */}
        <div
          className={`${
            mobileShowDetail && selectedRoutine ? 'hidden md:block' : 'block'
          } w-full md:w-[320px] lg:w-[370px] xl:w-[420px] md:border-r border-slate-800/80 bg-surface-canvas p-3 overflow-y-auto space-y-2.5 custom-scrollbar shrink-0`}
        >
          {filteredRoutines.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mb-2 text-lg">
                ⏰
              </div>
              <p className="text-xs font-semibold text-slate-300">Nenhuma rotina encontrada.</p>
              <p className="text-[0.725rem] mt-1">
                Crie uma rotina para gerar tarefas periódicas automaticamente no Kanban durante o período desejado.
              </p>
            </div>
          ) : (
            filteredRoutines.map((routine) => {
              const st = resolveRoutineStatus(routine, nowTick);
              const badge = ROUTINE_STATUS_BADGES[st];
              const linkedCount = (tasksByRoutineId[routine.id] || []).length;
              const isSelected = selectedRoutine?.id === routine.id;

              return (
                <div
                  key={routine.id}
                  onClick={() => {
                    onSelectRoutine?.(routine.id);
                    setMobileShowDetail(true);
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition-all space-y-2 ${
                    isSelected
                      ? 'bg-surface-elevated border-cyan-500/70 shadow-lg shadow-cyan-950/30'
                      : 'bg-surface-panel border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded border text-[0.6875rem] font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRoutine?.(routine.id);
                        }}
                        className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 border border-slate-700/70 text-[0.6875rem] text-slate-300"
                        title={routine.enabled ? 'Pausar rotina' : 'Ativar rotina'}
                      >
                        {routine.enabled ? '⏸️ Pausar' : '▶️ Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRunRoutineNow?.(routine);
                        }}
                        className="px-2 py-0.5 rounded bg-emerald-700/80 hover:bg-emerald-600 text-[0.6875rem] font-bold text-white"
                        title="Gerar tarefa agora manualmente"
                      >
                        ▶ Rodar
                      </button>
                    </div>
                  </div>

                  <div className="text-xs font-bold text-slate-100 leading-snug">
                    {routine.title}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-300 font-mono">
                      {formatRoutineScheduleSummary(routine)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-purple-300 font-mono">
                      {routine.assignee ? `@${routine.assignee}` : 'Fila Geral'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-mono">
                      {routine.maxRuns
                        ? `#${routine.runCount || 0}/${routine.maxRuns}`
                        : `${linkedCount} exec.`}
                    </span>
                  </div>

                  {(routine.startDate || routine.endDate) && (
                    <div className="text-[0.6875rem] text-amber-300/90 font-mono">
                      📅 {routine.startDate ? formatShortDateTime(routine.startDate) : 'Agora'} →{' '}
                      {routine.endDate ? formatShortDateTime(routine.endDate) : 'Sem fim'}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[0.6875rem] text-slate-500 pt-1 border-t border-slate-800/60">
                    <span>
                      Última: {routine.lastRunAt ? formatShortDateTime(routine.lastRunAt) : 'nunca'}
                    </span>
                    <span className="text-cyan-400 font-mono">
                      {routine.nextRunAt && st !== 'completed' && st !== 'paused'
                        ? `Próxima ${formatRelativeTime(routine.nextRunAt, nowTick)}`
                        : st === 'completed'
                        ? 'Período concluído'
                        : 'Sem agendamento'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* COLUNA DIREITA: DETALHE DA ROTINA + HISTÓRICO DE CARDS NO KANBAN */}
        <div
          className={`${
            mobileShowDetail && selectedRoutine ? 'block' : 'hidden md:block'
          } flex-1 min-w-0 p-3 sm:p-4 overflow-y-auto custom-scrollbar space-y-4`}
        >
          <button
            type="button"
            onClick={() => setMobileShowDetail(false)}
            className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-panel border border-slate-800 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
          >
            ← Voltar para rotinas
          </button>
          {!selectedRoutine ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 p-8">
              <p className="text-xs">
                Selecione uma rotina à esquerda ou clique em <strong>+ Nova Rotina</strong> para começar.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-2xl bg-surface-panel border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {selectedBadge && (
                        <span
                          className={`px-2 py-0.5 rounded border text-[0.6875rem] font-semibold ${selectedBadge.className}`}
                        >
                          {selectedBadge.label}
                        </span>
                      )}
                      <span className="text-[0.725rem] font-mono text-cyan-300">
                        {formatRoutineScheduleSummary(selectedRoutine)}
                      </span>
                      {selectedRoutine.nextRunAt &&
                        selectedStatus !== 'paused' &&
                        selectedStatus !== 'completed' && (
                          <span className="text-[0.6875rem] font-mono text-emerald-300 bg-emerald-950/40 border border-emerald-800/60 px-2 py-0.5 rounded">
                            Próxima: {formatShortDateTime(selectedRoutine.nextRunAt)} (
                            {formatRelativeTime(selectedRoutine.nextRunAt, nowTick)})
                          </span>
                        )}
                    </div>
                    <h2 className="text-base font-bold text-slate-100">{selectedRoutine.title}</h2>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onRunRoutineNow?.(selectedRoutine)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow"
                    >
                      ▶ Rodar Agora
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditRoutine?.(selectedRoutine)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold"
                    >
                      ✏️ Editar
                    </button>
                    <button
                      type="button"
                      disabled={selectedCompletedCount === 0}
                      onClick={() => onConsolidateRoutine?.(selectedRoutine)}
                      title="Criar uma tarefa no Kanban consolidando todas as análises concluídas deste período"
                      className="px-2.5 py-1.5 rounded-lg bg-purple-700/80 hover:bg-purple-600 disabled:bg-slate-800 disabled:text-slate-600 text-white text-xs font-semibold"
                    >
                      📊 Consolidar Período ({selectedCompletedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRoutine?.(selectedRoutine.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/70 border border-red-800/60 text-red-300 text-xs font-semibold"
                    >
                      🗑️ Excluir
                    </button>
                  </div>
                </div>

                {selectedRoutine.description && (
                  <pre className="p-3 rounded-xl bg-surface-sunken border border-slate-800/80 text-[0.725rem] text-slate-300 font-mono whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto custom-scrollbar">
                    {selectedRoutine.description}
                  </pre>
                )}

                <div className="flex flex-wrap gap-1.5 text-[0.6875rem]">
                  {selectedRoutine.includeLastResult && (
                    <span className="px-2 py-0.5 rounded bg-purple-950/50 border border-purple-700/50 text-purple-200">
                      🧠 Memória da última análise
                    </span>
                  )}
                  {selectedRoutine.preventOverlap && (
                    <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                      🛡️ Anti-empilhamento
                    </span>
                  )}
                  {selectedRoutine.autoRunTask && (
                    <span className="px-2 py-0.5 rounded bg-amber-950/50 border border-amber-700/50 text-amber-200">
                      ⚡ Auto-executar ao criar
                    </span>
                  )}
                  {selectedRoutine.scheduleType === 'interval' && selectedRoutine.useActiveWindow && (
                    <span className="px-2 py-0.5 rounded bg-cyan-950/50 border border-cyan-700/50 text-cyan-200">
                      🕒 Janela {selectedRoutine.windowStart || '08:00'}–
                      {selectedRoutine.windowEnd || '18:00'}
                    </span>
                  )}
                  {(selectedRoutine.startDate || selectedRoutine.endDate) && (
                    <span className="px-2 py-0.5 rounded bg-amber-950/40 border border-amber-800/50 text-amber-300 font-mono">
                      📅 Vigência:{' '}
                      {selectedRoutine.startDate
                        ? formatShortDateTime(selectedRoutine.startDate)
                        : 'Imediato'}{' '}
                      →{' '}
                      {selectedRoutine.endDate
                        ? formatShortDateTime(selectedRoutine.endDate)
                        : 'Contínuo'}
                    </span>
                  )}
                </div>
              </div>

              {/* HISTÓRICO DE EXECUÇÕES (CARDS VINCULADOS NO KANBAN) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    📋 Execuções Geradas no Kanban ({selectedTasks.length})
                  </h3>
                  <button
                    type="button"
                    onClick={onOpenKanban}
                    className="text-[0.725rem] text-amber-300 hover:text-amber-200 underline"
                  >
                    📋 Ver no Kanban
                  </button>
                </div>

                {selectedTasks.length === 0 ? (
                  <div className="p-6 rounded-xl bg-surface-panel border border-slate-800 text-center text-xs text-slate-500">
                    Nenhuma tarefa gerada ainda por esta rotina. Clique em{' '}
                    <strong>▶ Rodar Agora</strong> para testar ou aguarde o próximo horário.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedTasks.map((task) => {
                      const colKey = normalizeTaskStatus(task.status);
                      const colBadge = TASK_STATUS_BADGES[colKey] || TASK_STATUS_BADGES.pending;
                      const taskAssets = assetsByTaskId[task.id] || [];

                      return (
                        <div
                          key={task.id}
                          onClick={() => onOpenTask?.(task)}
                          className="p-3 rounded-xl bg-surface-panel border border-slate-800/90 hover:border-cyan-500/60 cursor-pointer transition-all space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {task.routineRunNumber && (
                                <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-700/60 text-cyan-300 font-mono text-[0.6875rem] font-bold">
                                  #{task.routineRunNumber}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded border text-[0.6875rem] font-semibold ${colBadge.className}`}
                              >
                                {colBadge.label}
                              </span>
                              {task.qaStatus === 'approved' && (
                                <span className="px-1.5 py-0.5 rounded border text-[0.6875rem] bg-emerald-950/60 text-emerald-300 border-emerald-700/60">
                                  ✓ QA
                                </span>
                              )}
                              {task.qaStatus === 'rejected' && (
                                <span className="px-1.5 py-0.5 rounded border text-[0.6875rem] bg-red-950/60 text-red-300 border-red-700/60">
                                  ↩️ QA
                                </span>
                              )}
                              {taskAssets.length > 0 && (
                                <span className="px-1.5 py-0.5 rounded border text-[0.6875rem] bg-purple-950/60 text-purple-200 border-purple-700/60">
                                  📎 {taskAssets.length}
                                </span>
                              )}
                            </div>
                            <span className="text-[0.6875rem] font-mono text-slate-500">
                              {task.completedAt ? `Concluída ${task.completedAt}` : task.createdAt}
                            </span>
                          </div>

                          <div className="text-xs font-bold text-slate-100">{task.title}</div>

                          {task.result ? (
                            <p className="text-[0.725rem] text-emerald-200/85 line-clamp-3 leading-relaxed bg-emerald-950/15 border border-emerald-900/30 rounded-lg p-2">
                              {task.result}
                            </p>
                          ) : (
                            task.description && (
                              <p className="text-[0.725rem] text-slate-400 line-clamp-2 leading-relaxed">
                                {task.description}
                              </p>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
