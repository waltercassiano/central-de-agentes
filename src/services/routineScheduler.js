const DAY_SHORT_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/**
 * Parses a local 'YYYY-MM-DDTHH:mm' string into a local epoch timestamp (ms), or returns null.
 */
export function parseLocalDateTime(str) {
  if (!str || typeof str !== 'string') return null;
  const match = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const [, y, m, d, hh, mm, ss] = match;
  const dt = new Date(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh),
    Number(mm),
    ss ? Number(ss) : 0,
    0
  );
  const ts = dt.getTime();
  return Number.isNaN(ts) ? null : ts;
}

function parseTimeOfDay(str, fallbackHour = 8, fallbackMin = 0) {
  const match = String(str || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { hh: fallbackHour, mm: fallbackMin };
  const hh = Math.max(0, Math.min(23, Number(match[1])));
  const mm = Math.max(0, Math.min(59, Number(match[2])));
  return { hh, mm };
}

function clampToActiveWindow(targetMs, routine) {
  if (!routine?.useActiveWindow) return targetMs;
  const start = parseTimeOfDay(routine.windowStart, 8, 0);
  const end = parseTimeOfDay(routine.windowEnd, 18, 0);
  const startMin = start.hh * 60 + start.mm;
  const endMin = end.hh * 60 + end.mm;
  if (endMin <= startMin) return targetMs;

  const d = new Date(targetMs);
  const curMin = d.getHours() * 60 + d.getMinutes();

  if (curMin < startMin) {
    d.setHours(start.hh, start.mm, 0, 0);
    return d.getTime();
  }
  if (curMin >= endMin) {
    d.setDate(d.getDate() + 1);
    d.setHours(start.hh, start.mm, 0, 0);
    return d.getTime();
  }
  return targetMs;
}

/**
 * Returns true if a routine has reached its endDate or maxRuns limit.
 */
export function isRoutineExpired(routine, nowMs = Date.now()) {
  if (!routine) return false;
  const endMs = parseLocalDateTime(routine.endDate);
  if (endMs !== null && nowMs > endMs) return true;
  const maxRuns = Number(routine.maxRuns) || 0;
  if (maxRuns > 0 && (routine.runCount || 0) >= maxRuns) return true;
  return false;
}

/**
 * Computes the next scheduled execution timestamp (ms) for a routine, or null if paused/expired.
 */
export function computeNextRunAt(routine, fromMs = Date.now()) {
  if (!routine || !routine.enabled || isRoutineExpired(routine, fromMs)) {
    return null;
  }

  const startMs = parseLocalDateTime(routine.startDate);
  const endMs = parseLocalDateTime(routine.endDate);
  const scheduleType = routine.scheduleType || 'interval';
  let candidate = null;

  if (scheduleType === 'interval') {
    const unitMs =
      routine.intervalUnit === 'days'
        ? 86400000
        : routine.intervalUnit === 'hours'
        ? 3600000
        : 60000;
    const stepMs = Math.max(1, Number(routine.intervalValue) || 1) * unitMs;

    if (startMs !== null && startMs > fromMs && !routine.lastRunAt) {
      candidate = routine.useActiveWindow ? clampToActiveWindow(startMs, routine) : startMs;
    } else {
      const base = Math.max(fromMs, startMs !== null ? startMs : 0);
      candidate = base + stepMs;
      if (routine.useActiveWindow) {
        candidate = clampToActiveWindow(candidate, routine);
      }
    }
  } else if (scheduleType === 'daily') {
    const { hh, mm } = parseTimeOfDay(routine.timeOfDay, 8, 0);
    const minBase = Math.max(fromMs + 1, startMs !== null ? startMs : 0);
    const d = new Date(minBase);
    d.setHours(hh, mm, 0, 0);
    if (d.getTime() < minBase || d.getTime() <= fromMs) {
      d.setDate(d.getDate() + 1);
    }
    candidate = d.getTime();
  } else if (scheduleType === 'weekly') {
    const { hh, mm } = parseTimeOfDay(routine.timeOfDay, 8, 0);
    const allowedDays =
      Array.isArray(routine.daysOfWeek) && routine.daysOfWeek.length > 0
        ? routine.daysOfWeek.map(Number)
        : [1, 2, 3, 4, 5];
    const minBase = Math.max(fromMs + 1, startMs !== null ? startMs : 0);

    for (let offset = 0; offset <= 7; offset++) {
      const d = new Date(minBase);
      d.setDate(d.getDate() + offset);
      d.setHours(hh, mm, 0, 0);
      if (allowedDays.includes(d.getDay()) && d.getTime() >= minBase && d.getTime() > fromMs) {
        candidate = d.getTime();
        break;
      }
    }
  }

  if (candidate === null) return null;
  if (endMs !== null && candidate > endMs) return null;
  return candidate;
}

/**
 * Resolves the display lifecycle status of a routine: 'completed' | 'paused' | 'scheduled' | 'active'.
 */
export function resolveRoutineStatus(routine, nowMs = Date.now()) {
  if (isRoutineExpired(routine, nowMs) || routine?.status === 'completed') {
    return 'completed';
  }
  if (!routine?.enabled) {
    return 'paused';
  }
  const startMs = parseLocalDateTime(routine.startDate);
  if (startMs !== null && startMs > nowMs) {
    return 'scheduled';
  }
  return 'active';
}

/**
 * Formats a human-readable summary of the routine frequency.
 */
export function formatRoutineScheduleSummary(routine) {
  if (!routine) return '';
  const type = routine.scheduleType || 'interval';
  if (type === 'interval') {
    const val = Math.max(1, Number(routine.intervalValue) || 1);
    const unitLabel =
      routine.intervalUnit === 'days'
        ? val === 1
          ? 'dia'
          : 'dias'
        : routine.intervalUnit === 'hours'
        ? val === 1
          ? 'hora'
          : 'horas'
        : val === 1
        ? 'minuto'
        : 'minutos';
    const win = routine.useActiveWindow
      ? ` (${routine.windowStart || '08:00'}–${routine.windowEnd || '18:00'})`
      : '';
    return `A cada ${val} ${unitLabel}${win}`;
  }
  if (type === 'daily') {
    return `Diário às ${routine.timeOfDay || '08:00'}`;
  }
  const days =
    Array.isArray(routine.daysOfWeek) && routine.daysOfWeek.length > 0
      ? [...routine.daysOfWeek]
          .sort((a, b) => a - b)
          .map((d) => DAY_SHORT_LABELS[d] || '')
          .filter(Boolean)
          .join(', ')
      : 'Seg–Sex';
  return `${days} às ${routine.timeOfDay || '08:00'}`;
}

/**
 * Formats a timestamp or local datetime string into compact DD/MM HH:mm.
 */
export function formatShortDateTime(msOrStr) {
  if (!msOrStr) return '';
  const ms = typeof msOrStr === 'number' ? msOrStr : parseLocalDateTime(msOrStr);
  if (!ms) return '';
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mo} ${hh}:${mi}`;
}

/**
 * Formats relative countdown to targetMs in Portuguese.
 */
export function formatRelativeTime(targetMs, nowMs = Date.now()) {
  if (!targetMs) return '—';
  const diffSec = Math.round((targetMs - nowMs) / 1000);
  if (diffSec <= 0) return 'agora';
  if (diffSec < 60) return `em ${diffSec}s`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `em ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (diffHours < 24) {
    return remMin > 0 ? `em ${diffHours}h ${remMin}m` : `em ${diffHours}h`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `em ${diffDays}d ${diffHours % 24}h`;
}

/**
 * Renders the prompt for a routine execution, expanding {{DATA}}, {{HORA}}, {{RUN}}
 * and optionally attaching the previous completed task result for incremental comparison.
 */
export function renderRoutinePrompt(
  routine,
  { runNumber = 1, lastCompletedTask = null, now = new Date() } = {}
) {
  const dd = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');

  const dateStr = `${dd}/${mo}/${yyyy}`;
  const timeStr = `${hh}:${mi}`;

  const rawDesc = String(routine?.description || routine?.title || '').trim();
  let rendered = rawDesc
    .replace(/\{\{\s*DATA\s*\}\}/gi, dateStr)
    .replace(/\{\{\s*HORA\s*\}\}/gi, timeStr)
    .replace(/\{\{\s*RUN\s*\}\}/gi, `#${runNumber}`);

  if (routine?.includeLastResult && lastCompletedTask?.result) {
    const prevResult = String(lastCompletedTask.result).trim();
    const truncated =
      prevResult.length > 3500
        ? prevResult.slice(0, 3500) + '\n... [resultado anterior truncado]'
        : prevResult;
    const prevLabel = lastCompletedTask.routineRunNumber
      ? `Execução #${lastCompletedTask.routineRunNumber}`
      : lastCompletedTask.title;

    rendered += `\n\n---\n### 🧠 Memória da Última Análise Concluída (${prevLabel} — ${
      lastCompletedTask.completedAt || lastCompletedTask.createdAt || ''
    }):\n${truncated}\n\n**Instrução comparativa:** Compare os achados atuais com a análise anterior acima e destaque explicitamente o que mudou, evoluiu ou permanece igual.`;
  }

  return rendered;
}

/**
 * Starts a background Web Worker ticker (falls back to window.setInterval if blocked)
 * so scheduled routine checks are not frozen while the tab is in background.
 */
export function createRoutineTickerWorker(intervalMs = 15000, onTick) {
  let worker = null;
  let blobUrl = null;
  let fallbackTimer = null;

  try {
    const code = `setInterval(function(){ postMessage('tick'); }, ${Math.max(2000, intervalMs)});`;
    const blob = new Blob([code], { type: 'application/javascript' });
    blobUrl = URL.createObjectURL(blob);
    worker = new Worker(blobUrl);
    worker.onmessage = () => {
      onTick?.();
    };
    worker.onerror = () => {
      if (worker) {
        worker.terminate();
        worker = null;
      }
      if (!fallbackTimer) {
        fallbackTimer = window.setInterval(() => onTick?.(), intervalMs);
      }
    };
  } catch {
    fallbackTimer = window.setInterval(() => onTick?.(), intervalMs);
  }

  return () => {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      blobUrl = null;
    }
    if (fallbackTimer) {
      window.clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
  };
}

/**
 * Acquires a short-lived localStorage lock to prevent duplicate triggers across multiple open tabs.
 */
export function acquireRoutineRunLock(routineId, ttlMs = 15000) {
  if (!routineId) return false;
  const key = `routine_run_lock_${routineId}`;
  const now = Date.now();
  try {
    const existing = Number(localStorage.getItem(key) || '0');
    if (existing && now - existing < ttlMs) {
      return false;
    }
    localStorage.setItem(key, String(now));
    return true;
  } catch {
    return true;
  }
}
