# LINE Room ID Capture

A Deno/Hono app that receives LINE Webhook events and displays the `roomId`, `groupId`, and `userId` in a clean web UI. Runs on [Deno Deploy](https://deno.com/deploy).

## Local development

```bash
cp .env.example .env
# edit .env with your values
deno task dev
```

The server starts on `http://localhost:8000` by default (Deno's default port).

## Configuration

Edit `.env`:

| Variable | Default | Description |
|---|---|---|
| `LINE_CHANNEL_SECRET` | — | Required when `VERIFY_SIGNATURE=true` |
| `VERIFY_SIGNATURE` | `false` | Set to `true` to validate LINE signatures |

## Deploy to Deno Deploy

### Option 1: GitHub integration (recommended)

1. Push this repo to GitHub
2. Go to [dash.deno.com](https://dash.deno.com/) → **New Project**
3. Connect your GitHub repo
4. Set **Entry point** to `main.ts`
5. Add environment variables (`LINE_CHANNEL_SECRET`, `VERIFY_SIGNATURE`) in project settings
6. Deploy — your app gets a `https://your-project.deno.dev` URL

### Option 2: deployctl CLI

```bash
deno install -Arf jsr:@deno/deployctl
deployctl deploy --project=your-project-name main.ts
```

## Usage

### 1. Set the Webhook URL in LINE Developers Console

1. Go to [developers.line.biz](https://developers.line.biz/)
2. Open your channel → **Messaging API** tab
3. Set **Webhook URL** to `https://your-project.deno.dev/webhook`
4. Click **Verify** — you should see `200 OK`
5. Enable **Use webhook**

### 2. Trigger events

- **User source**: Send a direct message to your bot
- **Group source**: Add the bot to a group and send a message
- **Room source**: Add the bot to a multi-person chat room and send a message

### 3. View captured IDs

Open `https://your-project.deno.dev` in your browser. The page auto-refreshes every 3 seconds and shows all captured event IDs. Click **copy** next to any ID to copy it to clipboard.

> **Note:** Deno Deploy is stateless — events are stored in memory per isolate instance and will reset on redeploy or inactivity.

## Webhook endpoint

`POST /webhook`

Expects a standard [LINE Webhook event payload](https://developers.line.biz/en/reference/messaging-api/#webhook-event-objects).

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/events` | Return all captured events as JSON |
| `DELETE` | `/api/events` | Clear all captured events |
