import { findGroup, listActivity } from "@/server/groups";
import { json, route } from "@/server/http";

type Ctx = { params: Promise<{ token: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  const g = await findGroup((await params).token);
  const before = new URL(req.url).searchParams.get("before") ?? undefined;
  return json(await listActivity(g, before));
});
