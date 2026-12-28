import { createHmac } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createApp } from "../src/app.js";
import { MemoryOrderStore } from "../src/orders.js";

const SECRET = "test-secret";
let server: Server;
let base: string;

beforeEach(async () => {
  const app = createApp({
    store: new MemoryOrderStore(),
    ask: async () => '{"intent":"cancel","detail":null}',
    webhookSecret: SECRET,
    apiToken: "token",
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => new Promise((resolve) => server.close(resolve)));

const webhook = (order: object, secret = SECRET) => {
  const body = JSON.stringify(order);
  return fetch(`${base}/webhooks/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Hmac-Sha256": createHmac("sha256", secret).update(body).digest("base64"),
    },
    body,
  });
};
const post = (path: string, body: object, token = "token") =>
  fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
const at = (hour: number) => `2027-01-05T${String(hour).padStart(2, "0")}:00:00+05:00`;

test("finds missing, unknown and cancelled parcels", async () => {
  await webhook({ id: 1, updated_at: at(9) });
  await webhook({ id: 2, updated_at: at(9) });
  await webhook({ id: 3, updated_at: at(9), cancelled_at: at(9) });
  await webhook({ id: 4, updated_at: at(9), test: true });

  const res = await post("/reconcile", { courierOrderIds: ["1", "3", "99"] });
  expect(await res.json()).toEqual({ missing: ["2"], unknown: ["99"], cancelledButBooked: ["3"] });
});

test("ignores repeated and out-of-date webhooks", async () => {
  await webhook({ id: 1, updated_at: at(12), cancelled_at: at(12) });
  await webhook({ id: 1, updated_at: at(9) });
  await webhook({ id: 1, updated_at: at(12), cancelled_at: at(12) });

  const res = await post("/reconcile", { courierOrderIds: ["1"] });
  expect(await res.json()).toEqual({ missing: [], unknown: [], cancelledButBooked: ["1"] });
});

test("rejects a webhook with a wrong signature", async () => {
  expect((await webhook({ id: 1, updated_at: at(9) }, "wrong")).status).toBe(401);
});

test("rejects a missing token and a bad body", async () => {
  expect((await post("/reconcile", { courierOrderIds: [] }, "nope")).status).toBe(401);
  expect((await post("/reconcile", { wrong: true })).status).toBe(400);
});

test("classifies a customer reply", async () => {
  const res = await post("/replies", { reply: "Nahi chahiye" });
  expect(await res.json()).toEqual({ intent: "cancel", detail: null });
});
