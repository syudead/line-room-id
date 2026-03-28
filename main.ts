import { Hono } from "npm:hono";

const app = new Hono();

// In-memory store
const capturedEvents: Array<{
  id: string;
  timestamp: string;
  eventType: string;
  sourceType: string;
  userId?: string;
  groupId?: string;
  roomId?: string;
}> = [];

// POST /webhook - receive LINE webhook events
app.post("/webhook", async (c) => {
  const body = await c.req.json();
  const events = body.events || [];

  for (const event of events) {
    const entry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      eventType: event.type || "unknown",
      sourceType: event.source?.type || "unknown",
      userId: event.source?.userId,
      groupId: event.source?.groupId,
      roomId: event.source?.roomId,
    };
    capturedEvents.unshift(entry);
    if (capturedEvents.length > 100) capturedEvents.pop();
    console.log("Captured:", entry);
  }

  return c.json({ message: "OK" });
});

// GET /events - return captured events as JSON
app.get("/events", (c) => {
  return c.json(capturedEvents);
});

// DELETE /events - clear all events
app.delete("/events", (c) => {
  capturedEvents.length = 0;
  return c.json({ message: "Cleared" });
});

// GET / - serve HTML UI
app.get("/", (c) => {
  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>LINE Room ID Capture</title>
  <style>
    body { font-family: sans-serif; padding: 20px; background: #f5f5f5; }
    h1 { color: #06c755; }
    table { width: 100%; border-collapse: collapse; background: white; }
    th, td { padding: 8px 12px; border: 1px solid #ddd; text-align: left; }
    th { background: #06c755; color: white; }
    .btn { padding: 6px 12px; background: #e53e3e; color: white; border: none; cursor: pointer; border-radius: 4px; }
    #status { margin: 10px 0; color: #666; }
  </style>
</head>
<body>
  <h1>LINE Room ID Capture</h1>
  <p>Webhook URL: <code>/webhook</code></p>
  <button class="btn" onclick="clearEvents()">Clear All</button>
  <div id="status">Loading...</div>
  <table>
    <thead><tr><th>Time</th><th>Event</th><th>Source</th><th>User ID</th><th>Group ID</th><th>Room ID</th></tr></thead>
    <tbody id="tbody"></tbody>
  </table>
  <script>
    async function load() {
      const res = await fetch('/events');
      const data = await res.json();
      document.getElementById('status').textContent = data.length + ' events captured';
      const tbody = document.getElementById('tbody');
      tbody.innerHTML = data.map(e => 
        '<tr><td>' + new Date(e.timestamp).toLocaleString('ja-JP') + '</td><td>' + e.eventType + '</td><td>' + e.sourceType + '</td><td>' + (e.userId||'-') + '</td><td>' + (e.groupId||'-') + '</td><td>' + (e.roomId||'-') + '</td></tr>'
      ).join('');
    }
    async function clearEvents() {
      await fetch('/events', { method: 'DELETE' });
      load();
    }
    load();
    setInterval(load, 3000);
  </script>
</body>
</html>`;
  return c.html(html);
});

const PORT = parseInt(Deno.env.get("PORT") || "3002");
console.log(`LINE Room ID Capture listening on http://localhost:${PORT}`);
Deno.serve({ port: PORT }, app.fetch);
