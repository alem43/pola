import { findGroup, resetLink } from "@/server/groups";
import { json, readJson, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { actorOnly } from "@/lib/validation";

type Ctx = { params: Promise<{ token: string }> };

/** Issues a new secret link for the group; the current one stops working. */
export const POST = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "write");
  const g = await findGroup((await params).token);
  const { actorId } = await readJson(req, actorOnly);
  return json({ token: await resetLink(g, actorId) });
});
