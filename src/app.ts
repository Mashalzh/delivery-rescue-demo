import { createHash, timingSafeEqual } from "node:crypto";
import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import { z } from "zod";
import { classifyReply, type AskModel } from "./classify.js";
import { shopifyOrder, type OrderStore } from "./orders.js";
import { reconcile } from "./reconcile.js";
import { isValidSignature } from "./signature.js";

export interface AppOptions {
  store: OrderStore;
  ask: AskModel;
  webhookSecret: string;
  apiToken: string;
}

export function createApp({ store, ask, webhookSecret, apiToken }: AppOptions) {
  const app = express();

  // The signature covers the exact bytes, so this route needs the raw body
  app.post("/webhooks/orders", express.raw({ type: "application/json" }), async (req, res) => {
    const body: unknown = req.body;
    if (!Buffer.isBuffer(body) || !isValidSignature(body, req.get("X-Shopify-Hmac-Sha256"), webhookSecret)) {
      res.status(401).json({ error: "Invalid signature" });
      return;
    }
    await store.save(shopifyOrder.parse(JSON.parse(body.toString("utf8"))));
    res.sendStatus(200);
  });

  app.use(requireToken(apiToken), express.json());

  app.post("/reconcile", async (req, res) => {
    const { courierOrderIds } = z.object({ courierOrderIds: z.array(z.string()).max(10_000) }).parse(req.body);
    res.json(reconcile(await store.all(), courierOrderIds));
  });

  app.post("/replies", async (req, res) => {
    const { reply } = z.object({ reply: z.string().trim().min(1).max(2_000) }).parse(req.body);
    res.json(await classifyReply(reply, ask));
  });

  app.use(onError);
  return app;
}

function requireToken(token: string): RequestHandler {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  const expected = hash(`Bearer ${token}`);
  return (req, res, next) => {
    if (timingSafeEqual(hash(req.get("Authorization") ?? ""), expected)) return next();
    res.status(401).json({ error: "Invalid token" });
  };
}

const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof z.ZodError || error instanceof SyntaxError) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong" });
};
