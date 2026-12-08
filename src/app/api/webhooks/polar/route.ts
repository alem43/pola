import { eq, sql } from "drizzle-orm";
import { webhooks } from "@polar-sh/sdk/2026-10";
import { db } from "@/db";
import { activity, groups, passCheckouts, processedEvents } from "@/db/schema";
import { PASS } from "@/lib/site";
import { env } from "@/server/env";
import { json } from "@/server/http";

type Order = { id: string; product_id: string | null; checkout_id: string | null; status: string; metadata?: Record<string, unknown> };

async function groupFor(order: Order): Promise<string | null> {
  const fromMeta = typeof order.metadata?.group_id === "string" ? order.metadata.group_id : null;
  if (fromMeta) return fromMeta;
  if (!order.checkout_id) return null;
  const [row] = await db.select({ groupId: passCheckouts.groupId }).from(passCheckouts).where(eq(passCheckouts.checkoutId, order.checkout_id)).limit(1);
  return row?.groupId ?? null;
}

export async function POST(req: Request) {
  if (!env.polarWebhookSecret) return json({ error: "not configured" }, 503);

  const body = await req.text();
  let event: Awaited<ReturnType<typeof webhooks.validateEvent>>;
  try {
    event = await webhooks.validateEvent(body, {
      "webhook-id": req.headers.get("webhook-id") ?? "",
      "webhook-timestamp": req.headers.get("webhook-timestamp") ?? "",
      "webhook-signature": req.headers.get("webhook-signature") ?? "",
    }, env.polarWebhookSecret);
  } catch (err) {
    if (err instanceof webhooks.PolarWebhookVerificationError) return json({ error: "bad signature" }, 403);
    if (err instanceof webhooks.PolarWebhookUnknownTypeError) return json({ ok: true, ignored: true });
    return json({ error: "bad payload" }, 400);
  }

  if (event.type !== "order.paid" && event.type !== "order.refunded") return json({ ok: true, ignored: true });

  const order = event.data as unknown as Order;
  if (order.product_id !== env.polarProductId) return json({ ok: true, ignored: true });
  const groupId = await groupFor(order);
  if (!groupId) {
    console.error("polar order without a group", order.id);
    return json({ ok: true, ignored: true });
  }

  try {
    await db.transaction(async (tx) => {
      const key = `${event.type}:${order.id}`;
      const fresh = await tx.insert(processedEvents).values({ key, groupId }).onConflictDoNothing().returning({ key: processedEvents.key });
      if (fresh.length === 0) return;

      if (event.type === "order.paid") {
        await tx.update(groups).set({
          passExpiresAt: sql`greatest(coalesce(${groups.passExpiresAt}, now()), now()) + ${PASS.days} * interval '1 day'`,
          scansUsed: 0,
        }).where(eq(groups.id, groupId));
        await tx.insert(activity).values({ groupId, action: "pass.purchase", payload: { orderId: order.id } });
      } else if (order.status === "refunded") {
        // Take back only the days this order paid for; a second, stacked pass stays.
        await tx.update(groups).set({
          passExpiresAt: sql`greatest(now(), ${groups.passExpiresAt} - ${PASS.days} * interval '1 day')`,
        }).where(eq(groups.id, groupId));
        await tx.insert(activity).values({ groupId, action: "pass.refund", payload: { orderId: order.id } });
      }
    });
  } catch (err) {
    console.error("polar webhook failed", err);
    return json({ error: "retry" }, 500);
  }
  return json({ ok: true });
}
