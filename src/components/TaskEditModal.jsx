import React, { useState, useRef, useEffect } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  formatBytes,
  downloadAsset,
  saveAssetWithPicker,
  downloadAllAssets,
  supportsSaveFilePicker,
} from '../services/assetService';
import { KANBAN_STATUS_META, normalizeTaskStatus } from '../services/notificationService';

export default function TaskEditModal({
  editingTask,
  setEditingTask,
  allTasks = [],
  onSelectTask = null,
  agents = [],
  adminName = 'Admin',
  assets = [],
  onSave,
  onRunTask = null,
  onUploadAsset = null,
  onDeleteAsset = null,
  onSaveResultAsAsset = null,
  onRunQa = null,
  onApproveQa = null,
  onRejectQa = null,
  onAddComment = null,
  isExecutionBusy = false,
  onClose,
}) {
  const [copied, setCopied] = useState(false);
  const [descTab, setDescTab] = useState('edit');
  const [pendingFiles, setPendingFiles] = useState([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [previewUrls, setPreviewUrls] = useState({});
  const fileInputRef = useRef(null);

  const taskKey = editingTask ? `${editingTask.id || 'new'}-${Boolean(editingTask.isNew)}` : 'closed';

  useEffect(() => {
    setDescTab('edit');
    setPendingFiles([]);
    setCommentDraft('');
  }, [taskKey]);

  useEffect(() => {
    const urls = {};
    const created = [];
    assets.forEach((asset) => {
      if (asset?.blob && String(asset.mimeType || '').startsWith('image/')) {
        const url = URL.createObjectURL(asset.blob);
        urls[asset.id] = url;
        created.push(url);
      }
    });
    setPreviewUrls(urls);
    return () => {
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [assets]);

  if (!editingTask) return null;

  const isNew = Boolean(editingTask.isNew);
  const normalizedStatus = normalizeTaskStatus(editingTask.status);
  const canUseSavePicker = supportsSaveFilePicker();
  const hasValidTitle = Boolean(editingTask.title && editingTask.title.trim());

  const handleCopyResult = async () => {
    if (!editingTask.result) return;
    try {
      await navigator.clipboard.writeText(editingTask.result);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may fail if unfocused
    }
  };

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    if (isNew) {
      setPendingFiles((prev) => [...prev, ...files]);
      return;
    }

    if (!onUploadAsset) return;
    for (const file of files) {
      await onUploadAsset(editingTask.id, file);
    }
  };

  const removePendingFile = (idx) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const qaStatusBadge =
    editingTask.qaStatus === 'approved'
      ? { label: '✅ Aprovado', cls: 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60' }
      : editingTask.qaStatus === 'rejected'
      ? { label: '↩️ Reprovado', cls: 'bg-red-950/60 text-red-300 border-red-700/60' }
      : { label: '🔍 Pendente de QA', cls: 'bg-cyan-950/60 text-cyan-300 border-cyan-700/60' };

  return (
    <div className="fixed inset-0 bg-surface-overlay backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 z-50">
      <div className="bg-surface-panel border border-amber-500/40 rounded-xl sm:rounded-2xl w-full max-w-2xl p-3 sm:p-4 shadow-2xl space-y-3 text-xs max-h-[94dvh] sm:max-h-[90vh] overflow-y-auto custom-scrollbar">
        <div className="flex justify-between items-center border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-sm text-amber-400">
              {isNew ? '✨ Nova Atividade' : '📋 Detalhes da Tarefa'}
            </h3>
            {!isNew && editingTask.parentTaskId && (() => {
              const parentTask = allTasks.find((t) => t.id === editingTask.parentTaskId);
              if (!parentTask) return null;
              return (
                <button
                  type="button"
                  onClick={() => onSelectTask?.(parentTask)}
                  className="px-2 py-0.5 rounded-full bg-purple-950/60 hover:bg-purple-900/70 border border-purple-700/60 text-[0.6875rem] text-purple-200 font-semibold transition-colors"
                >
                  ⬆️ Atividade Principal: {parentTask.title}
                </button>
              );
            })()}
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
            ✕
          </button>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Título:</label>
          <input
            type="text"
            autoFocus={isNew}
            value={editingTask.title || ''}
            placeholder="Ex.: Criar página de relatório mensal em HTML"
            onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
            className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-slate-400 mb-1">Coluna / Status:</label>
            <select
              value={normalizedStatus}
              onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value })}
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="pending">📥 A Fazer</option>
              <option value="waiting">⏸️ Aguardando</option>
              {!isNew && <option value="in_progress">⚙️ Em Execução</option>}
              {!isNew && <option value="qa">🔍 Qualidade</option>}
              {!isNew && <option value="completed">✅ Concluídas</option>}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Atribuído a (Assignee):</label>
            <select
              value={editingTask.assignee || ''}
              onChange={(e) => setEditingTask({ ...editingTask, assignee: e.target.value || null })}
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-amber-300 focus:outline-none"
            >
              <option value="">🤖 Fila Geral dos Agentes</option>
              <option value={adminName}>👤 {adminName} (Admin)</option>
              {agents.map((a) => {
                const clean = a.name.replace('.md', '');
                return (
                  <option key={clean} value={clean}>
                    🤖 @{clean}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Prioridade:</label>
            <select
              value={editingTask.priority || 'normal'}
              onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
              className="w-full bg-surface-sunken border border-slate-800 p-2 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="high">🔴 Alta</option>
              <option value="normal">🟡 Normal</option>
              <option value="low">🟢 Baixa</option>
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="text-slate-400">
              Descrição / Detalhes e o que é esperado (Markdown ou texto puro):
            </label>
            <div className="flex items-center gap-1 bg-surface-sunken p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setDescTab('edit')}
                className={`px-2 py-0.5 rounded text-[0.6875rem] font-semibold transition-all ${
                  descTab === 'edit'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ✏️ Editar
              </button>
              <button
                type="button"
                onClick={() => setDescTab('preview')}
                className={`px-2 py-0.5 rounded text-[0.6875rem] font-semibold transition-all ${
                  descTab === 'preview'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                👁️ Preview MD
              </button>
            </div>
          </div>

          {descTab === 'edit' ? (
            <textarea
              rows="7"
              value={editingTask.description || ''}
              placeholder="Descreva os detalhes, requisitos, critérios de aceite e se espera algum arquivo/asset ao final (suporta Markdown ou texto puro)..."
              onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
              className="w-full bg-surface-sunken border border-slate-800 p-2.5 rounded-lg text-slate-200 placeholder-slate-600 font-mono text-xs resize-y min-h-[140px] focus:outline-none focus:border-amber-500 custom-scrollbar"
            />
          ) : (
            <div
              className="w-full bg-surface-sunken border border-slate-800 p-3 rounded-lg text-slate-200 text-xs markdown-content min-h-[140px] max-h-72 overflow-y-auto custom-scrollbar leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(
                  marked.parse(editingTask.description || '_Sem descrição._')
                ),
              }}
            />
          )}
        </div>

        {!isNew && editingTask.result && (
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-emerald-400 font-bold">✅ Resultado Entregue:</label>
              <div className="flex items-center gap-1.5">
                {onSaveResultAsAsset && (
                  <button
                    type="button"
                    onClick={() => onSaveResultAsAsset(editingTask)}
                    className="px-2 py-0.5 rounded bg-cyan-950/60 hover:bg-cyan-900/70 text-[0.6875rem] text-cyan-200 border border-cyan-700/60"
                  >
                    📄 Salvar Resultado .md
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyResult}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[0.6875rem] text-slate-200 border border-slate-700"
                >
                  {copied ? '✓ Copiado' : '📋 Copiar'}
                </button>
              </div>
            </div>
            <textarea
              readOnly
              rows="5"
              value={editingTask.result}
              className="w-full bg-surface-sunken border border-emerald-800/50 p-2 rounded-lg text-emerald-200 font-mono text-[0.725rem] resize-none focus:outline-none custom-scrollbar"
            />
          </div>
        )}

        {!isNew && (normalizedStatus === 'qa' || editingTask.qaNotes) && (
          <div className="p-2.5 rounded-xl bg-surface-sunken border border-cyan-800/50 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="font-bold text-cyan-300">🔍 Análise de Qualidade (QA)</span>
                <span
                  className={`px-2 py-0.5 rounded border text-[0.6875rem] font-semibold ${qaStatusBadge.cls}`}
                >
                  {qaStatusBadge.label}
                </span>
                {editingTask.qaReviewedBy && (
                  <span className="text-[0.6875rem] text-slate-500 font-mono">
                    por {editingTask.qaReviewedBy}
                  </span>
                )}
              </div>

              {normalizedStatus === 'qa' && (
                <div className="flex items-center gap-1.5">
                  {onRunQa && (
                    <button
                      type="button"
                      disabled={isExecutionBusy || agents.length === 0}
                      onClick={() => onRunQa(editingTask)}
                      className="px-2 py-1 rounded bg-cyan-700/80 hover:bg-cyan-600 disabled:bg-slate-800 disabled:text-slate-600 text-white text-[0.6875rem] font-bold"
                    >
                      🔍 Rodar QA
                    </button>
                  )}
                  {onApproveQa && (
                    <button
                      type="button"
                      onClick={() => onApproveQa(editingTask)}
                      className="px-2 py-1 rounded bg-emerald-700/80 hover:bg-emerald-600 text-white text-[0.6875rem] font-bold"
                    >
                      ✅ Aprovar
                    </button>
                  )}
                  {onRejectQa && (
                    <button
                      type="button"
                      onClick={() => onRejectQa(editingTask)}
                      className="px-2 py-1 rounded bg-amber-700/80 hover:bg-amber-600 text-white text-[0.6875rem] font-bold"
                    >
                      ↩️ Devolver
                    </button>
                  )}
                </div>
              )}
            </div>

            {editingTask.qaNotes ? (
              <div className="text-[0.725rem] text-slate-300 font-mono whitespace-pre-wrap bg-surface-panel p-2 rounded-lg border border-slate-800/80 max-h-32 overflow-y-auto custom-scrollbar">
                {editingTask.qaNotes}
              </div>
            ) : (
              <p className="text-[0.725rem] text-slate-500 italic">
                Aguardando verificação para confirmar se a entrega atendeu ao pedido.
              </p>
            )}
          </div>
        )}

        {/* ASSETS GERADOS E ANEXOS */}
        <div className="p-2.5 rounded-xl bg-surface-sunken border border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-bold text-slate-200">
              {isNew
                ? `📎 Anexos de Referência (${pendingFiles.length})`
                : `📎 Assets Gerados & Anexos (${assets.length})`}
            </span>
            <div className="flex items-center gap-1.5">
              {(isNew || onUploadAsset) && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[0.6875rem] text-slate-200 border border-slate-700"
                  >
                    + Anexar
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </>
              )}
              {!isNew && assets.length > 1 && (
                <button
                  type="button"
                  onClick={() => downloadAllAssets(assets)}
                  className="px-2 py-0.5 rounded bg-cyan-800/70 hover:bg-cyan-700 text-[0.6875rem] text-white font-semibold"
                >
                  📦 Baixar Todos
                </button>
              )}
            </div>
          </div>

          {isNew ? (
            pendingFiles.length === 0 ? (
              <p className="text-[0.725rem] text-slate-500 italic">
                Opcional: anexe arquivos de referência para os agentes usarem (armazenados localmente no IndexedDB ao criar a atividade).
              </p>
            ) : (
              <div className="space-y-1.5 max-h-32 overflow-y-auto custom-scrollbar">
                {pendingFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-panel border border-slate-800/80"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[0.725rem] font-semibold text-cyan-200 truncate">
                        {file.name}
                      </div>
                      <div className="text-[0.6875rem] text-slate-500 font-mono">
                        {formatBytes(file.size)} • {file.type || 'arquivo'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePendingFile(idx)}
                      className="px-1.5 py-1 rounded text-slate-500 hover:text-red-400 text-[0.6875rem]"
                      title="Remover anexo"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : assets.length === 0 ? (
            <p className="text-[0.725rem] text-slate-500 italic">
              Assets gerados pelos agentes (código, HTML, JSON, SVG, MD, imagens) ou anexados manualmente ficam salvos localmente no IndexedDB do navegador.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar">
              {assets.map((asset) => {
                const imgUrl = previewUrls[asset.id];
                return (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-panel border border-slate-800/80"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {imgUrl && (
                        <img
                          src={imgUrl}
                          alt={asset.name}
                          className="w-8 h-8 rounded object-cover border border-slate-700 shrink-0 bg-white/5"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-mono text-[0.725rem] font-semibold text-cyan-200 truncate">
                          {asset.name}
                        </div>
                        <div className="text-[0.6875rem] text-slate-500 font-mono truncate">
                          {formatBytes(asset.size)} • {asset.mimeType}
                          {asset.createdBy ? ` • por ${asset.createdBy}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadAsset(asset)}
                        className="px-2 py-1 rounded bg-emerald-800/70 hover:bg-emerald-700 text-white text-[0.6875rem] font-semibold"
                        title="Baixar arquivo"
                      >
                        ⬇️ Baixar
                      </button>
                      {canUseSavePicker && (
                        <button
                          type="button"
                          onClick={() => saveAssetWithPicker(asset)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[0.6875rem] border border-slate-700"
                          title="Escolher pasta local para salvar (File System Access API)"
                        >
                          💾 Salvar em...
                        </button>
                      )}
                      {onDeleteAsset && (
                        <button
                          type="button"
                          onClick={() => onDeleteAsset(asset.id)}
                          className="px-1.5 py-1 rounded text-slate-500 hover:text-red-400 text-[0.6875rem]"
                          title="Remover asset"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* COMENTÁRIOS DA ATIVIDADE */}
        {!isNew && (
          <div className="p-2.5 rounded-xl bg-surface-sunken border border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200">
                💬 Comentários da Atividade ({(editingTask.comments || []).length})
              </span>
              <span className="text-[0.6875rem] text-slate-500">
                Agentes usam esses comentários como contexto ao atuar no card
              </span>
            </div>

            {Array.isArray(editingTask.comments) && editingTask.comments.length > 0 ? (
              <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar">
                {editingTask.comments.map((c, idx) => {
                  const badgeCls =
                    c.role === 'qa'
                      ? 'text-cyan-300 border-cyan-800/60 bg-cyan-950/20'
                      : c.role === 'agent'
                      ? 'text-amber-300 border-amber-800/50 bg-amber-950/15'
                      : 'text-blue-300 border-blue-800/50 bg-blue-950/15';
                  const icon = c.role === 'qa' ? '🔍' : c.role === 'agent' ? '🤖' : '👤';

                  return (
                    <div
                      key={c.id || `${c.at}-${idx}`}
                      className={`p-2 rounded-lg border text-[0.725rem] space-y-0.5 ${badgeCls}`}
                    >
                      <div className="flex items-center justify-between text-[0.6875rem] font-mono opacity-85">
                        <span className="font-bold">
                          {icon} {c.author || 'Sistema'}
                        </span>
                        <span>{c.at || ''}</span>
                      </div>
                      <p className="text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
                        {c.text}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[0.725rem] text-slate-500 italic">
                Nenhum comentário ainda. Ao executar ou revisar, os agentes registram aqui um resumo objetivo do que foi feito.
              </p>
            )}

            {onAddComment && (
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === 'Enter' && commentDraft.trim()) {
                      e.preventDefault();
                      const txt = commentDraft.trim();
                      setCommentDraft('');
                      await onAddComment(editingTask.id, txt);
                    }
                  }}
                  placeholder="Adicionar comentário ou orientação para os agentes..."
                  className="flex-1 bg-surface-panel border border-slate-800 px-2.5 py-1.5 rounded-lg text-[0.725rem] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  disabled={!commentDraft.trim()}
                  onClick={async () => {
                    const txt = commentDraft.trim();
                    if (!txt) return;
                    setCommentDraft('');
                    await onAddComment(editingTask.id, txt);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-600 disabled:opacity-40 text-slate-200 hover:text-white text-[0.6875rem] font-bold transition-colors"
                >
                  💬 Comentar
                </button>
              </div>
            )}
          </div>
        )}

        {/* SUB-ATIVIDADES RELACIONADAS */}
        {!isNew && (() => {
          const childTasks = allTasks.filter((t) => t.parentTaskId === editingTask.id);
          if (childTasks.length === 0) return null;
          const doneCount = childTasks.filter(
            (t) => normalizeTaskStatus(t.status) === 'completed'
          ).length;

          return (
            <div className="p-2.5 rounded-xl bg-surface-sunken border border-purple-800/50 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-purple-300">
                  🧩 Sub-atividades Relacionadas ({doneCount}/{childTasks.length} concluídas)
                </span>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar">
                {childTasks.map((sub) => {
                  const meta = KANBAN_STATUS_META[normalizeTaskStatus(sub.status)];
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => onSelectTask?.(sub)}
                      className="w-full text-left p-2 rounded-lg bg-surface-panel hover:border-amber-500/60 border border-slate-800/80 flex items-center justify-between gap-2 transition-all"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span>{meta?.emoji || '📋'}</span>
                        <span className="font-semibold text-slate-200 truncate">{sub.title}</span>
                      </div>
                      <span className="text-[0.6875rem] font-mono text-amber-300 shrink-0">
                        {sub.assignee || 'Fila Geral'} • {meta?.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* HISTÓRICO E REPASSES */}
        {!isNew && Array.isArray(editingTask.history) && editingTask.history.length > 0 && (
          <div className="p-2.5 rounded-xl bg-surface-sunken border border-slate-800/80 space-y-1.5">
            <div className="font-bold text-slate-300">
              🕒 Histórico &amp; Repasses ({editingTask.history.length})
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto custom-scrollbar">
              {[...editingTask.history].reverse().map((item, idx) => {
                const toMeta = item.toStatus
                  ? KANBAN_STATUS_META[normalizeTaskStatus(item.toStatus)]
                  : null;
                const fromMeta = item.fromStatus
                  ? KANBAN_STATUS_META[normalizeTaskStatus(item.fromStatus)]
                  : null;
                return (
                  <div
                    key={`${item.at || ''}-${idx}`}
                    className="text-[0.6875rem] font-mono text-slate-400 flex items-center justify-between gap-2 border-b border-slate-800/50 pb-1 last:border-b-0 last:pb-0"
                  >
                    <div className="truncate">
                      <span className="text-slate-500">[{item.at}]</span>{' '}
                      <span className="text-amber-300">{item.actor || 'Sistema'}</span>{' '}
                      {toMeta && (
                        <span>
                          ({fromMeta ? `${fromMeta.label} → ` : ''}
                          {toMeta.label})
                        </span>
                      )}
                      {item.assignee && <span className="text-cyan-300"> • 👤 {item.assignee}</span>}
                      {item.note && <span className="text-slate-300"> — {item.note}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-slate-800 hover:bg-slate-700 py-2 rounded-lg font-bold text-slate-300"
          >
            Cancelar
          </button>
          {onRunTask && (isNew || normalizedStatus !== 'in_progress') && (
            <button
              type="button"
              onClick={() => onSave(editingTask, { pendingFiles, runImmediately: true })}
              disabled={isExecutionBusy || !hasValidTitle}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 py-2 rounded-lg font-bold text-white"
            >
              {isNew ? '▶ Criar e Executar' : '▶ Executar Agora'}
            </button>
          )}
          <button
            type="button"
            disabled={!hasValidTitle}
            onClick={() => onSave(editingTask, { pendingFiles, runImmediately: false })}
            className="flex-1 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-600 py-2 rounded-lg font-bold text-white"
          >
            {isNew ? '+ Criar Atividade' : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}
