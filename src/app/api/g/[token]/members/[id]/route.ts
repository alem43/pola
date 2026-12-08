import { findGroup, updateMember } from "@/server/groups";
import { json, readJson, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { id as idSchema, patchMemberInput } from "@/lib/validation";

type Ctx = { params: Promise<{ token: string; id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "write");
  const { token, id } = await params;
  const g = await findGroup(token);
  const memberId = idSchema.parse(id);
  const { actorId, ...change } = await readJson(req, patchMemberInput);
  return json(await updateMember(g, memberId, change, actorId));
});
