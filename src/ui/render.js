// Smart Campus — presentation only: pure functions that turn data into HTML strings.
// No rules and no event handling live here, so every view is built in exactly one place.
import { formatMinutes, formatRange } from '../domain/time.js';
import { MAX_DURATION, reasonCodeOf } from '../domain/availability.js';

export const MESSAGES = {
  badAttendees: 'Enter the number of attendees (1 or more).',
  noMatch: 'No rooms match these requirements. Try fewer attendees or less equipment.',
  noRoom: 'Select a room to see its bookings.',
  noBookings: 'No bookings today.',
  chooseRoom: 'Choose a room first.',
};

export const renderIntro = (now) =>
  `Current time: <strong>${formatMinutes(now)}</strong>. Max ${MAX_DURATION} minutes per booking.`;

export const renderEquipmentOptions = (equipment) =>
  equipment
    .map((e) => `<label class="check"><input type="checkbox" name="equipment" value="${e.id}" /> ${e.label}</label>`)
    .join('');

const emptyState = (text) => `<p class="empty">${text}</p>`;

function renderRoom(room, selectedId, equipment) {
  const labels = room.equipment.map((id) => equipment.find((e) => e.id === id).label).join(', ');
  return `<label class="room"><input type="radio" name="room" value="${room.id}"${room.id === selectedId ? ' checked' : ''} />
        <span><strong>${room.name}</strong>${room.blocked ? ' <em class="tag">Blocked</em>' : ''}
        <small>${room.capacity} seats · ${labels}</small></span></label>`;
}

/** F4: `rooms === null` means the attendees input is invalid; [] means nothing matched. */
export function renderRoomList(rooms, selectedId, equipment) {
  if (rooms === null) return emptyState(MESSAGES.badAttendees);
  if (rooms.length === 0) return emptyState(MESSAGES.noMatch);
  return rooms.map((room) => renderRoom(room, selectedId, equipment)).join('');
}

export function renderBookingList(room) {
  if (!room) return `<li>${MESSAGES.noRoom}</li>`;
  if (room.bookings.length === 0) return `<li>${MESSAGES.noBookings}</li>`;
  return room.bookings.map((b) => `<li>${formatRange(b)}</li>`).join('');
}

/**
 * Issue #1: clearer feedback for a request longer than MAX_DURATION.
 * Presentation only — the decision and its reason code still come unchanged from checkBooking.
 * Example (10:00–12:01): "Too long: 10:00–12:01 is 121 minutes. The maximum is 120 minutes —
 * shorten it by 1 minute (for example 10:00–12:00)."
 */
export function durationFeedback({ start, end }) {
  const length = end - start;
  const over = length - MAX_DURATION;
  const suggestion = formatRange({ start, end: start + MAX_DURATION });
  return `Too long: ${formatRange({ start, end })} is ${length} minutes. `
    + `The maximum is ${MAX_DURATION} minutes — shorten it by ${over} minute${over === 1 ? '' : 's'} `
    + `(for example ${suggestion}).`;
}

/** One view model for every result: { className: 'ok' | 'no' | '', html }. */
export function resultView(room, request, decision) {
  if (!room) return { className: 'no', html: `Unavailable<small>${MESSAGES.chooseRoom}</small>` };
  if (decision.available) {
    return { className: 'ok', html: `Available<small>${room.name}: ${formatRange(request)} is free.</small>` };
  }
  const reason = reasonCodeOf(decision) === 'duration' ? durationFeedback(request) : decision.reason;
  return { className: 'no', html: `Unavailable<small>${room.name}: ${reason}</small>` };
}

export const EMPTY_RESULT = Object.freeze({ className: '', html: '' });
