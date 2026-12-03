// Smart Campus — room filtering rules (F1, F2). Pure functions, no DOM.

/** Parse the attendees field: a whole number >= 1, otherwise null. */
export function parseAttendees(text) {
  const value = Number(String(text).trim());
  return String(text).trim() !== '' && Number.isInteger(value) && value >= 1 ? value : null;
}

/** F1 + F2: enough seats AND every required equipment item is present. */
export function matchesRequirements(room, { attendees, equipment = [] }) {
  return room.capacity >= attendees && equipment.every((item) => room.equipment.includes(item));
}

/** Rooms that satisfy the requirements, in catalog order. Never changes `rooms`. */
export function filterRooms(rooms, requirements) {
  return rooms.filter((room) => matchesRequirements(room, requirements));
}
