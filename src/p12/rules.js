// Smart Campus — Practice #12: the shared contract (code-based track).
// One fictional room, a fixed set of bookings, input = start time + duration + blocked flag.
// Layers: validation (validateRequest) -> availability (checkAvailability, reusing the
// unchanged Practice #07–#11 rule engine) -> message text. No DOM here.
import { checkBooking, reasonCodeOf, MAX_DURATION, DAY_END } from '../domain/availability.js';
import { toMinutes, formatMinutes } from '../domain/time.js';

/** Fictional data shared word-for-word with the low-code app (see CONTRACT.md). */
export const NOW = '09:00';
export const ROOM = Object.freeze({
  name: 'Room 204',
  bookings: Object.freeze([
    Object.freeze({ start: '10:00', end: '11:00' }),
    Object.freeze({ start: '13:00', end: '14:00' }),
  ]),
});

export const REASON = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  INVALID_INPUT: 'INVALID_INPUT',
  INVALID_DURATION: 'INVALID_DURATION',
  PAST_START: 'PAST_START',
  OUTSIDE_DAY: 'OUTSIDE_DAY',
  BLOCKED: 'BLOCKED',
  OVERLAP: 'OVERLAP',
});

const result = (available, reasonCode, message) => Object.freeze({ available, reasonCode, message });
const invalid = (reasonCode, message) => ({ ok: false, ...result(false, reasonCode, message) });

/** AC6 + AC1 + AC2: turn raw form values into minutes, or explain what is wrong. */
export function validateRequest({ start, duration }, now = NOW) {
  const startText = String(start ?? '').trim();
  const durationText = String(duration ?? '').trim();
  const startMin = toMinutes(startText);
  if (startText === '' || durationText === '' || Number.isNaN(startMin) || !/^-?\d+$/.test(durationText)) {
    return invalid(REASON.INVALID_INPUT, 'Enter a start time as HH:MM and a duration in whole minutes.');
  }
  const minutes = Number(durationText);
  if (minutes <= 0 || minutes > MAX_DURATION) {
    return invalid(REASON.INVALID_DURATION, `Duration must be between 1 and ${MAX_DURATION} minutes.`);
  }
  if (startMin <= toMinutes(now)) {
    return invalid(REASON.PAST_START, `Start time must be after the current time (${now}).`);
  }
  if (startMin + minutes > DAY_END) {
    return invalid(REASON.OUTSIDE_DAY, 'The booking must end by 24:00 on the same day.');
  }
  return { ok: true, start: startMin, end: startMin + minutes };
}

/**
 * AC1–AC5: the full decision. Never changes `room.bookings` (AC5).
 * @returns {{ available: boolean, reasonCode: string, message: string }}
 */
export function checkAvailability({ start, duration, blocked }, room = ROOM, now = NOW) {
  const valid = validateRequest({ start, duration }, now);
  if (!valid.ok) return result(valid.available, valid.reasonCode, valid.message);

  const bookings = room.bookings.map((b) => ({ start: toMinutes(b.start), end: toMinutes(b.end) }));
  const decision = checkBooking({ start: valid.start, end: valid.end, now: toMinutes(now), blocked: Boolean(blocked), bookings });
  const range = `${formatMinutes(valid.start)}–${formatMinutes(valid.end)}`;

  switch (reasonCodeOf(decision)) {
    case 'ok':
      return result(true, REASON.AVAILABLE, `${room.name} is free from ${range}.`);
    case 'blocked':
      return result(false, REASON.BLOCKED, `${room.name} is blocked and cannot be booked.`);
    case 'overlap': {
      const clash = room.bookings.find((b) => valid.start < toMinutes(b.end) && valid.end > toMinutes(b.start));
      return result(false, REASON.OVERLAP, `${range} overlaps the existing booking ${clash.start}–${clash.end}.`);
    }
    default: // cannot happen after validation; fail closed
      return result(false, REASON.INVALID_INPUT, decision.reason ?? 'The request could not be checked.');
  }
}
