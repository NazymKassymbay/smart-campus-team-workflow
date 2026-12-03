// Smart Campus — Practice #11: browser side of "Explain availability".
// Sends only { roomId, start, end }; holds no API key. Any failure -> deterministic fallback.
import { buildExplainContext, fallbackExplanation, validateExplanation } from './contract.js';

export const CLIENT_TIMEOUT_MS = 6000;

/**
 * @param fetchFn  window.fetch (injected for tests)
 * @param request  { room, start, end } in minutes — the same request the rules just checked
 * @returns {Promise<{ explanation: string, source: string }>}
 */
export async function requestExplanation(fetchFn, request, now, { timeoutMs = CLIENT_TIMEOUT_MS } = {}) {
  const context = buildExplainContext(request, now); // the status the UI is already showing
  const fallback = { explanation: fallbackExplanation(context), source: 'fallback' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: request.room.id, start: context.start, end: context.end }),
      signal: controller.signal,
    });
    if (!response.ok) return fallback;
    const data = await response.json();
    // The server must agree with the rules the UI already ran; otherwise ignore it.
    if (data.isAvailable !== context.isAvailable || data.reasonCode !== context.reasonCode) return fallback;
    const explanation = validateExplanation(data, context);
    return explanation === null ? fallback : { explanation, source: String(data.source) };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}
