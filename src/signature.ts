import { createHmac, timingSafeEqual } from "node:crypto";

/** Checks Shopify's X-Shopify-Hmac-Sha256 header against the raw request body. */
export function isValidSignature(rawBody: Buffer, header: string | undefined, secret: string): boolean {
  if (!header) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const received = Buffer.from(header, "base64");
  return received.length === expected.length && timingSafeEqual(received, expected);
}
