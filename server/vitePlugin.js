// Smart Campus — Practice #11: mounts POST /api/explain on the Vite dev and preview servers.
// This is the "server side" of the trust boundary: secrets and the adapter live here only.
import { ROOMS, NOW } from '../src/data/rooms.js';
import { LIMITS } from '../src/explain/contract.js';
import { handleExplain } from './explainService.js';
import { adapterFromEnv } from './adapters.js';

function readJson(req, limit) {
  return new Promise((resolveBody, rejectBody) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        rejectBody(new Error('Request body is too long.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'));
      } catch {
        rejectBody(new Error('Request body is not valid JSON.'));
      }
    });
    req.on('error', rejectBody);
  });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function explainApiPlugin() {
  const adapter = adapterFromEnv();
  const middleware = async (req, res, next) => {
    if (req.url !== '/api/explain') return next();
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    let body;
    try {
      body = await readJson(req, LIMITS.maxBodyBytes);
    } catch (error) {
      return send(res, 400, { error: error.message });
    }
    const result = await handleExplain(body, {
      rooms: ROOMS, now: NOW, adapter,
      log: (entry) => console.log('[explain]', JSON.stringify(entry)),
    });
    return send(res, result.status, result.body);
  };
  return {
    name: 'smart-campus-explain-api',
    configureServer(server) {
      console.log(`[explain] adapter: ${adapter.name} (LLM_MODE=${process.env.LLM_MODE ?? 'mock'})`);
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
