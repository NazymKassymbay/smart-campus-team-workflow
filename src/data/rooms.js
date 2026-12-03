// Smart Campus — fictional room catalog (no real rooms, people or bookings).
// DATA ONLY: no rules, no DOM. Times are minutes after midnight; bookings are
// half-open intervals [start, end). Everything is deep-frozen so no module can
// change the catalog by accident (AC5).

export const NOW = 540; // fixed clock: 09:00

const deepFreeze = (value) => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

export const EQUIPMENT = deepFreeze([
  { id: 'projector', label: 'Projector' },
  { id: 'whiteboard', label: 'Whiteboard' },
  { id: 'video', label: 'Video conferencing' },
  { id: 'computers', label: 'Computers' },
]);

export const ROOMS = deepFreeze([
  { id: 'R204', name: 'Room 204', capacity: 20, equipment: ['projector', 'whiteboard'], blocked: false,
    bookings: [{ start: 600, end: 660 }] }, // 10:00–11:00 (the original Practice room)
  { id: 'R101', name: 'Seminar Room 101', capacity: 8, equipment: ['whiteboard'], blocked: false,
    bookings: [{ start: 660, end: 720 }] }, // 11:00–12:00
  { id: 'LAB3', name: 'Computer Lab 3', capacity: 30, equipment: ['projector', 'computers'], blocked: false,
    bookings: [{ start: 720, end: 840 }] }, // 12:00–14:00
  { id: 'R310', name: 'Meeting Room 310', capacity: 4, equipment: ['video', 'whiteboard'], blocked: false,
    bookings: [] },
  { id: 'AUD1', name: 'Auditorium A', capacity: 120, equipment: ['projector', 'video', 'whiteboard'], blocked: true,
    bookings: [{ start: 840, end: 960 }] }, // blocked for maintenance
]);
