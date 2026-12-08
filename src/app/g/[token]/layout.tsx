import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { groups } from "@/db/schema";
import { GroupProvider } from "@/components/group/provider";
import { SITE } from "@/lib/site";
import { TOKEN_RE } from "@/lib/validation";

type Props = { children: React.ReactNode; params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { token } = await params;
  const robots = { index: false, follow: false };
  if (!TOKEN_RE.test(token)) return { title: "Group", robots };
  try {
    const [g] = await db.select({ name: groups.name }).from(groups).where(eq(groups.token, token)).limit(1);
    if (!g) return { title: "Group", robots };
    const description = `Join “${g.name}” on ${SITE.name} and split costs from one link. No app, no account.`;
    return {
      title: g.name,
      description,
      robots,
      openGraph: { title: `${g.name} · ${SITE.name}`, description },
    };
  } catch {
    return { title: "Group", robots };
  }
}

export default async function GroupLayout({ children, params }: Props) {
  const { token } = await params;
  return <GroupProvider token={token}>{children}</GroupProvider>;
}
