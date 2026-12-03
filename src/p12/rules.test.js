// Practice #12, Task 05 — the eight shared test cases (T1–T8), code-based track.
import { describe, it, expect } from 'vitest';
import { checkAvailability, ROOM, REASON } from './rules.js';

const run = (start, duration, blocked = false) => checkAvailability({ start, duration, blocked });

describe('Practice #12 shared tests T1–T8 (code-based)', () => {
  it('T1: valid free interval 11:00 + 60 → Available', () => {
    expect(run('11:00', '60')).toEqual({ available: true, reasonCode: REASON.AVAILABLE, message: 'Room 204 is free from 11:00–12:00.' });
  });
  it('T2: overlap 10:30 + 60 with booking 10:00–11:00 → Unavailable', () => {
    expect(run('10:30', '60')).toMatchObject({ available: false, reasonCode: REASON.OVERLAP });
    expect(run('10:30', '60').message).toMatch(/overlaps the existing booking 10:00–11:00/);
  });
  it('T3: blocked room, free interval 11:00 + 60 → Unavailable', () => {
    expect(run('11:00', '60', true)).toMatchObject({ available: false, reasonCode: REASON.BLOCKED });
  });
  it('T4: duration 0 → validation error', () => {
    expect(run('11:00', '0')).toMatchObject({ available: false, reasonCode: REASON.INVALID_DURATION });
  });
  it('T5: duration 121 → validation error', () => {
    expect(run('11:00', '121')).toMatchObject({ available: false, reasonCode: REASON.INVALID_DURATION });
  });
  it('T6: past start 08:00 (now 09:00) → validation error', () => {
    expect(run('08:00', '30')).toMatchObject({ available: false, reasonCode: REASON.PAST_START });
  });
  it('T7: adjacent interval 11:00 + 120 (touches 10:00–11:00 and 13:00–14:00) → Available', () => {
    expect(run('11:00', '120')).toMatchObject({ available: true, reasonCode: REASON.AVAILABLE });
  });
  it('T8: booking data unchanged after all checks', () => {
    const before = JSON.stringify(ROOM);
    for (const [s, d, b] of [['11:00', '60'], ['10:30', '60'], ['11:00', '60', true], ['11:00', '0'], ['11:00', '121'], ['08:00', '30'], ['11:00', '120']]) run(s, d, b);
    expect(JSON.stringify(ROOM)).toBe(before);
    expect(Object.isFrozen(ROOM.bookings)).toBe(true);
  });
});

describe('Extra boundary and invalid-input checks (AC2, AC6)', () => {
  it('X1: duration 120 exactly is allowed; 1 minute is allowed', () => {
    expect(run('15:00', '120').available).toBe(true);
    expect(run('15:00', '1').available).toBe(true);
  });
  it('X2: empty / malformed input → INVALID_INPUT with a clear message', () => {
    for (const [s, d] of [['', '60'], ['11:00', ''], ['25:00', '60'], ['11am', '60'], ['11:00', '1.5'], ['11:00', 'abc']]) {
      const r = run(s, d);
      expect(r).toMatchObject({ available: false, reasonCode: REASON.INVALID_INPUT });
      expect(r.message).toMatch(/HH:MM/);
    }
  });
  it('X3: negative duration → INVALID_DURATION; start equal to now → PAST_START; past midnight → OUTSIDE_DAY', () => {
    expect(run('11:00', '-30').reasonCode).toBe(REASON.INVALID_DURATION);
    expect(run('09:00', '30').reasonCode).toBe(REASON.PAST_START);
    expect(run('23:30', '60').reasonCode).toBe(REASON.OUTSIDE_DAY);
  });
  it('X4: validation runs before the blocked flag (invalid input is reported even for a blocked room)', () => {
    expect(run('11:00', '0', true).reasonCode).toBe(REASON.INVALID_DURATION);
  });
});
