import { findGroup, saveExpense } from "@/server/groups";
import { json, readJson, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { expenseInput } from "@/lib/validation";

type Ctx = { params: Promise<{ token: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "write");
  const g = await findGroup((await params).token);
  const input = await readJson(req, expenseInput, 256 * 1024);
  return json({ id: await saveExpense(g, input) }, 201);
});
