// @vitest-environment jsdom
// Issue #2 — regression tests around the 120-minute limit (Practice #13, Task 04).
// Uses only the fictional catalog. Nothing here may change booking data (AC5).
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOMS, NOW } from './data/rooms.js';
import { checkRoomAvailability, REASONS } from './domain/availability.js';

const room = (id) => ROOMS.find((r) => r.id === id);
const check = (id, start, end) => checkRoomAvailability(room(id), { start, end }, NOW);

describe('Issue #2 — duration boundaries 0 / 120 / 121 (AC2)', () => {
  it('R1: 0 minutes (10:00–10:00) → unavailable, end must be after start', () => {
    expect(check('R310', 600, 600)).toEqual({ available: false, reason: REASONS.order });
  });
  it('R2: exactly 120 minutes (10:00–12:00) in a free room → available', () => {
    expect(check('R310', 600, 720)).toEqual({ available: true, reason: null });
  });
  it('R3: 121 minutes (10:00–12:01) in a free room → unavailable because of duration', () => {
    expect(check('R310', 600, 721)).toEqual({ available: false, reason: REASONS.duration });
  });
});

describe('Issue #2 — the other rules are not affected (AC3, AC4)', () => {
  it('R4: overlap — Seminar Room 101 is booked 11:00–12:00, so 11:30–12:30 → unavailable', () => {
    expect(check('R101', 690, 750)).toEqual({ available: false, reason: REASONS.overlap });
  });
  it('R5: adjacent — 10:00–11:00 and 12:00–13:00 only touch the booking → available', () => {
    expect(check('R101', 600, 660).available).toBe(true);
    expect(check('R101', 720, 780).available).toBe(true);
  });
  it('R6: blocked — Auditorium A is blocked even in free time → unavailable', () => {
    expect(check('AUD1', 600, 660)).toEqual({ available: false, reason: REASONS.blocked });
  });
  it('R7: too long AND blocked — the duration rule is reported first (unchanged order)', () => {
    expect(check('AUD1', 600, 721).reason).toBe(REASONS.duration);
  });
});

describe('Issue #2 — existing bookings stay unchanged (AC5)', () => {
  it('R8: running every check above leaves the fictional catalog exactly as it was', () => {
    const before = JSON.stringify(ROOMS);
    [[600, 600], [600, 720], [600, 721], [690, 750], [720, 780]].forEach(([s, e]) =>
      ROOMS.forEach((r) => checkRoomAvailability(r, { start: s, end: e }, NOW)));
    expect(JSON.stringify(ROOMS)).toBe(before);
  });
});

describe('Issue #2 — what the student sees on the page for 121 minutes (AC6)', () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  const $ = (id) => document.getElementById(id);

  beforeEach(async () => {
    document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
    vi.resetModules();
    await import('./main.js');
  });

  function checkTime(roomId, start, end) {
    const radio = document.querySelector(`#rooms input[value="${roomId}"]`);
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
    $('start').value = start;
    $('end').value = end;
    $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return $('result').textContent.replace(/\s+/g, ' ').trim();
  }

  it('R9: 10:00–12:01 shows the length, the limit and a fix', () => {
    const text = checkTime('R310', '10:00', '12:01');
    expect($('result').className).toBe('no');
    expect(text).toMatch(/121 minutes/);
    expect(text).toMatch(/maximum is 120 minutes/);
    expect(text).toMatch(/shorten it by 1 minute/);
  });
  it('R10: 10:00–12:00 (exactly 120) is still shown as available', () => {
    expect(checkTime('R310', '10:00', '12:00')).toMatch(/^Available/);
  });
});
