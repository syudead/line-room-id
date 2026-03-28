import { Hono } from "npm:hono";

const app = new Hono();
const VERIFY_SIGNATURE = Deno.env.get("VERIFY_SIGNATURE") === "true";
const LINE_CHANNEL_SECRET = Deno.env.get("LINE_CHANNEL_SECRET") ?? "";

interface EventEntry {
  eventType: string;
  sourceType: string;
  roomId: string | null;
  groupId: string | null;
  userId: string | null;
  timestamp: string;
}

const events: EventEntry[] = [];

async function verifySignature(body: string, signature: string): Promise<boolean> {
  if (!LINE_CHANNEL_SECRET) {
    console.warn("LINE_CHANNEL_SECRET not set, skipping verification");
    return true;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(LINE_CHANNEL_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const hash = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return hash === signature;
}

app.post("/webhook", async (c) => {
  const rawBody = await c.req.text();
  const signature = c.req.header("x-line-signature") ?? "";

  if (VERIFY_SIGNATURE) {
    if (!signature || !(await verifySignature(rawBody, signature))) {
      console.warn("Invalid signature");
      return c.json({ error: "Invalid signature" }, 401);
    }
  }

  let body: { events?: Array<{ type?: string; source?: { type?: string; roomId?: string; groupId?: string; userId?: string } }> };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  for (const event of body.events ?? []) {
    const source = event.source ?? {};
    const entry: EventEntry = {
      eventType: event.type ?? "unknown",
      sourceType: source.type ?? "unknown",
      roomId: source.roomId ?? null,
      groupId: source.groupId ?? null,
      userId: source.userId ?? null,
      timestamp: new Date().toISOString(),
    };
    events.unshift(entry);
    console.log("[LINE event]", JSON.stringify(entry));
  }

  return c.json({ message: "OK" });
});

app.get("/api/events", (c) => c.json(events));

app.delete("/api/events", (c) => {
  events.length = 0;
  return c.json({ message: "Cleared" });
});

app.get("/", (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LINE Room ID Capture</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #f5f5f5;
      color: #333;
      padding: 24px;
    }
    h1 { font-size: 1.4rem; font-weight: 600; margin-bottom: 4px; }
    .subtitle { font-size: 0.85rem; color: #888; margin-bottom: 20px; }
    .toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .status { font-size: 0.8rem; color: #aaa; }
    button {
      padding: 6px 14px;
      border: 1px solid #ddd;
      border-radius: 6px;
      background: #fff;
      cursor: pointer;
      font-size: 0.85rem;
      transition: background 0.15s;
    }
    button:hover { background: #f0f0f0; }
    button.danger { border-color: #f88; color: #c00; }
    button.danger:hover { background: #fff0f0; }
    .empty { text-align: center; color: #bbb; padding: 48px 0; font-size: 0.9rem; }
    table {
      width: 100%;
      border-collapse: collapse;
      background: #fff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
      font-size: 0.85rem;
    }
    thead { background: #fafafa; border-bottom: 1px solid #eee; }
    th { text-align: left; padding: 10px 14px; font-weight: 600; color: #555; white-space: nowrap; }
    td { padding: 9px 14px; border-bottom: 1px solid #f2f2f2; vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: #fafafa; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 99px; font-size: 0.75rem; font-weight: 500; }
    .badge-room { background: #e8f4fd; color: #1a7bbf; }
    .badge-group { background: #e8fdf0; color: #1a8f44; }
    .badge-user { background: #fdf4e8; color: #c07c1a; }
    .badge-unknown { background: #f0f0f0; color: #888; }
    .id-cell { font-family: 'SF Mono', 'Fira Code', monospace; font-size: 0.8rem; }
    .copy-btn { padding: 2px 8px; font-size: 0.75rem; margin-left: 6px; border-radius: 4px; cursor: pointer; }
    .null { color: #ccc; font-style: italic; }
    .ts { color: #aaa; font-size: 0.78rem; }
  </style>
</head>
<body>
  <h1>LINE Room ID Capture</h1>
  <p class="subtitle">Webhook endpoint: <code>POST /webhook</code> &nbsp;·&nbsp; Auto-refreshes every 3s</p>
  <div class="toolbar">
    <button class="danger" onclick="clearEvents()">Clear</button>
    <span class="status" id="status">Loading...</span>
  </div>
  <div id="content"></div>
  <script>
    let lastCount = -1;
    async function load() {
      try {
        const res = await fetch('/api/events');
        const events = await res.json();
        const status = document.getElementById('status');
        status.textContent = events.length + ' event' + (events.length !== 1 ? 's' : '') + ' captured · last refresh ' + new Date().toLocaleTimeString();
        if (events.length === lastCount) return;
        lastCount = events.length;
        const content = document.getElementById('content');
        if (events.length === 0) {
          content.innerHTML = '<p class="empty">No events yet. Send a message in your LINE channel/group/room.</p>';
          return;
        }
        const rows = events.map(e => {
          const srcBadge = badge(e.sourceType);
          const ids = [
            e.roomId  ? '<tr><td>Room&nbsp;ID</td><td class="id-cell">' + e.roomId  + copyBtn(e.roomId)  + '</td></tr>' : '',
            e.groupId ? '<tr><td>Group&nbsp;ID</td><td class="id-cell">' + e.groupId + copyBtn(e.groupId) + '</td></tr>' : '',
            e.userId  ? '<tr><td>User&nbsp;ID</td><td class="id-cell">' + e.userId  + copyBtn(e.userId)  + '</td></tr>' : '',
          ].filter(Boolean).join('') || '<tr><td colspan="2" class="null">—</td></tr>';
          return '<tr><td>' + e.eventType + '</td><td>' + srcBadge + '</td><td><table style="border:none;box-shadow:none;background:transparent;font-size:inherit"><tbody>' + ids + '</tbody></table></td><td class="ts">' + new Date(e.timestamp).toLocaleTimeString() + '</td></tr>';
        }).join('');
        content.innerHTML = '<table><thead><tr><th>Event</th><th>Source</th><th>IDs</th><th>Time</th></tr></thead><tbody>' + rows + '</tbody></table>';
      } catch (err) {
        document.getElementById('status').textContent = 'Error loading events';
      }
    }
    function badge(type) {
      const cls = { room: 'badge-room', group: 'badge-group', user: 'badge-user' }[type] || 'badge-unknown';
      return '<span class="badge ' + cls + '">' + type + '</span>';
    }
    function copyBtn(id) {
      const escaped = id.replace(/'/g, "\\'");
      return '<button class="copy-btn" onclick="copy(\'' + escaped + '\', this)">copy</button>';
    }
    function copy(text, btn) {
      navigator.clipboard.writeText(text).then(() => {
        const orig = btn.textContent;
        btn.textContent = 'copied!';
        setTimeout(() => btn.textContent = orig, 1500);
      });
    }
    async function clearEvents() {
      await fetch('/api/events', { method: 'DELETE' });
      lastCount = -1;
      load();
    }
    load();
    setInterval(load, 3000);
  </script>
</body>
</html>`);
});

Deno.serve(app.fetch);
