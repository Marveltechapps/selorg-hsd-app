export const nowClock = (): string => {
  const d = new Date();
  const h = d.getHours() % 12 || 12;
  const m = d.getMinutes().toString().padStart(2, '0');
  const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
  return `${h}:${m} ${ampm}`;
};

export const formatShift = (start: string, end: string) => `${start} — ${end}`;

export const formatClock = (value?: string | Date | null): string => {
  if (!value) {
    return nowClock();
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) {
    return String(value);
  }
  const h = d.getHours() % 12 || 12;
  const m = d.getMinutes().toString().padStart(2, '0');
  const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
  return `${h}:${m} ${ampm}`;
};

export const formatSlaLabel = (
  slaDueAt?: string | Date | null,
  targetTimeSeconds?: number | null,
): string => {
  if (slaDueAt) {
    const due = slaDueAt instanceof Date ? slaDueAt : new Date(slaDueAt);
    if (!Number.isNaN(due.getTime())) {
      const min = Math.max(0, Math.round((due.getTime() - Date.now()) / 60000));
      return `${min} min left`;
    }
  }
  if (targetTimeSeconds != null && Number.isFinite(targetTimeSeconds)) {
    return `${Math.max(0, Math.round(targetTimeSeconds / 60))} min`;
  }
  return '—';
};

export const formatExpiryShort = (value?: string | Date | null): string => {
  if (!value) {
    return '—';
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) {
    return String(value);
  }
  return d.toLocaleDateString(undefined, {day: '2-digit', month: 'short'});
};
