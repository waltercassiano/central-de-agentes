export const KANBAN_STATUS_META = {
  pending: { id: 'pending', label: 'A Fazer', emoji: '📥' },
  waiting: { id: 'waiting', label: 'Aguardando', emoji: '⏸️' },
  in_progress: { id: 'in_progress', label: 'Em Execução', emoji: '⚙️' },
  qa: { id: 'qa', label: 'Qualidade', emoji: '🔍' },
  completed: { id: 'completed', label: 'Concluídas', emoji: '✅' },
};

const VALID_STATUSES = new Set(Object.keys(KANBAN_STATUS_META));

export function normalizeTaskStatus(status) {
  if (status === 'waiting_admin') return 'waiting';
  if (VALID_STATUSES.has(status)) return status;
  return 'pending';
}

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return window.Notification.permission || 'default';
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return getNotificationPermission();
  }
}

export function notifyTaskStatusChange({
  task,
  fromStatus,
  toStatus,
  note = '',
  enabled = true,
  onClick,
}) {
  if (!task) return null;
  const normalizedTo = normalizeTaskStatus(toStatus);
  const normalizedFrom = fromStatus ? normalizeTaskStatus(fromStatus) : null;

  if (normalizedFrom === normalizedTo) return null;

  const toMeta = KANBAN_STATUS_META[normalizedTo] || KANBAN_STATUS_META.pending;
  const fromMeta = normalizedFrom ? KANBAN_STATUS_META[normalizedFrom] : null;

  const title = `${toMeta.emoji} Kanban: ${toMeta.label}`;
  const transitionLabel = fromMeta ? `${fromMeta.label} → ${toMeta.label}` : toMeta.label;
  const assigneeLabel = task.assignee || 'Fila Geral';
  const noteSuffix = note ? ` — ${note}` : '';
  const body = `"${task.title}" • ${transitionLabel} • 👤 ${assigneeLabel}${noteSuffix}`;

  if (enabled && isNotificationSupported() && window.Notification.permission === 'granted') {
    try {
      const notification = new window.Notification(title, {
        body,
        tag: `kanban-${task.id}-${normalizedTo}`,
        silent: false,
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
        onClick?.(task);
      };
    } catch {
      // Browser may block Notification constructor in restricted contexts
    }
  }

  return {
    title,
    body,
    fromStatus: normalizedFrom,
    toStatus: normalizedTo,
    taskId: task.id,
  };
}
