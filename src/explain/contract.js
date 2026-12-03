// Smart Campus — Practice #11: "Explain availability" input/output contract.
// Pure functions shared by the server endpoint and the browser. No network, no DOM.
//
// Trust boundary: the deterministic rule engine (src/domain/availability.js) decides
// availability. The LLM only turns the already-decided result into words, and its
// output is treated as untrusted data that must pass validateExplanation().
import { toMinutes, formatMinutes } from '../domain/time.js';
import { checkRoomAvailability, reasonCodeOf } from '../domain/availability.js';

export const LIMITS = Object.freeze({
  maxBodyBytes: 512, // whole JSON request body
  maxFieldLength: 16, // roomId / start / end
  maxExplanationLength: 280,
  maxSentences: 2,
});

export const REASON_CODES = Object.freeze(['ok', 'order', 'range', 'past', 'duration', 'blocked', 'overlap']);
const TIME_PATTERN = /^\d{2}:\d{2}$/;
const ALLOWED_KEYS = ['roomId', 'start', 'end'];

const reject = (error) => ({ ok: false, error });

/**
 * AC3: validate the student's request BEFORE anything else runs.
 * Accepts exactly { roomId, start: "HH:MM", end: "HH:MM" } with short string values.
 * Returns { ok: true, value: { room, start, end } } or { ok: false, error }.
 */
export function validateExplainRequest(body, rooms) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return reject('Request must be a JSON object.');
  const extra = Object.keys(body).filter((key) => !ALLOWED_KEYS.includes(key));
  if (extra.length > 0) return reject('Unexpected field in request.');
  for (const key of ALLOWED_KEYS) {
    const value = body[key];
    if (typeof value !== 'string' || value.trim() === '') return reject(`Field "${key}" is required.`);
    if (value.length > LIMITS.maxFieldLength) return reject(`Field "${key}" is too long.`);
  }
  if (!TIME_PATTERN.test(body.start) || !TIME_PATTERN.test(body.end)) return reject('Times must be HH:MM.');
  const start = toMinutes(body.start);
  const end = toMinutes(body.end);
  if (Number.isNaN(start) || Number.isNaN(end)) return reject('Times must be valid HH:MM values.');
  const room = rooms.find((r) => r.id === body.roomId);
  if (!room) return reject('Unknown room.');
  return { ok: true, value: { room, start, end } };
}

/**
 * Student input -> existing availability checker -> structured result.
 * Only this minimal, non-personal context ever reaches the LLM adapter.
 */
export function buildExplainContext({ room, start, end }, now) {
  const decision = checkRoomAvailability(room, { start, end }, now); // unchanged rules (AC1)
  return Object.freeze({
    roomLabel: room.name,
    start: formatMinutes(start),
    end: formatMinutes(end),
    isAvailable: decision.available,
    reasonCode: reasonCodeOf(decision),
  });
}

const FALLBACK_TEXT = {
  ok: (c) => `${c.roomLabel} has no conflicting booking from ${c.start} to ${c.end}, so the booking rules mark it as available.`,
  order: (c) => `The end time ${c.end} is not after the start time ${c.start}, so the room cannot be booked for this request.`,
  range: () => 'The requested times are outside a single day, so the room cannot be booked for this request.',
  past: (c) => `The start time ${c.start} is not in the future, so the room cannot be booked for this time.`,
  duration: () => 'The request is longer than the 120-minute limit, so the room cannot be booked for it.',
  blocked: (c) => `${c.roomLabel} is currently blocked, so it cannot be booked at any time.`,
  overlap: (c) => `${c.roomLabel} already has a booking that overlaps ${c.start}–${c.end}, so this time is not available.`,
  unknown: () => 'The booking rules returned this status; no further explanation is available.',
};

/** AC4: deterministic, template-based explanation used whenever the model cannot be trusted. */
export function fallbackExplanation(context) {
  return (FALLBACK_TEXT[context.reasonCode] ?? FALLBACK_TEXT.unknown)(context);
}

// Task 07 fix F2: the text must STATE the same status as the rules, and must not
// contain the opposite claim. No blanket exemption for the word "not".
const SAYS_UNAVAILABLE = /\b(unavailable|not available|cannot be booked|can't be booked|not free|is blocked)\b/i;
const SAYS_AVAILABLE = /\b(available|free|can be booked)\b/i;
const statesUnavailable = (text) => SAYS_UNAVAILABLE.test(text);
// "available" claims that are not part of a negated phrase ("not available", "unavailable")
const statesAvailable = (text) => SAYS_AVAILABLE.test(text.replace(new RegExp(SAYS_UNAVAILABLE.source, 'gi'), ''));

/**
 * AC2 + output contract: { explanation: string } with length/format validation.
 * Returns the cleaned explanation, or null if the model output must be rejected.
 */
export function validateExplanation(output, context) {
  const text = typeof output?.explanation === 'string' ? output.explanation.trim().replace(/\s+/g, ' ') : '';
  if (text === '' || text.length > LIMITS.maxExplanationLength) return null;
  if (/[<>]|https?:\/\/|```/.test(text)) return null; // no markup, links or code
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length > LIMITS.maxSentences) return null;
  // must agree with the deterministic status
  if (context.isAvailable && (!statesAvailable(text) || statesUnavailable(text))) return null;
  if (!context.isAvailable && (!statesUnavailable(text) || statesAvailable(text))) return null;
  // no invented booking details: every time mentioned must be one of the supplied times
  const times = text.match(/\b\d{1,2}:\d{2}\b/g) ?? [];
  if (times.some((t) => t.padStart(5, '0') !== context.start && t.padStart(5, '0') !== context.end)) return null;
  return text;
}
