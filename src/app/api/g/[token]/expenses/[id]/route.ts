import { deleteExpense, findGroup, saveExpense } from "@/server/groups";
import { json, readJson, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { expenseInput, id as idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ token: string; id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "write");
  const { token, id } = await params;
  const g = await findGroup(token);
  const expenseId = idSchema.parse(id);
  const input = await readJson(req, expenseInput, 256 * 1024);
  return json({ id: await saveExpense(g, input, expenseId) });
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "write");
  const { token, id } = await params;
  const g = await findGroup(token);
  const actor = idSchema.safeParse(new URL(req.url).searchParams.get("actor"));
  await deleteExpense(g, idSchema.parse(id), actor.success ? actor.data : null);
  return json({ ok: true });
});
