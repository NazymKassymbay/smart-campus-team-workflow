// Smart Campus — Practice #11: the explain endpoint logic (framework-free, unit-testable).
// Flow: request -> validation -> deterministic checker -> structured context
//       -> LLM adapter (with timeout) -> output validation -> response (or deterministic fallback).
import {
  validateExplainRequest, buildExplainContext, validateExplanation, fallbackExplanation,
} from '../src/explain/contract.js';

export const DEFAULT_TIMEOUT_MS = 4000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, rejectTimeout) => {
    timer = setTimeout(() => rejectTimeout(new Error(`Timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * @returns {Promise<{ status: number, body: object }>}
 * The booking decision fields in the response always come from the rule engine,
 * never from the model (AC1, AC2).
 */
export async function handleExplain(body, { rooms, now, adapter, timeoutMs = DEFAULT_TIMEOUT_MS, log = () => {} }) {
  const checked = validateExplainRequest(body, rooms);
  if (!checked.ok) return { status: 400, body: { error: checked.error } };

  const context = buildExplainContext(checked.value, now);
  const started = Date.now();
  let explanation = null;
  let source = adapter.name;
  let note = null;

  try {
    const output = await withTimeout(Promise.resolve().then(() => adapter.explain(context)), timeoutMs);
    explanation = validateExplanation(output, context);
    if (explanation === null) note = 'Model output failed validation';
  } catch (error) {
    note = error.message;
  }
  if (explanation === null) {
    explanation = fallbackExplanation(context);
    source = 'fallback';
  }
  log({ adapter: adapter.name, source, ms: Date.now() - started, reasonCode: context.reasonCode, note });

  return {
    status: 200,
    body: { ...context, explanation, source, note },
  };
}
