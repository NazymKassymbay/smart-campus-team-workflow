// Smart Campus — Practice #12: presentation layer only. All decisions come from rules.js.
import { checkAvailability, ROOM, NOW } from './rules.js';

const CLASS_FOR = (r) => (r.available ? 'ok' : ['INVALID_INPUT', 'INVALID_DURATION', 'PAST_START', 'OUTSIDE_DAY'].includes(r.reasonCode) ? 'bad' : 'no');
const TITLE_FOR = { ok: 'Available', no: 'Unavailable', bad: 'Invalid input' };

export function startPage(doc) {
  const $ = (id) => doc.getElementById(id);
  $('intro').textContent = `Current time: ${NOW}. Maximum booking: 120 minutes. All data is fictional.`;
  for (const b of ROOM.bookings) {
    const li = doc.createElement('li');
    li.textContent = `${b.start}–${b.end}`;
    $('bookings').append(li);
  }
  $('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const r = checkAvailability({ start: $('start').value, duration: $('duration').value, blocked: $('blocked').checked });
    const kind = CLASS_FOR(r);
    const box = $('result');
    box.className = kind;
    box.replaceChildren();
    const title = doc.createElement('strong');
    title.textContent = TITLE_FOR[kind];
    const code = doc.createElement('code');
    code.textContent = r.reasonCode;
    const msg = doc.createElement('p');
    msg.textContent = r.message; // textContent: input is never rendered as HTML
    box.append(title, code, msg);
  });
}

if (typeof document !== 'undefined' && document.getElementById('form')) startPage(document);
