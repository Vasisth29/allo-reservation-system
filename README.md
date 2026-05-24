# Allo Reservation System

A full-stack Next.js application implementing a concurrency-safe inventory reservation system. 

## 🚀 Setup Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Environment Variables**
   Create a `.env` file in the root directory:
   ```env
   DATABASE_URL="your-neon-postgres-url"
   UPSTASH_REDIS_REST_URL="your-upstash-redis-url"
   UPSTASH_REDIS_REST_TOKEN="your-upstash-redis-token"
   ```

3. **Database Setup**
   Push the schema to your database and run the seed script:
   ```bash
   npx prisma db push
   npx prisma db seed
   ```
   *(Note: Add `"prisma": { "seed": "ts-node --compiler-options {\\"module\\":\\"CommonJS\\"} prisma/seed.ts" }` to your `package.json` to enable seeding).*

4. **Run the dev server**
   ```bash
   npm run dev
   ```

## ⏱️ Production Expiry Mechanism

Expired reservations are automatically released using **Vercel Cron**. 

The endpoint `/api/cron/release-expired` handles finding all `PENDING` reservations where `expiresAt < now()` and releases them by decrementing the `reservedUnits` in the database.

To configure this in Vercel, a `vercel.json` would be added to the root:
```json
{
  "crons": [
    {
      "path": "/api/cron/release-expired",
      "schedule": "* * * * *"
    }
  ]
}
```
This runs every minute to ensure timely release of abandoned reservations.

## ⚖️ Tradeoffs & Architecture

- **Concurrency Correctness:** Correctness relies entirely on the Prisma/Postgres database transaction using `SELECT FOR UPDATE` (or its Prisma equivalent). This guarantees that exactly one transaction can modify the stock row at a time.
- **Redis for Contention Reduction:** Redis is used as an initial distributed lock. While it doesn't guarantee absolute correctness on its own (due to potential network partitions or lock expiry issues), it acts as a fast gatekeeper. It massively reduces database contention and deadlocks by rejecting simultaneous requests before they hit the database, improving overall system throughput.
- **Cron vs Dedicated Workers:** Vercel Cron is chosen over a dedicated worker queue (like Celery or BullMQ) because it fits natively within the Next.js/Vercel serverless ecosystem, requiring zero extra infrastructure. 
- **Polling vs WebSockets:** The checkout UI uses simple client-side interval timers to handle expiry states instead of WebSockets to keep the system simple and stateless.

## 🧪 Testing Concurrency

A script is provided to test the concurrency model:
```bash
npx tsx scripts/testConcurrency.ts
```
This script sends 20 simultaneous requests for a single unit of stock. You will observe exactly 1 success (`201`) and 19 failures (`409`), proving the race-condition-free implementation.
