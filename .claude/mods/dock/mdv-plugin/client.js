// The page half of the dock's Claude plugin: one view in mdv's dock that shows
// what the Claude Code session is doing, takes a prompt, sends the comments
// written in mdv, and stops a running turn.

const REPLY_MS = 15_000;

const CSS = `
.panel { display: flex; flex-direction: column; gap: var(--mdv-space-2); }
.status { display: flex; align-items: center; gap: var(--mdv-space-2); font-weight: 600; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--mdv-fg-muted); flex: none; }
.dot.ok { background: var(--mdv-ok); }
.dot.attention { background: var(--mdv-attention); }
.dot.critical { background: var(--mdv-critical); }
.detail { font-weight: 400; color: var(--mdv-fg-muted); font-variant-numeric: tabular-nums; }
.reply { margin-left: auto; font-weight: 400; }
.reply[hidden], [hidden] { display: none !important; }
.hint { font-size: 12px; }
.spacer { flex: 1; }
a { color: var(--mdv-accent); cursor: pointer; }
`;

const RESULT_TEXT = {
  prompt: 'Đã gửi prompt cho Claude',
  'send-comments': 'Đã gửi comment cho Claude',
  stop: 'Đã dừng lượt đang chạy',
};

function elapsed(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export async function activate(ctx) {
  let status = null;
  const pending = new Map(); // id --> { type, timer }
  let seenFor = null; // the lastReply a seen was already sent for
  let draw = () => {};
  // The view's prompt box, once the view is built: send-comments takes its text along.
  let promptBox = null;

  // What the dock said about each request: toast it in this tab only, the one
  // that sent it, and stop waiting.
  function settle() {
    for (const request of status?.requests ?? []) {
      const mine = pending.get(request.id);
      if (!mine) continue;
      clearTimeout(mine.timer);
      pending.delete(request.id);
      if (request.result === 'accepted') {
        if (RESULT_TEXT[mine.type]) ctx.ui.toast(RESULT_TEXT[mine.type], { level: 'ok' });
      } else {
        const prefix = request.result === 'dropped' ? 'Claude Code không nhận' : 'Chưa gửi được';
        ctx.ui.toast(`${prefix}: ${request.reason ?? 'không rõ lý do'}`, { level: 'attention' });
      }
    }
  }

  async function request(type, path, body) {
    let answer;
    try {
      answer = await ctx.server.call(path, body);
    } catch (err) {
      ctx.ui.toast(err.message || 'Không gửi được', { level: 'critical' });
      return false;
    }
    if (type === 'seen') return true;
    const timer = setTimeout(() => {
      if (!pending.delete(answer.id)) return;
      ctx.ui.toast('Không nhận được phản hồi từ Claude Code', { level: 'critical' });
      draw();
    }, REPLY_MS);
    pending.set(answer.id, { type, timer });
    settle(); // the answer may already be in the status that arrived first
    draw();
    return true;
  }

  const waitingFor = (type) => [...pending.values()].some((p) => p.type === type);
  const isLive = () => ctx.server.state !== 'disconnected' && status?.connected === true;
  // A request in flight from this tab holds the buttons too, so one tab cannot
  // send a prompt and then the comments before the dock has answered the first.
  const isBusy = () =>
    !isLive() || status.busy || status.state === 'running' || status.state === 'waiting' || pending.size > 0;

  async function sendComments() {
    if (isBusy() || ctx.document.isComposing) return false;
    if (ctx.document.isDirty) {
      try {
        await ctx.document.save();
      } catch (err) {
        ctx.ui.toast(`Chưa lưu được: ${err.message}`, { level: 'critical' });
        return false;
      }
    }
    const text = promptBox?.value.trim() ?? '';
    const ok = await request('send-comments', 'send-comments', text ? { text } : undefined);
    if (ok && promptBox && promptBox.value.trim() === text) promptBox.value = '';
    draw();
    return ok;
  }

  async function stop() {
    if (!isLive() || !status.canStop || waitingFor('stop')) return false;
    return request('stop', 'stop');
  }

  // "Done, waiting for you" ends when the reader opens the reply: the page is
  // the only one that knows, so it tells the dock.
  function maybeSeen() {
    const reply = status?.lastReply;
    if (!reply || status.state !== 'done' || !isLive()) return;
    if (ctx.document.path !== reply || seenFor === reply) return;
    seenFor = reply;
    void request('seen', 'seen', { path: reply });
  }

  ctx.subscriptions.push(
    ctx.commands.register('claude.sendComments', sendComments),
    ctx.commands.register('claude.stop', stop),
    ctx.server.on('status', (next) => {
      status = next;
      if (status.state !== 'done') seenFor = null;
      settle();
      maybeSeen();
      draw();
    }),
    ctx.server.onDidChangeState(() => draw()),
    ctx.document.onDidChange(() => {
      maybeSeen();
      draw();
    }),
  );

  ctx.subscriptions.push(
    ctx.views.registerProvider('claude.session', {
      resolveEarly: true,
      resolve(view) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(CSS);
        view.root.adoptedStyleSheets = [ctx.theme.baseSheet, sheet];

        const panel = el('div', 'panel');
        const head = el('div', 'status');
        const dot = el('span', 'dot');
        const summary = el('span');
        const detail = el('span', 'detail');
        const reply = el('a', 'reply', 'Câu trả lời mới');
        reply.tabIndex = 0;
        head.append(dot, summary, detail, reply);

        const prompt = el('textarea', 'mdv-textarea');
        promptBox = prompt;
        prompt.placeholder = 'Prompt cho Claude';
        prompt.setAttribute('aria-label', 'Prompt cho Claude');

        const actions = el('div', 'mdv-row');
        const send = el('button', 'mdv-button mdv-button--primary', 'Gửi');
        const stopBtn = el('button', 'mdv-button mdv-button--danger', 'Dừng');
        const hint = el('span', 'mdv-muted hint', 'Ctrl+Enter để gửi · @file không được mở rộng');
        const comments = el('button', 'mdv-button');
        // Dừng sits alone at the far end, away from the buttons that send.
        actions.append(send, comments, hint, el('span', 'spacer'), stopBtn);
        panel.append(head, prompt, actions);
        view.root.append(panel);

        const submit = async () => {
          const text = prompt.value;
          if (text.trim() === '' || isBusy()) return;
          if (await request('prompt', 'prompt', { text })) prompt.value = '';
          draw();
        };
        send.addEventListener('click', submit);
        prompt.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            submit();
          }
        });
        prompt.addEventListener('input', () => draw());
        stopBtn.addEventListener('click', stop);
        comments.addEventListener('click', sendComments);
        const openReply = () => status?.lastReply && ctx.document.open(status.lastReply);
        reply.addEventListener('click', openReply);
        reply.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') openReply();
        });

        const badge = () => {
          if (ctx.server.state === 'disconnected') return { summary: 'Mất kết nối với mdv', level: 'critical' };
          if (!status) return { summary: 'Đang nối', level: null };
          if (!status.connected) return { summary: 'Mất kết nối với Claude Code', level: 'critical' };
          switch (status.state) {
            case 'running':
              return {
                summary: 'Đang chạy',
                detail: status.turnStartedAt ? elapsed(Date.now() - status.turnStartedAt) : '',
                level: null,
              };
            case 'waiting':
              return { summary: 'Chờ bạn trong CLI', level: 'attention' };
            case 'done':
              return { summary: 'Xong, chờ bạn', level: 'attention' };
            default:
              return { summary: 'Sẵn sàng', level: 'ok' };
          }
        };

        draw = () => {
          const b = badge();
          view.setBadge({ summary: b.summary, detail: b.detail ?? '', level: b.level });
          dot.className = `dot${b.level ? ` ${b.level}` : ''}`;
          summary.textContent = b.summary;
          detail.textContent = b.detail ?? '';
          reply.hidden = !(isLive() && status.state === 'done' && status.lastReply && ctx.document.path !== status.lastReply);

          send.disabled = isBusy() || prompt.value.trim() === '';
          send.textContent = waitingFor('prompt') ? 'Đang gửi…' : 'Gửi';
          stopBtn.hidden = !(isLive() && status.canStop);
          stopBtn.disabled = waitingFor('stop');

          const dirty = ctx.document.isDirty;
          const count = status?.pendingComments ?? 0;
          comments.hidden = !isLive() || (count === 0 && !dirty);
          if (ctx.document.isComposing) {
            comments.textContent = 'Đang soạn comment';
            comments.disabled = true;
          } else {
            const label = dirty ? 'Lưu và gửi comment' : `Gửi ${count} comment`;
            const withPrompt = prompt.value.trim() !== '' ? ' kèm prompt' : '';
            comments.textContent = waitingFor('send-comments') ? 'Đang gửi…' : label + withPrompt;
            comments.disabled = isBusy();
          }
        };
        draw();
        // The elapsed time of a running turn; setBadge redraws at most once a second anyway.
        const ticker = setInterval(() => {
          if (status?.state === 'running') draw();
        }, 1000);
        ctx.subscriptions.push({ dispose: () => clearInterval(ticker) });
      },
    }),
  );
}
