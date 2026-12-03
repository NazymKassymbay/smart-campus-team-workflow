// Smart Campus — room availability rules (AC1–AC5).
// Times are whole minutes after midnight on the same day (0–1440).

export const MAX_DURATION = 120;
export const DAY_END = 1440;

export const REASONS = Object.freeze({
  invalid: 'Enter both times as HH:MM.',
  order: 'End time must be after start time.',
  range: 'Times must fall within the same day.',
  past: 'Start time must be in the future.',
  duration: `Maximum duration is ${MAX_DURATION} minutes.`,
  blocked: 'This room is blocked.',
  overlap: 'Overlaps an existing booking.',
});

/**
 * Decide whether a single room can be booked for [start, end).
 * Returns { available, reason } where reason is null when available.
 * Must never change the `bookings` array or its objects (AC5).
 */
export function checkBooking({ start, end, now, blocked, bookings }) {
  const unavailable = (reason) => ({ available: false, reason });

  if (!Number.isInteger(start) || !Number.isInteger(end)) return unavailable(REASONS.invalid);

  // AC1: start must be before end, inside the day, and strictly in the future
  if (start >= end) return unavailable(REASONS.order);
  if (start < 0 || end > DAY_END) return unavailable(REASONS.range);
  if (start <= now) return unavailable(REASONS.past);

  // AC2: maximum duration is 120 minutes (exactly 120 is allowed)
  if (end - start > MAX_DURATION) return unavailable(REASONS.duration);

  // AC3: a blocked room cannot be booked
  if (blocked) return unavailable(REASONS.blocked);

  // AC4: half-open intervals — touching endpoints are NOT an overlap
  if (bookings.some((b) => start < b.end && end > b.start)) return unavailable(REASONS.overlap);

  return { available: true, reason: null };
}

export function canBook(request) {
  return checkBooking(request).available;
}

/**
 * Room-level adapter for the catalog (F3, F5): runs the unchanged AC1–AC5 rule
 * with ONLY the chosen room's own `blocked` flag and `bookings`.
 */
export function checkRoomAvailability(room, { start, end }, now) {
  return checkBooking({ start, end, now, blocked: room.blocked, bookings: room.bookings });
}

/**
 * Practice #11: machine-readable reason code for a decision returned by checkBooking.
 * Read-only mapping — it never changes the decision. 'ok' when available.
 */
export function reasonCodeOf(decision) {
  if (decision.available) return 'ok';
  const code = Object.keys(REASONS).find((key) => REASONS[key] === decision.reason);
  return code ?? 'unknown';
}
