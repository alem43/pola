import { findGroup, loadState } from "@/server/groups";
import { json, route } from "@/server/http";

type Ctx = { params: Promise<{ token: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const { token } = await params;
  return json(await loadState(await findGroup(token)));
});
