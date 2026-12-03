import { describe, it, expect, beforeEach } from 'vitest';
import { canBook, checkBooking, toMinutes } from './booking.js';

// Default fixture (Practice #07, slide 13): fixed clock, fresh data per test.
let fixture;
beforeEach(() => {
  fixture = { now: 540, blocked: false, bookings: [{ start: 600, end: 660 }] };
});
const check = (start, end, changes = {}) => canBook({ ...fixture, start, end, ...changes });

describe('AC1 — valid range and future start', () => {
  it('T02: 540–570 starts exactly now → false', () => expect(check(540, 570)).toBe(false));
  it('T03: 720–720 zero duration → false', () => expect(check(720, 720)).toBe(false));
  it('T04: 750–720 reversed → false', () => expect(check(750, 720)).toBe(false));
  it('T05: 1380–1441 past day end → false', () => expect(check(1380, 1441)).toBe(false));
});

describe('AC2 — maximum duration 120 minutes', () => {
  it('T06: 720–840 exactly 120 min → true', () => expect(check(720, 840)).toBe(true));
  it('T07: 720–841 121 min → false', () => expect(check(720, 841)).toBe(false));
});

describe('AC3 — blocked room', () => {
  it('T13: 660–720 with blocked = true → false', () =>
    expect(check(660, 720, { blocked: true })).toBe(false));
});

describe('AC4 — overlaps (touching endpoints are allowed)', () => {
  it('T01: 660–720 touching after → true', () => expect(check(660, 720)).toBe(true));
  it('T08: 570–600 touching before → true', () => expect(check(570, 600)).toBe(true));
  it('T09: 630–690 partial overlap → false', () => expect(check(630, 690)).toBe(false));
  it('T10: 570–690 contains booking → false', () => expect(check(570, 690)).toBe(false));
  it('T11: 615–645 inside booking → false', () => expect(check(615, 645)).toBe(false));
  it('T12: 600–660 identical interval → false', () => expect(check(600, 660)).toBe(false));
  it('T14: 630–690 with bookings = [] → true', () =>
    expect(check(630, 690, { bookings: [] })).toBe(true));
});

describe('AC5 — booking data is preserved', () => {
  it('T15: an Available decision does not change bookings', () => {
    const before = structuredClone(fixture.bookings);
    expect(check(660, 720)).toBe(true);
    expect(fixture.bookings).toEqual(before);
  });
  it('T16: an Unavailable decision does not change bookings', () => {
    const before = structuredClone(fixture.bookings);
    expect(check(630, 690)).toBe(false);
    expect(fixture.bookings).toEqual(before);
  });
});

describe('Own justified cases', () => {
  // Justification: the window between two bookings touches both ends — catches
  // an off-by-one on either side of the overlap check at the same time.
  it('T17: 660–720 between 600–660 and 720–780 → true', () =>
    expect(check(660, 720, { bookings: [{ start: 600, end: 660 }, { start: 720, end: 780 }] })).toBe(true));
  // Justification: a request that ends exactly at midnight (1440) is still the same day.
  it('T18: 1380–1440 ends exactly at day end → true', () => expect(check(1380, 1440)).toBe(true));
});

describe('UI helper — toMinutes', () => {
  it('T19: "10:30" → 630, invalid text → NaN', () => {
    expect(toMinutes('10:30')).toBe(630);
    expect(toMinutes('25:00')).toBeNaN();
    expect(toMinutes('abc')).toBeNaN();
  });
});

describe('Reasons for unavailable requests', () => {
  const reasonFor = (start, end, changes = {}) => checkBooking({ ...fixture, start, end, ...changes }).reason;
  it('reports no reason when available', () => {
    expect(checkBooking({ ...fixture, start: 660, end: 720 })).toEqual({ available: true, reason: null });
  });
  it('reports a day-end request as out of range, not as an overlap', () => {
    expect(reasonFor(1380, 1441)).toBe('Times must fall within the same day.');
  });
  it('reports an invalid time as such', () => {
    expect(reasonFor(NaN, 720)).toBe('Enter both times as HH:MM.');
  });
  it('reports reversed times', () => {
    expect(reasonFor(750, 720)).toBe('End time must be after start time.');
  });
  it('reports a start that is not in the future', () => {
    expect(reasonFor(540, 570)).toBe('Start time must be in the future.');
  });
  it('reports a duration over 120 minutes', () => {
    expect(reasonFor(720, 841)).toBe('Maximum duration is 120 minutes.');
  });
  it('reports a blocked room', () => {
    expect(reasonFor(660, 720, { blocked: true })).toBe('This room is blocked.');
  });
  it('reports an overlap', () => {
    expect(reasonFor(630, 690)).toBe('Overlaps an existing booking.');
  });
});

describe('Acceptance regression scenarios', () => {
  // AC1: a start before the fixed clock (09:00) is rejected.
  it('past time: 480–510 starts before now → unavailable with a future-start reason', () => {
    expect(check(480, 510)).toBe(false);
    expect(checkBooking({ ...fixture, start: 480, end: 510 }).reason).toBe('Start time must be in the future.');
  });
  // AC1: an end before the start is rejected, even in free time.
  it('reversed interval: 780–720 → unavailable', () => {
    expect(check(780, 720)).toBe(false);
  });
  // AC2: 121 minutes is rejected even when the slot is free.
  it('121-minute duration: 700–821 in free time → unavailable', () => {
    expect(check(700, 821)).toBe(false);
  });
  // AC3: a blocked room is rejected even when the slot is free.
  it('blocked room: 720–780 free but blocked → unavailable', () => {
    expect(check(720, 780, { blocked: true })).toBe(false);
  });
  // AC4: a request that runs into an existing booking is rejected.
  it('overlap: 650–700 runs into 600–660 → unavailable', () => {
    expect(check(650, 700)).toBe(false);
  });
  // AC4: a request that only meets an existing booking at an endpoint is allowed.
  it('touching endpoints: 660–720 starts exactly when 600–660 ends → available', () => {
    expect(check(660, 720)).toBe(true);
  });
  // AC5: neither an available nor an unavailable decision changes the fixture.
  it('unchanged fixtures: whole fixture is identical after both outcomes', () => {
    const before = structuredClone(fixture);
    check(660, 720);
    check(650, 700);
    expect(fixture).toEqual(before);
  });
});

describe('Regression tests for BUG-A and BUG-B (Practice #08)', () => {
  // BUG-A: `<=`/`>=` treated touching endpoints as an overlap.
  it('R01: touching on both sides of two bookings is still Available', () => {
    const bookings = [{ start: 600, end: 660 }, { start: 720, end: 780 }];
    expect(canBook({ start: 660, end: 720, now: 540, blocked: false, bookings })).toBe(true);
    expect(canBook({ start: 780, end: 840, now: 540, blocked: false, bookings })).toBe(true);
  });
  // BUG-B: an Available decision pushed the request into the caller's array.
  it('R02: works with a frozen bookings array (no mutation possible)', () => {
    const bookings = Object.freeze([Object.freeze({ start: 600, end: 660 })]);
    expect(canBook({ start: 720, end: 780, now: 540, blocked: false, bookings })).toBe(true);
  });
  it('R03: asking twice gives the same answer and keeps the same length', () => {
    const args = { start: 720, end: 780, now: 540, blocked: false, bookings: [{ start: 600, end: 660 }] };
    expect(canBook(args)).toBe(true);
    expect(canBook(args)).toBe(true);
    expect(args.bookings).toHaveLength(1);
  });
});
