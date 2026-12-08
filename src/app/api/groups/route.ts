import { createGroup } from "@/server/groups";
import { json, readJson, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { createGroupInput } from "@/lib/validation";

export const POST = route(async (req) => {
  await rateLimit(req, "createGroup");
  const input = await readJson(req, createGroupInput);
  return json(await createGroup(input), 201);
});
