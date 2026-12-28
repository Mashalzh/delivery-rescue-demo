import pg from "pg";
import { createApp } from "./app.js";
import { claude } from "./claude.js";
import type { AskModel } from "./classify.js";
import { MemoryOrderStore, PostgresOrderStore, type OrderStore } from "./orders.js";

const env = process.env;
const required = (name: string): string => {
  const value = env[name];
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  return value;
};

const noModel: AskModel = async () => {
  throw new Error("ANTHROPIC_API_KEY is not set");
};

function createStore(): OrderStore {
  if (!env.DATABASE_URL) return new MemoryOrderStore();
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
  // Without this, a dropped idle connection would crash the server
  pool.on("error", (error) => console.error("Database connection lost", error.message));
  return new PostgresOrderStore(pool);
}

const app = createApp({
  store: createStore(),
  ask: env.ANTHROPIC_API_KEY ? claude(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL ?? "claude-haiku-5-5") : noModel,
  webhookSecret: required("SHOPIFY_WEBHOOK_SECRET"),
  apiToken: required("API_TOKEN"),
});

const port = Number(env.PORT ?? 3000);
app.listen(port, () => console.log(`Listening on http://localhost:${port}`));
