// Issue #1 — clearer feedback for a booking longer than 120 minutes.
// Only the text shown to the user changes; the decision from checkBooking stays the same.
import { describe, it, expect } from 'vitest';
import { checkBooking, REASONS } from '../domain/availability.js';
import { durationFeedback, resultView } from './render.js';

const NOW = 540; // 09:00, same fixed time as the app
const room = { name: 'Room 310', blocked: false, bookings: [] };
const decide = (start, end) => checkBooking({ start, end, now: NOW, blocked: false, bookings: [] });

describe('Issue #1 — duration feedback', () => {
  it('D1: 121 minutes (10:00–12:01) explains the length, the limit and how to fix it', () => {
    const request = { start: 600, end: 721 };
    expect(resultView(room, request, decide(600, 721))).toEqual({
      className: 'no',
      html: 'Unavailable<small>Room 310: Too long: 10:00–12:01 is 121 minutes. '
        + 'The maximum is 120 minutes — shorten it by 1 minute (for example 10:00–12:00).</small>',
    });
  });
  it('D2: 150 minutes uses the plural and the right difference', () => {
    expect(durationFeedback({ start: 600, end: 750 })).toBe(
      'Too long: 10:00–12:30 is 150 minutes. The maximum is 120 minutes — shorten it by 30 minutes (for example 10:00–12:00).',
    );
  });
  it('D3: the decision itself is unchanged — same reason string from the rules', () => {
    expect(decide(600, 721)).toEqual({ available: false, reason: REASONS.duration });
  });
});
