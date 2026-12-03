// Smart Campus — the ONE place that converts between "HH:MM" text and minutes.

/** Convert "HH:MM" into minutes after midnight; NaN for invalid input. */
export function toMinutes(text) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(text).trim());
  if (!match) return NaN;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes !== 0)) return NaN;
  return hours * 60 + minutes;
}

/** 540 → "09:00". */
export function formatMinutes(minutes) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** { start: 600, end: 660 } → "10:00–11:00". */
export function formatRange({ start, end }) {
  return `${formatMinutes(start)}–${formatMinutes(end)}`;
}
