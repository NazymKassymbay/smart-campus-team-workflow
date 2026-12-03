// Assignment #04 — unit tests for the room catalog, filtering (F1–F4) and
// room-level availability (F3, F5), plus the required boundary cases.
import { describe, it, expect } from 'vitest';
import { ROOMS, EQUIPMENT, NOW } from './data/rooms.js';
import { filterRooms, matchesRequirements, parseAttendees } from './domain/filtering.js';
import { checkRoomAvailability } from './domain/availability.js';
import { formatMinutes, formatRange } from './domain/time.js';
import { renderRoomList, renderIntro, resultView, MESSAGES } from './ui/render.js';

const room = (id) => ROOMS.find((r) => r.id === id);
const ids = (rooms) => rooms.map((r) => r.id);
const check = (id, start, end) => checkRoomAvailability(room(id), { start, end }, NOW);

describe('Catalog — at least four fictional rooms with all required fields', () => {
  it('C1: ≥4 rooms, unique ids, each with id/name/capacity/equipment/blocked/bookings', () => {
    expect(ROOMS.length).toBeGreaterThanOrEqual(4);
    expect(new Set(ids(ROOMS)).size).toBe(ROOMS.length);
    const known = EQUIPMENT.map((e) => e.id);
    for (const r of ROOMS) {
      expect(typeof r.id).toBe('string');
      expect(typeof r.name).toBe('string');
      expect(Number.isInteger(r.capacity) && r.capacity > 0).toBe(true);
      expect(r.equipment.every((e) => known.includes(e))).toBe(true);
      expect(typeof r.blocked).toBe('boolean');
      expect(Array.isArray(r.bookings)).toBe(true);
    }
  });
  it('C2: AC5 — catalog and each room\'s bookings are frozen (cannot be mutated)', () => {
    expect(Object.isFrozen(ROOMS)).toBe(true);
    expect(Object.isFrozen(room('R204').bookings)).toBe(true);
    expect(Object.isFrozen(room('R204').bookings[0])).toBe(true);
    expect(() => room('R204').bookings.push({ start: 700, end: 720 })).toThrow(TypeError);
  });
});

describe('F1 — capacity filter (capacity >= attendees)', () => {
  it('F1a: exact capacity is enough — 20 attendees keeps Room 204 (20 seats)', () => {
    expect(matchesRequirements(room('R204'), { attendees: 20 })).toBe(true);
  });
  it('F1b: insufficient capacity — 21 attendees removes Room 204 (20 seats)', () => {
    expect(matchesRequirements(room('R204'), { attendees: 21 })).toBe(false);
  });
  it('F1c: 9 attendees → only rooms with ≥ 9 seats, in catalog order', () => {
    expect(ids(filterRooms(ROOMS, { attendees: 9 }))).toEqual(['R204', 'LAB3', 'AUD1']);
  });
  it('F1d: attendees input — whole number ≥ 1, otherwise rejected', () => {
    expect(parseAttendees('8')).toBe(8);
    expect(parseAttendees(' 1 ')).toBe(1);
    for (const bad of ['', '0', '-3', '2.5', 'abc']) expect(parseAttendees(bad)).toBeNull();
  });
});

describe('F2 — equipment filter (ALL selected items)', () => {
  it('F2a: projector + whiteboard → only rooms that have BOTH', () => {
    expect(ids(filterRooms(ROOMS, { attendees: 1, equipment: ['projector', 'whiteboard'] }))).toEqual(['R204', 'AUD1']);
  });
  it('F2b: having only some of the items is not enough (Computer Lab 3 lacks a whiteboard)', () => {
    expect(matchesRequirements(room('LAB3'), { attendees: 1, equipment: ['projector', 'whiteboard'] })).toBe(false);
  });
  it('F2c: no equipment selected → equipment does not restrict the list', () => {
    expect(ids(filterRooms(ROOMS, { attendees: 1, equipment: [] }))).toEqual(ids(ROOMS));
  });
  it('F2d: filtering never changes the catalog', () => {
    const before = structuredClone(ROOMS);
    filterRooms(ROOMS, { attendees: 30, equipment: ['computers'] });
    expect(ROOMS).toEqual(before);
  });
});

describe('F3 — a blocked room is never available', () => {
  it('F3a: Auditorium A (blocked) in completely free time → unavailable, blocked reason', () => {
    expect(check('AUD1', 600, 660)).toEqual({ available: false, reason: 'This room is blocked.' });
  });
  it('F3b: a blocked room can still be listed by the filter but never checks as available', () => {
    expect(ids(filterRooms(ROOMS, { attendees: 100 }))).toEqual(['AUD1']);
    for (const [s, e] of [[600, 660], [720, 840], [1300, 1400]]) expect(check('AUD1', s, e).available).toBe(false);
  });
});

describe('F4 — empty state when nothing matches', () => {
  it('F4a: 121 attendees → no rooms, and the list shows the empty-state message', () => {
    const rooms = filterRooms(ROOMS, { attendees: 121 });
    expect(rooms).toEqual([]);
    expect(renderRoomList(rooms, null, EQUIPMENT)).toContain(MESSAGES.noMatch);
  });
  it('F4b: invalid attendees shows its own message, not the "no match" one', () => {
    expect(renderRoomList(null, null, EQUIPMENT)).toContain(MESSAGES.badAttendees);
  });
});

describe('F5 — the check uses ONLY the chosen room\'s bookings', () => {
  it('F5a: 10:30–11:30 overlaps Room 204 (10:00–11:00) but is free in Computer Lab 3', () => {
    expect(check('R204', 630, 690).available).toBe(false);
    expect(check('LAB3', 630, 690).available).toBe(true);
  });
  it('F5b: 12:00–13:00 is free in Room 204 but overlaps Computer Lab 3 (12:00–14:00)', () => {
    expect(check('R204', 720, 780).available).toBe(true);
    expect(check('LAB3', 720, 780)).toEqual({ available: false, reason: 'Overlaps an existing booking.' });
  });
  it('F5c: the result text names the room that was checked', () => {
    const view = resultView(room('LAB3'), { start: 630, end: 690 }, check('LAB3', 630, 690));
    expect(view).toEqual({ className: 'ok', html: 'Available<small>Computer Lab 3: 10:30–11:30 is free.</small>' });
  });
});

describe('Boundaries on catalog rooms (AC2, AC4 through the new adapter)', () => {
  it('B1: exactly 120 minutes in an empty room → available; 121 → unavailable', () => {
    expect(check('R310', 600, 720).available).toBe(true);
    expect(check('R310', 600, 721)).toEqual({ available: false, reason: 'Maximum duration is 120 minutes.' });
  });
  it('B2: touching Seminar Room 101 (11:00–12:00) at either end → available', () => {
    expect(check('R101', 600, 660).available).toBe(true); // ends exactly when the booking starts
    expect(check('R101', 720, 780).available).toBe(true); // starts exactly when the booking ends
  });
  it('B3: overlapping Seminar Room 101 by one minute at either end → unavailable', () => {
    expect(check('R101', 600, 661).available).toBe(false);
    expect(check('R101', 719, 780).available).toBe(false);
  });
});

describe('Single source of truth for page text (refactoring check)', () => {
  it('S1: the intro is generated from NOW and MAX_DURATION, not hard-coded HTML', () => {
    expect(renderIntro(NOW)).toBe('Current time: <strong>09:00</strong>. Max 120 minutes per booking.');
  });
  it('S2: formatMinutes/formatRange are the inverse of the time parser', () => {
    expect(formatMinutes(540)).toBe('09:00');
    expect(formatRange({ start: 600, end: 660 })).toBe('10:00–11:00');
  });
});
