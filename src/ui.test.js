// @vitest-environment jsdom
// UI behaviour / integration checks: the real index.html + src/main.js wired together.
// This file is written BEFORE the refactor and must pass unchanged AFTER it.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const $ = (id) => document.getElementById(id);
const roomNames = () => [...document.querySelectorAll('#rooms input[name="room"]')].map((i) => i.value);
const resultText = () => $('result').textContent.replace(/\s+/g, ' ').trim();

function setAttendees(value) {
  $('attendees').value = String(value);
  $('attendees').dispatchEvent(new Event('input', { bubbles: true }));
}
function tickEquipment(id) {
  const box = document.querySelector(`input[name="equipment"][value="${id}"]`);
  box.checked = true;
  box.dispatchEvent(new Event('change', { bubbles: true }));
}
function chooseRoom(id) {
  const radio = document.querySelector(`#rooms input[value="${id}"]`);
  radio.checked = true;
  radio.dispatchEvent(new Event('change', { bubbles: true }));
}
function checkTime(start, end) {
  $('start').value = start;
  $('end').value = end;
  $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

beforeEach(async () => {
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
  vi.resetModules();
  await import('./main.js'); // the entry module wires itself to the current document
});

describe('UI — room selection and filtering (F1–F5, AC6)', () => {
  it('U1: initially lists every catalog room (1 attendee, no equipment)', () => {
    expect(roomNames()).toEqual(['R204', 'R101', 'LAB3', 'R310', 'AUD1']);
  });

  it('U2: F1+F2 — 25 attendees and a projector leaves only rooms that satisfy both', () => {
    setAttendees(25);
    tickEquipment('projector');
    expect(roomNames()).toEqual(['LAB3', 'AUD1']);
  });

  it('U3: F4 — impossible requirements show a clear empty state', () => {
    setAttendees(500);
    expect(roomNames()).toEqual([]);
    expect($('rooms').textContent).toMatch(/No rooms match/);
  });

  it('U4: F5 — switching room refreshes the result using the new room\'s bookings', () => {
    chooseRoom('R204'); // booked 10:00–11:00
    checkTime('10:30', '11:30');
    expect(resultText()).toMatch(/^Unavailable/);
    expect(resultText()).toMatch(/Room 204: Overlaps an existing booking/);

    chooseRoom('R310'); // no bookings — same request, new room, no extra click
    expect(resultText()).toMatch(/^Available/);
    expect(resultText()).toMatch(/Meeting Room 310: 10:30–11:30 is free/);
    expect($('bookings').textContent).toMatch(/No bookings today/);
  });

  it('U5: F3 — a blocked room is reported as unavailable even in free time', () => {
    chooseRoom('AUD1');
    checkTime('10:00', '11:00');
    expect(resultText()).toMatch(/Auditorium A: This room is blocked/);
    expect($('result').className).toBe('no');
  });

  it('U6: AC6 — the result is announced politely and a filter change that hides the room clears it', () => {
    expect($('result').getAttribute('role')).toBe('status');
    expect($('result').getAttribute('aria-live')).toBe('polite');
    chooseRoom('R310');
    checkTime('11:00', '12:00');
    expect($('result').className).toBe('ok');
    setAttendees(10); // Meeting Room 310 has 4 seats → no longer listed
    expect(roomNames()).not.toContain('R310');
    expect($('result').className).toBe('');
  });
});

describe('UI — Practice #11 "Explain availability" (AC5)', () => {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  function stubFetch(data) {
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => data }));
  }

  it('U7: button appears only after a check; explanation is labelled and does not change the status', async () => {
    stubFetch({ isAvailable: false, reasonCode: 'overlap', source: 'mock',
      explanation: 'Room 204 already has a booking that overlaps 10:30–11:30, so this time is not available.' });
    expect($('explainBtn').hidden).toBe(true);
    chooseRoom('R204');
    checkTime('10:30', '11:30');
    const before = resultText();
    expect($('explainBtn').hidden).toBe(false);
    $('explainBtn').click();
    await tick(); await tick();
    expect($('explanation').hidden).toBe(false);
    expect($('explanationBadge').textContent).toMatch(/AI-generated explanation · mock adapter/);
    expect($('explanationText').textContent).toMatch(/overlaps 10:30–11:30/);
    expect(resultText()).toBe(before);
    expect($('result').className).toBe('no');
    expect($('resultLabel').textContent).toMatch(/Confirmed status/);
  });

  it('U8: a contradicting server reply is replaced by the standard explanation; switching room clears it', async () => {
    stubFetch({ isAvailable: true, reasonCode: 'ok', source: 'mock', explanation: 'Room 204 is free, go ahead.' });
    chooseRoom('R204');
    checkTime('10:30', '11:30');
    $('explainBtn').click();
    await tick(); await tick();
    expect($('explanationBadge').textContent).toMatch(/Standard explanation/);
    expect($('explanationText').textContent).not.toMatch(/free, go ahead/);
    expect($('result').className).toBe('no');
    chooseRoom('R310');
    expect($('explanation').hidden).toBe(true);
  });
});

describe('Task 07 regression — reviewer finding F1 (stale explanation)', () => {
  it('U9 (F1): a late reply for an old request is NOT shown under a newer result', async () => {
    let release;
    globalThis.fetch = vi.fn(() => new Promise((resolve) => { release = resolve; }));
    chooseRoom('R204');
    checkTime('10:30', '11:30');
    $('explainBtn').click(); // request for Room 204 is now pending
    chooseRoom('R310');
    checkTime('11:00', '12:00'); // new, different result
    release({ ok: true, status: 200, json: async () => ({ isAvailable: false, reasonCode: 'overlap', source: 'mock',
      explanation: 'Room 204 already has a booking that overlaps 10:30–11:30, so this time is not available.' }) });
    for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
    expect($('result').className).toBe('ok');
    expect($('explanation').hidden).toBe(true);
    expect($('explanationText').textContent).toBe('');
    expect($('explainBtn').disabled).toBe(false);
  });
});
