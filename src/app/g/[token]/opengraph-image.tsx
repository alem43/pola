import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { groups, members } from "@/db/schema";
import { TOKEN_RE } from "@/lib/validation";
import { C, MarkSvg, OG_SIZE, renderOg } from "@/og/render";

export const alt = "Group invitation";
export const size = OG_SIZE;
export const contentType = "image/png";

const AVATARS = [C.violet, C.lime, C.coral, C.sky, "#ffc857", "#ff8fd0"];

async function lookup(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  try {
    const [g] = await db.select({ id: groups.id, name: groups.name, base: groups.baseCurrency }).from(groups).where(eq(groups.token, token)).limit(1);
    if (!g) return null;
    const people = await db.select({ name: members.name, sortOrder: members.sortOrder }).from(members)
      .where(eq(members.groupId, g.id)).orderBy(asc(members.sortOrder)).limit(50);
    return { ...g, people };
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const g = await lookup((await params).token);
  const name = g?.name ?? "Split costs together";
  const fontSize = name.length > 28 ? 88 : name.length > 16 ? 112 : 136;
  const shown = g?.people.slice(0, 6) ?? [];
  const extra = (g?.people.length ?? 0) - shown.length;

  return renderOg(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: C.night, padding: "60px 72px", fontFamily: "Display" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: "Sans", fontSize: 28, color: C.mist }}>You&apos;re invited to split costs in</span>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <MarkSvg size={40} />
          <span style={{ fontSize: 36, color: C.chalk, letterSpacing: -1 }}>Pola</span>
        </div>
      </div>
      <div style={{ display: "flex", fontSize, lineHeight: 0.95, letterSpacing: -4, color: C.chalk }}>{name}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          {shown.map((p, i) => (
            <div key={i} style={{ width: 76, height: 76, borderRadius: 999, background: AVATARS[p.sortOrder % 6], color: C.night, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, marginLeft: i ? -14 : 0, border: `5px solid ${C.night}` }}>
              {[...p.name.trim()][0]?.toUpperCase() ?? "?"}
            </div>
          ))}
          {extra > 0 ? <span style={{ fontFamily: "Sans", fontSize: 28, color: C.mist, marginLeft: 18 }}>+{extra}</span> : null}
        </div>
        <span style={{ fontFamily: "Sans", fontSize: 26, background: C.lime, color: C.night, padding: "12px 26px", borderRadius: 999 }}>
          {g ? `Settles in ${g.base}` : "Tap to join"}
        </span>
      </div>
    </div>,
  );
}
