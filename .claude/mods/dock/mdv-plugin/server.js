// The mdv half of the dock's Claude plugin. It reads the status file the dock
// rewrites every 2 seconds and tells the page what changed; a request from the
// page becomes one "mdv-plugin:" line on stdout, which the dock reads. The dock
// answers through the same status file, by the request's id.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const POLL_MS = 500;
// The dock rewrites the file every 2 seconds; three missed beats mean it is gone.
const STALE_MS = 10_000;
const PROMPT_MAX = 32 * 1024;
const STATES = new Set(['idle', 'running', 'waiting', 'done']);
const RESULTS = new Set(['accepted', 'rejected', 'dropped']);
const MAX_REQUESTS = 20;

const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : null);

/** Only the fields the page uses, in the shapes it expects, whatever the file holds. */
function clean(status, now) {
  if (!status || typeof status !== 'object') return { connected: false };
  const connected = Number.isFinite(status.updatedAt) && now - status.updatedAt < STALE_MS;
  const requests = Array.isArray(status.requests) ? status.requests.slice(-MAX_REQUESTS) : [];
  return {
    connected,
    state: STATES.has(status.state) ? status.state : 'idle',
    busy: status.busy === true,
    canStop: status.canStop === true,
    turnStartedAt: Number.isFinite(status.turnStartedAt) ? status.turnStartedAt : null,
    pendingComments: Number.isInteger(status.pendingComments) && status.pendingComments > 0 ? status.pendingComments : 0,
    lastReply: str(status.lastReply, 1024),
    requests: requests
      .filter((r) => r && typeof r.id === 'string' && RESULTS.has(r.result))
      .map((r) => ({ id: str(r.id, 64), type: str(r.type, 32), result: r.result, reason: str(r.reason) })),
  };
}

export async function activate(api) {
  const file = api.options.status;
  if (!file) throw new Error('needs --plugin-opt claude.status=<path of the status file>');

  let raw = null;
  let parsed = null;
  let current = clean(null, Date.now());
  let emitted = null;

  const refresh = async () => {
    try {
      const text = await fs.readFile(file, 'utf8');
      if (text !== raw) {
        raw = text;
        parsed = JSON.parse(text);
      }
    } catch {
      raw = null;
      parsed = null;
    }
    // Judged against the clock on every beat, not only when the file changes:
    // a dock that died stops changing it, and that silence is the news.
    current = clean(parsed, Date.now());
    const next = JSON.stringify(current);
    if (next === emitted) return;
    emitted = next;
    api.events.emit('status', current, { retain: true });
  };

  await refresh();
  const timer = setInterval(() => void refresh(), POLL_MS);
  api.subscriptions.push({ dispose: () => clearInterval(timer) });

  // Nobody reads stdout when the dock is gone, so a request then would vanish.
  const send = (type, data = {}) => {
    if (!current.connected) {
      throw Object.assign(new Error('Không có Claude Code nối với mdv này'), { status: 503 });
    }
    const id = crypto.randomBytes(9).toString('base64url');
    api.host.notify(type, { ...data, id });
    return { id };
  };

  api.subscriptions.push(
    api.routes.register({
      method: 'POST',
      path: 'prompt',
      payload: true,
      writes: false,
      handler: ({ body }) => {
        if (typeof body.text !== 'string' || body.text.trim() === '') {
          throw Object.assign(new Error('Prompt trống'), { status: 400 });
        }
        if (body.text.length > PROMPT_MAX) throw Object.assign(new Error('Prompt dài quá 32 KiB'), { status: 413 });
        return send('prompt', { text: body.text });
      },
    }),
    api.routes.register({ method: 'POST', path: 'send-comments', writes: false, handler: () => send('send-comments') }),
    api.routes.register({ method: 'POST', path: 'stop', writes: false, handler: () => send('stop') }),
    api.routes.register({
      method: 'POST',
      path: 'seen',
      writes: false,
      handler: ({ body }) => {
        if (typeof body.path !== 'string') throw Object.assign(new Error('Thiếu path'), { status: 400 });
        return send('seen', { path: body.path.slice(0, 1024) });
      },
    }),
    api.routes.register({ method: 'GET', path: 'status', handler: () => current }),
  );
}
