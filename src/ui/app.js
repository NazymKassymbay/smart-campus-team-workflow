// Smart Campus — UI controller: keeps the small UI state and wires DOM events
// to the pure domain functions and the pure renderers.
import { toMinutes } from '../domain/time.js';
import { checkRoomAvailability } from '../domain/availability.js';
import { filterRooms, parseAttendees } from '../domain/filtering.js';
import {
  renderIntro, renderEquipmentOptions, renderRoomList, renderBookingList, resultView, EMPTY_RESULT,
} from './render.js';

export function startApp(doc, { rooms, equipment, now, explain = null }) {
  const $ = (id) => doc.getElementById(id);
  const state = { visibleRooms: rooms, selectedId: null, hasResult: false, lastRequest: null };

  const selectedRoom = () => rooms.find((room) => room.id === state.selectedId) ?? null;
  const requirements = () => ({
    attendees: parseAttendees($('attendees').value),
    equipment: [...doc.querySelectorAll('input[name="equipment"]:checked')].map((box) => box.value),
  });

  // Practice #11: the explanation is optional and always cleared when the result changes.
  function clearExplanation() {
    $('explanation').hidden = true;
    $('explanationText').textContent = '';
  }

  function showResult(view, request = null) {
    $('result').className = view.className;
    $('result').innerHTML = view.html;
    state.hasResult = view !== EMPTY_RESULT;
    state.lastRequest = request;
    clearExplanation();
    $('explainBtn').disabled = false; // Task 07 fix F1: a new result cancels any pending explanation
    $('explainBtn').textContent = 'Explain availability (optional)';
    $('explainBtn').hidden = !(explain && request && Number.isInteger(request.start) && Number.isInteger(request.end));
  }

  async function explainResult() {
    const request = state.lastRequest;
    if (!explain || !request) return;
    $('explainBtn').disabled = true;
    $('explainBtn').textContent = 'Explaining…';
    const { explanation, source } = await explain(request);
    if (state.lastRequest !== request) return; // Task 07 fix F1: stale reply for an older result — drop it
    $('explainBtn').disabled = false;
    $('explainBtn').textContent = 'Explain availability (optional)';
    $('explanationBadge').textContent = source === 'fallback'
      ? 'Standard explanation (AI unavailable)'
      : `AI-generated explanation · ${source === 'mock' ? 'mock adapter' : source}`;
    $('explanationText').textContent = explanation; // textContent: model output is never parsed as HTML
    $('explanation').hidden = false;
  }

  function checkSelectedRoom() {
    const room = selectedRoom();
    const request = { start: toMinutes($('start').value), end: toMinutes($('end').value) };
    showResult(resultView(room, request, room && checkRoomAvailability(room, request, now)), room && { room, ...request });
  }

  function refreshRooms() {
    const req = requirements();
    state.visibleRooms = req.attendees === null ? null : filterRooms(rooms, req);
    if (!state.visibleRooms?.some((room) => room.id === state.selectedId)) {
      if (state.selectedId !== null) showResult(EMPTY_RESULT); // selected room disappeared → stale result
      state.selectedId = null;
    }
    $('rooms').innerHTML = renderRoomList(state.visibleRooms, state.selectedId, equipment);
    $('bookings').innerHTML = renderBookingList(selectedRoom());
  }

  $('intro').innerHTML = renderIntro(now);
  $('equipment').innerHTML = renderEquipmentOptions(equipment);

  $('attendees').addEventListener('input', refreshRooms);
  $('equipment').addEventListener('change', refreshRooms);
  $('rooms').addEventListener('change', (event) => {
    state.selectedId = event.target.value;
    $('bookings').innerHTML = renderBookingList(selectedRoom());
    if (state.hasResult) checkSelectedRoom(); // F5: same request, newly chosen room
  });
  $('form').addEventListener('submit', (event) => {
    event.preventDefault();
    checkSelectedRoom();
    $('bookings').innerHTML = renderBookingList(selectedRoom()); // AC5: same, unchanged data
  });

  $('explainBtn').addEventListener('click', explainResult);

  refreshRooms();
}
