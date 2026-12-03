// Smart Campus — entry point: connect the fictional catalog to the page.
import { NOW, ROOMS, EQUIPMENT } from './data/rooms.js';
import { startApp } from './ui/app.js';
import { requestExplanation } from './explain/client.js';

startApp(document, {
  rooms: ROOMS, equipment: EQUIPMENT, now: NOW,
  explain: (request) => requestExplanation(window.fetch.bind(window), request, NOW), // Practice #11
});
