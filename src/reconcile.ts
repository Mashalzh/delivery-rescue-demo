import type { Order } from "./orders.js";

export interface Reconciliation {
  /** Real orders the courier has no parcel for. */
  missing: string[];
  /** Parcels that match no order we know. */
  unknown: string[];
  /** Parcels booked for an order that was cancelled. */
  cancelledButBooked: string[];
}

export function reconcile(orders: Order[], courierOrderIds: string[]): Reconciliation {
  const booked = new Set(courierOrderIds);
  const known = new Set(orders.map((o) => o.id));
  const real = orders.filter((o) => !o.isTest);

  return {
    missing: real.filter((o) => !o.cancelled && !booked.has(o.id)).map((o) => o.id),
    unknown: [...booked].filter((id) => !known.has(id)),
    cancelledButBooked: real.filter((o) => o.cancelled && booked.has(o.id)).map((o) => o.id),
  };
}
