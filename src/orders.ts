import type pg from "pg";
import { z } from "zod";

export interface Order {
  id: string;
  isTest: boolean;
  cancelled: boolean;
  updatedAt: string;
}

/** The parts of a Shopify order webhook that we use. */
export const shopifyOrder = z
  .object({
    id: z.union([z.number(), z.string()]),
    test: z.boolean().nullish(),
    cancelled_at: z.string().nullish(),
    updated_at: z.string().datetime({ offset: true }),
  })
  .transform((o): Order => ({
    id: String(o.id),
    isTest: o.test ?? false,
    cancelled: Boolean(o.cancelled_at),
    updatedAt: o.updated_at,
  }));

export interface OrderStore {
  save(order: Order): Promise<void>;
  all(): Promise<Order[]>;
}

/** Webhooks can repeat or arrive late, so an older update never replaces a newer one. */
export class MemoryOrderStore implements OrderStore {
  private orders = new Map<string, Order>();

  async save(order: Order): Promise<void> {
    const current = this.orders.get(order.id);
    if (current && Date.parse(current.updatedAt) >= Date.parse(order.updatedAt)) return;
    this.orders.set(order.id, order);
  }

  async all(): Promise<Order[]> {
    return [...this.orders.values()];
  }
}

export class PostgresOrderStore implements OrderStore {
  constructor(private pool: pg.Pool) {}

  async save(o: Order): Promise<void> {
    await this.pool.query(
      `INSERT INTO orders (id, is_test, cancelled, updated_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE
         SET is_test = EXCLUDED.is_test,
             cancelled = EXCLUDED.cancelled,
             updated_at = EXCLUDED.updated_at
       WHERE orders.updated_at < EXCLUDED.updated_at`,
      [o.id, o.isTest, o.cancelled, o.updatedAt],
    );
  }

  async all(): Promise<Order[]> {
    const { rows } = await this.pool.query("SELECT id, is_test, cancelled, updated_at FROM orders");
    return rows.map((r) => ({
      id: r.id,
      isTest: r.is_test,
      cancelled: r.cancelled,
      updatedAt: r.updated_at.toISOString(),
    }));
  }
}
