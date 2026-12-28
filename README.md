# Delivery Rescue demo

A small backend that helps cash-on-delivery stores deal with failed parcels. It's a demo with made-up data, not a client project.

## What it does

| Endpoint | Purpose |
| --- | --- |
| `POST /webhooks/orders` | Receives Shopify order webhooks and checks their signature |
| `POST /reconcile` | Compares orders with the courier's list and finds missing, unknown and cancelled parcels |
| `POST /replies` | Uses Claude to sort a customer's reply (English, Urdu or Roman Urdu): new address, new time, cancel, or needs a person |

## Design choices

- **Late or repeated webhooks are safe.** An older update never replaces a newer one.
- **The AI's answer is checked before it's used.** It must match a schema. A bad answer is sent back with the reason, up to three attempts in total.
- **A person is the fallback.** If the AI is down or keeps getting it wrong, the reply is marked `needs_person`.

## Run it

```bash
npm install
cp .env.example .env      # then set your own secrets
docker compose up -d      # PostgreSQL
npx tsx --env-file=.env src/server.ts
```

Try it:

```bash
curl http://localhost:3000/replies \
  -H "Authorization: Bearer replace-me" \
  -H "Content-Type: application/json" \
  -d '{"reply": "Kal shaam 6 baje bhej dein"}'
```

Without an `ANTHROPIC_API_KEY`, every reply returns `needs_person`.

## Test it

```bash
npm test
```

The tests use a fake model, so they need no API key or database.

## Not included yet

Sending WhatsApp messages, courier API connections, and a dashboard.

**Stack:** Node.js, TypeScript, Express, PostgreSQL, Claude API, Zod, Docker, Vitest, GitHub Actions
