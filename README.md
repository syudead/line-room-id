# LINE Room ID Capture

A tiny Express app that receives LINE Webhook events and displays the `roomId`, `groupId`, and `userId` in a clean web UI.

## Setup

```bash
npm install
cp .env.example .env
npm start
```

The server starts on `http://localhost:3001` by default.

## Configuration

Edit `.env`:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | HTTP port |
| `LINE_CHANNEL_SECRET` | — | Required when `VERIFY_SIGNATURE=true` |
| `VERIFY_SIGNATURE` | `false` | Set to `true` to validate LINE signatures |

## Usage

### 1. Expose your local server

Use [ngrok](https://ngrok.com/) or similar to get a public HTTPS URL:

```bash
ngrok http 3001
```

Copy the `https://xxxx.ngrok-free.app` URL.

### 2. Set the Webhook URL in LINE Developers Console

1. Go to [developers.line.biz](https://developers.line.biz/)
2. Open your channel → **Messaging API** tab
3. Set **Webhook URL** to `https://xxxx.ngrok-free.app/webhook`
4. Click **Verify** — you should see `200 OK`
5. Enable **Use webhook**

### 3. Trigger events

- **User source**: Send a direct message to your bot
- **Group source**: Add the bot to a group and send a message
- **Room source**: Add the bot to a multi-person chat room and send a message

### 4. View captured IDs

Open `http://localhost:3001` in your browser. The page auto-refreshes every 3 seconds and shows all captured event IDs. Click **copy** next to any ID to copy it to clipboard.

## Webhook endpoint

`POST /webhook`

Expects a standard [LINE Webhook event payload](https://developers.line.biz/en/reference/messaging-api/#webhook-event-objects).

## API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/events` | Return all captured events as JSON |
| `DELETE` | `/api/events` | Clear all captured events |
