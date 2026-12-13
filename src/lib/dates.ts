export function formatRelativeOrDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDueBadge(iso: string | null): {
  label: string;
  isOverdue: boolean;
  isDueSoon: boolean;
} | null {
  if (!iso) return null;
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return null;

  const now = new Date();
  const diffMs = due.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  const formatted = due.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  if (diffMs < 0) {
    return { label: `Past due · ${formatted}`, isOverdue: true, isDueSoon: false };
  }
  if (diffHours <= 48) {
    return { label: `Due soon · ${formatted}`, isOverdue: false, isDueSoon: true };
  }
  return { label: `Due ${formatted}`, isOverdue: false, isDueSoon: false };
}

export function parseDueDateInput(input: string): {
  iso: string | null;
  error: string | null;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { iso: null, error: null };
  }

  // Accept YYYY-MM-DD or YYYY-MM-DD HH:MM
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const dateTimeMatch = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/.exec(trimmed);

  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    const dt = new Date(Number(y), Number(m) - 1, Number(d), 23, 59, 0, 0);
    if (
      Number.isNaN(dt.getTime()) ||
      dt.getFullYear() !== Number(y) ||
      dt.getMonth() !== Number(m) - 1 ||
      dt.getDate() !== Number(d)
    ) {
      return { iso: null, error: 'Enter a valid date like 2026-12-15.' };
    }
    return { iso: dt.toISOString(), error: null };
  }

  if (dateTimeMatch) {
    const [, y, m, d, hh, mm] = dateTimeMatch;
    if (Number(hh) > 23 || Number(mm) > 59) {
      return { iso: null, error: 'Time must be between 00:00 and 23:59.' };
    }
    const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0);
    if (
      Number.isNaN(dt.getTime()) ||
      dt.getFullYear() !== Number(y) ||
      dt.getMonth() !== Number(m) - 1 ||
      dt.getDate() !== Number(d)
    ) {
      return { iso: null, error: 'Enter a valid date and time (YYYY-MM-DD HH:MM).' };
    }
    return { iso: dt.toISOString(), error: null };
  }

  return {
    iso: null,
    error: 'Use YYYY-MM-DD or YYYY-MM-DD HH:MM (for example, 2026-12-15 09:00).',
  };
}

export function toDueInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

export function makePresetDueInput(daysAhead: number, hour = 9, minute = 0): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  dt.setHours(hour, minute, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
