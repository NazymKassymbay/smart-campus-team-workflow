// Smart Campus — legacy import path kept ONLY so the original Practice #07–#09
// regression suite (src/booking.test.js) runs unchanged against the refactored code.
// New code imports from src/domain/* directly.

export { MAX_DURATION, DAY_END, checkBooking, canBook } from './domain/availability.js';
export { toMinutes } from './domain/time.js';
