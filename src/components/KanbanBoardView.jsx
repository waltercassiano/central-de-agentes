import React, { useState, useRef, useMemo } from 'react';
import { normalizeTaskStatus } from '../services/notificationService';

const KANBAN_COLUMNS = [
  {
    id: 'pending',
    title: '📥 A Fazer',
    headerClass: 'text-slate-200 border-slate-700/80',
    dropClass: 'border-purple-500/80 bg-purple-950/20',
    badgeClass: 'bg-slate-800 text-slate-300',
  },
  {
    id: 'waiting',
    title: '⏸️ Aguardando',
    headerClass: 'text-blue-300 border-blue-800/70',
    dropClass: 'border-blue-500/80 bg-blue-950/20',
    badgeClass: 'bg-blue-900/60 text-blue-200',
  },
  {
    id: 'in_progress',
    title: '⚙️ Em Execução',
    headerClass: 'text-amber-300 border-amber-700/70',
    dropClass: 'border-amber-500/80 bg-amber-950/20',
    badgeClass: 'bg-amber-900/60 text-amber-200',
  },
  {
    id: 'qa',
    title: '🔍 Qualidade',
    headerClass: 'text-cyan-300 border-cyan-800/70',
    dropClass: 'border-cyan-500/80 bg-cyan-950/20',
    badgeClass: 'bg-cyan-900/60 text-cyan-200',
  },
  {
    id: 'completed',
    title: '✅ Concluídas',
    headerClass: 'text-emerald-300 border-emerald-800/70',
    dropClass: 'border-emerald-500/80 bg-emerald-950/20',
    badgeClass: 'bg-emerald-900/60 text-emerald-200',
  },
];

const PRIORITY_STYLES = {
  high: { label: '🔴 Alta', className: 'bg-red-950/60 text-red-300 border-red-700/60' },
  normal: { label: '🟡 Normal', className: 'bg-amber-950/50 text-amber-300 border-amber-700/50' },
  low: { label: '🟢 Baixa', className: 'bg-emerald-950/50 text-emerald-300 border-emerald-700/50' },
};

const PRIORITY_ORDER = { high: 0, normal: 1, low: 2 };

export default function KanbanBoardView({
  tasks = [],
  agents = [],
  adminName = 'Admin',
  assetsByTaskId = {},
  isProcessingQueue = false,
  autoProcessQueue = false,
  isExecutionBusy = false,
  qaAgentName = '',
  notificationsEnabled = false,
  notificationPermission = 'default',
  onToggleQueue,
  onToggleAutoQueue,
  onChangeQaAgent,
  onToggleNotifications,
  onOpenCreateTask,
  onMoveTask,
  onReassignTask,
  onEditTask,
  onRemoveTask,
  onRunTask,
  onRunQa,
  onApproveQa,
  onRejectQa,
  onOpenChat,
  onImportTasks,
  onClearCompleted,
  onDownloadAsset,
  onOpenRoutine,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('ALL');
  const [filterOrigin, setFilterOrigin] = useState('ALL');
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [showMobileTools, setShowMobileTools] = useState(false);
  const [activeMobileColumn, setActiveMobileColumn] = useState('pending');

  const activeFiltersCount =
    (searchQuery.trim() ? 1 : 0) +
    (filterAssignee !== 'ALL' ? 1 : 0) +
    (filterOrigin !== 'ALL' ? 1 : 0);

  const fileInputRef = useRef(null);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filterOrigin === 'MANUAL' && t.routineId) return false;
      if (filterOrigin === 'ROUTINE' && !t.routineId) return false;
      if (filterAssignee === 'UNASSIGNED' && t.assignee) return false;
      if (filterAssignee !== 'ALL' && filterAssignee !== 'UNASSIGNED') {
        if ((t.assignee || '').toLowerCase() !== filterAssignee.toLowerCase()) return false;
      }
      if (!q) return true;
      return (
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.result || '').toLowerCase().includes(q) ||
        (t.qaNotes || '').toLowerCase().includes(q)
      );
    });
  }, [tasks, searchQuery, filterAssignee, filterOrigin]);

  const tasksByColumn = useMemo(() => {
    const map = { pending: [], waiting: [], in_progress: [], qa: [], completed: [] };
    filteredTasks.forEach((task) => {
      const col = normalizeTaskStatus(task.status);
      map[col].push(task);
    });
    Object.keys(map).forEach((colId) => {
      map[colId].sort((a, b) => {
        const pa = PRIORITY_ORDER[a.priority || 'normal'] ?? 1;
        const pb = PRIORITY_ORDER[b.priority || 'normal'] ?? 1;
        return pa - pb;
      });
    });
    return map;
  }, [filteredTasks]);

  const subtasksByParentId = useMemo(() => {
    const map = {};
    tasks.forEach((t) => {
      if (!t.parentTaskId) return;
      if (!map[t.parentTaskId]) map[t.parentTaskId] = [];
      map[t.parentTaskId].push(t);
    });
    return map;
  }, [tasks]);

  const exportTasksJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: 'central-de-monitoramento',
      tasks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kanban-tasks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportTasksMarkdown = () => {
    const lines = [
      `# Quadro Kanban — Central de Agentes (${new Date().toLocaleDateString('pt-BR')})`,
      '',
    ];

    KANBAN_COLUMNS.forEach((col) => {
      const colTasks = tasksByColumn[col.id] || [];
      lines.push(`## ${col.title} (${colTasks.length})`);
      if (colTasks.length === 0) {
        lines.push('_Nenhuma atividade._', '');
        return;
      }
      colTasks.forEach((t) => {
        const taskAssets = assetsByTaskId[t.id] || [];
        lines.push(`- **${t.title}**`);
        lines.push(
          `  - Responsável: ${t.assignee || 'Fila Geral'} | Prioridade: ${t.priority || 'normal'} | Criado: ${t.createdAt || 'N/A'}`
        );
        if (t.description) {
          lines.push(`  - Instruções: ${t.description.replace(/\n/g, ' ')}`);
        }
        if (t.result) {
          lines.push(`  - Resultado:\n\n    > ${t.result.replace(/\n/g, '\n    > ')}`);
        }
        if (t.qaNotes) {
          lines.push(`  - Qualidade (QA${t.qaStatus ? ` — ${t.qaStatus}` : ''}): ${t.qaNotes.replace(/\n/g, ' ')}`);
        }
        if (Array.isArray(t.comments) && t.comments.length > 0) {
          lines.push('  - Comentários:');
          t.comments.forEach((c) => {
            lines.push(`    - [${c.at || ''}] ${c.author}: ${String(c.text || '').replace(/\n/g, ' ')}`);
          });
        }
        if (taskAssets.length > 0) {
          lines.push(`  - Assets: ${taskAssets.map((a) => a.name).join(', ')}`);
        }
      });
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kanban-tasks-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : parsed?.tasks;
      if (!Array.isArray(list)) {
        alert('Arquivo JSON inválido: esperado um array de tarefas ou { "tasks": [...] }.');
        return;
      }
      await onImportTasks(list);
    } catch (err) {
      alert(`Erro ao importar JSON: ${err.message}`);
    }
  };

  const notifButtonProps = (() => {
    if (notificationPermission === 'unsupported') {
      return {
        label: '🔕 Sem Suporte',
        cls: 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed',
        title: 'Este navegador não suporta a API de Notificações',
      };
    }
    if (notificationPermission === 'denied') {
      return {
        label: '🔕 Bloqueada',
        cls: 'bg-red-950/40 text-red-300 border-red-800/60',
        title: 'Notificações bloqueadas nas configurações do site no navegador',
      };
    }
    if (notificationPermission === 'default') {
      return {
        label: '🔔 Ativar Notif.',
        cls: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700/70',
        title: 'Solicitar permissão para notificações nativas do navegador',
      };
    }
    if (notificationsEnabled) {
      return {
        label: '🔔 Notif. ON',
        cls: 'bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-200 border-cyan-700/70',
        title: 'Notificações de mudança de status ativadas (clique para silenciar)',
      };
    }
    return {
      label: '🔕 Notif. OFF',
      cls: 'bg-slate-900 hover:bg-slate-800 text-slate-400 border-slate-700/70',
      title: 'Notificações silenciadas (clique para ativar)',
    };
  })();

  return (
    <div className="flex-1 flex flex-col bg-surface-sunken overflow-hidden">
      {/* TOOLBAR SUPERIOR */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-panel border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
        <div className="flex items-center justify-between gap-2 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenCreateTask?.('pending')}
              className="bg-amber-600 hover:bg-amber-500 text-white px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-lg shadow-amber-900/20 transition-all flex items-center gap-1.5"
            >
              <span>+ Nova Atividade</span>
            </button>
            <button
              onClick={onToggleQueue}
              className={`md:hidden px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                isProcessingQueue
                  ? 'bg-red-600 hover:bg-red-500 animate-pulse text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isProcessingQueue ? '⏹ Pausar' : '▶ Fila'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMobileTools((v) => !v)}
            aria-expanded={showMobileTools}
            className={`md:hidden px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1 ${
              showMobileTools || activeFiltersCount > 0
                ? 'bg-purple-950/60 border-purple-500/70 text-purple-200'
                : 'bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            <span>⚙️ Filtros</span>
            {activeFiltersCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-purple-600 text-white text-[0.625rem] font-mono">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        {/* Filtros + Fila + QA + Notif + Exportação */}
        <div
          className={`${
            showMobileTools ? 'flex' : 'hidden'
          } md:flex w-full md:w-auto flex-wrap items-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800/70`}
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Filtrar..."
            className="w-full sm:w-36 md:w-32 bg-surface-sunken border border-slate-800 px-2.5 py-1.5 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-purple-500"
          />
          <select
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            className="bg-surface-sunken border border-slate-800 px-2 py-1.5 rounded-lg text-xs text-slate-300 focus:outline-none"
          >
            <option value="ALL">Todos</option>
            <option value="UNASSIGNED">Fila Geral</option>
            <option value={adminName}>👤 {adminName}</option>
            {agents.map((a) => {
              const clean = a.name.replace('.md', '');
              return (
                <option key={clean} value={clean}>
                  @{clean}
                </option>
              );
            })}
          </select>
          <select
            value={filterOrigin}
            onChange={(e) => setFilterOrigin(e.target.value)}
            className="bg-surface-sunken border border-slate-800 px-2 py-1.5 rounded-lg text-xs text-cyan-300 focus:outline-none"
            title="Filtrar origem das tarefas"
          >
            <option value="ALL">Todas Origens</option>
            <option value="MANUAL">Avulsas</option>
            <option value="ROUTINE">⏰ De Rotinas</option>
          </select>

          <button
            onClick={onToggleQueue}
            className={`hidden md:inline-flex px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              isProcessingQueue
                ? 'bg-red-600 hover:bg-red-500 animate-pulse text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {isProcessingQueue ? '⏹ Pausar Fila' : '▶ Processar Fila'}
          </button>

          <button
            onClick={onToggleAutoQueue}
            title="Quando ligado, processa automaticamente novos cards em A Fazer (e roda QA se um agente QA estiver selecionado)"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              autoProcessQueue
                ? 'bg-amber-600/90 hover:bg-amber-500 border-amber-400 text-white shadow-sm shadow-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            ⚡ Auto-Fila: {autoProcessQueue ? 'ON' : 'OFF'}
          </button>

          <label
            className="flex items-center gap-1 bg-surface-sunken border border-cyan-800/60 px-2 py-1 rounded-lg text-xs text-cyan-300"
            title="Agente responsável por revisar cards na coluna Qualidade"
          >
            <span className="font-semibold text-[0.725rem]">🔍 QA:</span>
            <select
              value={qaAgentName}
              onChange={(e) => onChangeQaAgent?.(e.target.value)}
              className="bg-transparent text-cyan-200 text-xs focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-surface-panel">
                Manual
              </option>
              {agents.map((a) => {
                const clean = a.name.replace('.md', '');
                return (
                  <option key={clean} value={clean} className="bg-surface-panel">
                    @{clean}
                  </option>
                );
              })}
            </select>
          </label>

          <button
            onClick={onToggleNotifications}
            disabled={notificationPermission === 'unsupported'}
            title={notifButtonProps.title}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${notifButtonProps.cls}`}
          >
            {notifButtonProps.label}
          </button>

          <div className="hidden md:block w-px h-5 bg-slate-800" />

          <button
            onClick={exportTasksJSON}
            disabled={tasks.length === 0}
            title="Exportar quadro em JSON (backup completo)"
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700/60 rounded-lg text-xs text-slate-200 font-medium"
          >
            📥 JSON
          </button>
          <button
            onClick={exportTasksMarkdown}
            disabled={tasks.length === 0}
            title="Exportar relatório de atividades em Markdown"
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700/60 rounded-lg text-xs text-slate-200 font-medium"
          >
            📝 MD
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Importar atividades de um arquivo JSON"
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700/60 rounded-lg text-xs text-slate-200 font-medium"
          >
            📤 Importar
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          {tasksByColumn.completed.length > 0 && (
            <button
              onClick={onClearCompleted}
              title="Remover cards concluídos e seus assets locais"
              className="px-2.5 py-1.5 bg-red-950/40 hover:bg-red-900/60 border border-red-800/60 rounded-lg text-xs text-red-300 font-medium"
            >
              🧹 Limpar Concluídas
            </button>
          )}
        </div>
      </div>

      {/* SELETOR DE COLUNAS EM TELAS PEQUENAS */}
      <div className="flex md:hidden gap-1.5 px-2.5 py-2 bg-surface-panel/70 border-b border-slate-800/80 overflow-x-auto no-scrollbar md:custom-scrollbar shrink-0">
        {KANBAN_COLUMNS.map((col) => {
          const count = (tasksByColumn[col.id] || []).length;
          const isSelected = activeMobileColumn === col.id;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setActiveMobileColumn(col.id)}
              className={`px-2.5 py-1 rounded-lg border text-[0.725rem] font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all ${
                isSelected
                  ? `${col.headerClass} shadow-sm`
                  : 'bg-surface-sunken border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{col.title}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[0.625rem] font-mono ${col.badgeClass}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 5 COLUNAS DO KANBAN */}
      <div className="flex-1 p-2.5 sm:p-4 flex gap-3 overflow-x-auto overflow-y-hidden custom-scrollbar">
        {KANBAN_COLUMNS.map((col) => {
          const colTasks = tasksByColumn[col.id] || [];
          const isDropTarget = dragOverCol === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverCol !== col.id) setDragOverCol(col.id);
              }}
              onDragLeave={() => {
                if (dragOverCol === col.id) setDragOverCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                setDragOverCol(null);
                setDraggedTaskId(null);
                if (droppedId) {
                  onMoveTask(droppedId, col.id);
                }
              }}
              className={`${
                activeMobileColumn === col.id ? 'flex' : 'hidden'
              } md:flex w-full md:w-auto md:min-w-[260px] lg:min-w-[240px] xl:min-w-[260px] flex-1 flex-col bg-surface-panel/90 rounded-xl border transition-all overflow-hidden ${
                isDropTarget ? col.dropClass : 'border-slate-800/80'
              }`}
            >
              <div
                className={`px-3 py-2.5 border-b flex items-center justify-between shrink-0 ${col.headerClass}`}
              >
                <span className="text-xs font-bold uppercase tracking-wider">{col.title}</span>
                <div className="flex items-center gap-1.5">
                  {(col.id === 'pending' || col.id === 'waiting') && (
                    <button
                      type="button"
                      onClick={() => onOpenCreateTask?.(col.id)}
                      title={`Nova atividade em ${col.title}`}
                      className="w-5 h-5 rounded bg-slate-800/80 hover:bg-amber-600 text-slate-300 hover:text-white text-xs font-bold flex items-center justify-center transition-colors"
                    >
                      +
                    </button>
                  )}
                  <span className={`px-2 py-0.5 rounded-full text-[0.6875rem] font-mono font-bold ${col.badgeClass}`}>
                    {colTasks.length}
                  </span>
                </div>
              </div>

              <div className="flex-1 p-2.5 overflow-y-auto space-y-2.5 custom-scrollbar">
                {colTasks.length === 0 ? (
                  <div className="h-24 border border-dashed border-slate-800/80 rounded-xl flex items-center justify-center text-[0.725rem] text-slate-600 italic">
                    Arraste cards para cá
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const prio = PRIORITY_STYLES[task.priority || 'normal'] || PRIORITY_STYLES.normal;
                    const isDragging = draggedTaskId === task.id;
                    const taskAssets = assetsByTaskId[task.id] || [];

                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedTaskId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => onEditTask(task)}
                        className={`p-3 rounded-xl border bg-surface-elevated hover:border-amber-500/60 transition-all cursor-grab active:cursor-grabbing flex flex-col gap-2 ${
                          col.id === 'in_progress'
                            ? 'border-amber-500/80 bg-amber-950/20'
                            : col.id === 'qa'
                            ? 'border-cyan-600/60 bg-cyan-950/10'
                            : 'border-slate-800/80'
                        } ${isDragging ? 'opacity-40 scale-95' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[0.625rem] font-semibold ${prio.className}`}
                            >
                              {prio.label}
                            </span>
                            {task.qaStatus === 'rejected' && col.id !== 'completed' && (
                              <span className="px-1.5 py-0.5 rounded border text-[0.625rem] font-semibold bg-red-950/60 text-red-300 border-red-700/60">
                                ↩️ QA
                              </span>
                            )}
                            {task.qaStatus === 'approved' && (
                              <span className="px-1.5 py-0.5 rounded border text-[0.625rem] font-semibold bg-emerald-950/60 text-emerald-300 border-emerald-700/60">
                                ✓ QA
                              </span>
                            )}
                            {Array.isArray(task.comments) && task.comments.length > 0 && (
                              <span className="px-1.5 py-0.5 rounded border text-[0.625rem] font-mono bg-slate-900 text-slate-300 border-slate-700/70">
                                💬 {task.comments.length}
                              </span>
                            )}
                            {task.routineId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenRoutine?.(task.routineId);
                                }}
                                title={
                                  task.routineTitle
                                    ? `Gerada pela rotina: ${task.routineTitle}`
                                    : 'Gerada por rotina agendada'
                                }
                                className="px-1.5 py-0.5 rounded border text-[0.625rem] font-semibold bg-cyan-950/60 hover:bg-cyan-900/70 text-cyan-300 border-cyan-700/60 transition-colors"
                              >
                                ⏰ Rotina{task.routineRunNumber ? ` #${task.routineRunNumber}` : ''}
                              </button>
                            )}
                            {task.parentTaskId && (() => {
                              const parent = tasks.find((p) => p.id === task.parentTaskId);
                              return (
                                <span
                                  title={
                                    parent
                                      ? `Sub-atividade de: ${parent.title}`
                                      : 'Sub-atividade vinculada'
                                  }
                                  className="px-1.5 py-0.5 rounded border text-[0.625rem] font-semibold bg-purple-950/60 text-purple-200 border-purple-700/60"
                                >
                                  🔗 Sub-atividade
                                </span>
                              );
                            })()}
                            {(subtasksByParentId[task.id] || []).length > 0 && (() => {
                              const subs = subtasksByParentId[task.id];
                              const doneCount = subs.filter(
                                (s) => normalizeTaskStatus(s.status) === 'completed'
                              ).length;
                              const allDone = doneCount === subs.length;
                              return (
                                <span
                                  title="Sub-atividades vinculadas"
                                  className={`px-1.5 py-0.5 rounded border text-[0.625rem] font-mono font-semibold ${
                                    allDone
                                      ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60'
                                      : 'bg-amber-950/60 text-amber-300 border-amber-700/60'
                                  }`}
                                >
                                  🧩 {doneCount}/{subs.length} sub
                                </span>
                              );
                            })()}
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveTask(task.id);
                            }}
                            className="text-slate-500 hover:text-red-400 text-xs px-1"
                            title="Excluir atividade"
                          >
                            ✕
                          </button>
                        </div>

                        <div
                          className={`text-xs font-bold text-slate-100 leading-snug break-words ${
                            col.id === 'completed' ? 'text-emerald-200' : ''
                          }`}
                        >
                          {task.title}
                        </div>

                        {task.description && (
                          <p className="text-[0.725rem] text-slate-400 line-clamp-3 leading-relaxed">
                            {task.description}
                          </p>
                        )}

                        {task.result && (
                          <div className="p-2 rounded-lg bg-surface-sunken border border-emerald-900/50 text-[0.6875rem] text-emerald-300 font-mono line-clamp-2">
                            ✅ {task.result}
                          </div>
                        )}

                        {task.qaNotes && (
                          <div className="p-1.5 rounded-lg bg-surface-sunken border border-cyan-900/50 text-[0.6875rem] text-cyan-200 font-mono line-clamp-2">
                            🔍 {task.qaNotes}
                          </div>
                        )}

                        {Array.isArray(task.comments) && task.comments.length > 0 && (() => {
                          const lastComment = task.comments[task.comments.length - 1];
                          return (
                            <div className="p-1.5 rounded-lg bg-surface-sunken border border-slate-800/80 text-[0.6875rem] text-slate-300 line-clamp-2 leading-snug">
                              <span className="font-mono text-amber-300 font-semibold">
                                💬 {lastComment.author}:
                              </span>{' '}
                              {lastComment.text}
                            </div>
                          );
                        })()}

                        {taskAssets.length > 0 && (
                          <div className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-cyan-950/40 border border-cyan-800/50 text-[0.6875rem] text-cyan-200">
                            <span className="font-mono truncate">
                              📎 {taskAssets.length} {taskAssets.length === 1 ? 'asset' : 'assets'}
                              {taskAssets.length === 1 ? `: ${taskAssets[0].name}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (taskAssets.length === 1 && onDownloadAsset) {
                                  onDownloadAsset(taskAssets[0]);
                                } else {
                                  onEditTask(task);
                                }
                              }}
                              className="px-1.5 py-0.5 rounded bg-cyan-700/70 hover:bg-cyan-600 text-white font-bold shrink-0"
                              title={
                                taskAssets.length === 1
                                  ? `Baixar ${taskAssets[0].name}`
                                  : 'Ver e baixar assets'
                              }
                            >
                              ⬇️
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 text-[0.6875rem] text-slate-500 pt-1.5 border-t border-slate-800/60">
                          <div
                            className="flex items-center gap-1 min-w-0 flex-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span>👤</span>
                            <select
                              value={task.assignee || ''}
                              onChange={(e) => onReassignTask?.(task.id, e.target.value || null)}
                              title="Atribuir ou repassar para agente/admin"
                              className="bg-surface-sunken border border-slate-800/80 rounded px-1.5 py-0.5 text-[0.6875rem] text-amber-300 font-mono max-w-[140px] truncate focus:outline-none focus:border-amber-500 cursor-pointer"
                            >
                              <option value="">Fila Geral</option>
                              <option value={adminName}>{adminName} (Admin)</option>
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
                          <span className="font-mono shrink-0">{task.createdAt || ''}</span>
                        </div>

                        <div
                          className="md:hidden flex items-center justify-between gap-2 text-[0.6875rem] text-slate-400"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span>Coluna:</span>
                          <select
                            value={col.id}
                            onChange={(e) => onMoveTask(task.id, e.target.value)}
                            aria-label="Mover card para coluna"
                            className="flex-1 bg-surface-sunken border border-slate-800/80 rounded px-2 py-1 text-[0.6875rem] text-slate-200 focus:outline-none focus:border-purple-500"
                          >
                            {KANBAN_COLUMNS.map((targetCol) => (
                              <option key={targetCol.id} value={targetCol.id}>
                                {targetCol.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-1.5 pt-0.5">
                          {(col.id === 'pending' || col.id === 'waiting') && (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRunTask(task);
                                }}
                                disabled={isExecutionBusy}
                                className="flex-1 bg-emerald-700/80 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-600 text-white py-1 rounded-md text-[0.6875rem] font-bold transition-all"
                              >
                                ▶ Executar
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveTask(task.id, col.id === 'pending' ? 'waiting' : 'pending');
                                }}
                                title={
                                  col.id === 'pending'
                                    ? 'Mover para Aguardando'
                                    : 'Mover para A Fazer'
                                }
                                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[0.6875rem] font-semibold"
                              >
                                {col.id === 'pending' ? '⏸️' : '📥'}
                              </button>
                            </>
                          )}

                          {col.id === 'in_progress' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenChat();
                              }}
                              className="flex-1 bg-amber-700/80 hover:bg-amber-600 text-white py-1 rounded-md text-[0.6875rem] font-bold transition-all"
                            >
                              💬 Acompanhar no Chat
                            </button>
                          )}

                          {col.id === 'qa' && (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRunQa?.(task);
                                }}
                                disabled={isExecutionBusy || agents.length === 0}
                                title={
                                  qaAgentName
                                    ? `Analisar entrega com @${qaAgentName}`
                                    : 'Analisar entrega com agente disponível'
                                }
                                className="flex-1 bg-cyan-700/80 hover:bg-cyan-600 disabled:bg-slate-800 disabled:text-slate-600 text-white py-1 rounded-md text-[0.6875rem] font-bold transition-all"
                              >
                                🔍 Rodar QA
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onApproveQa?.(task);
                                }}
                                title="Aprovar e concluir"
                                className="px-2 py-1 rounded-md bg-emerald-700/80 hover:bg-emerald-600 text-white text-[0.6875rem] font-bold"
                              >
                                ✅
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRejectQa?.(task);
                                }}
                                title="Devolver para A Fazer"
                                className="px-2 py-1 rounded-md bg-amber-700/80 hover:bg-amber-600 text-white text-[0.6875rem] font-bold"
                              >
                                ↩️
                              </button>
                            </>
                          )}

                          {col.id === 'completed' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onMoveTask(task.id, 'pending');
                              }}
                              className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-1 rounded-md text-[0.6875rem] font-semibold transition-all"
                            >
                              ↺ Reabrir
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
