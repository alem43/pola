import { deleteGroup, findGroup, loadState } from "@/server/groups";
import { json, readJson, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { deleteGroupInput } from "@/lib/validation";

type Ctx = { params: Promise<{ token: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const { token } = await params;
  return json(await loadState(await findGroup(token)));
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "write");
  const g = await findGroup((await params).token);
  const { confirmName } = await readJson(req, deleteGroupInput);
  await deleteGroup(g, confirmName);
  return json({ ok: true });
});
