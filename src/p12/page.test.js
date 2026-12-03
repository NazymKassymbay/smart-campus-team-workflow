// @vitest-environment jsdom
// Practice #12 — UI check of the code-based page (real p12.html + page.js).
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const html = readFileSync(resolve(__dirname, '../../p12.html'), 'utf8');
const $ = (id) => document.getElementById(id);
function check(start, duration, blocked = false) {
  $('start').value = start;
  $('duration').value = duration;
  $('blocked').checked = blocked;
  $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return $('result');
}

beforeEach(async () => {
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
  vi.resetModules();
  await import('./page.js');
});

describe('Practice #12 page (code-based UI)', () => {
  it('P1: shows Available / Unavailable / Invalid input with the reason code and message', () => {
    expect(check('11:00', '60').className).toBe('ok');
    expect($('result').textContent).toMatch(/Available.*AVAILABLE.*Room 204 is free from 11:00–12:00/);
    expect(check('10:30', '60').className).toBe('no');
    expect($('result').textContent).toMatch(/Unavailable.*OVERLAP/);
    expect(check('11:00', '0').className).toBe('bad');
    expect($('result').textContent).toMatch(/Invalid input.*INVALID_DURATION/);
  });
  it('P2: typed markup is shown as text, never as HTML (XSS check)', () => {
    check('<img src=x onerror=alert(1)>', '60');
    expect($('result').querySelector('img')).toBeNull();
    expect($('result').textContent).toMatch(/INVALID_INPUT/);
  });
  it('P3: the booking list stays the same after checks (AC5)', () => {
    const before = $('bookings').textContent;
    check('10:30', '60');
    check('11:00', '120');
    expect($('bookings').textContent).toBe(before);
    expect(before).toMatch(/10:00–11:00.*13:00–14:00/);
  });
});
