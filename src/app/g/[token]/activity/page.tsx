"use client";

import { useEffect, useState, type ReactNode } from "react";
import { SubBar } from "@/components/group/bar";
import { useGroup } from "@/components/group/provider";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui";
import { api } from "@/lib/client-api";
import { formatDay, formatWhen } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { ActivityDTO, DeletedExpenseDTO } from "@/lib/types";

type Page = { entries: ActivityDTO[]; deleted: DeletedExpenseDTO[]; next: string | null };

export default function ActivityPage() {
  const { token, me, nameOf, refresh } = useGroup();
  const toast = useToast();
  const [entries, setEntries] = useState<ActivityDTO[]>([]);
  const [deleted, setDeleted] = useState<DeletedExpenseDTO[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    api<Page>(`/api/g/${token}/activity`)
      .then((page) => {
        if (!alive) return;
        setEntries(page.entries);
        setDeleted(page.deleted);
        setNext(page.next);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [token, version]);

  async function loadMore() {
    if (!next) return;
    try {
      const page = await api<Page>(`/api/g/${token}/activity?before=${encodeURIComponent(next)}`);
      setEntries((e) => [...e, ...page.entries]);
      setNext(page.next);
    } catch {
      toast("Couldn't load more. Check your connection.");
    }
  }

  async function restore(d: DeletedExpenseDTO) {
    setRestoring(d.id);
    try {
      await api(`/api/g/${token}/expenses/${d.id}/restore`, { body: { actorId: me.id } });
      await refresh();
      setVersion((v) => v + 1);
      toast(`Restored “${d.type === "settlement" ? "payment" : d.title}”`);
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setRestoring(null);
    }
  }

  const who = (id: string | null) => (id === me.id ? "You" : id ? nameOf(id) : "Someone");

  return (
    <>
      <SubBar title="Activity" />
      <main className="mx-auto max-w-xl animate-rise px-4 pb-20 pt-6">
        {deleted.length > 0 ? (
          <section className="mb-10">
            <h2 className="label">Deleted</h2>
            <p className="mt-1 text-sm text-mist">Anything deleted can be put back. It goes back into the balances as it was.</p>
            <ul className="mt-3 border-t border-edge">
              {deleted.map((d) => (
                <li key={d.id} className="flex items-center gap-3 border-b border-line py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{d.type === "settlement" ? "Payment" : d.title}</p>
                    <p className="text-xs text-dim">Deleted {formatWhen(d.deletedAt)}</p>
                  </div>
                  <span className="num text-sm">{formatMoney(d.amountMinor, d.currency)}</span>
                  <Button variant="outline" className="!min-h-10 !px-3 text-sm" disabled={restoring === d.id} onClick={() => restore(d)}>
                    {restoring === d.id ? "…" : "Restore"}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <h2 className="label">Everything that happened</h2>
        {loading ? <p className="mt-4 text-mist">Loading…</p> : null}
        {failed ? <p className="mt-4 text-coral">Couldn&rsquo;t load the activity log. Check your connection.</p> : null}
        <ol className="mt-3 border-t border-edge">
          {entries.map((a) => (
            <li key={a.id} className="border-b border-line py-3">
              <p className="leading-snug">{describe(a, who)}</p>
              <p className="mt-0.5 text-xs text-dim">{formatWhen(a.createdAt)}</p>
            </li>
          ))}
        </ol>
        {next ? (
          <Button variant="outline" className="mt-6 w-full" onClick={loadMore}>Show older</Button>
        ) : null}
      </main>
    </>
  );
}

const money = (p: Record<string, unknown>) =>
  typeof p.amountMinor === "number" && typeof p.currency === "string" ? formatMoney(p.amountMinor, p.currency) : "";

function describe(a: ActivityDTO, who: (id: string | null) => string): ReactNode {
  const p = a.payload;
  const actor = <strong>{who(a.memberId)}</strong>;
  const title = p.type === "settlement" ? "a payment" : <strong>{String(p.title ?? "an expense")}</strong>;
  switch (a.action) {
    case "group.create":
      return <>{actor} created the group</>;
    case "member.add":
      return a.memberId === p.memberId ? <><strong>{String(p.name)}</strong> joined</> : <>{actor} added <strong>{String(p.name)}</strong></>;
    case "member.rename":
      return <>{actor} renamed {String(p.from)} to <strong>{String(p.to)}</strong></>;
    case "member.archive":
      return <>{actor} removed <strong>{String(p.name)}</strong> from the group</>;
    case "member.unarchive":
      return <>{actor} brought back <strong>{String(p.name)}</strong></>;
    case "expense.create":
      return <>{actor} added {title} <span className="num">({money(p)})</span></>;
    case "expense.delete":
      return <>{actor} deleted {title} <span className="num">({money(p)})</span></>;
    case "expense.restore":
      return <>{actor} restored {title}</>;
    case "expense.update": {
      const changes = Array.isArray(p.changes) ? (p.changes as { field: string; from: unknown; to: unknown }[]) : [];
      const parts = changes.map((c) => {
        if (c.field === "amount" && Array.isArray(c.from) && Array.isArray(c.to)) {
          return `amount ${formatMoney(Number(c.from[0]), String(c.from[1]))} → ${formatMoney(Number(c.to[0]), String(c.to[1]))}`;
        }
        if (c.field === "title") return `title from “${String(c.from)}”`;
        if (c.field === "paidBy") return `payer ${who(String(c.from))} → ${who(String(c.to))}`;
        if (c.field === "date") return `date ${formatDay(String(c.from))} → ${formatDay(String(c.to))}`;
        return "how it's split";
      });
      return <>{actor} changed {title}{parts.length ? `: ${parts.join(", ")}` : ""}</>;
    }
    case "group.link_reset":
      return <>{actor} reset the group link. Old links no longer work</>;
    case "pass.purchase":
      return <>Trip Pass bought for this group</>;
    case "pass.refund":
      return <>Trip Pass refunded</>;
    default:
      return <>{actor} made a change</>;
  }
}
