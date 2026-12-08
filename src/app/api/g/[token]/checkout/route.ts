import { db } from "@/db";
import { passCheckouts } from "@/db/schema";
import { env, features } from "@/server/env";
import { findGroup } from "@/server/groups";
import { ApiError, json, route } from "@/server/http";
import { polar } from "@/server/polar";
import { rateLimit } from "@/server/rate-limit";

type Ctx = { params: Promise<{ token: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  if (!features.checkout) throw new ApiError(503, "Payments aren't switched on yet.");
  await rateLimit(req, "checkout");
  const { token } = await params;
  const g = await findGroup(token);

  let checkout: { id: string; url: string };
  try {
    checkout = await polar().checkouts.create({
      products: [env.polarProductId],
      success_url: `${env.appUrl}/g/${token}/pass?checkout={CHECKOUT_ID}`,
      return_url: `${env.appUrl}/g/${token}/pass`,
      metadata: { group_id: g.id },
    });
  } catch (err) {
    console.error("polar checkout failed", err);
    throw new ApiError(502, "Couldn't start the checkout. Try again in a minute.");
  }
  await db.insert(passCheckouts).values({ checkoutId: checkout.id, groupId: g.id }).onConflictDoNothing();
  return json({ url: checkout.url });
});
