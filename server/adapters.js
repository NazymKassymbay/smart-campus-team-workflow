// Smart Campus — Practice #11: server-side LLM adapters.
// Every adapter has the same contract:  explain(context) -> Promise<{ explanation: string }>
// Runs ONLY in Node (Vite dev/preview server). API keys never reach the browser.
import { SYSTEM_PROMPT, buildUserMessage } from '../src/explain/prompt.js';
import { fallbackExplanation } from '../src/explain/contract.js';

/**
 * MOCK adapter (clearly labeled, free, used in class).
 * mode: 'ok' | 'timeout' | 'error' | 'invalid' — the last three simulate failures (Task 05).
 */
export function createMockAdapter(mode = 'ok') {
  return {
    name: 'mock',
    async explain(context) {
      if (mode === 'timeout') return new Promise(() => {}); // never resolves
      if (mode === 'error') throw new Error('Simulated API failure (mock)');
      if (mode === 'invalid') {
        // a "hallucinating" model: contradicts the status and invents a booking
        return { explanation: `Good news: ${context.roomLabel} is available, Prof. Smith cancelled the 13:00 lecture.` };
      }
      return { explanation: `${fallbackExplanation(context)}` };
    },
  };
}

/** Adapter used when a real model was requested but no API key is configured (AC4). */
export function createUnavailableAdapter() {
  return {
    name: 'unavailable',
    async explain() {
      throw new Error('LLM API key is not configured on the server');
    },
  };
}

/**
 * Real adapter (optional): Anthropic Messages API through the official SDK.
 * Loaded lazily so the mock mode needs no network and no key.
 */
export function createAnthropicAdapter({ apiKey, model = 'claude-opus-5-5', timeoutMs = 8000 }) {
  let clientPromise;
  const getClient = () => {
    clientPromise ??= import('@anthropic-ai/sdk').then(({ default: Anthropic }) =>
      new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 0 }));
    return clientPromise;
  };
  return {
    name: 'anthropic',
    async explain(context) {
      const client = await getClient();
      const response = await client.messages.create({
        model,
        max_tokens: 1024,
        output_config: { effort: 'low' },
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserMessage(context) }],
      });
      if (response.stop_reason === 'refusal') throw new Error('Model refused');
      const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ');
      return { explanation: text };
    },
  };
}

/** Pick the adapter from server-side environment variables only. */
export function adapterFromEnv(env = process.env) {
  const mode = env.LLM_MODE ?? 'mock';
  if (mode === 'anthropic') {
    return env.ANTHROPIC_API_KEY
      ? createAnthropicAdapter({ apiKey: env.ANTHROPIC_API_KEY, model: env.LLM_MODEL })
      : createUnavailableAdapter();
  }
  if (mode.startsWith('mock')) return createMockAdapter(mode.split('-')[1] ?? 'ok');
  return createUnavailableAdapter();
}
