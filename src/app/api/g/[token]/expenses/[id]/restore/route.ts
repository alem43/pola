import { findGroup, restoreExpense } from "@/server/groups";
import { json, readJson, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { actorOnly, id as idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ token: string; id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "write");
  const { token, id } = await params;
  const g = await findGroup(token);
  const { actorId } = await readJson(req, actorOnly);
  await restoreExpense(g, idSchema.parse(id), actorId);
  return json({ ok: true });
});
