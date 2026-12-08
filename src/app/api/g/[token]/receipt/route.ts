import { consumeScan, findGroup, passInfo, refundScan } from "@/server/groups";
import { ApiError, json, route } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { readReceipt } from "@/server/receipt";

export const maxDuration = 60;

type Ctx = { params: Promise<{ token: string }> };

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 4 * 1024 * 1024;

function sniff(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export const POST = route<Ctx>(async (req, { params }) => {
  await rateLimit(req, "scan");
  const g = await findGroup((await params).token);
  const pass = passInfo(g);
  if (!pass.active) throw new ApiError(402, "Receipt scanning needs a Trip Pass.");
  if (pass.scansLeft <= 0) throw new ApiError(402, "This Trip Pass has used all its scans.");

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) throw new ApiError(413, "That photo is too large.");
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  if (!(file instanceof File)) throw new ApiError(400, "Attach a photo of the receipt.");
  if (file.size > MAX_BYTES) throw new ApiError(413, "That photo is too large.");

  // The image only lives in memory for this request. It is never written anywhere.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type || !TYPES.has(type)) throw new ApiError(415, "Use a JPEG, PNG or WebP photo.");

  if (!(await consumeScan(g.id))) throw new ApiError(402, "This Trip Pass has no scans left.");
  try {
    const receipt = await readReceipt(bytes, type, g.baseCurrency);
    return json({ receipt, scansLeft: pass.scansLeft - 1 });
  } catch (err) {
    await refundScan(g.id);
    throw err;
  }
});
