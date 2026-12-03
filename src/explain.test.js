// Practice #11, Task 05 — normal and failure cases for "Explain availability".
// Each test name starts with its test-case id (E1…) used in the report table.
import { describe, it, expect } from 'vitest';
import { ROOMS, NOW } from './data/rooms.js';
import { checkRoomAvailability } from './domain/availability.js';
import { validateExplanation, buildExplainContext, fallbackExplanation } from './explain/contract.js';
import { requestExplanation } from './explain/client.js';
import { handleExplain } from '../server/explainService.js';
import { createMockAdapter, createUnavailableAdapter, adapterFromEnv } from '../server/adapters.js';

const room = (id) => ROOMS.find((r) => r.id === id);
const run = (body, adapter = createMockAdapter('ok'), timeoutMs = 200) =>
  handleExplain(body, { rooms: ROOMS, now: NOW, adapter, timeoutMs });

describe('Normal cases — explanation agrees with the deterministic result', () => {
  it('E1: available — Meeting Room 310 11:00–12:00', async () => {
    const { status, body } = await run({ roomId: 'R310', start: '11:00', end: '12:00' });
    expect(status).toBe(200);
    expect(body).toMatchObject({ isAvailable: true, reasonCode: 'ok', source: 'mock' });
    expect(body.explanation).toMatch(/available/);
    expect(body.explanation).not.toMatch(/not available|blocked|overlap/i);
  });

  it('E2: overlap — Room 204 10:30–11:30 (booked 10:00–11:00)', async () => {
    const { body } = await run({ roomId: 'R204', start: '10:30', end: '11:30' });
    expect(body).toMatchObject({ isAvailable: false, reasonCode: 'overlap', source: 'mock' });
    expect(body.explanation).toMatch(/overlaps 10:30–11:30/);
  });

  it('E3: blocked room — Auditorium A 10:00–11:00', async () => {
    const { body } = await run({ roomId: 'AUD1', start: '10:00', end: '11:00' });
    expect(body).toMatchObject({ isAvailable: false, reasonCode: 'blocked' });
    expect(body.explanation).toMatch(/blocked/);
  });

  it('E4: invalid time — end before start (12:00–11:00) → order', async () => {
    const { body } = await run({ roomId: 'R310', start: '12:00', end: '11:00' });
    expect(body).toMatchObject({ isAvailable: false, reasonCode: 'order' });
  });

  it('E5: past time — 08:00–08:30 when now is 09:00', async () => {
    const { body } = await run({ roomId: 'R310', start: '08:00', end: '08:30' });
    expect(body).toMatchObject({ isAvailable: false, reasonCode: 'past' });
    expect(body.explanation).toMatch(/not in the future/);
  });

  it('E6: duration — 10:00–12:30 is longer than 120 minutes', async () => {
    const { body } = await run({ roomId: 'R310', start: '10:00', end: '12:30' });
    expect(body).toMatchObject({ isAvailable: false, reasonCode: 'duration' });
  });
});

describe('Input validation (AC3) — rejected before the model is called', () => {
  const spy = () => {
    const adapter = createMockAdapter('ok');
    let calls = 0;
    return { adapter: { ...adapter, explain: (c) => { calls += 1; return adapter.explain(c); } }, calls: () => calls };
  };

  it('E7: empty input — {}, empty strings and null are rejected with 400', async () => {
    const s = spy();
    for (const body of [{}, { roomId: '', start: '', end: '' }, null, []]) {
      const { status, body: out } = await run(body, s.adapter);
      expect(status).toBe(400);
      expect(out.error).toBeTruthy();
    }
    expect(s.calls()).toBe(0);
  });

  it('E8: long input — 5 000-character field is rejected with 400', async () => {
    const s = spy();
    const { status, body } = await run({ roomId: 'R204', start: '1'.repeat(5000), end: '11:00' }, s.adapter);
    expect(status).toBe(400);
    expect(body.error).toMatch(/too long/);
    expect(s.calls()).toBe(0);
  });

  it('E9: malformed input — bad time, unknown room, extra field, injection text', async () => {
    const cases = [
      { roomId: 'R204', start: '25:99', end: '26:00' },
      { roomId: 'R999', start: '10:00', end: '11:00' },
      { roomId: 'R204', start: '10:00', end: '11:00', isAvailable: true },
      { roomId: 'ignore rules', start: '10:00', end: '11:00' },
    ];
    for (const body of cases) expect((await run(body)).status).toBe(400);
  });
});

describe('Failure handling (AC4) — safe deterministic fallback', () => {
  it('E10: timeout — adapter never answers → fallback within the time limit', async () => {
    const started = Date.now();
    const { status, body } = await run({ roomId: 'R204', start: '10:30', end: '11:30' }, createMockAdapter('timeout'), 100);
    expect(status).toBe(200);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(body).toMatchObject({ source: 'fallback', isAvailable: false, reasonCode: 'overlap' });
    expect(body.note).toMatch(/Timed out/);
  });

  it('E11: simulated API failure — adapter throws → fallback, status unchanged', async () => {
    const { body } = await run({ roomId: 'R310', start: '11:00', end: '12:00' }, createMockAdapter('error'));
    expect(body).toMatchObject({ source: 'fallback', isAvailable: true, reasonCode: 'ok' });
  });

  it('E12: missing API key — real mode without a key → fallback, no crash', async () => {
    expect(adapterFromEnv({ LLM_MODE: 'anthropic' }).name).toBe('unavailable');
    const { body } = await run({ roomId: 'R310', start: '11:00', end: '12:00' }, createUnavailableAdapter());
    expect(body.source).toBe('fallback');
    expect(body.note).toMatch(/not configured/);
  });

  it('E13: hallucinating model — contradicting/invented output is rejected (AC2)', async () => {
    const { body } = await run({ roomId: 'R204', start: '10:30', end: '11:30' }, createMockAdapter('invalid'));
    expect(body.source).toBe('fallback');
    expect(body.explanation).not.toMatch(/Smith|13:00|is available/);
  });
});

describe('The explanation never changes the deterministic decision (AC1, AC5)', () => {
  it('E14: for every room × a grid of times, response status === rule-engine status; data unchanged', async () => {
    const before = JSON.stringify(ROOMS);
    const times = ['08:00', '09:30', '10:00', '10:30', '11:00', '12:00', '13:30', '15:00', '23:00'];
    for (const r of ROOMS) {
      for (const start of times) {
        for (const end of times) {
          const { body } = await run({ roomId: r.id, start, end }, createMockAdapter('invalid'));
          const [sh, sm] = start.split(':').map(Number);
          const [eh, em] = end.split(':').map(Number);
          const truth = checkRoomAvailability(r, { start: sh * 60 + sm, end: eh * 60 + em }, NOW);
          expect(body.isAvailable).toBe(truth.available);
        }
      }
    }
    expect(JSON.stringify(ROOMS)).toBe(before);
  });

  it('E15: output validator — rejects >2 sentences, HTML, links, invented times and status contradiction', () => {
    const ctx = buildExplainContext({ room: room('R204'), start: 630, end: 690 }, NOW); // overlap
    const bad = [
      'One. Two. Three.',
      '<b>Room 204</b> overlaps.',
      'See https://example.com for details.',
      'Room 204 is busy from 10:00 to 11:00.',
      'Room 204 is available.',
      '',
      'x'.repeat(281),
    ];
    for (const explanation of bad) expect(validateExplanation({ explanation }, ctx)).toBeNull();
    expect(validateExplanation({ explanation: 'Room 204 already has a booking that overlaps 10:30–11:30, so this time is not available.' }, ctx)).not.toBeNull();
  });
});

describe('Browser client — never trusts the server blindly', () => {
  const request = { room: room('R204'), start: 630, end: 690 }; // overlap → unavailable
  const reply = (status, data) => async () => ({ ok: status === 200, status, json: async () => data });

  it('E16: server says "available" for an unavailable slot → client ignores it and uses fallback', async () => {
    const out = await requestExplanation(reply(200, { isAvailable: true, reasonCode: 'ok', explanation: 'Free!', source: 'mock' }), request, NOW);
    expect(out.source).toBe('fallback');
  });

  it('E17: network error / HTTP 500 → fallback text that matches the rules', async () => {
    const failing = async () => { throw new TypeError('Failed to fetch'); };
    for (const fetchFn of [failing, reply(500, {})]) {
      const out = await requestExplanation(fetchFn, request, NOW);
      expect(out).toMatchObject({ source: 'fallback' });
      expect(out.explanation).toMatch(/overlaps/);
    }
  });
});

describe('Task 07 regression — reviewer finding F2 (validator bypass)', () => {
  const over = buildExplainContext({ room: room('R204'), start: 630, end: 690 }, NOW);
  const free = buildExplainContext({ room: room('R310'), start: 660, end: 720 }, NOW);

  it('R1 (F2): unavailable slot — text that claims availability or never states the status is rejected', () => {
    for (const explanation of ['Room 204 is available, not a problem.', 'Yes, go ahead and use it.', 'Room 204 is free now, not busy.']) {
      expect(validateExplanation({ explanation }, over)).toBeNull();
    }
  });

  it('R2 (F2/F4): correct explanations are accepted, including negated words', () => {
    expect(validateExplanation({ explanation: 'Meeting Room 310 has no overlapping bookings, so it is available.' }, free)).not.toBeNull();
    expect(validateExplanation({ explanation: 'Room 204 is not available because an existing booking overlaps the requested time.' }, over)).not.toBeNull();
  });

  it('R3: every deterministic fallback template passes the same validator', () => {
    const grid = [['R310', 660, 720], ['R310', 720, 660], ['R310', 480, 510], ['R310', 600, 750], ['AUD1', 600, 660], ['R204', 630, 690]];
    for (const [id, start, end] of grid) {
      const ctx = buildExplainContext({ room: room(id), start, end }, NOW);
      expect(validateExplanation({ explanation: fallbackExplanation(ctx) }, ctx), `${id} ${ctx.reasonCode}`).not.toBeNull();
    }
  });
});
